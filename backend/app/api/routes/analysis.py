"""Gemini AI 7-module requirement analysis route powered by Aadhya_AI_Files."""

import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.project import AnalysisRecord, Project, User
from app.schemas.analysis import (
    AnalyzeAPIResponse,
    AnalyzeRequest,
    ClarityScoreResult,
    CompleteAnalysisPayload,
    ContradictionDependencyResult,
    MissingDecisionResult,
    ScopeBoundaryResult,
    ScopeRiskResult,
    VagueDetectionResult,
)
from app.services.aadhya_engine import AadhyaPipelineError, execute_complete_analysis
from app.services.analyzer import (
    GeminiConfigError,
    GeminiServiceError,
    GeminiValidationError,
)

logger = logging.getLogger("briefready.routes.analysis")
router = APIRouter()


@router.post("/analyze", response_model=AnalyzeAPIResponse)
async def analyze(
    payload: AnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()

    try:
        # Execute the synchronous unmodified 7-module Aadhya_AI_Files pipeline off the event loop
        raw_complete = await run_in_threadpool(execute_complete_analysis, payload.message)
        validated = CompleteAnalysisPayload.model_validate(raw_complete)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except GeminiConfigError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"X-BriefReady-Error-Kind": "config_error"},
        ) from exc
    except GeminiValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
            headers={"X-BriefReady-Error-Kind": "validation_error"},
        ) from exc
    except AadhyaPipelineError as exc:
        hdrs = {"X-BriefReady-Error-Kind": exc.error_kind}
        if exc.failed_module:
            hdrs["X-BriefReady-Failed-Module"] = exc.failed_module
        raise HTTPException(status_code=exc.status_code, detail=str(exc), headers=hdrs) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected error during /api/analyze: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error while executing 7-module analysis pipeline.",
        ) from exc

    classification = validated.classification
    project_id = None
    analysis_id = None

    if payload.save_project:
        name = (
            payload.project_name.strip()
            if payload.project_name and payload.project_name.strip()
            else classification.project_overview.project_type or "Untitled BriefReady Project"
        )
        project = Project(
            owner_id=current_user.id,
            name=name[:180],
            category=(classification.project_overview.project_type or "Web Application")[:100],
            description=classification.project_overview.project_description,
            raw_request=payload.message,
            status="analyzed",
        )
        db.add(project)
        db.flush()

        record = AnalysisRecord(
            project_id=project.id,
            model_used=settings.gemini_model,
            response_json=json.dumps(validated.model_dump(mode="json")),
        )
        db.add(record)
        db.commit()
        db.refresh(project)
        db.refresh(record)

        project_id = project.id
        analysis_id = record.id

    return AnalyzeAPIResponse(
        project_id=project_id,
        analysis_id=analysis_id,
        model=settings.gemini_model,
        engine="Aadhya_AI_Files (7-module pipeline)",
        project_overview=classification.project_overview,
        extracted_details=classification.extracted_details,
        requirement_classification=classification.requirement_classification,
        vague_detection=VagueDetectionResult.model_validate(validated.vague_detection),
        missing_decisions=MissingDecisionResult.model_validate(validated.missing_decisions),
        clarity_score=ClarityScoreResult.model_validate(validated.clarity_score),
        scope_risks=ScopeRiskResult.model_validate(validated.scope_risks),
        contradictions_dependencies=ContradictionDependencyResult.model_validate(
            validated.contradictions_dependencies
        ),
        scope_boundaries=ScopeBoundaryResult.model_validate(validated.scope_boundaries),
    )
