import random

QUOTES = [
    {
        "theme": "screen_breaks",
        "text": "Your eyes work hard all day. Give them 20 seconds of distance.",
    },
    {
        "theme": "screen_breaks",
        "text": "Small breaks protect big focus. Try the 20-20-20 rule today.",
    },
    {
        "theme": "screening",
        "text": "Glaucoma often whispers, not shouts. Regular eye exams help you hear it early.",
    },
    {
        "theme": "screening",
        "text": "A single eye pressure number is a snapshot. A full eye exam tells the story.",
    },
    {
        "theme": "daily_habits",
        "text": "Clear vision tomorrow starts with small habits today.",
    },
    {
        "theme": "daily_habits",
        "text": "Your eyes are part of your whole body. Sleep, movement, and hydration matter.",
    },
    {
        "theme": "general",
        "text": "Eye care is not one big action. It is a quiet routine repeated daily.",
    },
]


def choose_quote(theme: str = "general") -> dict:
    candidates = [q for q in QUOTES if q["theme"] == theme]
    if not candidates:
        candidates = QUOTES
    return random.choice(candidates)


def theme_from_risk(risk: dict) -> str:
    by_category = risk.get("by_category", {})

    if by_category.get("screening", 0) >= 2:
        return "screening"
    if by_category.get("lifestyle", 0) >= 2:
        return "screen_breaks"
    return "daily_habits"