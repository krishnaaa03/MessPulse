import os

# CI aur local testing ke liye isolated test DB (Neon DB ko touch nahi karega)
os.environ["DATABASE_URL"] = "sqlite:///./test_ci.db"
os.environ["SECRET_KEY"] = "test-secret-key"

from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine, SessionLocal
from app.models import User
from app.auth import hash_password

Base.metadata.drop_all(bind=engine)
Base.metadata.create_all(bind=engine)

client = TestClient(app)


def test_health_check():
    res = client.get("/")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_register_enforces_student_role_and_unique_roll():
    payload = {
        "name": "CI Student",
        "email": "ci_student@mess.edu",
        "password": "password123",
        "roll_number": "CI202601",
        "role": "admin",  # Privilege escalation attempt
    }
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 200
    assert res.json()["user"]["role"] == "student"

    # Duplicate roll number should return 400
    dup = client.post("/api/auth/register", json={
        "name": "CI Student 2",
        "email": "ci_student2@mess.edu",
        "password": "password123",
        "roll_number": "CI202601",
    })
    assert dup.status_code == 400


def test_rbac_blocks_student_from_admin_route():
    login = client.post("/api/auth/login", json={
        "email": "ci_student@mess.edu",
        "password": "password123",
    })
    token = login.json()["access_token"]

    res = client.post(
        "/api/attendance/mark",
        json={"roll_number": "CI202601", "meal_type": "Lunch"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 403


def test_feedback_sentiment_analysis():
    login = client.post("/api/auth/login", json={
        "email": "ci_student@mess.edu",
        "password": "password123",
    })
    token = login.json()["access_token"]

    res = client.post(
        "/api/feedback",
        json={"meal_type": "Lunch", "rating": 5, "comment": "The food was amazing and delicious!"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200
    assert res.json()["sentiment_label"] == "Positive"