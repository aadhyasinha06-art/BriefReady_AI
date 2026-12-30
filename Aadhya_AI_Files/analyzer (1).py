
import os
import time

from dotenv import load_dotenv
from google import genai
from google.genai import types

from schemas import ProjectAnalysis
from prompts.analysis_prompt import ANALYSIS_PROMPT


# Load environment variables
load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_MODEL")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from .env file")

if not model:
    raise ValueError("GEMINI_MODEL is missing from .env file")


# Initialize Gemini client
client = genai.Client(api_key=api_key)


def analyze_request(client_request: str):

    if not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    prompt = ANALYSIS_PROMPT.format(
        client_request=client_request
    )

    max_attempts = 3

    for attempt in range(max_attempts):

        try:
            print("\nSending request to Gemini...")

            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=ProjectAnalysis
                )
            )

            if not response.text:
                raise ValueError("Gemini returned an empty response.")

            result = ProjectAnalysis.model_validate_json(
                response.text
            )

            print("Analysis completed successfully!")

            return result

        except Exception as e:

            error_message = str(e)

            # Retry temporary server errors
            if "503" in error_message or "UNAVAILABLE" in error_message:

                if attempt < max_attempts - 1:

                    wait_time = 5 * (2 ** attempt)

                    print(
                        f"Gemini is temporarily busy. "
                        f"Retrying in {wait_time} seconds..."
                    )

                    time.sleep(wait_time)

                else:
                    raise RuntimeError(
                        "Gemini is still unavailable after 3 attempts. "
                        "Please try again later."
                    ) from e

            else:
                raise
