"""
Feature 11 — Deliverables Checklist Generator
Integrated from `Additional_Features/deliverables_generator.py`.
Preserves exact function name, signature, prompt, and `DeliverablesChecklist` schema.
"""

import json
from typing import Any

from app.prompts.deliverables_prompt import DELIVERABLES_PROMPT
from app.schemas.features import DeliverablesChecklist
from app.services.gemini_client import generate_structured_json


def generate_deliverables_checklist(
    client_request: str,
    project_brief: Any,
) -> DeliverablesChecklist:
    if not client_request or not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    if hasattr(project_brief, "model_dump"):
        brief_data = project_brief.model_dump(mode="json")
    else:
        brief_data = project_brief

    if not brief_data:
        raise ValueError("Project brief cannot be empty.")

    brief_json = json.dumps(brief_data, indent=2, ensure_ascii=False)

    prompt = DELIVERABLES_PROMPT.format(
        client_request=client_request.strip(),
        project_brief=brief_json,
    )

    return generate_structured_json(
        prompt=prompt,
        response_schema=DeliverablesChecklist,
        step_label="Deliverables Checklist Generation",
    )
