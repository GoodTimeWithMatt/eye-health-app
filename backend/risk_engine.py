from survey_config import SURVEY_QUESTIONS


def calculate_risk(responses: dict) -> dict:
    total = 0
    by_category = {}
    triggered = []

    for q in SURVEY_QUESTIONS:
        ans = responses.get(q["key"])
        if ans is None:
            continue

        if q["type"] == "radio":
            w = q["weights"].get(ans, 0)
            total += w
            by_category[q["category"]] = by_category.get(q["category"], 0) + w
            if w >= 2:
                triggered.append(f"{q['question']}: {ans}")

        elif q["type"] == "multiselect":
            for choice in ans:
                w = q["weights"].get(choice, 0)
                total += w
                by_category[q["category"]] = by_category.get(q["category"], 0) + w
                if w >= 2:
                    triggered.append(f"{q['question']}: {choice}")

    if total <= 3:
        level = "Low"
        emoji = "🟢"
    elif total <= 8:
        level = "Moderate"
        emoji = "🟡"
    else:
        level = "High"
        emoji = "🔴"

    return {
        "score": total,
        "level": level,
        "emoji": emoji,
        "by_category": by_category,
        "triggered": triggered,
    }