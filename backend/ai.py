from datetime import date
from dotenv import load_dotenv
from google import genai
from pydantic import BaseModel

load_dotenv()
MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"]  # second is the backup

class Action(BaseModel):
    description: str
    owner: str | None
    due_date: str | None

class Extraction(BaseModel):
    summary: str
    company: str | None
    job_title: str | None
    points: list[str]
    applied_date: str | None
    actions: list[Action]

def extract(notes: str) -> Extraction:
    client = genai.Client()
    prompt = (
        f"Today is {date.today():%A, %Y-%m-%d}. Write a short summary of these notes and list the actions. "
        "If the writer means themselves (I, me), set owner to 'Me'. "
        "In points, give short separate facts: role, level, location, requirements, interview stages, key dates. "
        "Set applied_date only if the writer says they have applied. "
        "Use YYYY-MM-DD for dates. Use null for anything not stated.\n\n" + notes
    )
    config = {"response_mime_type": "application/json", "response_schema": Extraction}
    for model in MODELS:
        try:
            response = client.models.generate_content(model=model, contents=prompt, config=config)
            return Extraction.model_validate_json(response.text)
        except Exception as error:
            print(model, "failed:", error)
            if model == MODELS[-1]:
                raise

if __name__ == "__main__":
    print(extract("BMW called. I must send my CV by 30 December.").model_dump_json(indent=2))
