"""
Feature 10 — Editable Project Brief Generator
Integrated from `Additional_Features/brief_generator.py`.
Preserves exact function name, signature, prompt, and `ProjectBrief` schema.
"""

import json
from typing import Any

from app.prompts.brief_prompt import BRIEF_PROMPT
from app.schemas.features import ProjectBrief
from app.services.gemini_client import generate_structured_json


def _serialize_results(analysis_results: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for key, value in analysis_results.items():
        if hasattr(value, "model_dump"):
            out[key] = value.model_dump(mode="json")
        else:
            out[key] = value
    return out


def generate_project_brief(
    client_request: str,
    analysis_results: dict[str, Any],
) -> ProjectBrief:
    if not client_request or not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    if not analysis_results:
        raise ValueError("Analysis results cannot be empty.")

    analysis_json = json.dumps(
        _serialize_results(analysis_results),
        indent=2,
        ensure_ascii=False,
    )

    prompt = BRIEF_PROMPT.format(
        client_request=client_request.strip(),
        analysis_results=analysis_json,
    )

    return generate_structured_json(
        prompt=prompt,
        response_schema=ProjectBrief,
        step_label="Project Brief Generation",
    )
