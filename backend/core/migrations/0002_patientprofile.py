from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def split_profiles(apps, schema_editor):
    Profile = apps.get_model("core", "Profile")
    PatientProfile = apps.get_model("core", "PatientProfile")
    DoctorProfile = apps.get_model("core", "DoctorProfile")
    for profile in Profile.objects.all().iterator():
        if profile.role == "patient":
            PatientProfile.objects.get_or_create(
                user_id=profile.user_id,
                defaults={"phone": profile.phone, "gender": profile.gender, "city": profile.city},
            )
        else:
            doctor, created = DoctorProfile.objects.get_or_create(
                user_id=profile.user_id,
                defaults={"phone": profile.phone, "gender": profile.gender, "city": profile.city},
            )
            if not created:
                doctor.phone = profile.phone
                doctor.gender = profile.gender
                if profile.city:
                    doctor.city = profile.city
                doctor.save(update_fields=["phone", "gender", "city"])


def restore_profiles(apps, schema_editor):
    Profile = apps.get_model("core", "Profile")
    PatientProfile = apps.get_model("core", "PatientProfile")
    DoctorProfile = apps.get_model("core", "DoctorProfile")
    for patient in PatientProfile.objects.all().iterator():
        Profile.objects.update_or_create(
            user_id=patient.user_id,
            defaults={"role": "patient", "phone": patient.phone, "gender": patient.gender, "city": patient.city},
        )
    for doctor in DoctorProfile.objects.all().iterator():
        Profile.objects.update_or_create(
            user_id=doctor.user_id,
            defaults={"role": "doctor", "phone": doctor.phone, "gender": doctor.gender, "city": doctor.city},
        )


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="PatientProfile",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("phone", models.CharField(blank=True, max_length=20)),
                ("gender", models.CharField(blank=True, choices=[("M", "Male"), ("F", "Female"), ("O", "Other")], max_length=1)),
                ("city", models.CharField(blank=True, max_length=80)),
                ("user", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="patient_profile", to=settings.AUTH_USER_MODEL)),
            ],
            options={"verbose_name": "Patient profile", "verbose_name_plural": "Patient profiles"},
        ),
        migrations.AddField(
            model_name="doctorprofile",
            name="phone",
            field=models.CharField(blank=True, max_length=20),
        ),
        migrations.AddField(
            model_name="doctorprofile",
            name="gender",
            field=models.CharField(blank=True, choices=[("M", "Male"), ("F", "Female"), ("O", "Other")], max_length=1),
        ),
        migrations.RunPython(split_profiles, restore_profiles),
        migrations.DeleteModel(name="Profile"),
    ]
