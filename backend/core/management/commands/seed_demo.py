from datetime import time, timedelta

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from core.models import Appointment, Availability, DoctorProfile, PatientProfile, Review
from core.scheduling import now_local

DOCTORS = [
    ("dr.sharma", "Anita Sharma", "General Physician", "MBBS, MD (Medicine)", 12, 500, "Delhi", "21 Green Park, New Delhi",
     "Family doctor focused on fever, infections, diabetes and blood pressure care."),
    ("dr.mehta", "Rohan Mehta", "Cardiologist", "MBBS, DM (Cardiology)", 15, 1200, "Mumbai", "14 Marine Lines, Mumbai",
     "Heart specialist with experience in preventive cardiology and heart failure care."),
    ("dr.iyer", "Kavya Iyer", "Dermatologist", "MBBS, MD (Dermatology)", 8, 800, "Bengaluru", "5 Indiranagar, Bengaluru",
     "Treats acne, eczema, hair loss and common skin conditions."),
    ("dr.khan", "Imran Khan", "Pediatrician", "MBBS, DCH", 10, 600, "Delhi", "9 Saket, New Delhi",
     "Child health, vaccinations, growth and development checkups."),
    ("dr.patel", "Neha Patel", "Orthopedic", "MBBS, MS (Orthopaedics)", 11, 900, "Ahmedabad", "32 CG Road, Ahmedabad",
     "Joint pain, sports injuries, fractures and back and neck pain."),
    ("dr.roy", "Arjun Roy", "Dentist", "BDS, MDS", 7, 400, "Kolkata", "18 Park Street, Kolkata",
     "General dentistry, root canals, cleaning and smile correction."),
]


class Command(BaseCommand):
    help = "Create demo admin, doctors, a patient and sample appointments."

    def handle(self, *args, **opts):
        admin, _ = User.objects.get_or_create(username="admin", defaults={"email": "admin@example.com", "is_staff": True, "is_superuser": True})
        admin.is_staff = admin.is_superuser = True
        admin.set_password("admin12345"); admin.save()

        for uname, name, spec, qual, exp, fee, city, addr, bio in DOCTORS:
            first, last = name.split(" ", 1)
            u, _ = User.objects.get_or_create(username=uname, defaults={"email": f"{uname}@example.com", "first_name": first, "last_name": last})
            u.set_password("demo12345"); u.save()
            d, _ = DoctorProfile.objects.update_or_create(user=u, defaults={
                "specialization": spec, "qualification": qual, "experience_years": exp, "fee": fee,
                "city": city, "clinic_address": addr, "bio": bio, "slot_minutes": 30})
            if not d.availability.exists():
                for wd in range(6):  # Mon-Sat
                    Availability.objects.create(doctor=d, weekday=wd, start_time=time(10, 0), end_time=time(13, 0))
                    if wd < 5:
                        Availability.objects.create(doctor=d, weekday=wd, start_time=time(16, 0), end_time=time(19, 0))

        p, _ = User.objects.get_or_create(username="patient", defaults={"email": "patient@example.com", "first_name": "Rahul", "last_name": "Verma"})
        p.set_password("demo12345"); p.save()
        PatientProfile.objects.update_or_create(user=p, defaults={"phone": "9999900000", "city": "Delhi"})

        if not Appointment.objects.exists():
            d = DoctorProfile.objects.get(user__username="dr.sharma")
            today = now_local().date()
            done = Appointment.objects.create(doctor=d, patient=p, date=today - timedelta(days=3), start_time=time(10, 0),
                                              end_time=time(10, 30), reason="Fever and body ache", status="completed",
                                              notes="Viral fever. Rest, fluids and paracetamol if needed.", fee=d.fee)
            Review.objects.create(appointment=done, rating=5, comment="Listened carefully and explained everything clearly.")
            day = today + timedelta(days=2)
            while day.weekday() == 6:
                day += timedelta(days=1)
            Appointment.objects.create(doctor=d, patient=p, date=day, start_time=time(11, 0), end_time=time(11, 30),
                                       reason="Follow-up checkup", fee=d.fee)
        self.stdout.write(self.style.SUCCESS(
            "Demo ready. patient / demo12345, dr.sharma / demo12345 (doctor), admin / admin12345 (/admin)"))
