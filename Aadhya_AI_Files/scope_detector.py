
import os
import time

from dotenv import load_dotenv
from google import genai

from schemas import ScopeBoundaryResult
from prompts.scope_prompt import SCOPE_PROMPT


load_dotenv()

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)

MODEL = os.getenv("GEMINI_MODEL")


def detect_scope_boundaries(client_request: str):

    prompt = SCOPE_PROMPT.format(
        client_request=client_request
    )

    for attempt in range(3):

        try:
            print("\nAnalyzing project scope boundaries...")

            response = client.models.generate_content(
                model=MODEL,
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": ScopeBoundaryResult,
                }
            )

            result = ScopeBoundaryResult.model_validate_json(
                response.text
            )

            print("Scope Boundary Analysis completed!")

            return result

        except Exception as error:

            error_message = str(error).upper()

            if (
                "503" in error_message
                or "UNAVAILABLE" in error_message
            ) and attempt < 2:

                wait_time = 5 * (2 ** attempt)

                print(
                    f"Gemini is temporarily busy. "
                    f"Retrying in {wait_time} seconds..."
                )

                time.sleep(wait_time)

            else:
                raise

    raise RuntimeError(
        "Scope Boundary Analysis failed after 3 attempts."
    )
