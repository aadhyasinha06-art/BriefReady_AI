"""Pydantic schemas for Project persistence & CRUD endpoints."""

from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=180)
    category: str = Field(default="Web Application", max_length=100)
    description: str = Field(default="", max_length=4000)
    raw_request: str = Field(..., min_length=20, max_length=15000)


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    category: str | None = Field(default=None, max_length=100)
    description: str | None = Field(default=None, max_length=4000)
    raw_request: str | None = Field(default=None, min_length=20, max_length=15000)


class AnalysisRecordOut(BaseModel):
    id: int
    model_used: str
    result: dict[str, Any]
    created_at: datetime


class ProjectOut(BaseModel):
    id: int
    owner_id: int | None = None
    name: str
    category: str
    description: str
    raw_request: str
    status: str
    has_spec: bool = False
    pending_clarifications: int = 0
    roadmap_completed: int = 0
    roadmap_total: int = 0
    latest_analysis: dict[str, Any] | None = None
    latest_model: str | None = None
    created_at: datetime
    updated_at: datetime


class DashboardStatsOut(BaseModel):
    total_projects: int
    projects_analyzed: int
    completed_specifications: int
    pending_clarifications: int
