"""Project CRUD, account-isolated dashboard statistics, and admin-only legacy ownership assignment."""

import json
import logging

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.security import (
    get_current_user,
    get_manageable_project_or_error,
    get_owned_project_or_404,
    is_admin,
)
from app.database.session import get_db
from app.models.project import AnalysisRecord, Project, User
from app.schemas.project import (
    AnalysisRecordOut,
    DashboardStatsOut,
    ProjectCreate,
    ProjectOut,
    ProjectUpdate,
)

logger = logging.getLogger("briefready.routes.projects")
router = APIRouter()


class AssignOwnerRequest(BaseModel):
    owner_user_id: int | None = Field(default=None, ge=1)
    owner_email: str | None = Field(default=None, min_length=5, max_length=180)


def _parse_stored_analysis(raw_json: str) -> dict:
    """Safely parse stored JSON whether it is legacy 2-field or full 7-module format."""
    data = json.loads(raw_json)
    if "classification" in data and "project_overview" not in data:
        cls = data.get("classification") or {}
        return {
            **data,
            "project_overview": cls.get("project_overview"),
            "extracted_details": cls.get("extracted_details"),
            "requirement_classification": cls.get("requirement_classification"),
        }
    return data


def _count_pending_clarifications(project: Project, latest_analysis: dict | None) -> int:
    if project.artifact and project.artifact.clarifications_json:
        try:
            clar = json.loads(project.artifact.clarifications_json)
            if isinstance(clar.get("questions"), list):
                return len(clar["questions"])
        except Exception:
            pass
    if isinstance(latest_analysis, dict):
        md = latest_analysis.get("missing_decisions") or {}
        if isinstance(md.get("missing_decisions"), list):
            return len(md["missing_decisions"])
    return 0


def _serialize_project(project: Project) -> ProjectOut:
    latest_record = project.analyses[0] if project.analyses else None
    latest_analysis = None
    latest_model = None
    if latest_record:
        latest_analysis = _parse_stored_analysis(latest_record.response_json)
        latest_model = latest_record.model_used

    has_spec = bool(
        project.artifact
        and (
            project.artifact.studio_brief_json
            or project.artifact.project_brief_json
            or project.artifact.copy_ready_report
        )
    )
    roadmap_total = len(project.roadmap_tasks) if project.roadmap_tasks else 0
    roadmap_completed = (
        sum(1 for t in project.roadmap_tasks if t.status == "completed")
        if project.roadmap_tasks
        else 0
    )

    return ProjectOut(
        id=project.id,
        owner_id=project.owner_id,
        name=project.name,
        category=project.category,
        description=project.description,
        raw_request=project.raw_request,
        status=project.status,
        has_spec=has_spec,
        pending_clarifications=_count_pending_clarifications(project, latest_analysis),
        roadmap_completed=roadmap_completed,
        roadmap_total=roadmap_total,
        latest_analysis=latest_analysis,
        latest_model=latest_model,
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


@router.get("/dashboard/stats", response_model=DashboardStatsOut)
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Account-isolated statistics computed strictly over the authenticated user's projects."""
    rows = db.scalars(select(Project).where(Project.owner_id == current_user.id)).all()
    total_projects = len(rows)
    projects_analyzed = sum(1 for p in rows if p.status == "analyzed" or len(p.analyses) > 0)
    completed_specifications = sum(
        1
        for p in rows
        if p.artifact
        and (
            p.artifact.studio_brief_json
            or p.artifact.project_brief_json
            or p.artifact.copy_ready_report
        )
    )
    pending_clarifications = sum(
        _count_pending_clarifications(
            p,
            _parse_stored_analysis(p.analyses[0].response_json) if p.analyses else None,
        )
        for p in rows
    )
    return DashboardStatsOut(
        total_projects=total_projects,
        projects_analyzed=projects_analyzed,
        completed_specifications=completed_specifications,
        pending_clarifications=pending_clarifications,
    )


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return ONLY projects owned by the authenticated user. Ownerless legacy projects are hidden."""
    rows = db.scalars(
        select(Project)
        .where(Project.owner_id == current_user.id)
        .order_by(desc(Project.updated_at))
    ).all()
    return [_serialize_project(p) for p in rows]


@router.post("/projects", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a project owned strictly by `current_user.id` (ignores any untrusted owner_id)."""
    project = Project(
        owner_id=current_user.id,
        name=payload.name.strip(),
        category=payload.category.strip() or "Web Application",
        description=payload.description.strip(),
        raw_request=payload.raw_request.strip(),
        status="draft",
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return _serialize_project(project)


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project_or_404(db, project_id, current_user)
    return _serialize_project(project)


@router.patch("/projects/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project_or_404(db, project_id, current_user)

    if payload.name is not None:
        project.name = payload.name.strip()
    if payload.category is not None:
        project.category = payload.category.strip()
    if payload.description is not None:
        project.description = payload.description.strip()
    if payload.raw_request is not None:
        project.raw_request = payload.raw_request.strip()

    db.commit()
    db.refresh(project)
    return _serialize_project(project)


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Permanently delete a single explicitly selected project.
    - Owner may delete their own project.
    - Explicitly authorized administrator may manage legacy ownerless projects.
    - Missing, foreign, and non-admin ownerless requests return 404 (no existence leak).
    """
    project = get_manageable_project_or_error(db, project_id, current_user)
    try:
        db.delete(project)
        db.commit()
        logger.info("Project deleted | project_id=%d | actor_id=%d", project_id, current_user.id)
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to permanently delete the project. No data was removed.",
        ) from exc

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/projects/{project_id}/analyses", response_model=list[AnalysisRecordOut])
def list_project_analyses(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    get_owned_project_or_404(db, project_id, current_user)

    records = db.scalars(
        select(AnalysisRecord)
        .where(AnalysisRecord.project_id == project_id)
        .order_by(desc(AnalysisRecord.created_at))
    ).all()

    return [
        AnalysisRecordOut(
            id=r.id,
            model_used=r.model_used,
            result=_parse_stored_analysis(r.response_json),
            created_at=r.created_at,
        )
        for r in records
    ]


# ── Admin-Only Legacy Project Ownership Management ──────────────
@router.get("/admin/legacy-projects", response_model=list[ProjectOut])
def list_legacy_projects_admin(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Explicitly restricted to administrator accounts. Never exposes legacy projects to normal users."""
    if not is_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges are required to view unassigned legacy projects.",
        )
    rows = db.scalars(
        select(Project)
        .where(Project.owner_id.is_(None))
        .order_by(desc(Project.updated_at))
    ).all()
    return [_serialize_project(p) for p in rows]


@router.post("/admin/projects/{project_id}/assign-owner", response_model=ProjectOut)
def assign_legacy_project_owner(
    project_id: int,
    payload: AssignOwnerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Explicit, auditable ownership assignment restricted exclusively to administrators.
    Normal users can never claim an ownerless legacy project.
    """
    if not is_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges are required to assign project ownership.",
        )

    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    target_user: User | None = None
    if payload.owner_user_id is not None:
        target_user = db.get(User, payload.owner_user_id)
    elif payload.owner_email:
        target_user = db.query(User).filter(User.email == payload.owner_email.strip().lower()).first()
    else:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Provide owner_user_id or owner_email.",
        )

    if target_user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target user not found.")

    previous_owner = project.owner_id
    project.owner_id = target_user.id
    db.commit()
    db.refresh(project)
    logger.info(
        "Ownership assigned | project_id=%d | prev_owner=%s | new_owner=%d | actor_id=%d",
        project.id,
        previous_owner,
        target_user.id,
        current_user.id,
    )
    return _serialize_project(project)
