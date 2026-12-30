
"""
BRIEFREADY — Aadhya External Read-Only Integration Bridge

IMPORTANT:
- Aadhya_AI_Files is strictly READ-ONLY.
- No original source file is modified.
- No bytecode/cache is written inside Aadhya_AI_Files.
- All seven original modules remain in their original execution order.
"""

from __future__ import annotations

import importlib.util
import logging
import os
import re
import sys
import threading
import time
import traceback
import types

from pathlib import Path
from typing import Any

import httpx

from google import genai
from google.genai import types as genai_types

from app.core.config import BACKEND_DIR, get_settings

from app.services.analyzer import (
    GeminiConfigError,
    GeminiServiceError,
    GeminiValidationError,
)


# ============================================================
# CONFIGURATION
# ============================================================

logger = logging.getLogger("briefready.aadhya_engine")

WORKSPACE_ROOT = BACKEND_DIR.parent
AADHYA_DIR = WORKSPACE_ROOT / "Aadhya_AI_Files"

_load_lock = threading.RLock()
_pipeline_lock = threading.Lock()

_loaded_module: Any = None
_loaded_key: str | None = None
_loaded_model: str | None = None

_shared_client: Any = None
_httpx_client: Any = None

_active_module = threading.local()


# Original Aadhya execution sequence.
PIPELINE_STEPS = [
    ("analyze_request", "1/7 Requirement Classification"),
    ("detect_vague_phrases", "2/7 Vague Phrase Detection"),
    ("detect_missing_decisions", "3/7 Missing Decision Detection"),
    ("analyze_clarity", "4/7 Clarity Scoring"),
    ("generate_scope_risks", "5/7 Scope Risk Detection"),
    (
        "analyze_contradictions_and_dependencies",
        "6/7 Contradictions & Dependencies",
    ),
    ("detect_scope_boundaries", "7/7 Scope Boundaries"),
]


ANALYZER_MODULES = [
    "analyzer",
    "vague_detector",
    "missing_detector",
    "clarity_scorer",
    "risk_detector",
    "contradiction_detector",
    "scope_detector",
]


PROMPT_FILES = {
    "prompts.analysis_prompt": "analysis_prompt (1).py",
    "prompts.vague_prompt": "vague_prompt.py",
    "prompts.missing_prompt": "missing_prompt.py",
    "prompts.clarity_prompt": "clarity_prompt.py",
    "prompts.risk_prompt": "risk_prompt.py",
    "prompts.contradiction_prompt": "contradiction_prompt.py",
    "prompts.scope_prompt": "scope_prompt.py",
}


ANALYZER_FILES = {
    "analyzer": "analyzer (1).py",
    "vague_detector": "vague_detector.py",
    "missing_detector": "missing_detector.py",
    "clarity_scorer": "clarity_scorer.py",
    "risk_detector": "risk_detector.py",
    "contradiction_detector": "contradiction_detector.py",
    "scope_detector": "scope_detector.py",
}


REQUIRED_RESULT_KEYS = [
    "classification",
    "vague_detection",
    "missing_decisions",
    "clarity_score",
    "scope_risks",
    "contradictions_dependencies",
    "scope_boundaries",
]


# ============================================================
# CUSTOM PIPELINE ERROR
# ============================================================

class AadhyaPipelineError(GeminiServiceError):
    """Structured error returned by the Aadhya integration."""

    def __init__(
        self,
        message: str,
        status_code: int = 502,
        error_kind: str = "service_error",
        failed_module: str | None = None,
    ):
        super().__init__(
            message,
            status_code=status_code,
        )

        self.error_kind = error_kind
        self.failed_module = failed_module


# ============================================================
# SECURITY
# ============================================================

def sanitize_error(
    message: str,
    api_key: str | None = None,
) -> str:
    """Remove API keys from logs and error messages."""

    result = str(message or "")

    if api_key:
        result = result.replace(api_key, "[REDACTED]")

    return result


# ============================================================
# ERROR DETECTION
# ============================================================

def is_transport_error(exc: Exception) -> bool:
    """
    Detect pure connection/socket failures.

    HTTP responses such as 429 and 503 are NOT transport errors.
    """

    status_code = (
        getattr(exc, "code", None)
        or getattr(exc, "status_code", None)
    )

    if status_code is not None:
        return False

    error_name = type(exc).__name__.lower()

    transport_errors = (
        "readerror",
        "remoteprotocolerror",
        "writeerror",
        "closeerror",
        "connecterror",
    )

    return any(
        error in error_name
        for error in transport_errors
    )


def is_timeout_error(exc: Exception) -> bool:

    error_name = type(exc).__name__.lower()

    timeout_errors = (
        "readtimeout",
        "writetimeout",
        "connecttimeout",
        "pooltimeout",
        "timeoutexception",
        "timeouterror",
    )

    return any(
        error in error_name
        for error in timeout_errors
    )


def get_status_code(exc: Exception) -> int | None:

    code = (
        getattr(exc, "code", None)
        or getattr(exc, "status_code", None)
    )

    try:
        return int(code) if code is not None else None
    except (ValueError, TypeError):
        return None


# ============================================================
# UPSTREAM ERROR CLASSIFICATION
# ============================================================

def classify_upstream_error(
    exc: Exception,
    model: str,
    api_key: str,
    failed_module: str | None = None,
) -> tuple[int, str, str]:

    status_code = get_status_code(exc)

    raw_message = sanitize_error(
        str(exc),
        api_key,
    )

    upper_message = raw_message.upper()

    status_name = str(
        getattr(exc, "status", "") or ""
    ).upper()

    module_note = (
        f" during {failed_module}"
        if failed_module
        else ""
    )

    # --------------------------------------------------------
    # HTTP 429 — RATE LIMIT / QUOTA
    # --------------------------------------------------------

    if (
        status_code == 429
        or "429" in upper_message
        or "RESOURCE_EXHAUSTED" in upper_message
        or "QUOTA" in upper_message
    ):

        return (
            429,
            "rate_limited",
            (
                "Gemini API quota or rate limit exceeded "
                f"(HTTP 429, model: {model}){module_note}. "
                "Automatic bridge retries are disabled."
            ),
        )

    # --------------------------------------------------------
    # TRANSPORT ERROR
    # --------------------------------------------------------

    if is_transport_error(exc):

        return (
            502,
            "connection_error",
            (
                "Connection to Gemini was interrupted"
                f"{module_note}. "
                "Check network connectivity and try again."
            ),
        )

    # --------------------------------------------------------
    # TIMEOUT
    # --------------------------------------------------------

    if is_timeout_error(exc):

        return (
            504,
            "timeout_error",
            (
                "Gemini request timed out"
                f"{module_note}. "
                "Please try again later."
            ),
        )

    # --------------------------------------------------------
    # HTTP 503 / 500 / 504
    # --------------------------------------------------------

    if (
        status_code in (500, 503, 504)
        or "UNAVAILABLE" in upper_message
        or "INTERNAL" in status_name
    ):

        http_code = (
            status_code
            if status_code in (500, 503, 504)
            else 503
        )

        return (
            http_code,
            "service_unavailable",
            (
                f"Gemini service is temporarily unavailable "
                f"(HTTP {http_code}){module_note}. "
                "Please try again later."
            ),
        )

    # --------------------------------------------------------
    # HTTP 401
    # --------------------------------------------------------

    if (
        status_code == 401
        or "UNAUTHENTICATED" in upper_message
        or "API KEY NOT VALID" in upper_message
    ):

        return (
            401,
            "auth_error",
            (
                "Gemini authentication failed. "
                "Check GEMINI_API_KEY in backend/.env."
            ),
        )

    # --------------------------------------------------------
    # HTTP 403
    # --------------------------------------------------------

    if (
        status_code == 403
        or "PERMISSION_DENIED" in upper_message
    ):

        return (
            403,
            "permission_error",
            (
                "Gemini denied access. "
                "Check API key permissions and API access."
            ),
        )

    # --------------------------------------------------------
    # HTTP 404
    # --------------------------------------------------------

    if (
        status_code == 404
        or "NOT_FOUND" in upper_message
    ):

        return (
            404,
            "invalid_model",
            (
                f"Gemini model '{model}' was not found "
                f"or is unavailable{module_note}."
            ),
        )

    # --------------------------------------------------------
    # HTTP 400
    # --------------------------------------------------------

    if (
        status_code == 400
        or "INVALID_ARGUMENT" in upper_message
    ):

        return (
            400,
            "invalid_request",
            (
                "Gemini rejected the request payload. "
                "Check the module input and response schema."
            ),
        )

    # --------------------------------------------------------
    # UNKNOWN ERROR
    # --------------------------------------------------------

    return (
        502,
        "service_error",
        (
            "The Aadhya analysis pipeline failed"
            f"{module_note} ({type(exc).__name__})."
        ),
    )


# ============================================================
# GEMINI CLIENT
# ============================================================

def build_hardened_client(
    api_key: str,
    read_timeout_seconds: float,
):

    global _httpx_client

    read_timeout = max(
        15.0,
        float(read_timeout_seconds),
    )

    _httpx_client = httpx.Client(
        timeout=httpx.Timeout(
            connect=15.0,
            read=read_timeout,
            write=30.0,
            pool=15.0,
        ),
        limits=httpx.Limits(
            max_keepalive_connections=0,
            max_connections=10,
        ),
    )

    http_options = genai_types.HttpOptions(
        timeout=int(read_timeout * 1000),
        httpx_client=_httpx_client,
        retry_options=genai_types.HttpRetryOptions(
            attempts=1,
        ),
    )

    return genai.Client(
        api_key=api_key,
        http_options=http_options,
    )


# ============================================================
# MODULE OBSERVABILITY
# ============================================================

def wrap_pipeline_step(
    function: Any,
    label: str,
    api_key: str,
):

    def wrapped(client_request: str):

        _active_module.label = label

        started = time.perf_counter()

        logger.info(
            "Executing [%s]...",
            label,
        )

        for attempt in range(2):

            try:

                result = function(client_request)

                elapsed = (
                    time.perf_counter() - started
                )

                logger.info(
                    "Completed [%s] in %.2fs",
                    label,
                    elapsed,
                )

                return result

            except Exception as exc:

                # Only retry a pure transport interruption.
                # HTTP 429/503 responses are never retried here.
                if (
                    is_transport_error(exc)
                    and attempt == 0
                ):

                    logger.warning(
                        "Transport interruption during [%s]. "
                        "Retrying this module once.",
                        label,
                    )

                    time.sleep(1.0)

                    continue

                elapsed = (
                    time.perf_counter() - started
                )

                safe_traceback = sanitize_error(
                    traceback.format_exc(),
                    api_key,
                )

                logger.error(
                    "Failed [%s] after %.2fs | error=%s\n%s",
                    label,
                    elapsed,
                    type(exc).__name__,
                    safe_traceback,
                )

                raise

        raise RuntimeError(
            f"Unexpected retry termination in {label}"
        )

    wrapped.__name__ = getattr(
        function,
        "__name__",
        "wrapped_pipeline_step",
    )

    wrapped.__doc__ = getattr(
        function,
        "__doc__",
        None,
    )

    return wrapped


# ============================================================
# DYNAMIC MODULE LOADER
# ============================================================

def load_file_as_module(
    module_name: str,
    file_path: Path,
) -> types.ModuleType:

    if not file_path.is_file():

        raise FileNotFoundError(
            f"Required Aadhya file not found: {file_path}"
        )

    spec = importlib.util.spec_from_file_location(
        module_name,
        str(file_path),
    )

    if spec is None or spec.loader is None:

        raise ImportError(
            f"Could not create module loader for {file_path}"
        )

    module = importlib.util.module_from_spec(spec)

    sys.modules[module_name] = module

    spec.loader.exec_module(module)

    return module


# ============================================================
# LOAD AADHYA ENGINE
# ============================================================

def get_aadhya_combined_analyzer():

    global _loaded_module
    global _loaded_key
    global _loaded_model
    global _shared_client

    settings = get_settings()

    if not settings.gemini_configured:

        missing = ", ".join(
            settings.missing_gemini_vars
        )

        raise GeminiConfigError(
            (
                "Gemini is not configured. "
                f"Missing environment variables: {missing}"
            )
        )

    api_key = settings.gemini_api_key
    model = settings.gemini_model

    if not api_key or not model:

        raise GeminiConfigError(
            "Gemini API key or model configuration is missing."
        )

    with _load_lock:

        # Reuse the existing initialized engine.
        if (
            _loaded_module is not None
            and _loaded_key == api_key
            and _loaded_model == model
        ):

            return _loaded_module

        if not AADHYA_DIR.is_dir():

            raise FileNotFoundError(
                f"Aadhya engine directory not found: {AADHYA_DIR}"
            )

        previous_bytecode_setting = sys.dont_write_bytecode

        sys.dont_write_bytecode = True

        try:

            # ------------------------------------------------
            # 1. LOAD ORIGINAL SCHEMAS
            # ------------------------------------------------

            load_file_as_module(
                "schemas",
                AADHYA_DIR / "schemas (1).py",
            )

            # ------------------------------------------------
            # 2. CREATE IN-MEMORY PROMPTS PACKAGE
            # ------------------------------------------------

            prompts_package = types.ModuleType(
                "prompts"
            )

            prompts_package.__path__ = []

            sys.modules["prompts"] = prompts_package

            for module_name, filename in PROMPT_FILES.items():

                prompt_module = load_file_as_module(
                    module_name,
                    AADHYA_DIR / filename,
                )

                short_name = module_name.split(".", 1)[1]

                setattr(
                    prompts_package,
                    short_name,
                    prompt_module,
                )

            # ------------------------------------------------
            # 3. LOAD ORIGINAL ANALYZER MODULES
            # ------------------------------------------------

            for module_name, filename in ANALYZER_FILES.items():

                load_file_as_module(
                    module_name,
                    AADHYA_DIR / filename,
                )

            # ------------------------------------------------
            # 4. CREATE ONE SHARED GEMINI CLIENT
            # ------------------------------------------------

            new_client = build_hardened_client(
                api_key,
                settings.gemini_timeout_seconds,
            )

            _shared_client = new_client

            for module_name in ANALYZER_MODULES:

                module = sys.modules.get(module_name)

                if module is None:
                    raise ImportError(
                        f"Aadhya module failed to load: {module_name}"
                    )

                if hasattr(module, "client"):

                    module.client = new_client

            # ------------------------------------------------
            # 5. LOAD ORIGINAL ORCHESTRATOR
            # ------------------------------------------------

            combined = load_file_as_module(
                "combined_analyzer",
                AADHYA_DIR / "combined_analyzer.py",
            )

            if not hasattr(
                combined,
                "run_complete_analysis",
            ):

                raise AttributeError(
                    "combined_analyzer.py does not expose "
                    "run_complete_analysis()."
                )

            # ------------------------------------------------
            # 6. WRAP SEVEN ORIGINAL FUNCTIONS
            # ------------------------------------------------

            for function_name, label in PIPELINE_STEPS:

                if not hasattr(combined, function_name):

                    raise AttributeError(
                        f"Pipeline function missing: {function_name}"
                    )

                original_function = getattr(
                    combined,
                    function_name,
                )

                setattr(
                    combined,
                    function_name,
                    wrap_pipeline_step(
                        original_function,
                        label,
                        api_key,
                    ),
                )

            # ------------------------------------------------
            # 7. SAVE LOADED STATE
            # ------------------------------------------------

            _loaded_module = combined
            _loaded_key = api_key
            _loaded_model = model

            logger.info(
                "Aadhya engine loaded successfully. "
                "Modules=7 | Model=%s | "
                "KeepAlive=Disabled | SDK_Attempts=1 | "
                "Bytecode=Disabled",
                model,
            )

            return combined

        except Exception:

            logger.exception(
                "Failed to initialize Aadhya engine."
            )

            raise

        finally:

            sys.dont_write_bytecode = (
                previous_bytecode_setting
            )


# ============================================================
# SERIALIZATION
# ============================================================

def convert_to_json_dict(
    result: Any,
) -> dict[str, Any]:

    if hasattr(result, "model_dump"):

        return result.model_dump(
            mode="json"
        )

    if isinstance(result, dict):

        return result

    raise GeminiValidationError(
        (
            "Unexpected analyzer output type: "
            f"{type(result).__name__}"
        )
    )


# ============================================================
# COMPLETE SEVEN-MODULE EXECUTION
# ============================================================

def execute_complete_analysis(
    client_request: str,
) -> dict[str, Any]:

    if (
        not isinstance(client_request, str)
        or not client_request.strip()
    ):

        raise ValueError(
            "Client request cannot be empty."
        )

    settings = get_settings()

    combined = get_aadhya_combined_analyzer()

    with _pipeline_lock:

        started_total = time.perf_counter()

        _active_module.label = "pipeline initialization"

        try:

            logger.info(
                "Starting Aadhya seven-module analysis."
            )

            raw_results = (
                combined.run_complete_analysis(
                    client_request.strip()
                )
            )

            total_elapsed = (
                time.perf_counter() - started_total
            )

            logger.info(
                "Aadhya pipeline completed successfully "
                "in %.2fs | model=%s",
                total_elapsed,
                settings.gemini_model,
            )

        except (
            GeminiConfigError,
            GeminiValidationError,
            AadhyaPipelineError,
        ):

            raise

        except ValueError as exc:

            raise GeminiValidationError(
                str(exc)
            ) from exc

        except Exception as exc:

            failed_module = getattr(
                _active_module,
                "label",
                None,
            )

            status_code, error_kind, safe_message = (
                classify_upstream_error(
                    exc,
                    settings.gemini_model,
                    settings.gemini_api_key,
                    failed_module,
                )
            )

            total_elapsed = (
                time.perf_counter() - started_total
            )

            logger.error(
                (
                    "Aadhya pipeline failed | "
                    "module=%s | kind=%s | "
                    "status=%s | elapsed=%.2fs | "
                    "exception=%s"
                ),
                failed_module,
                error_kind,
                status_code,
                total_elapsed,
                type(exc).__name__,
            )

            raise AadhyaPipelineError(
                message=safe_message,
                status_code=status_code,
                error_kind=error_kind,
                failed_module=failed_module,
            ) from exc

    # --------------------------------------------------------
    # VALIDATE ALL SEVEN RESULTS
    # --------------------------------------------------------

    if not isinstance(raw_results, dict):

        raise GeminiValidationError(
            "Aadhya returned an invalid pipeline result."
        )

    missing_keys = [
        key
        for key in REQUIRED_RESULT_KEYS
        if key not in raw_results
    ]

    if missing_keys:

        raise GeminiValidationError(
            (
                "Incomplete Aadhya pipeline output. "
                f"Missing results: {', '.join(missing_keys)}"
            )
        )

    # --------------------------------------------------------
    # CONVERT RESULTS TO JSON-SAFE DICTIONARIES
    # --------------------------------------------------------

    final_results = {}

    for key in REQUIRED_RESULT_KEYS:

        try:

            final_results[key] = convert_to_json_dict(
                raw_results[key]
            )

        except GeminiValidationError:

            logger.exception(
                "Failed to serialize module result: %s",
                key,
            )

            raise

    return final_results
