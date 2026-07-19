import os
from datetime import datetime
from zoneinfo import ZoneInfo

import requests
from dotenv import load_dotenv
from supabase import create_client

from quote_bank import choose_quote

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


def should_send_now(timezone: str, preferred_hour: int) -> bool:
    now = datetime.now(ZoneInfo(timezone))
    return now.hour == preferred_hour


def send_expo_push(token: str, title: str, body: str):
    payload = {
        "to": token,
        "sound": "default",
        "title": title,
        "body": body,
        "data": {
            "type": "daily_eye_quote",
        },
    }

    res = requests.post(EXPO_PUSH_URL, json=payload, timeout=20)
    res.raise_for_status()
    return res.json()


def main():
    rows = (
        supabase.table("push_subscriptions")
        .select("*")
        .eq("active", True)
        .execute()
        .data
    )

    sent = 0

    for row in rows:
        timezone = row.get("timezone") or "Asia/Seoul"
        preferred_hour = row.get("preferred_hour") or 8
        token = row["expo_push_token"]
        theme = row.get("quote_theme") or "general"

        if not should_send_now(timezone, preferred_hour):
            continue

        quote = choose_quote(theme)

        send_expo_push(
            token=token,
            title="Today's Eye Health Quote",
            body=quote["text"],
        )

        supabase.table("quote_logs").insert(
            {
                "expo_push_token": token,
                "quote_text": quote["text"],
                "quote_theme": quote["theme"],
            }
        ).execute()

        sent += 1

    print(f"Sent {sent} quotes.")


if __name__ == "__main__":
    main()