from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from core.models import Appointment, DoctorProfile
from core.scheduling import now_local


def next_weekday(wd, min_days=3):
    d = now_local().date() + timedelta(days=min_days)
    while d.weekday() != wd:
        d += timedelta(days=1)
    return d


class ClinicTests(APITestCase):
    def signup(self, name, role="patient"):
        self.client.credentials()
        r = self.client.post("/api/auth/register/", {"username": name, "email": f"{name}@x.com", "password": "secret12",
                                                     "full_name": f"{name.title()} Test", "role": role})
        assert r.status_code == 201, r.data
        t = self.client.post("/api/auth/login/", {"username": name, "password": "secret12"}).data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t}")

    def create_doctor(self, name):
        user = User.objects.create_user(username=name, password="secret12", email=f"{name}@x.com")
        return DoctorProfile.objects.create(user=user)

    def setup_doctor(self, name="doc"):
        doctor = self.create_doctor(name)
        self.client.credentials()
        token = self.client.post("/api/auth/doctor-login/", {"username": name, "password": "secret12"}).data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.client.patch("/api/doctor/me/", {"specialization": "Cardiologist", "fee": 700, "city": "Delhi",
                                              "clinic_address": "1 Main Rd", "slot_minutes": 30}, format="json")
        self.client.post("/api/doctor/availability/", {"weekday": 0, "start_time": "10:00", "end_time": "12:00"}, format="json")
        return doctor

    def book(self, doctor, day, start="10:00", reason="Chest checkup"):
        return self.client.post("/api/appointments/", {"doctor": doctor.id, "date": str(day), "start_time": start,
                                                        "reason": reason}, format="json")

    def test_doctor_listed_only_when_profile_complete(self):
        self.create_doctor("blank")
        self.client.credentials()
        self.assertEqual(self.client.get("/api/doctors/").data["count"], 0)
        self.setup_doctor("doc")
        self.client.credentials()
        r = self.client.get("/api/doctors/?q=card").data
        self.assertEqual(r["count"], 1)
        self.assertEqual(self.client.get("/api/doctors/?specialization=dentist").data["count"], 0)

    def test_patient_cannot_use_doctor_login(self):
        self.signup("patient_only")
        response = self.client.post("/api/auth/doctor-login/", {"username": "patient_only", "password": "secret12"})
        self.assertEqual(response.status_code, 401)

    def test_slots_generation_and_booking_removes_slot(self):
        doc, monday = self.setup_doctor(), next_weekday(0)
        self.signup("pat")
        slots = self.client.get(f"/api/doctors/{doc.id}/slots/?date={monday}").data["slots"]
        self.assertEqual([s["start"] for s in slots], ["10:00", "10:30", "11:00", "11:30"])
        self.assertEqual(self.book(doc, monday).status_code, 201)
        slots = self.client.get(f"/api/doctors/{doc.id}/slots/?date={monday}").data["slots"]
        self.assertFalse(slots[0]["available"])
        self.assertEqual(self.client.get(f"/api/doctors/{doc.id}/slots/?date={next_weekday(1)}").data["slots"], [])

    def test_double_booking_blocked(self):
        doc, monday = self.setup_doctor(), next_weekday(0)
        self.signup("a"); self.assertEqual(self.book(doc, monday).status_code, 201)
        self.signup("b"); self.assertEqual(self.book(doc, monday).status_code, 400)
        # even if validation were bypassed, the database refuses a second active booking
        from django.db import IntegrityError, transaction
        a = Appointment.objects.first()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Appointment.objects.create(doctor=doc, patient=a.patient, date=a.date, start_time=a.start_time,
                                       end_time=a.end_time, reason="x")

    def test_rules_past_window_and_role(self):
        doc, monday = self.setup_doctor(), next_weekday(0)
        self.assertEqual(self.book(doc, monday).status_code, 403)  # doctors cannot book
        self.signup("pat")
        self.assertEqual(self.book(doc, now_local().date() - timedelta(days=7)).status_code, 400)
        self.assertEqual(self.book(doc, next_weekday(0, 60)).status_code, 400)
        self.assertEqual(self.book(doc, monday, "10:15").status_code, 400)
        self.assertEqual(self.book(doc, monday, reason="").status_code, 400)

    def test_cancel_frees_slot_and_reschedule(self):
        doc, monday = self.setup_doctor(), next_weekday(0)
        self.signup("pat")
        appt = self.book(doc, monday).data
        r = self.client.post(f"/api/appointments/{appt['id']}/reschedule/", {"date": str(monday), "start_time": "11:00"}, format="json")
        self.assertEqual((r.status_code, r.data["start_time"]), (200, "11:00"))
        self.assertTrue(self.client.get(f"/api/doctors/{doc.id}/slots/?date={monday}").data["slots"][0]["available"])
        self.assertEqual(self.client.post(f"/api/appointments/{appt['id']}/cancel/").data["status"], "cancelled")
        self.assertEqual(self.book(doc, monday, "11:00").status_code, 201)  # slot is reusable after cancel

    def test_privacy_between_users(self):
        doc, monday = self.setup_doctor(), next_weekday(0)
        self.signup("a"); appt = self.book(doc, monday).data
        self.signup("b")
        self.assertEqual(self.client.get("/api/appointments/").data, [])
        self.assertEqual(self.client.get(f"/api/appointments/{appt['id']}/").status_code, 404)
        self.assertEqual(self.client.post(f"/api/appointments/{appt['id']}/cancel/").status_code, 404)

    def test_complete_and_review_flow(self):
        doc, monday = self.setup_doctor(), next_weekday(0)
        self.signup("pat"); appt = self.book(doc, monday).data
        self.client.credentials()
        self.assertEqual(self.client.post(f"/api/appointments/{appt['id']}/review/", {"rating": 5}).status_code, 401)
        # make the visit start in the past so the doctor can complete it
        Appointment.objects.filter(pk=appt["id"]).update(date=now_local().date() - timedelta(days=1))
        self.client.post("/api/auth/login/", {"username": "doc", "password": "secret12"})
        t = self.client.post("/api/auth/login/", {"username": "doc", "password": "secret12"}).data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t}")
        r = self.client.post(f"/api/appointments/{appt['id']}/complete/", {"notes": "All good"}, format="json")
        self.assertEqual(r.data["status"], "completed")
        self.assertEqual(self.client.get("/api/doctor/dashboard/").data["earnings"], 700)
        t = self.client.post("/api/auth/login/", {"username": "pat", "password": "secret12"}).data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t}")
        self.assertEqual(self.client.post(f"/api/appointments/{appt['id']}/review/", {"rating": 9}, format="json").status_code, 400)
        self.assertEqual(self.client.post(f"/api/appointments/{appt['id']}/review/", {"rating": 4, "comment": "Great"}, format="json").status_code, 201)
        self.assertEqual(self.client.post(f"/api/appointments/{appt['id']}/review/", {"rating": 4}, format="json").status_code, 400)
        self.client.credentials()
        self.assertEqual(self.client.get(f"/api/doctors/{doc.id}/").data["rating_avg"], 4.0)

    def test_time_off_removes_slots(self):
        doc, monday = self.setup_doctor(), next_weekday(0)
        self.client.post("/api/doctor/time-off/", {"date": str(monday), "reason": "Leave"}, format="json")
        self.client.credentials()
        self.assertEqual(self.client.get(f"/api/doctors/{doc.id}/slots/?date={monday}").data["slots"], [])

    def test_availability_overlap_rejected(self):
        self.setup_doctor()
        r = self.client.post("/api/doctor/availability/", {"weekday": 0, "start_time": "11:00", "end_time": "13:00"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_triage_proxy(self):
        self.client.credentials()
        with patch("core.views.call_ai", return_value={"suggestions": [{"name": "Dentist"}], "emergency": False}) as m:
            r = self.client.post("/api/triage/", {"text": "tooth pain"}, format="json")
        self.assertEqual(r.data["suggestions"][0]["name"], "Dentist")
        self.assertEqual(self.client.post("/api/triage/", {"text": "x"}, format="json").status_code, 400)

    def test_duplicate_email_rejected(self):
        self.signup("a")
        r = self.client.post("/api/auth/register/", {"username": "b", "email": "a@x.com", "password": "secret12", "full_name": "B"})
        self.assertEqual(r.status_code, 400)
