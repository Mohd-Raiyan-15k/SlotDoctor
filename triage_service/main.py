"""Symptom helper: suggests WHICH TYPE of doctor to see. It does not diagnose.
Uses Claude when ANTHROPIC_API_KEY is set; otherwise a keyword rule engine."""
import json
import os
import re

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel

SERVICE_KEY = os.getenv("AI_SERVICE_KEY", "dev-service-key")
MODEL = os.getenv("AI_MODEL", "claude-sonnet-5-5")
client = None
if os.getenv("ANTHROPIC_API_KEY"):
    import anthropic
    client = anthropic.Anthropic()

DISCLAIMER = ("This is not a medical diagnosis. It only suggests which kind of doctor to book. "
              "If you feel very unwell, call your local emergency number (112 in India).")

RULES = {
    "Cardiologist": ["chest pain", "palpitation", "heart", "blood pressure", "bp ", "breathless"],
    "Dermatologist": ["rash", "acne", "skin", "itch", "hair fall", "hair loss", "eczema", "pimple", "dandruff"],
    "Pediatrician": ["my child", "baby", "infant", "toddler", "my son", "my daughter", "kid"],
    "Orthopedic": ["knee", "back pain", "joint", "bone", "fracture", "shoulder", "sprain", "neck pain", "ankle"],
    "Dentist": ["tooth", "teeth", "gum", "dental", "cavity", "jaw"],
    "ENT": ["ear", "throat", "nose", "sinus", "tonsil", "hearing"],
    "Neurologist": ["migraine", "numbness", "dizz", "memory", "tingling", "headache"],
    "Gynecologist": ["period", "pregnan", "pcos", "menstrual"],
    "Psychiatrist": ["anxiety", "depress", "panic", "mood", "can't sleep", "insomnia", "stress"],
    "General Physician": ["fever", "cold", "cough", "fatigue", "vomit", "stomach", "diarrhea", "body ache", "weakness", "flu"],
}
EMERGENCY = ["chest pain", "can't breathe", "cannot breathe", "difficulty breathing", "severe bleeding",
             "unconscious", "stroke", "suicid", "overdose", "seizure", "faint"]


def require_key(x_service_key: str = Header(default="")):
    if x_service_key != SERVICE_KEY:
        raise HTTPException(401, "Invalid service key")


app = FastAPI(title="ClinicCare Symptom Helper", dependencies=[Depends(require_key)])


class SuggestIn(BaseModel):
    text: str
    specializations: list[str] = []


@app.get("/health")
def health():
    return {"ok": True, "llm_enabled": client is not None}


def rule_based(text: str, allowed: dict[str, str]) -> list[dict]:
    low = text.lower()
    scored = []
    for spec, words in RULES.items():
        hits = [w.strip() for w in words if w in low]
        if hits and spec.lower() in allowed:
            scored.append((len(hits), allowed[spec.lower()], f"Matches: {', '.join(hits[:3])}"))
    scored.sort(key=lambda x: -x[0])
    out = [{"name": n, "reason": r} for _, n, r in scored[:3]]
    if not out and "general physician" in allowed:
        out = [{"name": allowed["general physician"], "reason": "A good first stop when you are not sure."}]
    return out


@app.post("/suggest")
def suggest(body: SuggestIn):
    allowed = {s.lower(): s for s in body.specializations}
    emergency = any(w in body.text.lower() for w in EMERGENCY)
    if client and allowed:
        try:
            msg = client.messages.create(
                model=MODEL, max_tokens=400,
                system=("You help patients choose which type of doctor to book. Do NOT diagnose. "
                        f"Choose only from this list: {list(allowed.values())}. Reply with ONLY JSON: "
                        '{"suggestions":[{"name":"<from list>","reason":"<one short sentence>"}]} with 1-3 items.'),
                messages=[{"role": "user", "content": body.text}])
            text = "".join(b.text for b in msg.content if b.type == "text")
            items = json.loads(re.search(r"\{.*\}", text, re.S).group(0))["suggestions"]
            clean = [{"name": allowed[i["name"].lower()], "reason": str(i.get("reason", ""))[:200]}
                     for i in items if str(i.get("name", "")).lower() in allowed][:3]
            if clean:
                return {"suggestions": clean, "emergency": emergency, "disclaimer": DISCLAIMER, "source": "llm"}
        except Exception:
            pass
    return {"suggestions": rule_based(body.text, allowed), "emergency": emergency,
            "disclaimer": DISCLAIMER, "source": "rules"}
