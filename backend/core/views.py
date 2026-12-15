from datetime import date as date_cls

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Avg, Count, F, Q, Sum
from django.db.models.functions import Lower
from django.shortcuts import get_object_or_404
from rest_framework import generics, mixins, viewsets
from rest_framework.authentication import BaseAuthentication
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .ai import call_ai
from .models import Appointment, Availability, DoctorProfile, Review, TimeOff
from .notify import notify
from .scheduling import get_slots, now_local, start_dt, upcoming_q, validate_slot
from .serializers import (AppointmentSerializer, AvailabilitySerializer, BookingSerializer,
                          DoctorDetailSerializer, DoctorSerializer, MeSerializer,
                          DoctorTokenObtainPairSerializer, RegisterSerializer, TimeOffSerializer)


class Conflict(APIException):
    status_code = 409
    default_detail = "That slot was just booked by someone else. Please pick another."


class IsDoctor(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and hasattr(u, "doctor"))


def listed_doctors():
    return (DoctorProfile.objects.filter(is_verified=True, is_active=True).exclude(specialization="")
            .select_related("user").prefetch_related("availability")
            .annotate(rating_avg=Avg("appointments__review__rating"),
                      rating_count=Count("appointments__review")))


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class DoctorLoginView(TokenObtainPairView):
    serializer_class = DoctorTokenObtainPairSerializer


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = MeSerializer

    def get_object(self):
        return self.request.user


# ---------------- doctors (public) ----------------
class DoctorViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_serializer_class(self):
        return DoctorDetailSerializer if self.action == "retrieve" else DoctorSerializer

    def get_queryset(self):
        qs = listed_doctors()
        if self.action != "list":
            return qs
        p = self.request.query_params
        if p.get("q", "").strip():
            q = p["q"].strip().lower()
            qs = qs.alias(
                search_first_name=Lower("user__first_name"),
                search_last_name=Lower("user__last_name"),
                search_username=Lower("user__username"),
                search_specialization=Lower("specialization"),
                search_city=Lower("city"),
                search_clinic_address=Lower("clinic_address"),
            ).filter(
                Q(search_first_name__contains=q) | Q(search_last_name__contains=q)
                | Q(search_username__contains=q) | Q(search_specialization__contains=q)
                | Q(search_city__contains=q) | Q(search_clinic_address__contains=q)
            )
        if p.get("specialization"):
            qs = qs.filter(specialization__iexact=p["specialization"])
        if p.get("city"):
            qs = qs.filter(city__icontains=p["city"])
        order = {"fee": ["fee"], "-fee": ["-fee"], "experience": ["-experience_years"]}.get(
            p.get("ordering"), [F("rating_avg").desc(nulls_last=True), "-experience_years"])
        return qs.order_by(*order, "id")

    @action(detail=False)
    def specializations(self, request):
        rows = (listed_doctors().values("specialization").annotate(n=Count("id", distinct=True))
                .order_by("specialization"))
        return Response([{"name": r["specialization"], "count": r["n"]} for r in rows])

    @action(detail=True)
    def slots(self, request, pk=None):
        doctor = self.get_object()
        try:
            day = date_cls.fromisoformat(request.query_params.get("date", ""))
        except ValueError:
            raise ValidationError({"date": "Use the format YYYY-MM-DD."})
        today = now_local().date()
        if day < today or (day - today).days > settings.BOOKING_WINDOW_DAYS:
            raise ValidationError({"date": f"Choose a date within the next {settings.BOOKING_WINDOW_DAYS} days."})
        slots = [{k: s[k] for k in ("start", "end", "available")} for s in get_slots(doctor, day)]
        return Response({"date": day.isoformat(), "slot_minutes": doctor.slot_minutes, "slots": slots})


# ---------------- doctor's own area ----------------
class DoctorSelfView(generics.RetrieveUpdateAPIView):
    serializer_class = DoctorSerializer
    permission_classes = [IsDoctor]

    def get_object(self):
        return self.request.user.doctor


class AvailabilityViewSet(viewsets.ModelViewSet):
    serializer_class = AvailabilitySerializer
    permission_classes = [IsDoctor]
    pagination_class = None

    def get_queryset(self):
        return self.request.user.doctor.availability.all()

    def perform_create(self, serializer):
        serializer.save(doctor=self.request.user.doctor)


class TimeOffViewSet(viewsets.ModelViewSet):
    serializer_class = TimeOffSerializer
    permission_classes = [IsDoctor]
    pagination_class = None

    def get_queryset(self):
        return self.request.user.doctor.time_off.filter(date__gte=now_local().date())

    def perform_create(self, serializer):
        try:
            serializer.save(doctor=self.request.user.doctor)
        except IntegrityError:
            raise ValidationError({"date": "You already marked this day off."})


class DoctorDashboardView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request):
        d = request.user.doctor
        apps = d.appointments
        today = now_local().date()
        return Response({
            "today": apps.filter(date=today).exclude(status="cancelled").count(),
            "upcoming": apps.filter(upcoming_q()).count(),
            "completed": apps.filter(status="completed").count(),
            "patients": apps.filter(status__in=["booked", "completed"]).values("patient").distinct().count(),
            "earnings": apps.filter(status="completed").aggregate(s=Sum("fee"))["s"] or 0,
            "profile_complete": bool(d.specialization),
            "has_availability": d.availability.exists(),
        })


# ---------------- appointments ----------------
class AppointmentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = AppointmentSerializer
    pagination_class = None
    throttle_scope = None

    def get_throttles(self):
        if self.action in ("create", "reschedule"):
            self.throttle_scope = "book"
            return [ScopedRateThrottle()]
        return []

    def get_queryset(self):
        u = self.request.user
        qs = Appointment.objects.select_related("doctor__user", "patient", "review")
        qs = qs.filter(doctor__user=u) if hasattr(u, "doctor") else qs.filter(patient=u)
        when = self.request.query_params.get("when")
        if self.action != "list" or not when:
            return qs
        if when == "upcoming":
            return qs.filter(upcoming_q()).order_by("date", "start_time")
        if when == "today":
            return qs.filter(date=now_local().date()).exclude(status="cancelled").order_by("start_time")
        if when == "past":
            return qs.exclude(upcoming_q()).exclude(status="cancelled").order_by("-date", "-start_time")
        if when == "cancelled":
            return qs.filter(status="cancelled").order_by("-date", "-start_time")
        return qs

    def _patient_only(self):
        if not hasattr(self.request.user, "patient_profile"):
            raise PermissionDenied("Only patient accounts can book appointments.")

    def create(self, request):
        self._patient_only()
        s = BookingSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        doctor = get_object_or_404(listed_doctors(), pk=d["doctor"])
        start, end = validate_slot(doctor, d["date"], d["start_time"])
        if Appointment.objects.filter(patient=request.user, date=d["date"], start_time=start, status="booked").exists():
            raise ValidationError({"start_time": "You already have an appointment at this time."})
        try:
            with transaction.atomic():
                appt = Appointment.objects.create(doctor=doctor, patient=request.user, date=d["date"],
                                                  start_time=start, end_time=end, reason=d["reason"], fee=doctor.fee)
        except IntegrityError:
            raise Conflict()
        when = f"{appt.date:%A, %d %b %Y} at {appt.start_time:%I:%M %p}"
        notify("Appointment confirmed", f"Hi {request.user.first_name or request.user.username}, your appointment "
               f"with Dr. {doctor.name} is confirmed for {when}.\nAddress: {doctor.clinic_address}", [request.user.email])
        notify("New appointment booked", f"{request.user.get_full_name() or request.user.username} booked {when}.\n"
               f"Reason: {appt.reason}", [doctor.user.email])
        return Response(self.get_serializer(appt).data, status=201)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        appt = self.get_object()
        if appt.status != "booked":
            raise ValidationError("Only booked appointments can be cancelled.")
        by_doctor = appt.doctor.user_id == request.user.id
        if not by_doctor and not self.get_serializer(appt).data["can_cancel"]:
            raise ValidationError(f"Appointments can be cancelled up to {settings.PATIENT_CANCEL_MIN_HOURS} hours before the start time.")
        appt.status, appt.cancelled_by = "cancelled", "doctor" if by_doctor else "patient"
        appt.save()
        who = f"Dr. {appt.doctor.name}" if by_doctor else (appt.patient.get_full_name() or appt.patient.username)
        notify("Appointment cancelled", f"The appointment on {appt.date:%d %b %Y} at {appt.start_time:%I:%M %p} "
               f"was cancelled by {who}.", [appt.patient.email, appt.doctor.user.email])
        return Response(self.get_serializer(appt).data)

    @action(detail=True, methods=["post"])
    def reschedule(self, request, pk=None):
        self._patient_only()
        appt = self.get_object()
        if appt.status != "booked":
            raise ValidationError("Only booked appointments can be rescheduled.")
        if not self.get_serializer(appt).data["can_cancel"]:
            raise ValidationError(f"Appointments can be changed up to {settings.PATIENT_CANCEL_MIN_HOURS} hours before the start time.")
        s = BookingSerializer(data={**request.data, "doctor": appt.doctor_id, "reason": appt.reason})
        s.is_valid(raise_exception=True)
        start, end = validate_slot(appt.doctor, s.validated_data["date"], s.validated_data["start_time"])
        try:
            with transaction.atomic():
                appt.date, appt.start_time, appt.end_time = s.validated_data["date"], start, end
                appt.save()
        except IntegrityError:
            raise Conflict()
        notify("Appointment rescheduled", f"Your appointment is now on {appt.date:%A, %d %b %Y} at {appt.start_time:%I:%M %p}.",
               [appt.patient.email, appt.doctor.user.email])
        return Response(self.get_serializer(appt).data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        appt = self.get_object()
        if appt.doctor.user_id != request.user.id:
            raise PermissionDenied("Only the doctor can complete an appointment.")
        if appt.status != "booked":
            raise ValidationError("Only booked appointments can be completed.")
        if start_dt(appt) > now_local():
            raise ValidationError("You can complete an appointment only after it has started.")
        appt.status, appt.notes = "completed", (request.data.get("notes") or "")[:2000]
        appt.save()
        return Response(self.get_serializer(appt).data)

    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        self._patient_only()
        appt = self.get_object()
        if appt.status != "completed":
            raise ValidationError("You can review an appointment after the visit is completed.")
        if hasattr(appt, "review"):
            raise ValidationError("You have already reviewed this visit.")
        try:
            rating = int(request.data.get("rating"))
        except (TypeError, ValueError):
            rating = 0
        if not 1 <= rating <= 5:
            raise ValidationError({"rating": "Choose a rating from 1 to 5."})
        Review.objects.create(appointment=appt, rating=rating, comment=(request.data.get("comment") or "")[:500])
        return Response(self.get_serializer(self.get_queryset().get(pk=appt.pk)).data, status=201)


# ---------------- AI symptom helper ----------------
class TriageView(APIView):
    permission_classes = [AllowAny]
    authentication_classes: list[type[BaseAuthentication]] = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "triage"

    def post(self, request):
        text = (request.data.get("text") or "").strip()
        if not 3 <= len(text) <= 500:
            raise ValidationError({"text": "Describe your symptoms in 3 to 500 characters."})
        names = [r["specialization"] for r in listed_doctors().values("specialization").distinct()]
        return Response(call_ai("/suggest", {"text": text, "specializations": names}))
