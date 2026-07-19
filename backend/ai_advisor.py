import os
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()   

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

SYSTEM_PROMPT = """You are an eye health educator.
You are NOT a doctor.

Rules:
1. Do not diagnose.
2. Do not say the user has or does not have glaucoma.
3. Give 4-6 practical lifestyle suggestions.
4. Mention regular comprehensive eye exams.
5. Explain that glaucoma can be silent.
6. Explain that a single IOP reading can vary, so full eye exams matter.
7. Use friendly plain English.
8. Keep it concise.

Return Markdown with:
## Your Personalized Eye Health Sheet
### Top Priority
### Daily Habits to Try
### When to See an Eye Doctor
### Quick Facts
"""


def format_responses(responses: dict) -> str:
    lines = []
    for k, v in responses.items():
        if isinstance(v, list):
            v = ", ".join(v) if v else "None"
        lines.append(f"- {k}: {v}")
    return "\n".join(lines)


def generate_advice(responses: dict, risk: dict) -> str:
    user_msg = f"""Participant survey responses:
{format_responses(responses)}

Calculated risk:
- Score: {risk['score']}
- Level: {risk['level']}
- Triggered concerns: {', '.join(risk['triggered']) if risk['triggered'] else 'None'}
- Category breakdown: {risk['by_category']}

Generate a personalized educational eye health sheet."""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_msg},
        ],
        temperature=0.4,
        max_tokens=800,
    )
    return response.choices[0].message.content