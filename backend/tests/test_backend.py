"""
Offline test suite for the rebuilt BriefReady FastAPI backend.
Uses an isolated temporary SQLite database and mocked Gemini transport
so every route, schema, retry path, and error handler is verified without
consuming live API quota.
"""

from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import json
import sys
import tempfile
import unittest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.database.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.schemas.analysis import ProjectAnalysis  # noqa: E402
from app.services import analyzer  # noqa: E402

FIXTURE_PATH = Path(__file__).resolve().parent / "fixtures" / "sample_output.json"
SAMPLE_REQUEST = (
    "I want to build an e-commerce website where customers can register, log in, "
    "browse products, add items to cart, and make online payments. I also need an "
    "admin dashboard to manage products and orders."
)


class BriefReadyBackendTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        db_path = Path(self.tmpdir.name) / "test.db"
        self.engine = create_engine(
            f"sqlite:///{db_path.as_posix()}",
            connect_args={"check_same_thread": False},
        )
        self.TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        Base.metadata.create_all(bind=self.engine)

        def override_get_db():
            db = self.TestingSession()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()
        self.engine.dispose()
        self.tmpdir.cleanup()

    def test_sample_output_matches_pydantic_schema(self):
        raw = FIXTURE_PATH.read_text(encoding="utf-8")
        parsed = ProjectAnalysis.model_validate_json(raw)
        self.assertEqual(parsed.project_overview.project_type, "E-commerce website")
        self.assertIn("Admin dashboard", parsed.extracted_details.features)

    def test_health_endpoint(self):
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["application"], "BriefReady")
        self.assertIn("gemini_configured", data)

    def test_analyze_validation_rejects_short_request(self):
        resp = self.client.post("/api/analyze", json={"message": "too short"})
        self.assertEqual(resp.status_code, 422)

    def test_analyze_returns_503_when_gemini_unconfigured(self):
        fake_settings = SimpleNamespace(
            gemini_configured=False,
            missing_gemini_vars=["GEMINI_API_KEY", "GEMINI_MODEL"],
            gemini_max_attempts=3,
        )
        with patch.object(analyzer, "get_settings", return_value=fake_settings):
            resp = self.client.post("/api/analyze", json={"message": SAMPLE_REQUEST})
        self.assertEqual(resp.status_code, 503)
        self.assertIn("GEMINI_API_KEY", resp.json()["detail"])

    def test_analyze_persists_validated_gemini_response(self):
        fixture_json = FIXTURE_PATH.read_text(encoding="utf-8")

        class FakeModels:
            def generate_content(self, **_kwargs):
                return SimpleNamespace(text=fixture_json)

        fake_client = SimpleNamespace(models=FakeModels())
        fake_settings = get_settings()

        with (
            patch.object(analyzer, "_get_client", return_value=(fake_client, "gemini-3.5-flash-lite", "fake-key")),
            patch.object(
                sys.modules["app.api.routes.analysis"],
                "get_settings",
                return_value=SimpleNamespace(gemini_model="gemini-3.5-flash-lite"),
            ),
        ):
            resp = self.client.post(
                "/api/analyze",
                json={"message": SAMPLE_REQUEST, "project_name": "Test E-Commerce", "save_project": True},
            )

        self.assertEqual(resp.status_code, 200, resp.text)
        body = resp.json()
        self.assertEqual(body["model"], "gemini-3.5-flash-lite")
        self.assertIsNotNone(body["project_id"])
        self.assertIsNotNone(body["analysis_id"])
        self.assertEqual(body["project_overview"]["project_type"], "E-commerce website")

        # Verify persisted project CRUD round-trip
        pid = body["project_id"]
        get_resp = self.client.get(f"/api/projects/{pid}")
        self.assertEqual(get_resp.status_code, 200)
        self.assertEqual(get_resp.json()["name"], "Test E-Commerce")
        self.assertEqual(get_resp.json()["latest_analysis"]["project_overview"]["project_type"], "E-commerce website")

        # History endpoint
        hist_resp = self.client.get(f"/api/projects/{pid}/analyses")
        self.assertEqual(hist_resp.status_code, 200)
        self.assertEqual(len(hist_resp.json()), 1)

        # Rename & delete
        patch_resp = self.client.patch(f"/api/projects/{pid}", json={"name": "Renamed Store"})
        self.assertEqual(patch_resp.status_code, 200)
        self.assertEqual(patch_resp.json()["name"], "Renamed Store")

        del_resp = self.client.delete(f"/api/projects/{pid}")
        self.assertEqual(del_resp.status_code, 204)
        self.assertEqual(self.client.get(f"/api/projects/{pid}").status_code, 404)
        _ = fake_settings

    def test_analyze_handles_invalid_json_with_502(self):
        class BadModels:
            def generate_content(self, **_kwargs):
                return SimpleNamespace(text="{not valid json")

        with patch.object(analyzer, "_get_client", return_value=(SimpleNamespace(models=BadModels()), "gemini-3.5-flash-lite", "fake-key")):
            resp = self.client.post("/api/analyze", json={"message": SAMPLE_REQUEST})
        self.assertEqual(resp.status_code, 502)

    def test_analyze_retries_transient_503(self):
        fixture_json = json.dumps(json.loads(FIXTURE_PATH.read_text(encoding="utf-8")))
        calls = {"n": 0}

        class FlakyModels:
            def generate_content(self, **_kwargs):
                calls["n"] += 1
                if calls["n"] < 2:
                    raise RuntimeError("503 UNAVAILABLE")
                return SimpleNamespace(text=fixture_json)

        with (
            patch.object(analyzer, "_get_client", return_value=(SimpleNamespace(models=FlakyModels()), "gemini-3.5-flash-lite", "fake-key")),
            patch.object(analyzer.time, "sleep", return_value=None),
        ):
            result = analyzer.analyze_request(SAMPLE_REQUEST)
        self.assertEqual(calls["n"], 2)
        self.assertEqual(result.project_overview.project_type, "E-commerce website")

    def test_error_classification_and_secret_redaction(self):
        class FakeErr(Exception):
            def __init__(self, code, status, msg):
                super().__init__(msg)
                self.code = code
                self.status = status

        cases = [
            (FakeErr(401, "UNAUTHENTICATED", "API key not valid SECRET123"), 401, "auth_error"),
            (FakeErr(403, "PERMISSION_DENIED", "Forbidden SECRET123"), 403, "permission_error"),
            (FakeErr(404, "NOT_FOUND", "Model no longer available"), 404, "invalid_model"),
            (FakeErr(429, "RESOURCE_EXHAUSTED", "Quota exceeded"), 429, "rate_limited"),
            (FakeErr(400, "INVALID_ARGUMENT", "Bad payload"), 400, "invalid_request"),
            (FakeErr(503, "UNAVAILABLE", "Busy"), 503, "service_unavailable"),
        ]
        for exc, exp_status, exp_kind in cases:
            st, kind, msg, _retry, _details = analyzer._classify_gemini_error(
                exc, "gemini-3.5-flash-lite", "SECRET123"
            )
            self.assertEqual(st, exp_status)
            self.assertEqual(kind, exp_kind)
            self.assertNotIn("SECRET123", msg)

    def test_429_does_not_retry_and_does_not_persist_project(self):
        calls = {"n": 0}

        class QuotaErr(Exception):
            code = 429
            status = "RESOURCE_EXHAUSTED"

        class RateLimitedModels:
            def generate_content(self, **_kwargs):
                calls["n"] += 1
                raise QuotaErr(
                    "429 RESOURCE_EXHAUSTED quotaId: 'GenerateRequestsPerMinutePerProjectPerModel' "
                    "retryDelay: '18s'"
                )

        with patch.object(
            analyzer,
            "_get_client",
            return_value=(SimpleNamespace(models=RateLimitedModels()), "gemini-3.5-flash-lite", "fake-key"),
        ):
            resp = self.client.post("/api/analyze", json={"message": SAMPLE_REQUEST, "save_project": True})

        self.assertEqual(resp.status_code, 429)
        self.assertEqual(calls["n"], 1)  # ZERO retries on 429!
        self.assertIn("RPM", resp.json()["detail"])
        self.assertIn("18.0s", resp.json()["detail"])

        # Failed Gemini request MUST NOT write misleading DB rows
        projects = self.client.get("/api/projects").json()
        self.assertEqual(len(projects), 0)

    def test_sdk_internal_retries_disabled_on_client_init(self):
        captured = {}

        def fake_client_ctor(**kwargs):
            captured.update(kwargs)
            return SimpleNamespace(models=None)

        analyzer._cached_client = None
        analyzer._cached_key = None
        fake_settings = SimpleNamespace(
            gemini_configured=True,
            gemini_api_key="test-key-only",
            gemini_model="gemini-3.5-flash-lite",
            missing_gemini_vars=[],
        )
        with (
            patch.object(analyzer, "get_settings", return_value=fake_settings),
            patch.object(analyzer.genai, "Client", side_effect=fake_client_ctor),
        ):
            analyzer._get_client()

        analyzer._cached_client = None
        analyzer._cached_key = None
        self.assertIn("http_options", captured)
        self.assertEqual(captured["http_options"].retry_options.attempts, 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
