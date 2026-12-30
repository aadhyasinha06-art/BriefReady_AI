"""
Shared hardened Gemini structured-JSON client for BriefReady feature generators.

- Single lazy shared `genai.Client` backed by `httpx.Client`
  (explicit connect/read/write/pool timeouts, `max_keepalive_connections=0`).
- `retry_options=HttpRetryOptions(attempts=1)`: disables SDK hidden retries.
- ZERO retries on HTTP 429, 400, 401, 403, 404.
- Bounded exponential backoff WITH jitter on transient 503/UNAVAILABLE or
  mid-flight transport socket drops (`ReadError`, `RemoteProtocolError`).
- Strict API key redaction in logs and raised errors.
"""

from __future__ import annotations

import logging
import random
import re
import threading
import time
from typing import Any, TypeVar

import httpx
from google import genai
from google.genai import types as genai_types
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.services.analyzer import (
    GeminiConfigError,
    GeminiServiceError,
    GeminiValidationError,
)

logger = logging.getLogger("briefready.gemini_client")

T = TypeVar("T", bound=BaseModel)

_client_lock = threading.Lock()
_cached_client: Any = None
_cached_key: str | None = None
_cached_timeout: float | None = None


def _sanitize(text: str, secret: str) -> str:
    return (text or "").replace(secret, "[REDACTED]") if secret else (text or "")


def _get_shared_client() -> tuple[Any, str, str, int]:
    global _cached_client, _cached_key, _cached_timeout

    settings = get_settings()
    if not settings.gemini_configured:
        missing = ", ".join(settings.missing_gemini_vars)
        raise GeminiConfigError(
            f"Gemini is not configured. Missing environment variable(s) in backend/.env: {missing}"
        )

    read_timeout = max(15.0, float(settings.gemini_timeout_seconds))
    with _client_lock:
        if (
            _cached_client is None
            or _cached_key != settings.gemini_api_key
            or _cached_timeout != read_timeout
        ):
            httpx_client = httpx.Client(
                timeout=httpx.Timeout(connect=15.0, read=read_timeout, write=30.0, pool=15.0),
                limits=httpx.Limits(max_keepalive_connections=0, max_connections=10),
            )
            http_options = genai_types.HttpOptions(
                timeout=int(read_timeout * 1000),
                httpx_client=httpx_client,
                retry_options=genai_types.HttpRetryOptions(attempts=1),
            )
            _cached_client = genai.Client(
                api_key=settings.gemini_api_key,
                http_options=http_options,
            )
            _cached_key = settings.gemini_api_key
            _cached_timeout = read_timeout
            logger.info(
                "Initialized shared Gemini feature client (model=%s, read_timeout=%.0fs, sdk_retries=1)",
                settings.gemini_model,
                read_timeout,
            )

    return _cached_client, settings.gemini_model, settings.gemini_api_key, max(1, settings.gemini_max_attempts)


def _classify_error(exc: Exception, model: str, secret: str, step_label: str) -> tuple[int, str, bool, float | None]:
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    status_name = str(getattr(exc, "status", "") or "").upper()
    raw = _sanitize(str(exc), secret)
    upper = raw.upper()
    exc_name = type(exc).__name__.lower()

    if code == 429 or "429" in upper or "RESOURCE_EXHAUSTED" in status_name or "QUOTA" in upper:
        m = re.search(r"retryDelay['\"]?\s*[:=]\s*['\"]?(\d+(?:\.\d+)?)s", raw, re.IGNORECASE)
        hint = f" Suggested wait: ~{m.group(1)}s." if m else ""
        return (
            429,
            f"Gemini API quota or rate limit exceeded (HTTP 429, model: {model}) during {step_label}.{hint} "
            "Automatic retries are disabled to protect your quota.",
            False,
            None,
        )

    if code in (500, 503, 504) or "UNAVAILABLE" in status_name or "503" in upper or "UNAVAILABLE" in upper:
        http_code = code if code in (500, 503, 504) else 503
        m = re.search(r"retryDelay['\"]?\s*[:=]\s*['\"]?(\d+(?:\.\d+)?)s", raw, re.IGNORECASE)
        delay = float(m.group(1)) if m else None
        return (
            http_code,
            f"Gemini service is temporarily unavailable (HTTP {http_code}) during {step_label}. Please try again shortly.",
            True,
            delay,
        )

    if any(tok in exc_name for tok in ("readerror", "remoteprotocolerror", "writeerror", "closeerror", "connecterror")):
        return (
            502,
            f"Connection to Google Gemini was interrupted during {step_label} ({type(exc).__name__}).",
            True,
            1.0,
        )

    if any(tok in exc_name for tok in ("timeout",)):
        return (
            504,
            f"Request to Google Gemini timed out during {step_label} ({type(exc).__name__}).",
            False,
            None,
        )

    if code == 401 or "UNAUTHENTICATED" in status_name or "API KEY NOT VALID" in upper:
        return (401, f"Gemini authentication failed during {step_label}. Verify GEMINI_API_KEY in backend/.env.", False, None)

    if code == 403 or "PERMISSION_DENIED" in status_name:
        return (403, f"Gemini denied access during {step_label}. Check API key restrictions.", False, None)

    if code == 404 or "NOT_FOUND" in status_name or "NO LONGER AVAILABLE" in upper:
        return (404, f"Configured Gemini model '{model}' is invalid or unavailable.", False, None)

    if code == 400 or "INVALID_ARGUMENT" in status_name:
        return (400, f"Gemini rejected the request payload during {step_label}.", False, None)

    return (502, f"{step_label} failed ({type(exc).__name__}).", False, None)


def generate_structured_json(
    prompt: str,
    response_schema: type[T],
    step_label: str,
) -> T:
    """Invoke Gemini with strict Pydantic validation, jittered 503 backoff, and zero 429 retries."""
    client, model, api_key, max_attempts = _get_shared_client()

    for attempt in range(max_attempts):
        started = time.perf_counter()
        try:
            logger.info("Executing %s (model=%s, attempt=%d/%d)", step_label, model, attempt + 1, max_attempts)
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=genai_types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=response_schema,
                ),
            )
            raw_text = getattr(response, "text", None)
            if not raw_text or not raw_text.strip():
                raise GeminiValidationError(f"Gemini returned an empty response during {step_label}.")

            try:
                validated = response_schema.model_validate_json(raw_text)
            except ValidationError as exc:
                logger.warning("Schema validation failed for %s (%s)", step_label, response_schema.__name__)
                raise GeminiValidationError(
                    f"Gemini output did not match the {response_schema.__name__} schema."
                ) from exc

            logger.info("Completed %s in %.2fs", step_label, time.perf_counter() - started)
            return validated

        except (GeminiConfigError, GeminiValidationError, GeminiServiceError):
            raise
        except Exception as exc:
            http_status, safe_msg, retryable, suggested_delay = _classify_error(
                exc, model, api_key, step_label
            )
            if retryable and attempt < max_attempts - 1:
                base = suggested_delay if suggested_delay is not None else 2.5 * (2 ** attempt)
                wait_time = min(20.0, base + random.uniform(0.15, 0.85))
                logger.warning(
                    "Transient error during %s (status=%d, attempt=%d/%d); retrying in %.2fs...",
                    step_label,
                    http_status,
                    attempt + 1,
                    max_attempts,
                    wait_time,
                )
                time.sleep(wait_time)
                continue

            logger.error("Failed %s after %.2fs (status=%d, exc=%s)", step_label, time.perf_counter() - started, http_status, type(exc).__name__)
            raise GeminiServiceError(safe_msg, status_code=http_status) from exc

    raise GeminiServiceError(f"{step_label} failed unexpectedly.", status_code=502)
