import requests
from django.conf import settings
from rest_framework.exceptions import APIException


class AIUnavailable(APIException):
    status_code = 503
    default_detail = "The symptom helper is unavailable right now."


def call_ai(path, payload):
    try:
        r = requests.post(f"{settings.AI_SERVICE_URL}{path}", json=payload,
                          headers={"X-Service-Key": settings.AI_SERVICE_KEY}, timeout=60)
        r.raise_for_status()
        return r.json()
    except requests.RequestException as exc:
        raise AIUnavailable(f"Symptom helper error: {exc}")
