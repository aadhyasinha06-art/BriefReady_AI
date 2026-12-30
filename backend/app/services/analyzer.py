import time

from google import genai
from google.genai import types

from app.core.config import get_settings
from app.schemas.analysis import ProjectAnalysis
from app.prompts.analysis_prompt import ANALYSIS_PROMPT


class GeminiConfigError(Exception):
    pass


class GeminiValidationError(Exception):
    pass


class GeminiServiceError(Exception):
    def __init__(self, message: str, status_code: int = 502):
        self.status_code = status_code
        super().__init__(message)


def analyze_request(client_request: str) -> ProjectAnalysis:

    if not client_request or not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    settings = get_settings()

    if not settings.gemini_configured:
        missing = ", ".join(settings.missing_gemini_vars)
        raise GeminiConfigError(
            f"Missing Gemini configuration: {missing}"
        )

    prompt = ANALYSIS_PROMPT.format(
        client_request=client_request
    )

    client = genai.Client(api_key=settings.gemini_api_key)

    max_attempts = settings.gemini_max_attempts

    for attempt in range(max_attempts):

        try:
            print("\nSending request to Gemini...")

            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=ProjectAnalysis
                )
            )

            if not response.text:
                raise GeminiValidationError(
                    "Gemini returned an empty response."
                )

            try:
                result = ProjectAnalysis.model_validate_json(
                    response.text
                )
            except Exception as exc:
                raise GeminiValidationError(
                    "Gemini returned an invalid analysis response."
                ) from exc

            print("Analysis completed successfully!")
            return result

        except (ValueError, GeminiValidationError):
            raise

        except Exception as exc:
            error_message = str(exc)
            status = getattr(exc, "code", None) or getattr(
                exc, "status_code", None
            )

            # Do not retry quota errors
            if status == 429 or "429" in error_message:
                raise GeminiServiceError(
                    "Gemini API quota exceeded. Please try again later.",
                    status_code=429
                ) from exc

            # Retry temporary server errors only
            if status == 503 or "503" in error_message or "UNAVAILABLE" in error_message:

                if attempt < max_attempts - 1:
                    wait_time = 5 * (2 ** attempt)

                    print(
                        f"Gemini temporarily unavailable. "
                        f"Retrying in {wait_time} seconds..."
                    )

                    time.sleep(wait_time)
                    continue

                raise GeminiServiceError(
                    "Gemini is unavailable after multiple attempts.",
                    status_code=503
                ) from exc

            raise GeminiServiceError(
                "Gemini analysis failed. Please try again.",
                status_code=502
            ) from exc

    raise GeminiServiceError(
        "Gemini analysis could not be completed.",
        status_code=502
    )