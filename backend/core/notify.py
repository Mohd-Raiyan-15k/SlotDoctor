from django.conf import settings
from django.core.mail import send_mail


def notify(subject, message, recipients):
    to = [r for r in recipients if r]
    if to:
        send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, to, fail_silently=True)
