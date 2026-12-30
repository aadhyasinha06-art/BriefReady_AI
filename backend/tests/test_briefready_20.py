"""
Offline tests for BriefReady 2.0 backend upgrades:
- Real authentication (salted scrypt + opaque hashed session tokens)
- Persistent roadmap tasks (CRUD + checkbox status across fresh sessions)
- Safe permanent project deletion (401/403 ownership guards + 204 cascade delete)
- Real dashboard statistics endpoint
Uses an isolated temporary SQLite database — ZERO Gemini calls, ZERO touches to briefready.db.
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


class BriefReady20BackendTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_br20.db"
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

    def _register(self, name="Alice Builder", email="alice@example.com", password="Password123!"):
        resp = self.client.post(
            "/api/auth/register",
            json={"full_name": name, "email": email, "password": password},
        )
        self.assertEqual(resp.status_code, 201)
        data = resp.json()
        return data["access_token"], data["user"]

    def test_auth_register_login_me_logout_and_password_hashing(self):
        token, user = self._register()
        self.assertEqual(user["email"], "alice@example.com")

        # Duplicate email rejected
        dup = self.client.post(
            "/api/auth/register",
            json={"full_name": "Alice 2", "email": "ALICE@example.com", "password": "Password123!"},
        )
        self.assertEqual(dup.status_code, 409)

        # Password is hashed with scrypt, never plaintext
        db = self.SessionLocal()
        row = db.query(User).filter(User.email == "alice@example.com").first()
        self.assertTrue(row.password_hash.startswith("scrypt$"))
        self.assertNotIn("Password123!", row.password_hash)
        db.close()

        # Wrong password rejected
        bad = self.client.post("/api/auth/login", json={"email": "alice@example.com", "password": "wrong"})
        self.assertEqual(bad.status_code, 401)

        # /me works with valid bearer token and fails without it
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        me = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["full_name"], "Alice Builder")

        # Login returns fresh token
        login = self.client.post("/api/auth/login", json={"email": "alice@example.com", "password": "Password123!"})
        self.assertEqual(login.status_code, 200)
        token2 = login.json()["access_token"]

        # Logout invalidates token
        self.assertEqual(
            self.client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token2}"}).status_code,
            204,
        )
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token2}"}).status_code,
            401,
        )

    def test_roadmap_crud_and_checkbox_persistence(self):
        tok, user = self._register("Roadmap User", "roadmap@example.com", "RoadPass1!")
        hdr = {"Authorization": f"Bearer {tok}"}

        # Create project owned by Roadmap User with analysis containing extracted features
        db = self.SessionLocal()
        p = Project(
            owner_id=user["id"],
            name="Roadmap Test App",
            category="Web Application",
            description="Test",
            raw_request="Build an app with auth and billing dashboards for small teams.",
            status="analyzed",
        )
        db.add(p)
        db.flush()
        pid = p.id
        db.add(
            AnalysisRecord(
                project_id=pid,
                model_used="gemini-3.5-flash-lite",
                response_json=json.dumps(
                    {
                        "classification": {
                            "extracted_details": {
                                "features": ["User login", "Billing dashboard"],
                                "dependencies": ["Stripe API"],
                            }
                        }
                    }
                ),
            )
        )
        db.commit()
        db.close()

        # First GET auto-seeds persistent tasks from analysis
        r0 = self.client.get(f"/api/projects/{pid}/roadmap", headers=hdr)
        self.assertEqual(r0.status_code, 200)
        tasks = r0.json()
        self.assertEqual(len(tasks), 2)
        self.assertEqual(tasks[0]["status"], "pending")

        # Toggle first task to completed
        tid = tasks[0]["id"]
        patch = self.client.patch(
            f"/api/projects/{pid}/roadmap/{tid}",
            headers=hdr,
            json={"status": "completed"},
        )
        self.assertEqual(patch.status_code, 200)
        self.assertEqual(patch.json()["status"], "completed")

        # Fresh GET confirms persistence
        r1 = self.client.get(f"/api/projects/{pid}/roadmap", headers=hdr)
        self.assertEqual(r1.status_code, 200)
        persisted = [t for t in r1.json() if t["id"] == tid][0]
        self.assertEqual(persisted["status"], "completed")

        # Create custom task
        created = self.client.post(
            f"/api/projects/{pid}/roadmap",
            headers=hdr,
            json={"title": "Write integration tests", "priority": "high", "milestone": "M3 · QA"},
        )
        self.assertEqual(created.status_code, 201)
        new_id = created.json()["id"]

        # Delete custom task
        self.assertEqual(self.client.delete(f"/api/projects/{pid}/roadmap/{new_id}", headers=hdr).status_code, 204)
        self.assertEqual(len(self.client.get(f"/api/projects/{pid}/roadmap", headers=hdr).json()), 2)

    def test_safe_permanent_deletion_enforces_auth_and_ownership(self):
        alice_tok, _ = self._register("Alice", "alice@example.com", "AlicePass1!")
        bob_tok, _ = self._register("Bob", "bob@example.com", "BobPass1!")

        # Legacy unowned project cannot be deleted
        db = self.SessionLocal()
        legacy = Project(
            name="Legacy Protected",
            category="Web",
            description="",
            raw_request="Legacy unowned project that must never be deleted.",
            status="analyzed",
            owner_id=None,
        )
        db.add(legacy)
        db.commit()
        legacy_id = legacy.id
        db.close()

        self.assertEqual(self.client.delete(f"/api/projects/{legacy_id}").status_code, 401)
        # Non-admin receives 404 (no existence leak) on ownerless legacy project
        self.assertEqual(
            self.client.delete(
                f"/api/projects/{legacy_id}",
                headers={"Authorization": f"Bearer {alice_tok}"},
            ).status_code,
            404,
        )

        # Alice creates a disposable test project with children
        create = self.client.post(
            "/api/projects",
            headers={"Authorization": f"Bearer {alice_tok}"},
            json={
                "name": "Disposable Test Project",
                "category": "SaaS",
                "description": "Created solely to test deletion.",
                "raw_request": "Disposable test project request with enough characters to pass validation.",
            },
        )
        self.assertEqual(create.status_code, 201)
        pid = create.json()["id"]

        # Add child artifact + roadmap task (authenticated as owner Alice)
        self.client.post(
            f"/api/projects/{pid}/roadmap",
            headers={"Authorization": f"Bearer {alice_tok}"},
            json={"title": "Child task"},
        )
        db = self.SessionLocal()
        db.add(ProjectArtifact(project_id=pid, copy_ready_report="temp"))
        db.commit()
        db.close()

        # Bob cannot delete Alice's project (404 prevents ID enumeration)
        self.assertEqual(
            self.client.delete(
                f"/api/projects/{pid}",
                headers={"Authorization": f"Bearer {bob_tok}"},
            ).status_code,
            404,
        )

        # Unauthenticated cannot delete Alice's project
        self.assertEqual(self.client.delete(f"/api/projects/{pid}").status_code, 401)

        # Alice deletes her own project -> 204 + cascaded children removed
        deleted = self.client.delete(
            f"/api/projects/{pid}",
            headers={"Authorization": f"Bearer {alice_tok}"},
        )
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(
            self.client.get(f"/api/projects/{pid}", headers={"Authorization": f"Bearer {alice_tok}"}).status_code,
            404,
        )

        # Authorized administrator CAN list & delete an unassigned disposable legacy project
        admin_tok, admin_user = self._register("Admin User", "admin@example.com", "AdminPass1!")
        db = self.SessionLocal()
        admin_row = db.get(User, admin_user["id"])
        admin_row.role = "admin"
        db.commit()
        db.close()

        admin_del = self.client.delete(
            f"/api/projects/{legacy_id}",
            headers={"Authorization": f"Bearer {admin_tok}"},
        )
        self.assertEqual(admin_del.status_code, 204)
        self.assertEqual(
            self.client.get(f"/api/projects/{legacy_id}", headers={"Authorization": f"Bearer {admin_tok}"}).status_code,
            404,
        )

        # Child roadmap tasks and artifacts cascaded away
        db = self.SessionLocal()
        self.assertEqual(db.query(RoadmapTask).filter(RoadmapTask.project_id == pid).count(), 0)
        self.assertEqual(db.query(ProjectArtifact).filter(ProjectArtifact.project_id == pid).count(), 0)
        db.close()

    def test_dashboard_stats_use_real_database_counts(self):
        self.assertEqual(self.client.get("/api/dashboard/stats").status_code, 401)

        tok, _ = self._register()
        hdr = {"Authorization": f"Bearer {tok}"}
        stats_empty = self.client.get("/api/dashboard/stats", headers=hdr).json()
        self.assertEqual(stats_empty["total_projects"], 0)

        r1 = self.client.post(
            "/api/projects",
            headers=hdr,
            json={
                "name": "Alpha",
                "category": "Web",
                "description": "d",
                "raw_request": "Build an alpha web application with authentication and dashboards.",
            },
        )
        pid = r1.json()["id"]
        db = self.SessionLocal()
        p = db.get(Project, pid)
        p.status = "analyzed"
        db.add(
            ProjectArtifact(
                project_id=pid,
                project_brief_json="{}",
                clarifications_json=json.dumps({"questions": [{"question": "Q1?"}, {"question": "Q2?"}]}),
            )
        )
        db.commit()
        db.close()

        stats = self.client.get("/api/dashboard/stats", headers=hdr).json()
        self.assertEqual(stats["total_projects"], 1)
        self.assertEqual(stats["projects_analyzed"], 1)
        self.assertEqual(stats["completed_specifications"], 1)
        self.assertEqual(stats["pending_clarifications"], 2)


if __name__ == "__main__":
    unittest.main()
