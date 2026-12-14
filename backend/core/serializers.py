from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.db.models import Avg
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import (Appointment, Availability, DoctorProfile, PatientProfile, Review, TimeOff)
from .scheduling import now_local, start_dt

HM = {"format": "%H:%M", "input_formats": ["%H:%M", "%H:%M:%S"]}


def split_name(full_name):
    parts = (full_name or "").strip().split(" ", 1)
    return parts[0][:150], (parts[1] if len(parts) > 1 else "")[:150]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    full_name = serializers.CharField(write_only=True, max_length=150)
    phone = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=20)

    class Meta:
        model = User
        fields = ["username", "email", "password", "full_name", "phone"]
        extra_kwargs = {"email": {"required": True}}

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def create(self, data):
        phone, full_name = data.pop("phone", ""), data.pop("full_name")
        data["first_name"], data["last_name"] = split_name(full_name)
        user = User.objects.create_user(**data)
        PatientProfile.objects.create(user=user, phone=phone)
        return user


class DoctorTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        if not hasattr(self.user, "doctor"):
            raise AuthenticationFailed("No active account found with the given credentials.")
        return data


class MeSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(read_only=True)
    email = serializers.EmailField(required=False)
    full_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    role = serializers.CharField(read_only=True)
    phone = serializers.CharField(required=False, allow_blank=True, max_length=20)
    gender = serializers.ChoiceField(choices=["", "M", "F", "O"], required=False)
    city = serializers.CharField(required=False, allow_blank=True, max_length=80)

    def to_representation(self, user):
        profile = getattr(user, "doctor", None) or getattr(user, "patient_profile", None)
        return {"id": user.id, "username": user.username, "email": user.email,
                "full_name": user.get_full_name(), "role": "doctor" if hasattr(user, "doctor") else "patient",
                "phone": profile.phone if profile else "", "gender": profile.gender if profile else "",
                "city": profile.city if profile else ""}

    def update(self, user, data):
        profile = getattr(user, "doctor", None) or getattr(user, "patient_profile", None)
        if profile is None:
            raise serializers.ValidationError("A patient or doctor profile is required.")
        if "full_name" in data:
            user.first_name, user.last_name = split_name(data["full_name"])
        if "email" in data:
            user.email = data["email"]
        user.save()
        for f in ("phone", "gender", "city"):
            if f in data:
                setattr(profile, f, data[f])
        profile.save()
        return user


def rating_of(obj):
    if hasattr(obj, "rating_avg"):
        avg, count = obj.rating_avg, obj.rating_count
    else:
        avg = Review.objects.filter(appointment__doctor=obj).aggregate(a=Avg("rating"))["a"]
        count = Review.objects.filter(appointment__doctor=obj).count()
    return (round(avg, 1) if avg else None), count


class DoctorSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="name", read_only=True)
    rating_avg = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()

    class Meta:
        model = DoctorProfile
        fields = ["id", "full_name", "specialization", "qualification", "experience_years", "fee", "bio",
                  "city", "clinic_address", "slot_minutes", "rating_avg", "rating_count"]

    def get_rating_avg(self, obj): return rating_of(obj)[0]
    def get_rating_count(self, obj): return rating_of(obj)[1]


class AvailabilitySerializer(serializers.ModelSerializer):
    start_time = serializers.TimeField(**HM)
    end_time = serializers.TimeField(**HM)

    class Meta:
        model = Availability
        fields = ["id", "weekday", "start_time", "end_time"]

    def validate(self, d):
        if d["end_time"] <= d["start_time"]:
            raise serializers.ValidationError("End time must be after start time.")
        doctor = self.context["request"].user.doctor
        clash = doctor.availability.filter(weekday=d["weekday"], start_time__lt=d["end_time"], end_time__gt=d["start_time"])
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("This overlaps another time range on the same day.")
        return d


class TimeOffSerializer(serializers.ModelSerializer):
    booked_count = serializers.SerializerMethodField()

    class Meta:
        model = TimeOff
        fields = ["id", "date", "reason", "booked_count"]

    def validate_date(self, value):
        if value < now_local().date():
            raise serializers.ValidationError("Choose today or a future date.")
        return value

    def get_booked_count(self, obj):
        return obj.doctor.appointments.filter(date=obj.date, status="booked").count()


class DoctorDetailSerializer(DoctorSerializer):
    availability = AvailabilitySerializer(many=True, read_only=True)
    reviews = serializers.SerializerMethodField()

    class Meta(DoctorSerializer.Meta):
        fields = DoctorSerializer.Meta.fields + ["availability", "reviews"]

    def get_reviews(self, obj):
        qs = Review.objects.filter(appointment__doctor=obj).select_related("appointment__patient")[:5]
        return [{"patient": r.appointment.patient.first_name or r.appointment.patient.username,
                 "rating": r.rating, "comment": r.comment, "created_at": r.created_at} for r in qs]


class BookingSerializer(serializers.Serializer):
    doctor = serializers.IntegerField()
    date = serializers.DateField()
    start_time = serializers.TimeField(input_formats=HM["input_formats"])
    reason = serializers.CharField(min_length=3, max_length=300,
                                   error_messages={"blank": "Please tell the doctor briefly why you are visiting."})


class AppointmentSerializer(serializers.ModelSerializer):
    doctor_name = serializers.CharField(source="doctor.name", read_only=True)
    specialization = serializers.CharField(source="doctor.specialization", read_only=True)
    clinic_address = serializers.CharField(source="doctor.clinic_address", read_only=True)
    start_time = serializers.TimeField(**HM, read_only=True)
    end_time = serializers.TimeField(**HM, read_only=True)
    patient_name = serializers.SerializerMethodField()
    patient_phone = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()
    can_complete = serializers.SerializerMethodField()
    can_review = serializers.SerializerMethodField()
    review = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = ["id", "doctor", "doctor_name", "specialization", "clinic_address", "patient_name",
                  "patient_phone", "date", "start_time", "end_time", "reason", "status", "notes", "fee",
                  "cancelled_by", "can_cancel", "can_complete", "can_review", "review", "created_at"]
        read_only_fields = fields

    def _is_doctor(self, obj):
        return self.context["request"].user.id == obj.doctor.user_id

    def get_patient_name(self, o): return o.patient.get_full_name() or o.patient.username
    def get_patient_phone(self, o): return o.patient.patient_profile.phone if self._is_doctor(o) and hasattr(o.patient, "patient_profile") else ""

    def get_can_cancel(self, o):
        if o.status != "booked":
            return False
        if self._is_doctor(o):
            return True
        return start_dt(o) - now_local() >= timedelta(hours=settings.PATIENT_CANCEL_MIN_HOURS)

    def get_can_complete(self, o):
        return self._is_doctor(o) and o.status == "booked" and start_dt(o) <= now_local()

    def get_can_review(self, o):
        return (not self._is_doctor(o)) and o.status == "completed" and not hasattr(o, "review")

    def get_review(self, o):
        return {"rating": o.review.rating, "comment": o.review.comment} if hasattr(o, "review") else None
