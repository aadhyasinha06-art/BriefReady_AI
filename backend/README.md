# BriefReady Backend (FastAPI + Gemini AI)

AI-powered requirement intelligence backend integrated with Google Gemini (`google-genai`), Pydantic v2 validation, and SQLite persistence.

## Configure `.env`
Add your real credentials to `backend/.env` (see `.env.example`):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

## Run Server (PowerShell)
```powershell
cd backend
.\venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

- Health Check: `http://127.0.0.1:8000/api/health`
- Swagger Docs: `http://127.0.0.1:8000/docs`

## Run Offline Tests
```powershell
.\backend\venv\Scripts\python.exe -m unittest backend/tests/test_backend.py
```

## Key Endpoints
- `GET  /api/health` — Service & Gemini configuration status
- `POST /api/analyze` — Analyze client request via Gemini & optionally persist to SQLite
- `GET  /api/projects` — List persisted projects with latest analysis
- `POST /api/projects` — Create a draft project
- `GET  /api/projects/{id}` — Retrieve a project
- `PATCH /api/projects/{id}` — Update project fields
- `DELETE /api/projects/{id}` — Delete project and its analyses
- `GET  /api/projects/{id}/analyses` — List analysis history for a project
