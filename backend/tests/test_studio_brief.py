"""
Offline verification tests for the 13-section Brief Studio mapper,
additive SQLite migration, and separated user-edit persistence.
Uses an isolated temporary SQLite database — ZERO Gemini calls,
ZERO mutations to the production `briefready.db`.
"""

import json
import os
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.project import AnalysisRecord, Project, ProjectArtifact  # noqa: E402
from app.services.studio_brief_mapper import map_to_studio_brief  # noqa: E402

EXPECTED_13_KEYS = [
    "overview",
    "problemStatement",
    "objectives",
    "functionalRequirements",
    "nonFunctionalRequirements",
    "techStack",
    "scope",
    "outOfScope",
    "deliverables",
    "assumptions",
    "constraints",
    "dependencies",
    "acceptanceCriteria",
]

SAMPLE_ECOMMERCE_REQUEST = (
    "I want to build an e-commerce website where customers can register, log in, "
    "browse products, add items to cart, and make online payments. I also need "
    "an admin dashboard to manage products and orders."
)

SAMPLE_BRIEF = {
    "project_title": "E-Commerce Website Development",
    "project_type": "E-commerce Website",
    "project_overview": "An e-commerce website with customer features and an admin dashboard.",
    "main_objective": "Enable online shopping and admin product/order management.",
    "confirmed_requirements": [
        {"requirement": "Customer registration and login", "evidence": "customers can register, log in"},
        {"requirement": "Product browsing and cart functionality", "evidence": "browse products, add items to cart"},
        {"requirement": "Online payments", "evidence": "make online payments"},
        {"requirement": "Admin dashboard for management", "evidence": "admin dashboard to manage products and orders"},
    ],
    "in_scope": [
        {"requirement": "Customer registration and login", "evidence": "customers can register, log in"},
        {"requirement": "Shopping cart", "evidence": "add items to cart"},
    ],
    "out_of_scope": [],
    "open_decisions": ["Payment Gateway Integration", "Technology Stack Selection"],
    "timeline": "",
    "budget": "",
    "technologies": [],
    "dependencies": ["Payment gateway merchant account and API credentials"],
    "responsibilities": [],
}

SAMPLE_DELIVERABLES = {
    "project_title": "E-Commerce Website Development",
    "deliverables": [
        {
            "title": "Customer Authentication System",
            "description": "Implement registration and login for customers.",
            "related_requirement": "Customer registration and login",
            "evidence": "customers can register, log in",
        },
        {
            "title": "Admin Dashboard",
            "description": "Manage store products and customer orders.",
            "related_requirement": "Admin dashboard for management",
            "evidence": "admin dashboard to manage products and orders",
        },
    ],
}

SAMPLE_CLARIFICATIONS = {
    "project_title": "E-Commerce Website Development",
    "questions": [
        {
            "question": "Which payment gateway should be integrated?",
            "related_issue": "Payment Gateway Integration",
            "reason": "Required before checkout implementation.",
            "priority": "High",
        }
    ],
}

SAMPLE_ANALYSIS = {
    "classification": {
        "project_overview": {
            "project_type": "E-commerce Website",
            "project_description": "E-commerce website.",
            "main_objective": "Sell products online.",
        },
        "extracted_details": {
            "features": ["Customer registration", "Shopping cart"],
            "pages": [],
            "timeline": "",
            "budget": "",
            "technologies": [],
            "responsibilities": [],
            "dependencies": [],
        },
        "requirement_classification": {
            "confirmed": SAMPLE_BRIEF["confirmed_requirements"],
            "unclear": [],
            "missing": [
                {"requirement": "Project Budget", "evidence": "", "reason": "No budget given."},
                {"requirement": "Project Timeline", "evidence": "", "reason": "No timeline given."},
                {"requirement": "Technology Stack", "evidence": "", "reason": "No stack given."},
            ],
        },
    },
    "scope_risks": {
        "risks": [
            {
                "risk": "Lack of payment gateway specifications",
                "evidence": "make online payments",
                "severity": "Medium",
                "impact": "Compliance rework.",
                "recommended_action": "Confirm payment gateway and PCI-DSS requirements.",
            }
        ]
    },
    "contradictions_dependencies": {
        "contradictions": [],
        "dependencies": [
            {
                "dependency": "Payment gateway merchant account and API credentials",
                "related_requirement": "make online payments",
                "evidence": "make online payments",
                "reason": "Required for transactions.",
                "impact": "Cannot process payments without credentials.",
            }
        ],
    },
    "scope_boundaries": {
        "in_scope": [{"item": "Customer registration and login", "evidence": "", "reason": ""}],
        "out_of_scope": [],
        "not_yet_defined": [
            {"item": "Payment gateway selection", "evidence": "", "reason": "Not specified by client."}
        ],
    },
}


class StudioBriefTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_studio.db"
        self.engine = create_engine(
            f"sqlite:///{self.db_path}",
            connect_args={"check_same_thread": False},
            future=True,
        )
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine, future=True)
        Base.metadata.create_all(bind=self.engine)

        def override_get_db():
            db = self.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        tmp_client = TestClient(app)
        reg = tmp_client.post(
            "/api/auth/register",
            json={"full_name": "Studio Tester", "email": "studio@test.local", "password": "Password123!"},
        )
        token = reg.json()["access_token"]
        user_id = reg.json()["user"]["id"]
        self.client = TestClient(app, headers={"Authorization": f"Bearer {token}"})

        # Seed one project owned by Studio Tester with analysis + AI artifacts
        db = self.SessionLocal()
        proj = Project(
            owner_id=user_id,
            name="ecommerce",
            category="e-commerce website",
            description="E-commerce website.",
            raw_request=SAMPLE_ECOMMERCE_REQUEST,
            status="analyzed",
        )
        db.add(proj)
        db.flush()
        self.project_id = proj.id

        db.add(
            AnalysisRecord(
                project_id=proj.id,
                model_used="gemini-3.5-flash-lite",
                response_json=json.dumps(SAMPLE_ANALYSIS),
            )
        )
        db.add(
            ProjectArtifact(
                project_id=proj.id,
                project_brief_json=json.dumps(SAMPLE_BRIEF),
                deliverables_json=json.dumps(SAMPLE_DELIVERABLES),
                clarifications_json=json.dumps(SAMPLE_CLARIFICATIONS),
                copy_ready_report="=== REPORT ===",
                model_used="gemini-3.5-flash-lite",
            )
        )
        db.commit()
        db.close()

    def tearDown(self):
        app.dependency_overrides.clear()
        self.engine.dispose()
        self.tmpdir.cleanup()

    def test_get_artifacts_maps_all_13_sections_truthfully(self):
        resp = self.client.get(f"/api/projects/{self.project_id}/artifacts")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()

        self.assertEqual(body["studio_brief_source"], "ai_mapped")
        self.assertIsNone(body["studio_brief"])
        gen = body["generated_studio_brief"]
        self.assertIsNotNone(gen)

        for key in EXPECTED_13_KEYS:
            self.assertIn(key, gen)
            self.assertTrue(gen[key].strip(), f"Section {key} must not be empty")

        self.assertIn("Customer registration and login", gen["functionalRequirements"])
        self.assertIn("Customer Authentication System", gen["deliverables"])
        self.assertIn("Not specified", gen["techStack"])
        self.assertIn("Not specified", gen["outOfScope"])
        self.assertIn("subject to stakeholder approval", gen["acceptanceCriteria"].lower())
        self.assertIn("register a new account and log in", gen["acceptanceCriteria"].lower())
        self.assertIn("browse available products", gen["acceptanceCriteria"].lower())
        self.assertIn("complete online payments", gen["acceptanceCriteria"].lower())
        self.assertIn("manage products and orders", gen["acceptanceCriteria"].lower())
        self.assertIn("Payment gateway merchant account", gen["dependencies"])
        self.assertIn("NOT confirmed requirements", gen["nonFunctionalRequirements"])

    def test_missing_fields_handled_without_hallucination(self):
        mapped = map_to_studio_brief(
            project_brief={
                "project_title": "Minimal",
                "project_type": "Other",
                "project_overview": "",
                "main_objective": "",
                "confirmed_requirements": [],
                "in_scope": [],
                "out_of_scope": [],
                "open_decisions": [],
                "timeline": "",
                "budget": "",
                "technologies": [],
                "dependencies": [],
                "responsibilities": [],
            },
            deliverables=None,
            clarifications=None,
            analysis_results={},
            raw_request="",
        )
        for key in EXPECTED_13_KEYS:
            low = mapped[key].lower()
            self.assertTrue(
                ("not specified" in low) or ("no explicit" in low) or ("requires client confirmation" in low),
                f"Section {key} should explicitly flag missing info, got: {mapped[key]}",
            )

    def test_studio_brief_save_persists_without_overwriting_ai_artifacts(self):
        # Fetch initial AI-mapped brief
        initial = self.client.get(f"/api/projects/{self.project_id}/artifacts").json()
        edited = dict(initial["generated_studio_brief"])
        edited["overview"] = "Stakeholder-approved custom overview text."
        edited["assumptions"] = "Assumption A: Client provides product CSV."

        save_resp = self.client.put(
            f"/api/projects/{self.project_id}/artifacts/brief",
            json={"studio_brief": edited},
        )
        self.assertEqual(save_resp.status_code, 200)
        saved_body = save_resp.json()
        self.assertEqual(saved_body["studio_brief_source"], "user_edited")
        self.assertEqual(saved_body["studio_brief"]["overview"], edited["overview"])

        # AI artifacts must remain untouched
        self.assertEqual(saved_body["project_brief"]["project_overview"], SAMPLE_BRIEF["project_overview"])
        self.assertEqual(len(saved_body["deliverables"]["deliverables"]), 2)
        self.assertEqual(saved_body["copy_ready_report"], "=== REPORT ===")

        # Simulate restart by querying a brand-new DB session via GET
        fresh = self.client.get(f"/api/projects/{self.project_id}/artifacts").json()
        self.assertEqual(fresh["studio_brief_source"], "user_edited")
        self.assertEqual(fresh["studio_brief"]["overview"], edited["overview"])
        self.assertEqual(fresh["studio_brief"]["assumptions"], edited["assumptions"])

        # Backward-compatible project_brief update must leave studio_brief untouched
        updated_pb = dict(SAMPLE_BRIEF)
        updated_pb["project_title"] = "Renamed Title"
        pb_resp = self.client.put(
            f"/api/projects/{self.project_id}/artifacts/brief",
            json={"project_brief": updated_pb},
        )
        self.assertEqual(pb_resp.status_code, 200)
        self.assertEqual(pb_resp.json()["project_brief"]["project_title"], "Renamed Title")
        self.assertEqual(pb_resp.json()["studio_brief"]["overview"], edited["overview"])

        # Clearing studio_brief reverts source back to ai_mapped without losing AI artifacts
        reset_resp = self.client.put(
            f"/api/projects/{self.project_id}/artifacts/brief",
            json={"clear_studio_brief": True},
        )
        self.assertEqual(reset_resp.status_code, 200)
        self.assertEqual(reset_resp.json()["studio_brief_source"], "ai_mapped")
        self.assertIsNone(reset_resp.json()["studio_brief"])
        self.assertEqual(reset_resp.json()["project_brief"]["project_title"], "Renamed Title")

    def test_empty_save_request_rejected_with_422(self):
        resp = self.client.put(f"/api/projects/{self.project_id}/artifacts/brief", json={})
        self.assertEqual(resp.status_code, 422)

    def test_additive_migration_preserves_existing_artifact_rows(self):
        legacy_db = Path(self.tmpdir.name) / "legacy.db"
        conn = sqlite3.connect(legacy_db)
        conn.execute(
            """
            CREATE TABLE project_artifacts (
                id INTEGER PRIMARY KEY,
                project_id INTEGER NOT NULL UNIQUE,
                project_brief_json TEXT,
                deliverables_json TEXT,
                clarifications_json TEXT,
                copy_ready_report TEXT,
                model_used VARCHAR(120),
                updated_at DATETIME
            )
            """
        )
        conn.execute(
            "INSERT INTO project_artifacts (id, project_id, project_brief_json, copy_ready_report) VALUES (1, 58, '{}', 'KEEP_ME')"
        )
        conn.commit()
        conn.close()

        eng = create_engine(f"sqlite:///{legacy_db}", future=True)
        with eng.begin() as c:
            cols = {row[1] for row in c.execute(text("PRAGMA table_info(project_artifacts)")).fetchall()}
            if "studio_brief_json" not in cols:
                c.execute(text("ALTER TABLE project_artifacts ADD COLUMN studio_brief_json TEXT"))
        with eng.connect() as c:
            cols_after = {row[1] for row in c.execute(text("PRAGMA table_info(project_artifacts)")).fetchall()}
            row = c.execute(text("SELECT project_id, copy_ready_report, studio_brief_json FROM project_artifacts WHERE id=1")).fetchone()
        eng.dispose()

        self.assertIn("studio_brief_json", cols_after)
        self.assertEqual(row[0], 58)
        self.assertEqual(row[1], "KEEP_ME")
        self.assertIsNone(row[2])


if __name__ == "__main__":
    unittest.main()
