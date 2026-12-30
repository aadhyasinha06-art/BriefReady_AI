"""
Pydantic schemas for Additional Features 10, 11, and 12.
Preserves the exact schema definitions from `Additional_Features/schemas (1).py`.
"""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


# ==========================================
# FEATURE 10 – EDITABLE PROJECT BRIEF
# ==========================================
class BriefRequirement(BaseModel):
    requirement: str = Field(
        description="A project requirement included in the brief"
    )
    evidence: str = Field(
        default="",
        description="Exact supporting text from the original client request",
    )


class ProjectBrief(BaseModel):
    project_title: str = Field(
        description="Concise title describing the requested project"
    )
    project_type: str = Field(
        description="Type or category of the project"
    )
    project_overview: str = Field(
        description="Professional overview of the requested project"
    )
    main_objective: str = Field(
        description="Primary objective of the project"
    )
    confirmed_requirements: list[BriefRequirement] = Field(default_factory=list)
    in_scope: list[BriefRequirement] = Field(default_factory=list)
    out_of_scope: list[BriefRequirement] = Field(default_factory=list)
    open_decisions: list[str] = Field(default_factory=list)
    timeline: str = Field(
        default="",
        description="Explicitly provided project timeline, empty if absent",
    )
    budget: str = Field(
        default="",
        description="Explicitly provided project budget, empty if absent",
    )
    technologies: list[str] = Field(default_factory=list)
    dependencies: list[str] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)


# ==========================================
# FEATURE 11 – DELIVERABLES CHECKLIST
# ==========================================
class Deliverable(BaseModel):
    title: str = Field(
        description="Specific deliverable to be completed"
    )
    description: str = Field(
        description="What needs to be produced or completed"
    )
    related_requirement: str = Field(
        description="Related confirmed project requirement"
    )
    evidence: str = Field(
        default="",
        description="Supporting evidence from the original client request",
    )


class DeliverablesChecklist(BaseModel):
    project_title: str
    deliverables: list[Deliverable] = Field(default_factory=list)


# ==========================================
# FEATURE 12 – CLIENT CLARIFICATION QUESTIONS
# ==========================================
class ClarificationQuestion(BaseModel):
    question: str = Field(
        description="Clear question to ask the client"
    )
    related_issue: str = Field(
        description="Requirement or uncertainty this question addresses"
    )
    reason: str = Field(
        description="Why this clarification is important"
    )
    priority: str = Field(
        description="Priority of the question: High, Medium, or Low"
    )


class ClarificationQuestionResult(BaseModel):
    project_title: str
    questions: list[ClarificationQuestion] = Field(default_factory=list)


# ==========================================
# API REQUEST / RESPONSE CONTRACTS
# ==========================================
class GenerateBriefRequest(BaseModel):
    client_request: str | None = Field(default=None, max_length=15000)
    analysis_results: dict[str, Any] | None = None


class GenerateDeliverablesRequest(BaseModel):
    client_request: str | None = Field(default=None, max_length=15000)
    project_brief: ProjectBrief | None = None


class GenerateClarificationsRequest(BaseModel):
    client_request: str | None = Field(default=None, max_length=15000)
    project_brief: ProjectBrief | None = None
    analysis_results: dict[str, Any] | None = None


class FormatReportRequest(BaseModel):
    project_brief: ProjectBrief | None = None
    deliverables: DeliverablesChecklist | None = None
    clarifications: ClarificationQuestionResult | None = None


class StudioBriefSections(BaseModel):
    """Exact 13-section Brief Studio editor payload persisted independently from AI ProjectBrief."""

    overview: str = ""
    problemStatement: str = ""
    objectives: str = ""
    functionalRequirements: str = ""
    nonFunctionalRequirements: str = ""
    techStack: str = ""
    scope: str = ""
    outOfScope: str = ""
    deliverables: str = ""
    assumptions: str = ""
    constraints: str = ""
    dependencies: str = ""
    acceptanceCriteria: str = ""


class SaveBriefRequest(BaseModel):
    project_brief: ProjectBrief | None = None
    studio_brief: StudioBriefSections | None = None
    clear_studio_brief: bool = False


class ProjectArtifactsOut(BaseModel):
    project_id: int
    project_brief: ProjectBrief | None = None
    deliverables: DeliverablesChecklist | None = None
    clarifications: ClarificationQuestionResult | None = None
    copy_ready_report: str | None = None
    studio_brief: StudioBriefSections | None = None
    generated_studio_brief: StudioBriefSections | None = None
    studio_brief_source: str = "none"
    model_used: str | None = None
    updated_at: datetime | None = None


class CompletePipelineOut(BaseModel):
    project_id: int
    analysis_id: int
    model: str
    analysis_results: dict[str, Any]
    project_brief: ProjectBrief
    deliverables: DeliverablesChecklist
    clarifications: ClarificationQuestionResult
    copy_ready_report: str
