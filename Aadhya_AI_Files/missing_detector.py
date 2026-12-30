import os
import time
from dotenv import load_dotenv
from google import genai

from schemas import MissingDecisionResult
from prompts.missing_prompt import MISSING_DECISION_PROMPT


# Load environment variables
load_dotenv()

# Initialize Gemini client
client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)

MODEL = os.getenv("GEMINI_MODEL")


def detect_missing_decisions(client_request: str):

    prompt = MISSING_DECISION_PROMPT.format(
        client_request=client_request
    )

    for attempt in range(3):

        try:
            print("\nDetecting missing project decisions...")

            response = client.models.generate_content(
                model=MODEL,
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": MissingDecisionResult,
                }
            )

            result = MissingDecisionResult.model_validate_json(
                response.text
            )

            print("Missing decision detection completed!")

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
        "Missing decision detection failed after 3 attempts."
    )