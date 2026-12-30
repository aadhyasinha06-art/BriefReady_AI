
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.analyzer import router as analyzer_router

app = FastAPI(
    title="BriefReady API",
    description="AI-powered Project Requirement Intelligence Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(
    analyzer_router,
    prefix="/api",
    tags=["Request Analyzer"]
)

@app.get("/")
def home():
    return {
        "message": "Welcome to BriefReady API",
        "status": "running"
    }

@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "application": "BriefReady"
    }
