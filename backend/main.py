import os
from typing import Any, Optional

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import create_client

from survey_config import SURVEY_QUESTIONS
from risk_engine import calculate_risk
from ai_advisor import generate_advice
from quote_bank import choose_quote, theme_from_risk

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

supabase = None
if SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
    supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

app = FastAPI(title="Eye Health App API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 배포 후에는 앱 도메인으로 제한 권장
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RiskRequest(BaseModel):
    responses: dict[str, Any]
    device_id: Optional[str] = None


class PushSubscribeRequest(BaseModel):
    expo_push_token: str
    timezone: str = "Asia/Seoul"
    preferred_hour: int = 8
    quote_theme: str = "general"


@app.get("/")
def root():
    return {"status": "ok", "message": "Eye Health App API"}


@app.get("/survey-questions")
def get_survey_questions():
    return {"questions": SURVEY_QUESTIONS}


@app.post("/calculate-risk")
def calculate_risk_endpoint(payload: RiskRequest):
    risk = calculate_risk(payload.responses)
    return {"risk": risk}


@app.post("/generate-result")
def generate_result(payload: RiskRequest):
    risk = calculate_risk(payload.responses)

    try:
        advice = generate_advice(payload.responses, risk)
    except Exception as e:
        advice = (
            "## Your Personalized Eye Health Sheet\n\n"
            "AI advice is temporarily unavailable.\n\n"
            "Please consider regular comprehensive eye exams, especially if you have symptoms "
            "or risk factors. This app is educational and does not diagnose medical conditions.\n\n"
            f"Error: {str(e)}"
        )

    quote_theme = theme_from_risk(risk)
    quote = choose_quote(quote_theme)

    if supabase:
        supabase.table("survey_responses").insert(
            {
                "responses": payload.responses,
                "risk": risk,
                "advice": advice,
                "device_id": payload.device_id,
            }
        ).execute()

    return {
        "risk": risk,
        "advice": advice,
        "daily_quote": quote,
        "recommended_quote_theme": quote_theme,
    }


@app.get("/daily-quote")
def daily_quote(theme: str = "general"):
    return {"quote": choose_quote(theme)}


@app.post("/subscribe-push")
def subscribe_push(payload: PushSubscribeRequest):
    if not supabase:
        return {
            "ok": False,
            "message": "Supabase is not configured on the backend.",
        }

    result = supabase.table("push_subscriptions").upsert(
        {
            "expo_push_token": payload.expo_push_token,
            "timezone": payload.timezone,
            "preferred_hour": payload.preferred_hour,
            "quote_theme": payload.quote_theme,
            "active": True,
        },
        on_conflict="expo_push_token",
    ).execute()

    return {"ok": True, "data": result.data}