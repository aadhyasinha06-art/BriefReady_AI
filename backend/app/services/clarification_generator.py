"""
Feature 12 — Client Clarification Questions Generator
Integrated from `Additional_Features/clarification_generator.py`.
Preserves exact function name, signature, prompt, and `ClarificationQuestionResult` schema.
"""

import json
from typing import Any

from app.prompts.clarification_prompt import CLARIFICATION_PROMPT
from app.schemas.features import ClarificationQuestionResult
from app.services.gemini_client import generate_structured_json


def generate_clarification_questions(
    client_request: str,
    project_brief: Any,
    analysis_results: dict[str, Any],
) -> ClarificationQuestionResult:
    if not client_request or not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    if hasattr(project_brief, "model_dump"):
        brief_data = project_brief.model_dump(mode="json")
    else:
        brief_data = project_brief or {}

    serializable_results: dict[str, Any] = {}
    for key, value in (analysis_results or {}).items():
        if hasattr(value, "model_dump"):
            serializable_results[key] = value.model_dump(mode="json")
        else:
            serializable_results[key] = value

    brief_json = json.dumps(brief_data, indent=2, ensure_ascii=False)
    analysis_json = json.dumps(serializable_results, indent=2, ensure_ascii=False)

    prompt = CLARIFICATION_PROMPT.format(
        client_request=client_request.strip(),
        project_brief=brief_json,
        analysis_results=analysis_json,
    )

    return generate_structured_json(
        prompt=prompt,
        response_schema=ClarificationQuestionResult,
        step_label="Clarification Questions Generation",
    )
