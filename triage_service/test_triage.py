import os
os.environ["AI_SERVICE_KEY"] = "k"
os.environ.pop("ANTHROPIC_API_KEY", None)
from fastapi.testclient import TestClient
from main import app

c = TestClient(app)
H = {"X-Service-Key": "k"}
SPECS = ["General Physician", "Dentist", "Cardiologist", "Dermatologist"]


def test_requires_key():
    assert c.post("/suggest", json={"text": "x"}).status_code == 401


def test_routes_to_specialist_and_only_listed():
    r = c.post("/suggest", headers=H, json={"text": "I have tooth pain and swollen gums", "specializations": SPECS}).json()
    assert r["suggestions"][0]["name"] == "Dentist" and not r["emergency"]
    r = c.post("/suggest", headers=H, json={"text": "knee pain", "specializations": SPECS}).json()
    assert r["suggestions"][0]["name"] == "General Physician"  # Orthopedic not available, falls back


def test_emergency_flag():
    r = c.post("/suggest", headers=H, json={"text": "severe chest pain", "specializations": SPECS}).json()
    assert r["emergency"] and r["suggestions"][0]["name"] == "Cardiologist"
