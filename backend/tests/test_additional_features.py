"""
Comprehensive offline test suite for all integrated Additional_Features modules
(Features 10–13, complete_pipeline, prompts, schemas, REST endpoints, SQLite
ProjectArtifact persistence, zero-retry 429, bounded jittered 503 retry, and
secret redaction). Uses an isolated temporary SQLite database and mocked Gemini
transport so ZERO live quota is consumed and `backend/briefready.db` is untouched.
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
from app.prompts.brief_prompt import BRIEF_PROMPT  # noqa: E402
from app.prompts.clarification_prompt import CLARIFICATION_PROMPT  # noqa: E402
from app.prompts.deliverables_prompt import DELIVERABLES_PROMPT  # noqa: E402
from app.schemas.features import (  # noqa: E402
    ClarificationQuestionResult,
    DeliverablesChecklist,
    ProjectBrief,
)
from app.services import (  # noqa: E402
    brief_generator,
    clarification_generator,
    complete_pipeline,
    deliverables_generator,
    gemini_client,
    report_formatter,
)

SAMPLE_REQUEST = (
    "I want to build an e-commerce website with a product catalogue, "
    "shopping cart, and customer login. Online payment integration is not required. "
    "The project must be completed within 3 days."
)

SAMPLE_ANALYSIS = {
    "classification": {
        "project_overview": {
            "project_type": "E-commerce website",
            "project_description": "Store with catalogue, cart, and login.",
            "main_objective": "Sell products online without payment gateway.",
        },
        "extracted_details": {
            "features": ["Product catalogue", "Shopping cart", "Customer login"],
            "pages": [],
            "timeline": "3 days",
            "budget": "",
            "technologies": [],
            "responsibilities": [],
            "dependencies": [],
        },
        "requirement_classification": {
            "confirmed": [{"requirement": "Product catalogue", "evidence": "product catalogue", "reason": "Explicit."}],
            "unclear": [{"requirement": "Modern design", "evidence": "modern and attractive", "reason": "Subjective."}],
            "missing": [{"requirement": "Budget", "evidence": "", "reason": "Absent."}],
        },
    },
    "vague_detection": {"vague_phrases": []},
    "missing_decisions": {"missing_decisions": []},
    "clarity_score": {
        "overall_score": 62,
        "rating": "Mostly Clear",
        "dimensions": [
            {"dimension": "Scope", "score": 14, "reason": "Clear core features."},
            {"dimension": "Users", "score": 13, "reason": "Customers clear."},
            {"dimension": "Technical", "score": 10, "reason": "No stack."},
            {"dimension": "Timeline", "score": 15, "reason": "3 days stated."},
            {"dimension": "Constraints", "score": 10, "reason": "Excludes payments."},
        ],
        "strengths": ["Clear exclusions"],
        "improvements": ["Specify budget"],
    },
    "scope_risks": {"risks": []},
    "contradictions_dependencies": {"contradictions": [], "dependencies": []},
    "scope_boundaries": {
        "in_scope": [{"item": "Shopping cart", "evidence": "shopping cart", "reason": "Explicit."}],
        "out_of_scope": [{"item": "Online payments", "evidence": "not required", "reason": "Excluded."}],
        "not_yet_defined": [],
    },
}

SAMPLE_BRIEF = ProjectBrief(
    project_title="Catalogue & Cart E-Commerce Site",
    project_type="E-commerce website",
    project_overview="An e-commerce website featuring product browsing, cart management, and customer login.",
    main_objective="Deliver a functional store excluding online payment integration within 3 days.",
    confirmed_requirements=[
        {"requirement": "Product catalogue", "evidence": "product catalogue"},
        {"requirement": "Shopping cart", "evidence": "shopping cart"},
        {"requirement": "Customer login", "evidence": "customer login"},
    ],
    in_scope=[{"requirement": "Product catalogue", "evidence": "product catalogue"}],
    out_of_scope=[{"requirement": "Online payment integration", "evidence": "Online payment integration is not required."}],
    open_decisions=["Visual design references", "Hosting platform"],
    timeline="3 days",
    budget="",
    technologies=[],
    dependencies=[],
    responsibilities=[],
)

SAMPLE_DELIVERABLES = DeliverablesChecklist(
    project_title="Catalogue & Cart E-Commerce Site",
    deliverables=[
        {
            "title": "Product Catalogue Module",
            "description": "Display products with browsing support.",
            "related_requirement": "Product catalogue",
            "evidence": "product catalogue",
        }
    ],
)

SAMPLE_CLARIFICATIONS = ClarificationQuestionResult(
    project_title="Catalogue & Cart E-Commerce Site",
    questions=[
        {
            "question": "Can you share example websites representing the modern look you prefer?",
            "related_issue": "Design direction",
            "reason": "Replaces subjective wording with concrete UI benchmarks.",
            "priority": "Medium",
        }
    ],
)


class AdditionalFeaturesTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        db_path = Path(self.tmpdir.name) / "features_test.db"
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
            json={"full_name": "Features Tester", "email": "features@test.local", "password": "Password123!"},
        )
        token = reg.json()["access_token"]
        self.client = TestClient(app, headers={"Authorization": f"Bearer {token}"})

    def tearDown(self):
        app.dependency_overrides.clear()
        self.engine.dispose()
        self.tmpdir.cleanup()

    def test_prompts_contain_expected_placeholders(self):
        self.assertIn("{client_request}", BRIEF_PROMPT)
        self.assertIn("{analysis_results}", BRIEF_PROMPT)
        self.assertIn("{client_request}", DELIVERABLES_PROMPT)
        self.assertIn("{project_brief}", DELIVERABLES_PROMPT)
        self.assertIn("{client_request}", CLARIFICATION_PROMPT)
        self.assertIn("{project_brief}", CLARIFICATION_PROMPT)
        self.assertIn("{analysis_results}", CLARIFICATION_PROMPT)

    def test_report_formatter_exact_structure_zero_api_calls(self):
        report = report_formatter.format_project_report(
            SAMPLE_BRIEF, SAMPLE_DELIVERABLES, SAMPLE_CLARIFICATIONS
        )
        self.assertIn("BRIEFREADY - PROJECT REPORT", report)
        self.assertIn("Title: Catalogue & Cart E-Commerce Site", report)
        self.assertIn("Timeline: 3 days", report)
        self.assertIn("Budget: Not specified", report)
        self.assertIn("Product Catalogue Module", report)
        self.assertIn("Can you share example websites", report)

    def test_services_and_complete_pipeline_flow(self):
        def fake_gen(prompt, response_schema, step_label):
            if response_schema is ProjectBrief:
                return SAMPLE_BRIEF
            if response_schema is DeliverablesChecklist:
                return SAMPLE_DELIVERABLES
            if response_schema is ClarificationQuestionResult:
                return SAMPLE_CLARIFICATIONS
            raise AssertionError(f"Unexpected schema: {response_schema}")

        with (
            patch.object(brief_generator, "generate_structured_json", side_effect=fake_gen),
            patch.object(deliverables_generator, "generate_structured_json", side_effect=fake_gen),
            patch.object(clarification_generator, "generate_structured_json", side_effect=fake_gen),
            patch.object(complete_pipeline, "execute_complete_analysis", return_value=SAMPLE_ANALYSIS),
        ):
            res = complete_pipeline.generate_complete_project_report(SAMPLE_REQUEST)

        self.assertIn("analysis_results", res)
        self.assertEqual(res["project_brief"].project_title, "Catalogue & Cart E-Commerce Site")
        self.assertEqual(len(res["deliverables"].deliverables), 1)
        self.assertEqual(len(res["clarifications"].questions), 1)
        self.assertIn("BRIEFREADY - PROJECT REPORT", res["copy_ready_report"])

    def test_feature_rest_endpoints_and_sqlite_artifact_persistence(self):
        # Create draft project
        created = self.client.post(
            "/api/projects",
            json={
                "name": "Feature Suite Store",
                "category": "E-commerce website",
                "description": "Test project",
                "raw_request": SAMPLE_REQUEST,
            },
        )
        self.assertEqual(created.status_code, 201)
        pid = created.json()["id"]

        # Seed latest analysis row directly
        from app.models.project import AnalysisRecord

        db = self.TestingSession()
        db.add(
            AnalysisRecord(
                project_id=pid,
                model_used="gemini-3.5-flash-lite",
                response_json=json.dumps(SAMPLE_ANALYSIS),
            )
        )
        db.commit()
        db.close()

        fake_settings = SimpleNamespace(
            gemini_configured=True,
            gemini_api_key="offline-key",
            gemini_model="gemini-3.5-flash-lite",
            gemini_max_attempts=3,
            gemini_timeout_seconds=60.0,
            missing_gemini_vars=[],
        )

        with (
            patch.object(brief_generator, "generate_structured_json", return_value=SAMPLE_BRIEF),
            patch.object(deliverables_generator, "generate_structured_json", return_value=SAMPLE_DELIVERABLES),
            patch.object(clarification_generator, "generate_structured_json", return_value=SAMPLE_CLARIFICATIONS),
            patch.object(sys.modules["app.api.routes.features"], "get_settings", return_value=fake_settings),
        ):
            r_brief = self.client.post(f"/api/projects/{pid}/brief/generate", json={})
            self.assertEqual(r_brief.status_code, 200, r_brief.text)

            r_deliv = self.client.post(f"/api/projects/{pid}/deliverables/generate", json={})
            self.assertEqual(r_deliv.status_code, 200, r_deliv.text)

            r_clar = self.client.post(f"/api/projects/{pid}/clarifications/generate", json={})
            self.assertEqual(r_clar.status_code, 200, r_clar.text)

            r_rep = self.client.post(f"/api/projects/{pid}/report/format", json={})
            self.assertEqual(r_rep.status_code, 200, r_rep.text)
            self.assertIn("BRIEFREADY - PROJECT REPORT", r_rep.json()["copy_ready_report"])

            # Edit & persist brief without Gemini call
            edited = SAMPLE_BRIEF.model_dump()
            edited["project_title"] = "Updated Store Brief Title"
            r_put = self.client.put(f"/api/projects/{pid}/artifacts/brief", json={"project_brief": edited})
            self.assertEqual(r_put.status_code, 200)
            self.assertEqual(r_put.json()["project_brief"]["project_title"], "Updated Store Brief Title")

            # Verify full retrieval
            r_get = self.client.get(f"/api/projects/{pid}/artifacts")
            self.assertEqual(r_get.status_code, 200)
            self.assertIsNotNone(r_get.json()["deliverables"])
            self.assertIsNotNone(r_get.json()["clarifications"])
            self.assertIsNotNone(r_get.json()["copy_ready_report"])

    def test_complete_pipeline_endpoint(self):
        fake_out = {
            "analysis_results": SAMPLE_ANALYSIS,
            "project_brief": SAMPLE_BRIEF,
            "deliverables": SAMPLE_DELIVERABLES,
            "clarifications": SAMPLE_CLARIFICATIONS,
            "copy_ready_report": "REPORT BODY",
        }
        pid = self.client.post(
            "/api/projects",
            json={"name": "Full Pipe", "category": "Web", "description": "", "raw_request": SAMPLE_REQUEST},
        ).json()["id"]

        fake_settings = SimpleNamespace(gemini_model="gemini-3.5-flash-lite")
        with (
            patch.object(sys.modules["app.api.routes.features"], "generate_complete_project_report", return_value=fake_out),
            patch.object(sys.modules["app.api.routes.features"], "get_settings", return_value=fake_settings),
        ):
            resp = self.client.post(f"/api/projects/{pid}/complete-pipeline")
        self.assertEqual(resp.status_code, 200, resp.text)
        self.assertEqual(resp.json()["copy_ready_report"], "REPORT BODY")
        self.assertEqual(resp.json()["project_brief"]["project_title"], "Catalogue & Cart E-Commerce Site")

    def test_gemini_client_429_zero_retry_and_503_jittered_retry(self):
        class QuotaErr(Exception):
            code = 429
            status = "RESOURCE_EXHAUSTED"

        calls_429 = {"n": 0}

        class QuotaModels:
            def generate_content(self, **_kwargs):
                calls_429["n"] += 1
                raise QuotaErr("429 quota exceeded SECRET_KEY_999")

        with patch.object(
            gemini_client,
            "_get_shared_client",
            return_value=(SimpleNamespace(models=QuotaModels()), "gemini-3.5-flash-lite", "SECRET_KEY_999", 3),
        ):
            with self.assertRaises(gemini_client.GeminiServiceError) as ctx:
                gemini_client.generate_structured_json("prompt", ProjectBrief, "Brief Gen")
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertEqual(calls_429["n"], 1)  # ZERO retries!
        self.assertNotIn("SECRET_KEY_999", str(ctx.exception))

        # 503 retries once and succeeds
        calls_503 = {"n": 0}

        class FlakyModels:
            def generate_content(self, **_kwargs):
                calls_503["n"] += 1
                if calls_503["n"] == 1:
                    raise RuntimeError("503 UNAVAILABLE")
                return SimpleNamespace(text=SAMPLE_BRIEF.model_dump_json())

        with (
            patch.object(
                gemini_client,
                "_get_shared_client",
                return_value=(SimpleNamespace(models=FlakyModels()), "gemini-3.5-flash-lite", "k", 3),
            ),
            patch.object(gemini_client.time, "sleep", return_value=None),
        ):
            out = gemini_client.generate_structured_json("prompt", ProjectBrief, "Brief Gen")
        self.assertEqual(calls_503["n"], 2)
        self.assertEqual(out.project_title, "Catalogue & Cart E-Commerce Site")


if __name__ == "__main__":
    unittest.main(verbosity=2)
