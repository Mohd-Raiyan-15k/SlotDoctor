from django.conf import settings
from django.contrib.auth.models import User as AuthUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

User = settings.AUTH_USER_MODEL


class PatientProfile(models.Model):
    """Patient-specific details stored separately from doctor profiles."""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="patient_profile")
    phone = models.CharField(max_length=20, blank=True)
    gender = models.CharField(max_length=1, blank=True, choices=[("M", "Male"), ("F", "Female"), ("O", "Other")])
    city = models.CharField(max_length=80, blank=True)

    class Meta:
        verbose_name = "Patient profile"
        verbose_name_plural = "Patient profiles"

    def __str__(self):
        return self.user.get_full_name() or self.user.username


class DoctorProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="doctor")
    phone = models.CharField(max_length=20, blank=True)
    gender = models.CharField(max_length=1, blank=True, choices=[("M", "Male"), ("F", "Female"), ("O", "Other")])
    specialization = models.CharField(max_length=100, blank=True)
    qualification = models.CharField(max_length=160, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=0)
    fee = models.PositiveIntegerField(default=500, help_text="Consultation fee in INR")
    bio = models.TextField(blank=True)
    city = models.CharField(max_length=80, blank=True)
    clinic_address = models.CharField(max_length=255, blank=True)
    slot_minutes = models.PositiveSmallIntegerField(
        default=30, choices=[(15, "15"), (20, "20"), (30, "30"), (45, "45"), (60, "60")])
    is_verified = models.BooleanField(default=True, help_text="Untick to hide this doctor from patients")
    is_active = models.BooleanField(default=True)

    @property
    def name(self):
        return self.user.get_full_name() or self.user.username

    def __str__(self):
        return f"Dr. {self.name}"


class DoctorUser(AuthUser):
    class Meta:
        proxy = True
        verbose_name = "Doctor user"
        verbose_name_plural = "Doctor users"


class PatientUser(AuthUser):
    class Meta:
        proxy = True
        verbose_name = "Patient user"
        verbose_name_plural = "Patient users"


class Availability(models.Model):
    """Weekly recurring working hours (weekday 0=Monday ... 6=Sunday)."""
    doctor = models.ForeignKey(DoctorProfile, on_delete=models.CASCADE, related_name="availability")
    weekday = models.PositiveSmallIntegerField(validators=[MaxValueValidator(6)])
    start_time = models.TimeField()
    end_time = models.TimeField()

    class Meta:
        ordering = ["weekday", "start_time"]
        verbose_name_plural = "availability"


class TimeOff(models.Model):
    doctor = models.ForeignKey(DoctorProfile, on_delete=models.CASCADE, related_name="time_off")
    date = models.DateField()
    reason = models.CharField(max_length=120, blank=True)

    class Meta:
        ordering = ["date"]
        unique_together = ("doctor", "date")


ACTIVE_STATUSES = ("booked", "completed")


class Appointment(models.Model):
    class Status(models.TextChoices):
        BOOKED = "booked", "Booked"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    doctor = models.ForeignKey(DoctorProfile, on_delete=models.CASCADE, related_name="appointments")
    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="appointments")
    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    reason = models.CharField(max_length=300)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.BOOKED)
    notes = models.TextField(blank=True, help_text="Doctor's notes after the visit")
    fee = models.PositiveIntegerField(default=0)
    cancelled_by = models.CharField(max_length=10, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    # Double-booking guard: unique while the slot is occupied, NULL once cancelled.
    # (A NULL-able unique column works on MySQL, where partial unique indexes do not exist.)
    slot_key = models.CharField(max_length=60, unique=True, null=True, blank=True, editable=False)

    class Meta:
        ordering = ["date", "start_time"]

    def save(self, *args, **kwargs):
        occupied = self.status in ACTIVE_STATUSES
        self.slot_key = f"{self.doctor_id}|{self.date}|{self.start_time:%H:%M}" if occupied else None
        super().save(*args, **kwargs)


class Review(models.Model):
    appointment = models.OneToOneField(Appointment, on_delete=models.CASCADE, related_name="review")
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
