"""Persistent Development Roadmap CRUD routes backed by SQLite."""

import json
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.security import get_current_user, get_owned_project_or_404
from app.database.session import get_db
from app.models.project import Project, RoadmapTask, User

router = APIRouter()

TaskStatus = Literal["pending", "in-progress", "completed"]
TaskPriority = Literal["high", "medium", "low"]


class RoadmapTaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=240)
    description: str = Field(default="", max_length=2000)
    milestone: str = Field(default="M1 · Foundation", max_length=120)
    priority: TaskPriority = "medium"
    status: TaskStatus = "pending"
    dependencies: str = Field(default="None", max_length=300)


class RoadmapTaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=2000)
    milestone: str | None = Field(default=None, max_length=120)
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    dependencies: str | None = Field(default=None, max_length=300)


class RoadmapTaskOut(BaseModel):
    id: int
    project_id: int
    title: str
    description: str
    milestone: str
    priority: str
    status: str
    dependencies: str
    created_at: datetime
    updated_at: datetime


def _serialize_task(task: RoadmapTask) -> RoadmapTaskOut:
    return RoadmapTaskOut(
        id=task.id,
        project_id=task.project_id,
        title=task.title,
        description=task.description,
        milestone=task.milestone,
        priority=task.priority,
        status=task.status,
        dependencies=task.dependencies,
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


def _seed_roadmap_from_analysis(db: Session, project: Project) -> list[RoadmapTask]:
    """
    Non-destructively seed initial persistent tasks from the project's latest analysis
    ONLY when the project currently has zero rows in `roadmap_tasks`.
    """
    if not project.analyses:
        return []
    try:
        data = json.loads(project.analyses[0].response_json)
    except Exception:
        return []

    cls = data.get("classification") if isinstance(data.get("classification"), dict) else data
    details = cls.get("extracted_details") if isinstance(cls.get("extracted_details"), dict) else {}
    features = details.get("features") if isinstance(details.get("features"), list) else []
    deps = details.get("dependencies") if isinstance(details.get("dependencies"), list) else []
    first_dep = str(deps[0]) if deps else "None"

    if not features:
        return []

    created: list[RoadmapTask] = []
    for idx, feat in enumerate(features[:10]):
        title = str(feat).strip()
        if not title:
            continue
        task = RoadmapTask(
            project_id=project.id,
            title=title[:240],
            description="Extracted from project analysis — confirm scope and estimates during planning.",
            milestone="M1 · Foundation" if idx < 2 else "M2 · Core Features",
            priority="high" if idx < 2 else "medium",
            status="pending",
            dependencies=first_dep[:300],
        )
        db.add(task)
        created.append(task)

    if created:
        db.commit()
        for t in created:
            db.refresh(t)
    return created


@router.get("/projects/{project_id}/roadmap", response_model=list[RoadmapTaskOut])
def list_roadmap_tasks(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project_or_404(db, project_id, current_user)

    tasks = (
        db.query(RoadmapTask)
        .filter(RoadmapTask.project_id == project_id)
        .order_by(RoadmapTask.id.asc())
        .all()
    )
    if not tasks:
        tasks = _seed_roadmap_from_analysis(db, project)

    return [_serialize_task(t) for t in tasks]


@router.post("/projects/{project_id}/roadmap", response_model=RoadmapTaskOut, status_code=status.HTTP_201_CREATED)
def create_roadmap_task(
    project_id: int,
    payload: RoadmapTaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    get_owned_project_or_404(db, project_id, current_user)

    task = RoadmapTask(
        project_id=project_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        milestone=payload.milestone.strip() or "M1 · Foundation",
        priority=payload.priority,
        status=payload.status,
        dependencies=payload.dependencies.strip() or "None",
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return _serialize_task(task)


@router.patch("/projects/{project_id}/roadmap/{task_id}", response_model=RoadmapTaskOut)
def update_roadmap_task(
    project_id: int,
    task_id: int,
    payload: RoadmapTaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    get_owned_project_or_404(db, project_id, current_user)
    task = (
        db.query(RoadmapTask)
        .filter(RoadmapTask.id == task_id, RoadmapTask.project_id == project_id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Roadmap task not found")

    if payload.title is not None:
        task.title = payload.title.strip()
    if payload.description is not None:
        task.description = payload.description.strip()
    if payload.milestone is not None:
        task.milestone = payload.milestone.strip() or "M1 · Foundation"
    if payload.priority is not None:
        task.priority = payload.priority
    if payload.status is not None:
        task.status = payload.status
    if payload.dependencies is not None:
        task.dependencies = payload.dependencies.strip() or "None"

    db.commit()
    db.refresh(task)
    return _serialize_task(task)


@router.delete("/projects/{project_id}/roadmap/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_roadmap_task(
    project_id: int,
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    get_owned_project_or_404(db, project_id, current_user)
    task = (
        db.query(RoadmapTask)
        .filter(RoadmapTask.id == task_id, RoadmapTask.project_id == project_id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Roadmap task not found")

    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
