
from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    message: str = Field(
        ...,
        min_length=20,
        max_length=10000,
        description="Client's project request"
    )


class AnalyzeResponse(BaseModel):
    project_name: str
    project_type: str
    message: str
    status: str
