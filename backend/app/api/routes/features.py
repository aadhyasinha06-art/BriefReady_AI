"""
Independent API routes for Additional Features 10–13 + Complete Pipeline:
- POST /api/projects/{project_id}/brief/generate
- PUT  /api/projects/{project_id}/artifacts/brief
- POST /api/projects/{project_id}/deliverables/generate
- POST /api/projects/{project_id}/clarifications/generate
- POST /api/projects/{project_id}/report/format
- POST /api/projects/{project_id}/complete-pipeline
- GET  /api/projects/{project_id}/artifacts
"""

import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.security import get_current_user, get_owned_project_or_404
from app.database.session import get_db
from app.models.project import AnalysisRecord, Project, ProjectArtifact, User
from app.schemas.analysis import CompleteAnalysisPayload
from app.schemas.features import (
    ClarificationQuestionResult,
    CompletePipelineOut,
    DeliverablesChecklist,
    FormatReportRequest,
    GenerateBriefRequest,
    GenerateClarificationsRequest,
    GenerateDeliverablesRequest,
    ProjectArtifactsOut,
    ProjectBrief,
    SaveBriefRequest,
    StudioBriefSections,
)
from app.services.aadhya_engine import AadhyaPipelineError
from app.services.analyzer import (
    GeminiConfigError,
    GeminiServiceError,
    GeminiValidationError,
)
from app.services.brief_generator import generate_project_brief
from app.services.clarification_generator import generate_clarification_questions
from app.services.complete_pipeline import generate_complete_project_report
from app.services.deliverables_generator import generate_deliverables_checklist
from app.services.report_formatter import format_project_report
from app.services.studio_brief_mapper import map_to_studio_brief

logger = logging.getLogger("briefready.routes.features")
router = APIRouter()


def _get_or_create_artifact(db: Session, project_id: int) -> ProjectArtifact:
    artifact = db.query(ProjectArtifact).filter(ProjectArtifact.project_id == project_id).first()
    if artifact is None:
        artifact = ProjectArtifact(project_id=project_id)
        db.add(artifact)
        db.flush()
    return artifact


def _load_latest_analysis_dict(project: Project) -> dict | None:
    if not project.analyses:
        return None
    try:
        return json.loads(project.analyses[0].response_json)
    except Exception:
        return None


def _serialize_artifact(
    project: Project,
    artifact: ProjectArtifact | None,
) -> ProjectArtifactsOut:
    project_id = project.id
    project_brief = (
        ProjectBrief.model_validate_json(artifact.project_brief_json)
        if artifact and artifact.project_brief_json
        else None
    )
    deliverables = (
        DeliverablesChecklist.model_validate_json(artifact.deliverables_json)
        if artifact and artifact.deliverables_json
        else None
    )
    clarifications = (
        ClarificationQuestionResult.model_validate_json(artifact.clarifications_json)
        if artifact and artifact.clarifications_json
        else None
    )
    saved_studio = (
        StudioBriefSections.model_validate_json(artifact.studio_brief_json)
        if artifact and artifact.studio_brief_json
        else None
    )

    latest_analysis = _load_latest_analysis_dict(project)
    generated_studio: StudioBriefSections | None = None
    if project_brief or deliverables or clarifications or latest_analysis:
        mapped = map_to_studio_brief(
            project_brief=project_brief,
            deliverables=deliverables,
            clarifications=clarifications,
            analysis_results=latest_analysis,
            raw_request=project.raw_request or "",
        )
        generated_studio = StudioBriefSections.model_validate(mapped)

    if saved_studio is not None:
        source = "user_edited"
    elif generated_studio is not None:
        source = "ai_mapped"
    else:
        source = "none"

    return ProjectArtifactsOut(
        project_id=project_id,
        project_brief=project_brief,
        deliverables=deliverables,
        clarifications=clarifications,
        copy_ready_report=artifact.copy_ready_report if artifact else None,
        studio_brief=saved_studio,
        generated_studio_brief=generated_studio,
        studio_brief_source=source,
        model_used=artifact.model_used if artifact else None,
        updated_at=artifact.updated_at if artifact else None,
    )


def _handle_domain_error(exc: Exception) -> HTTPException:
    if isinstance(exc, ValueError):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    if isinstance(exc, GeminiConfigError):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"X-BriefReady-Error-Kind": "config_error"},
        )
    if isinstance(exc, GeminiValidationError):
        return HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
            headers={"X-BriefReady-Error-Kind": "validation_error"},
        )
    if isinstance(exc, AadhyaPipelineError):
        hdrs = {"X-BriefReady-Error-Kind": exc.error_kind}
        if exc.failed_module:
            hdrs["X-BriefReady-Failed-Module"] = exc.failed_module
        return HTTPException(status_code=exc.status_code, detail=str(exc), headers=hdrs)
    if isinstance(exc, GeminiServiceError):
        return HTTPException(status_code=exc.status_code, detail=str(exc))
    return HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Internal server error while executing feature workflow.",
    )


@router.get("/projects/{project_id}/artifacts", response_model=ProjectArtifactsOut)
def get_project_artifacts(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project_or_404(db, project_id, current_user)
    return _serialize_artifact(project, project.artifact)


@router.put("/projects/{project_id}/artifacts/brief", response_model=ProjectArtifactsOut)
def save_project_brief_edits(
    project_id: int,
    payload: SaveBriefRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Persist edits without calling Gemini.
    - `project_brief`: updates AI ProjectBrief schema (backward compatible).
    - `studio_brief`: persists user-edited 13-section Brief Studio text separately
      without overwriting AI-generated artifacts.
    - `clear_studio_brief`: clears saved user edits to revert to AI-mapped draft.
    """
    project = get_owned_project_or_404(db, project_id, current_user)

    if payload.project_brief is None and payload.studio_brief is None and not payload.clear_studio_brief:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Provide project_brief, studio_brief, or clear_studio_brief=true.",
        )

    artifact = _get_or_create_artifact(db, project_id)
    if payload.project_brief is not None:
        artifact.project_brief_json = payload.project_brief.model_dump_json()
    if payload.clear_studio_brief:
        artifact.studio_brief_json = None
    elif payload.studio_brief is not None:
        artifact.studio_brief_json = payload.studio_brief.model_dump_json()

    db.commit()
    db.refresh(artifact)
    db.refresh(project)
    return _serialize_artifact(project, artifact)


@router.post("/projects/{project_id}/brief/generate", response_model=ProjectBrief)
async def generate_brief_endpoint(
    project_id: int,
    payload: GenerateBriefRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project_or_404(db, project_id, current_user)

    req_text = (payload.client_request if payload and payload.client_request else project.raw_request) or ""
    analysis_data = (
        payload.analysis_results
        if payload and payload.analysis_results
        else _load_latest_analysis_dict(project)
    )
    if not analysis_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Run the 7-module analysis first or provide analysis_results.",
        )

    try:
        brief = await run_in_threadpool(generate_project_brief, req_text, analysis_data)
    except Exception as exc:
        logger.error("Brief generation failed for project_id=%d: %s", project_id, type(exc).__name__)
        raise _handle_domain_error(exc) from exc

    settings = get_settings()
    artifact = _get_or_create_artifact(db, project_id)
    artifact.project_brief_json = brief.model_dump_json()
    artifact.model_used = settings.gemini_model
    db.commit()
    return brief


@router.post("/projects/{project_id}/deliverables/generate", response_model=DeliverablesChecklist)
async def generate_deliverables_endpoint(
    project_id: int,
    payload: GenerateDeliverablesRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project_or_404(db, project_id, current_user)

    req_text = (payload.client_request if payload and payload.client_request else project.raw_request) or ""
    brief_data = None
    if payload and payload.project_brief:
        brief_data = payload.project_brief
    elif project.artifact and project.artifact.project_brief_json:
        brief_data = ProjectBrief.model_validate_json(project.artifact.project_brief_json)

    if not brief_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Generate a Project Brief first or provide project_brief in the request body.",
        )

    try:
        checklist = await run_in_threadpool(generate_deliverables_checklist, req_text, brief_data)
    except Exception as exc:
        logger.error("Deliverables generation failed for project_id=%d: %s", project_id, type(exc).__name__)
        raise _handle_domain_error(exc) from exc

    settings = get_settings()
    artifact = _get_or_create_artifact(db, project_id)
    artifact.deliverables_json = checklist.model_dump_json()
    artifact.model_used = settings.gemini_model
    db.commit()
    return checklist


@router.post("/projects/{project_id}/clarifications/generate", response_model=ClarificationQuestionResult)
async def generate_clarifications_endpoint(
    project_id: int,
    payload: GenerateClarificationsRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project_or_404(db, project_id, current_user)

    req_text = (payload.client_request if payload and payload.client_request else project.raw_request) or ""
    brief_data = None
    if payload and payload.project_brief:
        brief_data = payload.project_brief
    elif project.artifact and project.artifact.project_brief_json:
        brief_data = ProjectBrief.model_validate_json(project.artifact.project_brief_json)

    analysis_data = (
        payload.analysis_results
        if payload and payload.analysis_results
        else _load_latest_analysis_dict(project)
    )
    if not brief_data or not analysis_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both analysis results and a Project Brief are required before generating clarifications.",
        )

    try:
        clarifications = await run_in_threadpool(
            generate_clarification_questions, req_text, brief_data, analysis_data
        )
    except Exception as exc:
        logger.error("Clarifications generation failed for project_id=%d: %s", project_id, type(exc).__name__)
        raise _handle_domain_error(exc) from exc

    settings = get_settings()
    artifact = _get_or_create_artifact(db, project_id)
    artifact.clarifications_json = clarifications.model_dump_json()
    artifact.model_used = settings.gemini_model
    db.commit()
    return clarifications


@router.post("/projects/{project_id}/report/format")
def format_report_endpoint(
    project_id: int,
    payload: FormatReportRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Pure Python formatting — ZERO Gemini API calls."""
    project = get_owned_project_or_404(db, project_id, current_user)

    art = project.artifact
    brief = (
        payload.project_brief
        if payload and payload.project_brief
        else (ProjectBrief.model_validate_json(art.project_brief_json) if art and art.project_brief_json else None)
    )
    deliverables = (
        payload.deliverables
        if payload and payload.deliverables
        else (DeliverablesChecklist.model_validate_json(art.deliverables_json) if art and art.deliverables_json else None)
    )
    clarifications = (
        payload.clarifications
        if payload and payload.clarifications
        else (ClarificationQuestionResult.model_validate_json(art.clarifications_json) if art and art.clarifications_json else None)
    )

    if not brief or not deliverables or not clarifications:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project Brief, Deliverables Checklist, and Clarification Questions are all required to format a report.",
        )

    report = format_project_report(brief, deliverables, clarifications)
    artifact = _get_or_create_artifact(db, project_id)
    artifact.copy_ready_report = report
    db.commit()
    return {"project_id": project_id, "copy_ready_report": report}


@router.post("/projects/{project_id}/complete-pipeline", response_model=CompletePipelineOut)
async def run_complete_pipeline_endpoint(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Execute Steps 1–5 end-to-end and persist analysis + all generated artifacts."""
    project = get_owned_project_or_404(db, project_id, current_user)

    try:
        result = await run_in_threadpool(generate_complete_project_report, project.raw_request)
        validated_analysis = CompleteAnalysisPayload.model_validate(result["analysis_results"])
    except Exception as exc:
        logger.error("Complete pipeline failed for project_id=%d: %s", project_id, type(exc).__name__)
        raise _handle_domain_error(exc) from exc

    settings = get_settings()
    record = AnalysisRecord(
        project_id=project.id,
        model_used=settings.gemini_model,
        response_json=json.dumps(validated_analysis.model_dump(mode="json")),
    )
    project.status = "analyzed"
    db.add(record)
    db.flush()

    artifact = _get_or_create_artifact(db, project.id)
    artifact.project_brief_json = result["project_brief"].model_dump_json()
    artifact.deliverables_json = result["deliverables"].model_dump_json()
    artifact.clarifications_json = result["clarifications"].model_dump_json()
    artifact.copy_ready_report = result["copy_ready_report"]
    artifact.model_used = settings.gemini_model

    db.commit()
    db.refresh(record)

    return CompletePipelineOut(
        project_id=project.id,
        analysis_id=record.id,
        model=settings.gemini_model,
        analysis_results=validated_analysis.model_dump(mode="json"),
        project_brief=result["project_brief"],
        deliverables=result["deliverables"],
        clarifications=result["clarifications"],
        copy_ready_report=result["copy_ready_report"],
    )
