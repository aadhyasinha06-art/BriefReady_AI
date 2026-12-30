
import os
import time

from dotenv import load_dotenv
from google import genai

from schemas import ScopeRiskResult
from prompts.risk_prompt import RISK_PROMPT


load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
MODEL = os.getenv("GEMINI_MODEL")


def generate_scope_risks(client_request: str):

    prompt = RISK_PROMPT.format(
        client_request=client_request
    )

    for attempt in range(3):
        try:
            print("\nAnalyzing project scope risks...")

            response = client.models.generate_content(
                model=MODEL,
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": ScopeRiskResult,
                }
            )

            result = ScopeRiskResult.model_validate_json(
                response.text
            )

            print("Scope Risk Analysis completed!")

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
        "Scope Risk Analysis failed after 3 attempts."
    )
