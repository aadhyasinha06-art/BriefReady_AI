import os
import time

from dotenv import load_dotenv
from google import genai

from schemas import ClarityScoreResult
from prompts.clarity_prompt import CLARITY_PROMPT


# Load environment variables
load_dotenv()

# Initialize Gemini client
client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)

MODEL = os.getenv("GEMINI_MODEL")


def generate_clarity_assessment(client_request: str):

    prompt = CLARITY_PROMPT.format(
        client_request=client_request
    )

    for attempt in range(3):

        try:
            print("\nAnalyzing project request clarity...")

            response = client.models.generate_content(
                model=MODEL,
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": ClarityScoreResult,
                }
            )

            result = ClarityScoreResult.model_validate_json(
                response.text
            )

            print("Clarity assessment completed!")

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
        "Clarity assessment failed after 3 attempts."
    )


def calculate_clarity_score(result: ClarityScoreResult):

    dimensions = result.dimensions

    if len(dimensions) != 5:
        raise ValueError(
            "Clarity Score requires exactly 5 dimensions."
        )

    total_score = sum(
        dimension.score for dimension in dimensions
    )

    if total_score >= 80:
        rating = "Very Clear"

    elif total_score >= 60:
        rating = "Mostly Clear"

    elif total_score >= 40:
        rating = "Partially Clear"

    else:
        rating = "Needs Clarification"

    result.overall_score = total_score
    result.rating = rating

    return result


def analyze_clarity(client_request: str):

    result = generate_clarity_assessment(client_request)

    return calculate_clarity_score(result)