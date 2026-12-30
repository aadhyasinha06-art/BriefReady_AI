"""
BRIEFREADY — Gemini AI Request Analyzer Service

Integrates the teammate-provided `analyze_request()` implementation using
the official `google-genai` SDK, `ANALYSIS_PROMPT`, and strict Pydantic
`ProjectAnalysis` schema validation.

Key guarantees:
- Lazy client initialization (app boots cleanly even if .env is incomplete).
- Structured logging with strict secret redaction (never logs API keys).
- Specific, user-safe error mapping (auth, permission, model, quota,
  invalid request, temporary outage, network, invalid response).
- Exponential-backoff retries preserved for transient 503 / UNAVAILABLE errors.
"""

import logging
import time
from typing import Any

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from app.core.config import get_settings
from app.prompts.analysis_prompt import ANALYSIS_PROMPT
from app.schemas.analysis import ProjectAnalysis

logger = logging.getLogger("briefready.analyzer")

_cached_client: Any = None
_cached_key: str | None = None


class GeminiConfigError(RuntimeError):
    """Missing GEMINI_API_KEY or GEMINI_MODEL in backend/.env (HTTP 503)."""


class GeminiValidationError(RuntimeError):
    """Empty text, malformed JSON, or Pydantic schema mismatch (HTTP 502)."""


class GeminiServiceError(RuntimeError):
    """Mapped Gemini API failure carrying an explicit safe HTTP status code."""

    def __init__(self, message: str, status_code: int = 502, error_kind: str = "service_error") -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_kind = error_kind


def _sanitize_text(text: str, secret: str) -> str:
    """Redact API key if ever echoed inside an upstream error string."""
    cleaned = text or ""
    if secret:
        cleaned = cleaned.replace(secret, "[REDACTED]")
    return cleaned


def _classify_gemini_error(exc: Exception, model: str, secret: str) -> tuple[int, str, str, bool]:
    """
    Map an upstream exception to (http_status, error_kind, safe_user_message, is_retryable).
    """
    code = getattr(exc, "code", None)
    status_name = str(getattr(exc, "status", "") or "").upper()
    raw_msg = _sanitize_text(str(exc), secret)
    upper_msg = raw_msg.upper()

    # Transient / temporary service outage (retryable)
    if (
        code in (500, 503, 504)
        or "503" in upper_msg
        or "UNAVAILABLE" in status_name
        or "UNAVAILABLE" in upper_msg
        or "DEADLINE_EXCEEDED" in upper_msg
        or "OVERLOADED" in upper_msg
    ):
        return (
            503,
            "service_unavailable",
            "Gemini service is temporarily unavailable or busy. Please try again shortly.",
            True,
        )

    # Quota / rate limit
    if code == 429 or "RESOURCE_EXHAUSTED" in status_name or "QUOTA" in upper_msg or "RATE LIMIT" in upper_msg:
        return (
            429,
            "rate_limited",
            "Gemini API quota or rate limit was exceeded. Wait briefly or check your API billing/quota.",
            False,
        )

    # Authentication error
    if code == 401 or "UNAUTHENTICATED" in status_name or "API KEY NOT VALID" in upper_msg or "INVALID API KEY" in upper_msg:
        return (
            401,
            "auth_error",
            "Gemini authentication failed. Verify that GEMINI_API_KEY in backend/.env is valid and active.",
            False,
        )

    # Permission / API access restriction
    if code == 403 or "PERMISSION_DENIED" in status_name:
        return (
            403,
            "permission_error",
            "Gemini rejected access for this API key. Check key restrictions and Gemini API enablement in Google AI Studio / Cloud Console.",
            False,
        )

    # Invalid or deprecated model
    if code == 404 or "NOT_FOUND" in status_name or "NO LONGER AVAILABLE" in upper_msg:
        return (
            400,
            "invalid_model",
            f"Configured Gemini model '{model}' is invalid or unavailable for this API key. Update GEMINI_MODEL in backend/.env (e.g. gemini-3.5-flash-lite).",
            False,
        )

    # Invalid request payload / arguments
    if code == 400 or "INVALID_ARGUMENT" in status_name:
        return (
            400,
            "invalid_request",
            "Gemini rejected the request payload as invalid. Please check your input text and try again.",
            False,
        )

    # Network / connection errors
    exc_name = type(exc).__name__.lower()
    if any(tok in exc_name for tok in ("connect", "timeout", "network", "dns", "ssl")) or "CONNECTION" in upper_msg:
        return (
            502,
            "network_error",
            "Could not reach the Google Gemini API due to a network or timeout error. Check internet connectivity and retry.",
            True,
        )

    # Fallback for unexpected SDK client/server errors
    if isinstance(exc, genai_errors.APIError):
        return (
            502,
            "api_error",
            f"Gemini API error ({code or 'unknown'}). Please verify model access and try again.",
            False,
        )

    return (
        502,
        "service_error",
        f"Gemini analysis failed unexpectedly ({type(exc).__name__}).",
        False,
    )


def _get_client() -> tuple[Any, str, str]:
    """Lazily initialize and cache the Gemini client from environment config."""
    global _cached_client, _cached_key

    settings = get_settings()
    if not settings.gemini_configured:
        missing = ", ".join(settings.missing_gemini_vars)
        raise GeminiConfigError(
            f"Gemini is not configured. Missing environment variable(s) in backend/.env: {missing}"
        )

    if _cached_client is None or _cached_key != settings.gemini_api_key:
        _cached_client = genai.Client(api_key=settings.gemini_api_key)
        _cached_key = settings.gemini_api_key
        logger.info("Initialized Gemini client for model=%s", settings.gemini_model)

    return _cached_client, settings.gemini_model, settings.gemini_api_key


def analyze_request(client_request: str) -> ProjectAnalysis:
    """
    Analyze an unstructured client request via Gemini and return a validated
    ProjectAnalysis Pydantic model.
    """
    if not client_request or not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    settings = get_settings()
    client, model, api_key = _get_client()

    prompt = ANALYSIS_PROMPT.format(client_request=client_request.strip())
    max_attempts = max(1, settings.gemini_max_attempts)

    for attempt in range(max_attempts):
        try:
            logger.info(
                "Sending request to Gemini (model=%s, attempt=%d/%d, chars=%d)",
                model,
                attempt + 1,
                max_attempts,
                len(client_request),
            )

            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=ProjectAnalysis,
                ),
            )

            raw_text = getattr(response, "text", None)
            if not raw_text or not raw_text.strip():
                raise GeminiValidationError("Gemini returned an empty response.")

            try:
                result = ProjectAnalysis.model_validate_json(raw_text)
            except ValidationError as ve:
                logger.warning("Gemini JSON failed ProjectAnalysis schema validation")
                raise GeminiValidationError(
                    "Gemini response did not match the ProjectAnalysis schema."
                ) from ve

            logger.info("Gemini analysis completed and validated successfully (model=%s)", model)
            return result

        except (GeminiConfigError, GeminiValidationError):
            raise
        except Exception as exc:
            http_status, kind, safe_msg, retryable = _classify_gemini_error(exc, model, api_key)

            if retryable and attempt < max_attempts - 1:
                wait_time = 5 * (2 ** attempt)
                logger.warning(
                    "Gemini transient error [%s] (attempt %d/%d). Retrying in %ds...",
                    kind,
                    attempt + 1,
                    max_attempts,
                    wait_time,
                )
                time.sleep(wait_time)
                continue

            logger.error(
                "Gemini request failed [kind=%s, status=%d, model=%s, type=%s]",
                kind,
                http_status,
                model,
                type(exc).__name__,
            )
            raise GeminiServiceError(safe_msg, status_code=http_status, error_kind=kind) from exc

    raise GeminiServiceError("Gemini analysis failed unexpectedly.", status_code=502, error_kind="service_error")
