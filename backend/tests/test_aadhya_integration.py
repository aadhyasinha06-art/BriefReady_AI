"""
Controlled integration tests proving:
1. `aadhya_engine.py` loads the ORIGINAL unmodified `Aadhya_AI_Files` 7-module pipeline.
2. ZERO `__pycache__` or `.pyc` files are created inside `Aadhya_AI_Files`.
3. `POST /api/analyze` executes `combined_analyzer.run_complete_analysis()` and returns
   all 7 validated Pydantic module outputs.
4. Full 7-module results persist cleanly in SQLite and round-trip via `GET /api/projects`.
5. Legacy 2-field records remain backward-compatible.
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

from app.database.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.project import AnalysisRecord, Project  # noqa: E402
from app.services import aadhya_engine  # noqa: E402

SAMPLE_REQUEST = (
    "I want to build an e-commerce website where customers can register, log in, "
    "browse products, add products to a shopping cart, and make online payments. "
    "I also need an admin dashboard to manage products and orders."
)


def _build_seven_module_mock_responses():
    return {
        "ProjectAnalysis": {
            "project_overview": {
                "project_type": "E-commerce website",
                "project_description": "Online store with customer accounts, cart, payments, and admin dashboard.",
                "main_objective": "Enable online product purchases and order management.",
            },
            "extracted_details": {
                "features": ["Customer registration", "Login", "Browse products", "Shopping cart", "Online payments", "Admin dashboard"],
                "pages": ["Admin dashboard"],
                "timeline": "",
                "budget": "",
                "technologies": [],
                "responsibilities": [],
                "dependencies": ["Payment gateway"],
            },
            "requirement_classification": {
                "confirmed": [
                    {"requirement": "Customer registration & login", "evidence": "customers can register, log in", "reason": "Explicitly stated."}
                ],
                "unclear": [
                    {"requirement": "Payment gateway provider", "evidence": "make online payments", "reason": "Provider not specified."}
                ],
                "missing": [
                    {"requirement": "Project deadline", "evidence": "", "reason": "No timeline stated."}
                ],
            },
        },
        "VagueDetectionResult": {
            "vague_phrases": [
                {
                    "phrase": "online payments",
                    "evidence": "make online payments.",
                    "reason": "Specific gateway and currencies are omitted.",
                    "clarification_question": "Which payment provider (e.g., Stripe, Razorpay) should be integrated?",
                }
            ]
        },
        "MissingDecisionResult": {
            "missing_decisions": [
                {
                    "decision": "Target launch deadline",
                    "reason": "Required to plan sprint scope.",
                    "impact": "Schedule expectations may drift.",
                    "clarification_question": "What is your target launch date?",
                }
            ]
        },
        "ClarityScoreResult": {
            "overall_score": 0,
            "rating": "",
            "dimensions": [
                {"dimension": "Scope", "score": 14, "reason": "Core modules named."},
                {"dimension": "Users", "score": 15, "reason": "Customers and admins clear."},
                {"dimension": "Technical", "score": 8, "reason": "No stack stated."},
                {"dimension": "Timeline", "score": 4, "reason": "Missing deadline."},
                {"dimension": "Constraints", "score": 6, "reason": "Missing budget."},
            ],
            "strengths": ["Clear core commerce flows"],
            "improvements": ["Add timeline, budget, and payment provider"],
        },
        "ScopeRiskResult": {
            "risks": [
                {
                    "risk": "Undefined payment compliance scope",
                    "evidence": "make online payments",
                    "severity": "Medium",
                    "impact": "May add integration time.",
                    "recommended_action": "Select hosted checkout provider early.",
                }
            ]
        },
        "ContradictionDependencyResult": {
            "contradictions": [],
            "dependencies": [
                {
                    "dependency": "Payment Gateway Merchant Account",
                    "related_requirement": "Online payments",
                    "evidence": "make online payments",
                    "reason": "Required to process live transactions.",
                    "impact": "Blocks checkout launch until approved.",
                }
            ],
        },
        "ScopeBoundaryResult": {
            "in_scope": [
                {"item": "Shopping cart", "evidence": "add products to a shopping cart", "reason": "Explicitly requested."}
            ],
            "out_of_scope": [],
            "not_yet_defined": [
                {"item": "Shipping carrier integration", "evidence": "", "reason": "Not mentioned in request."}
            ],
        },
    }


class AadhyaIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        db_path = Path(self.tmpdir.name) / "integration_test.db"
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
        tmp_client = TestClient(app)
        reg = tmp_client.post(
            "/api/auth/register",
            json={"full_name": "Aadhya Tester", "email": "aadhya@test.local", "password": "Password123!"},
        )
        token = reg.json()["access_token"]
        self.user_id = reg.json()["user"]["id"]
        self.client = TestClient(app, headers={"Authorization": f"Bearer {token}"})

    def tearDown(self):
        app.dependency_overrides.clear()
        self.engine.dispose()
        self.tmpdir.cleanup()

    def test_loads_original_aadhya_modules_without_pycache(self):
        fake_settings = SimpleNamespace(
            gemini_configured=True,
            gemini_api_key="offline-test-key",
            gemini_model="gemini-3.5-flash-lite",
            gemini_timeout_seconds=60.0,
            missing_gemini_vars=[],
        )
        # Mock genai.Client during module import so original Aadhya files instantiate safely offline
        with (
            patch.object(aadhya_engine, "get_settings", return_value=fake_settings),
            patch("google.genai.Client", return_value=SimpleNamespace(models=None)),
        ):
            aadhya_engine._loaded_module = None
            combined = aadhya_engine.get_aadhya_combined_analyzer()

        self.assertTrue(callable(combined.run_complete_analysis))
        self.assertIn("Aadhya_AI_Files", str(Path(combined.__file__).resolve()))
        pycache_dirs = list((aadhya_engine.AADHYA_DIR).rglob("__pycache__"))
        self.assertEqual(pycache_dirs, [], f"Unexpected __pycache__ inside Aadhya_AI_Files: {pycache_dirs}")

    def test_full_7_module_pipeline_through_analyze_endpoint(self):
        responses = _build_seven_module_mock_responses()
        call_order = []

        class FakeModels:
            def generate_content(self, **kwargs):
                cfg = kwargs.get("config")
                schema = cfg.response_schema if hasattr(cfg, "response_schema") else cfg["response_schema"]
                name = schema.__name__
                call_order.append(name)
                return SimpleNamespace(text=json.dumps(responses[name]))

        fake_client = SimpleNamespace(models=FakeModels())
        fake_settings = SimpleNamespace(
            gemini_configured=True,
            gemini_api_key="offline-test-key",
            gemini_model="gemini-3.5-flash-lite",
            gemini_timeout_seconds=60.0,
            missing_gemini_vars=[],
        )

        with (
            patch.object(aadhya_engine, "get_settings", return_value=fake_settings),
            patch.object(sys.modules["app.api.routes.analysis"], "get_settings", return_value=fake_settings),
            patch("google.genai.Client", return_value=fake_client),
        ):
            aadhya_engine._loaded_module = None
            combined = aadhya_engine.get_aadhya_combined_analyzer()
            # Ensure every loaded module uses our FakeModels client (zero live API calls!)
            for mod_name in (
                "analyzer",
                "vague_detector",
                "missing_detector",
                "clarity_scorer",
                "risk_detector",
                "contradiction_detector",
                "scope_detector",
            ):
                sys.modules[mod_name].client = fake_client

            resp = self.client.post(
                "/api/analyze",
                json={"message": SAMPLE_REQUEST, "project_name": "E-Commerce 7-Module Test", "save_project": True},
            )

        self.assertEqual(resp.status_code, 200, resp.text)
        self.assertEqual(len(call_order), 7, f"Expected all 7 modules to execute, got: {call_order}")
        body = resp.json()
        self.assertEqual(body["engine"], "Aadhya_AI_Files (7-module pipeline)")
        self.assertEqual(body["clarity_score"]["overall_score"], 47)  # Computed by original clarity_scorer.py!
        self.assertEqual(body["clarity_score"]["rating"], "Partially Clear")
        self.assertEqual(len(body["vague_detection"]["vague_phrases"]), 1)
        self.assertEqual(len(body["missing_decisions"]["missing_decisions"]), 1)
        self.assertEqual(len(body["scope_risks"]["risks"]), 1)
        self.assertEqual(len(body["contradictions_dependencies"]["dependencies"]), 1)
        self.assertEqual(len(body["scope_boundaries"]["in_scope"]), 1)

        # Verify SQLite persistence round-trip
        pid = body["project_id"]
        g = self.client.get(f"/api/projects/{pid}")
        self.assertEqual(g.status_code, 200)
        self.assertIn("clarity_score", g.json()["latest_analysis"])

    def test_legacy_2_field_record_remains_readable(self):
        db = self.TestingSession()
        p = Project(
            owner_id=self.user_id,
            name="Legacy",
            category="Web",
            description="Old",
            raw_request=SAMPLE_REQUEST,
            status="analyzed",
        )
        db.add(p)
        db.flush()
        db.add(
            AnalysisRecord(
                project_id=p.id,
                model_used="gemini-3.5-flash-lite",
                response_json=json.dumps({
                    "project_overview": {"project_type": "Web", "project_description": "Old", "main_objective": "Test"},
                    "extracted_details": {"features": ["Auth"], "pages": [], "timeline": "", "budget": "", "technologies": [], "responsibilities": [], "dependencies": []},
                }),
            )
        )
        db.commit()
        pid = p.id
        db.close()

        resp = self.client.get(f"/api/projects/{pid}")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["latest_analysis"]["project_overview"]["project_type"], "Web")

    def test_empty_and_short_requests_rejected(self):
        self.assertEqual(self.client.post("/api/analyze", json={"message": ""}).status_code, 422)
        self.assertEqual(self.client.post("/api/analyze", json={"message": "short"}).status_code, 422)

    def test_hardened_shared_client_config(self):
        fake_settings = SimpleNamespace(
            gemini_configured=True,
            gemini_api_key="offline-test-key",
            gemini_model="gemini-3.5-flash-lite",
            gemini_timeout_seconds=60.0,
            missing_gemini_vars=[],
        )
        with patch.object(aadhya_engine, "get_settings", return_value=fake_settings):
            aadhya_engine._loaded_module = None
            aadhya_engine.get_aadhya_combined_analyzer()

        shared = aadhya_engine._shared_client
        self.assertIsNotNone(shared)
        for mod_name in aadhya_engine.ANALYZER_MODULES:
            self.assertIs(sys.modules[mod_name].client, shared)
        hc = shared._api_client._httpx_client
        self.assertEqual(hc.timeout.read, 60.0)
        self.assertEqual(hc._transport._pool._max_keepalive_connections, 0)
        self.assertEqual(shared._api_client._http_options.retry_options.attempts, 1)

    def test_readerror_retries_only_failing_module_once(self):
        import httpx

        responses = _build_seven_module_mock_responses()
        calls = []
        failed_once = {"missing": False}

        class FlakySocketModels:
            def generate_content(self, **kwargs):
                cfg = kwargs.get("config")
                schema = cfg.response_schema if hasattr(cfg, "response_schema") else cfg["response_schema"]
                name = schema.__name__
                calls.append(name)
                if name == "MissingDecisionResult" and not failed_once["missing"]:
                    failed_once["missing"] = True
                    raise httpx.ReadError("TLS socket dropped mid-read")
                return SimpleNamespace(text=json.dumps(responses[name]))

        fake_client = SimpleNamespace(models=FlakySocketModels())
        fake_settings = SimpleNamespace(
            gemini_configured=True,
            gemini_api_key="offline-test-key",
            gemini_model="gemini-3.5-flash-lite",
            gemini_timeout_seconds=60.0,
            missing_gemini_vars=[],
        )
        with (
            patch.object(aadhya_engine, "get_settings", return_value=fake_settings),
            patch.object(sys.modules["app.api.routes.analysis"], "get_settings", return_value=fake_settings),
            patch.object(aadhya_engine.time, "sleep", return_value=None),
        ):
            aadhya_engine._loaded_module = None
            aadhya_engine.get_aadhya_combined_analyzer()
            for mod_name in aadhya_engine.ANALYZER_MODULES:
                sys.modules[mod_name].client = fake_client
            resp = self.client.post("/api/analyze", json={"message": SAMPLE_REQUEST, "save_project": True})

        self.assertEqual(resp.status_code, 200, resp.text)
        # Only Module 3 retried once (total 8 calls, NOT 10+)
        self.assertEqual(len(calls), 8)
        self.assertEqual(calls.count("ProjectAnalysis"), 1)
        self.assertEqual(calls.count("MissingDecisionResult"), 2)

    def test_persistent_readerror_returns_502_connection_error(self):
        import httpx

        responses = _build_seven_module_mock_responses()

        class DeadSocketModels:
            def generate_content(self, **kwargs):
                cfg = kwargs.get("config")
                schema = cfg.response_schema if hasattr(cfg, "response_schema") else cfg["response_schema"]
                if schema.__name__ == "MissingDecisionResult":
                    raise httpx.ReadError("socket reset")
                return SimpleNamespace(text=json.dumps(responses[schema.__name__]))

        fake_client = SimpleNamespace(models=DeadSocketModels())
        fake_settings = SimpleNamespace(
            gemini_configured=True,
            gemini_api_key="offline-test-key",
            gemini_model="gemini-3.5-flash-lite",
            gemini_timeout_seconds=60.0,
            missing_gemini_vars=[],
        )
        with (
            patch.object(aadhya_engine, "get_settings", return_value=fake_settings),
            patch.object(aadhya_engine.time, "sleep", return_value=None),
        ):
            aadhya_engine._loaded_module = None
            aadhya_engine.get_aadhya_combined_analyzer()
            for mod_name in aadhya_engine.ANALYZER_MODULES:
                sys.modules[mod_name].client = fake_client
            resp = self.client.post("/api/analyze", json={"message": SAMPLE_REQUEST, "save_project": True})

        self.assertEqual(resp.status_code, 502)
        self.assertEqual(resp.headers.get("X-BriefReady-Error-Kind"), "connection_error")
        self.assertEqual(resp.headers.get("X-BriefReady-Failed-Module"), "3/7 Missing Decision Detection")
        self.assertIn("Connection to Gemini was interrupted", resp.json()["detail"])
        self.assertEqual(len(self.client.get("/api/projects").json()), 0)

    def test_read_timeout_and_429_and_auth_and_404_classification(self):
        import httpx

        class FakeErr(Exception):
            def __init__(self, code, status, msg):
                super().__init__(msg)
                self.code = code
                self.status = status

        st, kind, msg = aadhya_engine.classify_upstream_error(
            httpx.ReadTimeout("timed out"), "gemini-3.5-flash-lite", "MY_SECRET_KEY", "2/7 Vague Phrase Detection"
        )
        self.assertEqual((st, kind), (504, "timeout_error"))
        self.assertIn("2/7 Vague Phrase Detection", msg)

        st, kind, msg = aadhya_engine.classify_upstream_error(
            FakeErr(429, "RESOURCE_EXHAUSTED", "quota exceeded MY_SECRET_KEY"), "gemini-3.5-flash-lite", "MY_SECRET_KEY"
        )
        self.assertEqual((st, kind), (429, "rate_limited"))
        self.assertNotIn("MY_SECRET_KEY", msg)

        st, kind, msg = aadhya_engine.classify_upstream_error(
            FakeErr(401, "UNAUTHENTICATED", "API key not valid MY_SECRET_KEY"), "gemini-3.5-flash-lite", "MY_SECRET_KEY"
        )
        self.assertEqual((st, kind), (401, "auth_error"))
        self.assertNotIn("MY_SECRET_KEY", msg)

        st, kind, msg = aadhya_engine.classify_upstream_error(
            FakeErr(404, "NOT_FOUND", "not found"), "bad-model", "MY_SECRET_KEY"
        )
        self.assertEqual((st, kind), (404, "invalid_model"))
        self.assertIn("bad-model", msg)


if __name__ == "__main__":
    unittest.main(verbosity=2)
