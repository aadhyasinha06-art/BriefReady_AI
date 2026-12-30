
from pydantic import BaseModel, Field


class ProjectOverview(BaseModel):
    project_type: str = Field(description="Type of project")
    project_description: str = Field(description="Brief description of the requested project")
    main_objective: str = Field(description="Main objective stated by the client")


class ExtractedDetails(BaseModel):
    features: list[str] = Field(description="Features explicitly requested")
    pages: list[str] = Field(description="Pages or screens explicitly mentioned")
    timeline: str = Field(description="Timeline or deadline mentioned, empty if absent")
    budget: str = Field(description="Budget mentioned, empty if absent")
    technologies: list[str] = Field(description="Technologies explicitly mentioned")
    responsibilities: list[str] = Field(description="Responsibilities explicitly assigned")
    dependencies: list[str] = Field(description="External resources or dependencies mentioned")


class ClassifiedRequirement(BaseModel):
    requirement: str = Field(
        description="The requirement identified from the client request"
    )
    evidence: str = Field(
        description="Exact supporting words copied from the original request. Empty if missing."
    )
    reason: str = Field(
        description="Why this requirement belongs to its assigned category"
    )


class RequirementClassification(BaseModel):
    confirmed: list[ClassifiedRequirement] = Field(
        description="Requirements explicitly and clearly stated by the client"
    )
    unclear: list[ClassifiedRequirement] = Field(
        description="Requirements mentioned by the client but lacking specific details"
    )
    missing: list[ClassifiedRequirement] = Field(
        description="Important project information not mentioned in the client request"
    )


class ProjectAnalysis(BaseModel):
    project_overview: ProjectOverview
    extracted_details: ExtractedDetails
    requirement_classification: RequirementClassification

class VaguePhrase(BaseModel):

    phrase: str = Field(
        description="Exact vague phrase from the client request"
    )

    evidence: str = Field(
        description="Exact original sentence containing the phrase"
    )

    reason: str = Field(
        description="Why the phrase lacks clarity"
    )

    clarification_question: str = Field(
        description="Question to clarify the vague phrase"
    )


class VagueDetectionResult(BaseModel):

    vague_phrases: list[VaguePhrase] = Field(
        description="Relevant vague phrases identified in the request"
    )
class MissingDecision(BaseModel):
    decision: str = Field(
        description="Important project decision that the client has not specified"
    )

    reason: str = Field(
        description="Why this decision is important for the project"
    )

    impact: str = Field(
        description="What could happen if this decision remains unresolved"
    )

    clarification_question: str = Field(
        description="A clear question to ask the client to resolve this missing decision"
    )


class MissingDecisionResult(BaseModel):
    missing_decisions: list[MissingDecision] = Field(
        description="Important project decisions that are not specified in the client request"
    )
class ClarityDimension(BaseModel):
    dimension: str = Field(
        description="Name of the clarity dimension"
    )

    score: int = Field(
        ge=0,
        le=20,
        description="Clarity score for this dimension, out of 20"
    )

    reason: str = Field(
        description="Explanation for the assigned score"
    )


class ClarityScoreResult(BaseModel):
    overall_score: int = Field(
        ge=0,
        le=100,
        description="Overall project request clarity score"
    )

    rating: str = Field(
        description="Overall clarity rating"
    )

    dimensions: list[ClarityDimension] = Field(
        description="Individual clarity scores for each dimension"
    )

    strengths: list[str] = Field(
        description="Clearly specified aspects of the client request"
    )

    improvements: list[str] = Field(
        description="Areas where the client request needs clarification"
    )   

class ScopeRisk(BaseModel):
    risk: str = Field(
        description="A potential risk identified in the client request"
    )

    evidence: str = Field(
        description="Exact supporting text from the original request, or empty if the risk comes from missing information"
    )

    severity: str = Field(
        description="Risk severity: Low, Medium, or High"
    )

    impact: str = Field(
        description="Potential impact of this risk on the project"
    )

    recommended_action: str = Field(
        description="Practical action to reduce or resolve this risk"
    )


class ScopeRiskResult(BaseModel):
    risks: list[ScopeRisk] = Field(
        description="Potential project risks identified from the client request"
    )

class Contradiction(BaseModel):
    issue: str = Field(
        description="Short description of the conflicting requirements"
    )

    evidence_1: str = Field(
        description="First exact statement from the client request"
    )

    evidence_2: str = Field(
        description="Second exact statement that conflicts with the first"
    )

    explanation: str = Field(
        description="Why these two statements contradict each other"
    )

    clarification_question: str = Field(
        description="Question to ask the client to resolve the contradiction"
    )


class Dependency(BaseModel):
    dependency: str = Field(
        description="External resource, service, access, approval, or input required by the project"
    )

    related_requirement: str = Field(
        description="Project requirement that depends on this resource"
    )

    evidence: str = Field(
        description="Exact supporting statement from the client request, or empty if the dependency is implied"
    )

    reason: str = Field(
        description="Why this dependency is needed"
    )

    impact: str = Field(
        description="What could happen if this dependency is unavailable"
    )


class ContradictionDependencyResult(BaseModel):
    contradictions: list[Contradiction] = Field(
        description="Conflicting statements or requirements found in the client request"
    )

    dependencies: list[Dependency] = Field(
        description="External dependencies required for successful project delivery"
    )




class ScopeItem(BaseModel):
    item: str = Field(
        description="A specific feature, task or requirement"
    )
    evidence: str = Field(
        default="",
        description="Exact supporting sentence from the client request. Empty if not explicitly stated."
    )
    reason: str = Field(
        description="Why this item belongs to this scope category"
    )


class ScopeBoundaryResult(BaseModel):
    in_scope: list[ScopeItem] = Field(
        description="Features and tasks explicitly requested by the client"
    )

    out_of_scope: list[ScopeItem] = Field(
        description="Features and tasks explicitly excluded by the client"
    )

    not_yet_defined: list[ScopeItem] = Field(
        description="Relevant scope decisions that the client has not specified"
    )

# ==========================================
# FEATURE 10 – EDITABLE PROJECT BRIEF
# ==========================================

class BriefRequirement(BaseModel):

    requirement: str = Field(
        description="A project requirement included in the brief"
    )

    evidence: str = Field(
        default="",
        description="Exact supporting text from the original client request"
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

    confirmed_requirements: list[BriefRequirement]

    in_scope: list[BriefRequirement]

    out_of_scope: list[BriefRequirement]

    open_decisions: list[str]

    timeline: str = Field(
        description="Explicitly provided project timeline, empty if absent"
    )

    budget: str = Field(
        description="Explicitly provided project budget, empty if absent"
    )

    technologies: list[str]

    dependencies: list[str]

    responsibilities: list[str]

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
        description="Supporting evidence from the original client request"
    )


class DeliverablesChecklist(BaseModel):

    project_title: str

    deliverables: list[Deliverable]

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

    questions: list[ClarificationQuestion]
