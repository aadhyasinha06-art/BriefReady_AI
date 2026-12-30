
from fastapi import APIRouter, HTTPException

from app.schemas.analyzer import AnalyzeRequest
from app.services.mock_analyzer import analyze_request

router = APIRouter()


@router.post("/analyze")
def analyze(data: AnalyzeRequest):

    try:
        result = analyze_request(data.message)
        return result

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
