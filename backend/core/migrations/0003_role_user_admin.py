from django.conf import settings
from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0002_patientprofile"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="DoctorUser",
            fields=[],
            options={"proxy": True, "verbose_name": "Doctor user", "verbose_name_plural": "Doctor users"},
            bases=("auth.user",),
        ),
        migrations.CreateModel(
            name="PatientUser",
            fields=[],
            options={"proxy": True, "verbose_name": "Patient user", "verbose_name_plural": "Patient users"},
            bases=("auth.user",),
        ),
    ]
