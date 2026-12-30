
import os
import time

from dotenv import load_dotenv
from google import genai
from google.genai import types

from schemas import VagueDetectionResult
from prompts.vague_prompt import VAGUE_DETECTION_PROMPT


load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_MODEL")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing.")

if not model:
    raise ValueError("GEMINI_MODEL is missing.")

client = genai.Client(api_key=api_key)


def detect_vague_phrases(client_request: str):

    if not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    prompt = VAGUE_DETECTION_PROMPT.format(
        client_request=client_request
    )

    max_attempts = 3

    for attempt in range(max_attempts):

        try:
            print("\nDetecting vague phrases...")

            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=VagueDetectionResult
                )
            )

            if not response.text:
                raise ValueError("Gemini returned an empty response.")

            result = VagueDetectionResult.model_validate_json(
                response.text
            )

            print("Vague phrase detection completed!")

            return result

        except Exception as e:

            error_message = str(e)

            if "503" in error_message or "UNAVAILABLE" in error_message:

                if attempt < max_attempts - 1:

                    wait_time = 5 * (2 ** attempt)

                    print(
                        f"Gemini temporarily busy. "
                        f"Retrying in {wait_time} seconds..."
                    )

                    time.sleep(wait_time)

                else:
                    raise RuntimeError(
                        "Gemini unavailable after 3 attempts."
                    ) from e

            else:
                raise
