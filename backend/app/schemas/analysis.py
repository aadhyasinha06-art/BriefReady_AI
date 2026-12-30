"""
Pydantic schemas for BriefReady AI analysis.
Mirrors the exact `Aadhya_AI_Files/schemas (1).py` contract (all 7 modules)
without modifying any file inside `Aadhya_AI_Files`.
"""

from pydantic import BaseModel, Field


# ── Module 1: Requirement Classification ────────────────────────────────────
class ProjectOverview(BaseModel):
    project_type: str = Field(description="Type of project")
    project_description: str = Field(description="Brief description of the requested project")
    main_objective: str = Field(description="Main objective stated by the client")


class ExtractedDetails(BaseModel):
    features: list[str] = Field(default_factory=list, description="Features explicitly requested")
    pages: list[str] = Field(default_factory=list, description="Pages or screens explicitly mentioned")
    timeline: str = Field(default="", description="Timeline or deadline mentioned, empty if absent")
    budget: str = Field(default="", description="Budget mentioned, empty if absent")
    technologies: list[str] = Field(default_factory=list, description="Technologies explicitly mentioned")
    responsibilities: list[str] = Field(default_factory=list, description="Responsibilities explicitly assigned")
    dependencies: list[str] = Field(default_factory=list, description="External resources or dependencies mentioned")


class ClassifiedRequirement(BaseModel):
    requirement: str
    evidence: str = ""
    reason: str = ""


class RequirementClassification(BaseModel):
    confirmed: list[ClassifiedRequirement] = Field(default_factory=list)
    unclear: list[ClassifiedRequirement] = Field(default_factory=list)
    missing: list[ClassifiedRequirement] = Field(default_factory=list)


class ProjectAnalysis(BaseModel):
    project_overview: ProjectOverview
    extracted_details: ExtractedDetails
    requirement_classification: RequirementClassification | None = None


# ── Module 2: Vague Phrase Detection ────────────────────────────────────────
class VaguePhrase(BaseModel):
    phrase: str
    evidence: str = ""
    reason: str = ""
    clarification_question: str = ""


class VagueDetectionResult(BaseModel):
    vague_phrases: list[VaguePhrase] = Field(default_factory=list)


# ── Module 3: Missing Decision Detection ────────────────────────────────────
class MissingDecision(BaseModel):
    decision: str
    reason: str = ""
    impact: str = ""
    clarification_question: str = ""


class MissingDecisionResult(BaseModel):
    missing_decisions: list[MissingDecision] = Field(default_factory=list)


# ── Module 4: Clarity Scoring ───────────────────────────────────────────────
class ClarityDimension(BaseModel):
    dimension: str
    score: int = Field(ge=0, le=20)
    reason: str = ""


class ClarityScoreResult(BaseModel):
    overall_score: int = Field(ge=0, le=100)
    rating: str = ""
    dimensions: list[ClarityDimension] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)


# ── Module 5: Scope Risk Detection ──────────────────────────────────────────
class ScopeRisk(BaseModel):
    risk: str
    evidence: str = ""
    severity: str = ""
    impact: str = ""
    recommended_action: str = ""


class ScopeRiskResult(BaseModel):
    risks: list[ScopeRisk] = Field(default_factory=list)


# ── Module 6: Contradictions & Dependencies ─────────────────────────────────
class Contradiction(BaseModel):
    issue: str
    evidence_1: str = ""
    evidence_2: str = ""
    explanation: str = ""
    clarification_question: str = ""


class Dependency(BaseModel):
    dependency: str
    related_requirement: str = ""
    evidence: str = ""
    reason: str = ""
    impact: str = ""


class ContradictionDependencyResult(BaseModel):
    contradictions: list[Contradiction] = Field(default_factory=list)
    dependencies: list[Dependency] = Field(default_factory=list)


# ── Module 7: Scope Boundaries ──────────────────────────────────────────────
class ScopeItem(BaseModel):
    item: str
    evidence: str = ""
    reason: str = ""


class ScopeBoundaryResult(BaseModel):
    in_scope: list[ScopeItem] = Field(default_factory=list)
    out_of_scope: list[ScopeItem] = Field(default_factory=list)
    not_yet_defined: list[ScopeItem] = Field(default_factory=list)


# ── Unified 7-Module API Contracts ──────────────────────────────────────────
class CompleteAnalysisPayload(BaseModel):
    classification: ProjectAnalysis
    vague_detection: VagueDetectionResult
    missing_decisions: MissingDecisionResult
    clarity_score: ClarityScoreResult
    scope_risks: ScopeRiskResult
    contradictions_dependencies: ContradictionDependencyResult
    scope_boundaries: ScopeBoundaryResult


class AnalyzeRequest(BaseModel):
    message: str = Field(
        ...,
        min_length=20,
        max_length=15000,
        description="Unstructured client project request",
    )
    project_name: str | None = Field(
        default=None,
        max_length=180,
        description="Optional project name to persist the analysis result",
    )
    save_project: bool = Field(
        default=True,
        description="Whether to persist the analyzed request in SQLite",
    )


class AnalyzeAPIResponse(BaseModel):
    """Full 7-module response + backward-compatible top-level classification fields."""

    project_id: int | None = None
    analysis_id: int | None = None
    model: str
    engine: str = "Aadhya_AI_Files (7-module pipeline)"

    # Backward-compatible top-level aliases
    project_overview: ProjectOverview
    extracted_details: ExtractedDetails
    requirement_classification: RequirementClassification | None = None

    # All 7 original pipeline module outputs
    vague_detection: VagueDetectionResult | None = None
    missing_decisions: MissingDecisionResult | None = None
    clarity_score: ClarityScoreResult | None = None
    scope_risks: ScopeRiskResult | None = None
    contradictions_dependencies: ContradictionDependencyResult | None = None
    scope_boundaries: ScopeBoundaryResult | None = None
