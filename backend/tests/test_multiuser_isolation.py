"""
Comprehensive Multi-User Account Isolation & Ownership Security Tests.
Runs strictly against an isolated temporary SQLite database.
ZERO Gemini API calls. ZERO touches to production `briefready.db`.
"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.project import AnalysisRecord, Project, ProjectArtifact, RoadmapTask, User  # noqa: E402


class MultiUserIsolationTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_isolation.db"
        self.engine = create_engine(
            f"sqlite:///{self.db_path}",
            connect_args={"check_same_thread": False},
            future=True,
        )

        @event.listens_for(self.engine, "connect")
        def _fk_on(dbapi_conn, _rec):
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA foreign_keys=ON")
            cur.close()

        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine, future=True)
        Base.metadata.create_all(bind=self.engine)

        def override_get_db():
            db = self.SessionLocal()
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

    def _register(self, name, email, password="Password123!"):
        r = self.client.post(
            "/api/auth/register",
            json={"full_name": name, "email": email, "password": password},
        )
        self.assertEqual(r.status_code, 201)
        data = r.json()
        return {"Authorization": f"Bearer {data['access_token']}"}, data["user"]

    def _create_project(self, headers, name, extra_body=None):
        body = {
            "name": name,
            "category": "Web Application",
            "description": f"Description for {name}",
            "raw_request": f"Build {name} with full authentication, dashboard, and reporting.",
        }
        if extra_body:
            body.update(extra_body)
        r = self.client.post("/api/projects", headers=headers, json=body)
        self.assertEqual(r.status_code, 201)
        return r.json()

    def test_unauthenticated_requests_rejected_across_all_project_routes(self):
        self.assertEqual(self.client.get("/api/projects").status_code, 401)
        self.assertEqual(self.client.get("/api/dashboard/stats").status_code, 401)
        self.assertEqual(self.client.get("/api/projects/1").status_code, 401)
        self.assertEqual(self.client.get("/api/projects/1/artifacts").status_code, 401)
        self.assertEqual(self.client.get("/api/projects/1/roadmap").status_code, 401)
        self.assertEqual(self.client.get("/api/projects/1/analyses").status_code, 401)
        self.assertEqual(self.client.delete("/api/projects/1").status_code, 401)
        self.assertEqual(self.client.post("/api/analyze", json={"message": "Build an app with login and cart features."}).status_code, 401)
        # /api/health remains public
        self.assertEqual(self.client.get("/api/health").status_code, 200)

    def test_complete_cross_account_isolation_and_spoof_resistance(self):
        hdr_a, user_a = self._register("Account A", "a@example.com")
        hdr_b, user_b = self._register("Account B", "b@example.com")

        # Account A attempts to spoof owner_id in request body — backend MUST ignore it
        p_alpha = self._create_project(hdr_a, "Project Alpha", extra_body={"owner_id": user_b["id"]})
        p_port = self._create_project(hdr_a, "Project Portfolio")
        self.assertEqual(p_alpha["owner_id"], user_a["id"])

        p_weather = self._create_project(hdr_b, "Project Weather")
        self.assertEqual(p_weather["owner_id"], user_b["id"])

        # Seed child artifact, analysis, and roadmap task on Alpha
        db = self.SessionLocal()
        db.add(
            AnalysisRecord(
                project_id=p_alpha["id"],
                model_used="gemini-3.5-flash-lite",
                response_json=json.dumps({"classification": {"extracted_details": {"features": ["Auth"]}}}),
            )
        )
        db.add(
            ProjectArtifact(
                project_id=p_alpha["id"],
                copy_ready_report="SECRET REPORT A",
                clarifications_json=json.dumps({"questions": [{"question": "Q1?"}, {"question": "Q2?"}]}),
            )
        )
        db.add(RoadmapTask(project_id=p_alpha["id"], title="Alpha Task", status="pending"))
        db.commit()
        db.close()

        # 1. Lists are strictly isolated
        names_a = {p["name"] for p in self.client.get("/api/projects", headers=hdr_a).json()}
        names_b = {p["name"] for p in self.client.get("/api/projects", headers=hdr_b).json()}
        self.assertEqual(names_a, {"Project Alpha", "Project Portfolio"})
        self.assertEqual(names_b, {"Project Weather"})

        # 2. Dashboard statistics are strictly isolated
        stats_a = self.client.get("/api/dashboard/stats", headers=hdr_a).json()
        stats_b = self.client.get("/api/dashboard/stats", headers=hdr_b).json()
        self.assertEqual(stats_a["total_projects"], 2)
        self.assertEqual(stats_a["projects_analyzed"], 1)
        self.assertEqual(stats_a["completed_specifications"], 1)
        self.assertEqual(stats_a["pending_clarifications"], 2)
        self.assertEqual(stats_b, {"total_projects": 1, "projects_analyzed": 0, "completed_specifications": 0, "pending_clarifications": 0})

        # 3. Account B cannot read/update/delete Account A's project OR any nested resource (returns 404 — no leak!)
        aid = p_alpha["id"]
        self.assertEqual(self.client.get(f"/api/projects/{aid}", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.patch(f"/api/projects/{aid}", headers=hdr_b, json={"name": "Hacked"}).status_code, 404)
        self.assertEqual(self.client.delete(f"/api/projects/{aid}", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.get(f"/api/projects/{aid}/analyses", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.get(f"/api/projects/{aid}/artifacts", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.put(f"/api/projects/{aid}/artifacts/brief", headers=hdr_b, json={"clear_studio_brief": True}).status_code, 404)
        self.assertEqual(self.client.post(f"/api/projects/{aid}/brief/generate", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.post(f"/api/projects/{aid}/deliverables/generate", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.post(f"/api/projects/{aid}/clarifications/generate", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.post(f"/api/projects/{aid}/report/format", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.post(f"/api/projects/{aid}/complete-pipeline", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.get(f"/api/projects/{aid}/roadmap", headers=hdr_b).status_code, 404)
        self.assertEqual(self.client.post(f"/api/projects/{aid}/roadmap", headers=hdr_b, json={"title": "Sneaky"}).status_code, 404)

        # Verify Alpha wasn't modified
        alpha_fresh = self.client.get(f"/api/projects/{aid}", headers=hdr_a).json()
        self.assertEqual(alpha_fresh["name"], "Project Alpha")

        # 4. Cross-account delete on Weather by A also fails with 404
        wid = p_weather["id"]
        self.assertEqual(self.client.delete(f"/api/projects/{wid}", headers=hdr_a).status_code, 404)
        self.assertEqual(self.client.get(f"/api/projects/{wid}", headers=hdr_b).status_code, 200)

        # 5. Owner A deletes their own project Portfolio without affecting Weather
        pid = p_port["id"]
        self.assertEqual(self.client.delete(f"/api/projects/{pid}", headers=hdr_a).status_code, 204)
        self.assertEqual(len(self.client.get("/api/projects", headers=hdr_a).json()), 1)
        self.assertEqual(len(self.client.get("/api/projects", headers=hdr_b).json()), 1)

    def test_legacy_ownerless_projects_hidden_and_admin_assignment_works(self):
        hdr_a, user_a = self._register("Normal User", "user@example.com")
        hdr_admin, admin_user = self._register("Admin", "admin@example.com")
        db = self.SessionLocal()
        admin_row = db.get(User, admin_user["id"])
        admin_row.role = "admin"
        legacy = Project(
            name="Legacy Shared 58",
            category="E-Commerce",
            description="Pre-auth legacy project",
            raw_request="Build an e-commerce site with login, catalog, cart, and admin dashboard.",
            status="analyzed",
            owner_id=None,
        )
        db.add(legacy)
        db.commit()
        legacy_id = legacy.id
        db.close()

        # Normal user cannot see, read, edit, delete, or list legacy projects
        self.assertEqual(self.client.get("/api/projects", headers=hdr_a).json(), [])
        self.assertEqual(self.client.get(f"/api/projects/{legacy_id}", headers=hdr_a).status_code, 404)
        self.assertEqual(self.client.delete(f"/api/projects/{legacy_id}", headers=hdr_a).status_code, 404)
        self.assertEqual(self.client.get("/api/admin/legacy-projects", headers=hdr_a).status_code, 403)
        self.assertEqual(
            self.client.post(
                f"/api/admin/projects/{legacy_id}/assign-owner",
                headers=hdr_a,
                json={"owner_user_id": user_a["id"]},
            ).status_code,
            403,
        )

        # Admin explicitly sees legacy project and assigns it to user_a
        leg_list = self.client.get("/api/admin/legacy-projects", headers=hdr_admin)
        self.assertEqual(leg_list.status_code, 200)
        self.assertEqual(leg_list.json()[0]["id"], legacy_id)

        assigned = self.client.post(
            f"/api/admin/projects/{legacy_id}/assign-owner",
            headers=hdr_admin,
            json={"owner_email": "user@example.com"},
        )
        self.assertEqual(assigned.status_code, 200)
        self.assertEqual(assigned.json()["owner_id"], user_a["id"])

        # Now user_a owns it and sees it; admin (different user) no longer sees it in their normal list
        self.assertEqual(len(self.client.get("/api/projects", headers=hdr_a).json()), 1)
        self.assertEqual(self.client.get("/api/projects", headers=hdr_admin).json(), [])
        self.assertEqual(self.client.get("/api/admin/legacy-projects", headers=hdr_admin).json(), [])


if __name__ == "__main__":
    unittest.main()
