
import os
import json
import time

from dotenv import load_dotenv
from google import genai
from google.genai import types

from schemas import ProjectBrief
from prompts.brief_prompt import BRIEF_PROMPT


load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_MODEL")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from .env file")

if not model:
    raise ValueError("GEMINI_MODEL is missing from .env file")

client = genai.Client(api_key=api_key)


def generate_project_brief(
    client_request: str,
    analysis_results: dict
) -> ProjectBrief:

    if not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    if not analysis_results:
        raise ValueError("Analysis results cannot be empty.")

    # Convert Pydantic models into JSON-compatible data
    serializable_results = {}

    for key, value in analysis_results.items():
        if hasattr(value, "model_dump"):
            serializable_results[key] = value.model_dump()
        else:
            serializable_results[key] = value

    analysis_json = json.dumps(
        serializable_results,
        indent=2,
        ensure_ascii=False
    )

    prompt = BRIEF_PROMPT.format(
        client_request=client_request,
        analysis_results=analysis_json
    )

    for attempt in range(3):
        try:
            print("\nGenerating editable project brief...")

            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=ProjectBrief
                )
            )

            if not response.text:
                raise ValueError("Gemini returned an empty response.")

            result = ProjectBrief.model_validate_json(response.text)

            print("Project brief generated successfully!")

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
