"""Slot generation and booking rules (all times are in the clinic's local time zone)."""
from datetime import datetime, timedelta

from django.conf import settings
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import ACTIVE_STATUSES, Appointment, TimeOff


def now_local():
    return timezone.localtime()


def start_dt(appt):
    return timezone.make_aware(datetime.combine(appt.date, appt.start_time))


def upcoming_q():
    now = now_local()
    return Q(status="booked") & (Q(date__gt=now.date()) | Q(date=now.date(), end_time__gt=now.time()))


def get_slots(doctor, day):
    """All slots of a doctor on a date, each flagged available or not."""
    if TimeOff.objects.filter(doctor=doctor, date=day).exists():
        return []
    taken = set(Appointment.objects.filter(doctor=doctor, date=day, status__in=ACTIVE_STATUSES)
                .values_list("start_time", flat=True))
    now = now_local().replace(tzinfo=None)
    step = timedelta(minutes=doctor.slot_minutes)
    seen, out = set(), []
    for r in doctor.availability.filter(weekday=day.weekday()).order_by("start_time"):
        cur, end = datetime.combine(day, r.start_time), datetime.combine(day, r.end_time)
        while cur + step <= end:
            t = cur.time()
            if t not in seen:
                seen.add(t)
                out.append({"start_t": t, "end_t": (cur + step).time(), "start": f"{t:%H:%M}",
                            "end": f"{(cur + step).time():%H:%M}",
                            "available": t not in taken and cur > now})
            cur += step
    return sorted(out, key=lambda s: s["start"])


def validate_slot(doctor, day, start):
    """Return (start_time, end_time) if the slot can be booked, else raise a 400."""
    today = now_local().date()
    if day < today or day > today + timedelta(days=settings.BOOKING_WINDOW_DAYS):
        raise ValidationError({"date": f"Choose a date within the next {settings.BOOKING_WINDOW_DAYS} days."})
    for s in get_slots(doctor, day):
        if s["start"] == f"{start:%H:%M}":
            if not s["available"]:
                raise ValidationError({"start_time": "This slot is no longer available. Please pick another."})
            return s["start_t"], s["end_t"]
    raise ValidationError({"start_time": "That time is not part of the doctor's schedule."})
