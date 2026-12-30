
import os
import json
import time

from dotenv import load_dotenv
from google import genai
from google.genai import types

from schemas import DeliverablesChecklist
from prompts.deliverables_prompt import DELIVERABLES_PROMPT


load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_MODEL")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from .env file")

if not model:
    raise ValueError("GEMINI_MODEL is missing from .env file")

client = genai.Client(api_key=api_key)


def generate_deliverables_checklist(
    client_request: str,
    project_brief
) -> DeliverablesChecklist:

    if not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    if hasattr(project_brief, "model_dump"):
        brief_data = project_brief.model_dump()
    else:
        brief_data = project_brief

    brief_json = json.dumps(
        brief_data,
        indent=2,
        ensure_ascii=False
    )

    prompt = DELIVERABLES_PROMPT.format(
        client_request=client_request,
        project_brief=brief_json
    )

    for attempt in range(3):
        try:
            print("\nGenerating deliverables checklist...")

            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=DeliverablesChecklist
                )
            )

            if not response.text:
                raise ValueError("Gemini returned an empty response.")

            result = DeliverablesChecklist.model_validate_json(
                response.text
            )

            print("Deliverables checklist generated successfully!")

            return result

        except Exception as e:
            error_message = str(e)

            if "503" in error_message or "UNAVAILABLE" in error_message:
                if attempt < 2:
                    wait_time = 5 * (2 ** attempt)
                    print(
                        f"Gemini is temporarily busy. "
                        f"Retrying in {wait_time} seconds..."
                    )
                    time.sleep(wait_time)
                else:
                    raise RuntimeError(
                        "Gemini is unavailable after 3 attempts."
                    ) from e
            else:
                raise
