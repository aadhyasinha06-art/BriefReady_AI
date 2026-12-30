"""
Complete End-to-End Pipeline Orchestrator
Integrated from `Additional_Features/complete_pipeline.py`.

Strictly reuses the existing read-only `aadhya_engine.execute_complete_analysis()`
for Step 1 (no duplicate Aadhya pipeline!), then chains:
  Step 2: generate_project_brief()
  Step 3: generate_deliverables_checklist()
  Step 4: generate_clarification_questions()
  Step 5: format_project_report()
"""

import logging
from typing import Any

from app.services.aadhya_engine import execute_complete_analysis
from app.services.brief_generator import generate_project_brief
from app.services.clarification_generator import generate_clarification_questions
from app.services.deliverables_generator import generate_deliverables_checklist
from app.services.report_formatter import format_project_report

logger = logging.getLogger("briefready.complete_pipeline")


def generate_complete_project_report(client_request: str) -> dict[str, Any]:
    if not client_request or not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    cleaned = client_request.strip()

    logger.info("STEP 1/5: Running unmodified 7-module Aadhya_AI_Files analysis...")
    analysis_results = execute_complete_analysis(cleaned)

    logger.info("STEP 2/5: Generating editable ProjectBrief...")
    project_brief = generate_project_brief(cleaned, analysis_results)

    logger.info("STEP 3/5: Generating DeliverablesChecklist...")
    deliverables = generate_deliverables_checklist(cleaned, project_brief)

    logger.info("STEP 4/5: Generating ClarificationQuestionResult...")
    clarifications = generate_clarification_questions(cleaned, project_brief, analysis_results)

    logger.info("STEP 5/5: Formatting copy-ready project report...")
    report = format_project_report(project_brief, deliverables, clarifications)

    logger.info("Complete BriefReady pipeline finished successfully")
    return {
        "analysis_results": analysis_results,
        "project_brief": project_brief,
        "deliverables": deliverables,
        "clarifications": clarifications,
        "copy_ready_report": report,
    }
