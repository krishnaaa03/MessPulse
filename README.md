# MessPulse — Smart Hostel Mess Management & ML Waste Forecasting

**Author:** Krishna Puri Goswami | **License:** MIT

> A role-based full-stack hostel mess platform combining **QR meal check-ins**, **Scikit-learn waste forecasting**, and **TextBlob sentiment analytics** on **React + FastAPI + PostgreSQL**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-10b981?style=for-the-badge)](https://mess-pulse.vercel.app/)
[![API Docs](https://img.shields.io/badge/API%20Docs-Render-6366f1?style=for-the-badge)](https://messpulse-g2pg.onrender.com/docs)
[![CI Status](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=for-the-badge)](https://github.com/krishnaaa03/MessPulse/actions)

---

## Zero-Friction Demo for Reviewers & Interviewers

No setup or credential hunting needed — open the live app and click **Demo Student** or **Demo Admin** on the login screen:

| Role | What You Can Explore | Quick Credentials |
| :--- | :--- | :--- |
| **Student Portal** | Digital QR Meal Pass, Today's Menu + Weekly Menu, Check-in History, Meal Rating & NLP Sentiment | `student@mess.edu` / `student123` |
| **Admin Console** | KPI Cards, Waste Trend & Sentiment Charts, ML Waste Forecaster, Daily Waste Logger, QR Counter Check-in, Negative Feedback Filter | `admin@mess.edu` / `admin123` |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React + Vite + Tailwind — Vercel)"]
        UI["Login & Role Router"]
        SP["Student Portal<br/>(QR Pass, Menu, Feedback)"]
        AP["Admin Console<br/>(Charts, ML, Waste Log, Check-in)"]
    end

    subgraph Server["Backend (FastAPI + JWT/RBAC — Render / Docker)"]
        AUTH["Auth & RBAC Guard<br/>(Bcrypt + OAuth2 JWT)"]
        API["REST Endpoints<br/>(/api/menu, /attendance, /waste, /feedback)"]
        ML["ML Engine (Scikit-learn)<br/>GradientBoosting + 7-Meal Rolling Cache"]
        NLP["Sentiment Service<br/>(TextBlob Polarity)"]
    end

    subgraph Data["Persistence & CI/CD"]
        PG[("Neon PostgreSQL<br/>(500+ Students, WasteLogs, Menu)")]
        GHA["GitHub Actions CI<br/>(Pytest + Vite Build)"]
    end

    UI --> SP
    UI --> AP
    SP -->|Bearer JWT| AUTH
    AP -->|Bearer JWT| AUTH
    AUTH --> API
    API --> ML
    API --> NLP
    API <--> PG
    ML <--> PG
    GHA -.->|Tests & Builds on Push| Server
```

---

## How the ML & NLP Pipelines Work

```mermaid
sequenceDiagram
    participant Admin as Admin / Student
    participant FE as React Frontend
    participant BE as FastAPI Backend
    participant Cache as In-Memory ML Cache
    participant DB as Neon PostgreSQL

    Admin->>FE: Submit Waste Log (POST /api/waste/log)
    FE->>BE: Authenticated Request (Admin Role)
    BE->>DB: Insert WasteLog row
    BE->>Cache: invalidate_model_cache()
    Note over BE,Cache: Next forecast/analytics call rebuilds<br/>temporal rolling features & trains GBR

    Admin->>FE: Run ML Forecast (GET /api/ml/predict)
    FE->>BE: Query params (meal, day, students, planned_kg)
    BE->>Cache: get_trained_model() -> <10ms hit after warmup
    BE-->>FE: Predicted waste (kg) + Recommended cook qty (kg)
```

---

## Tech Stack & Engineering Highlights

- **Backend & Security:** FastAPI, SQLAlchemy ORM, **JWT** authentication, **Bcrypt** password hashing, strict **RBAC** (`require_admin` guard, public registration locked to `student` role, duplicate roll/email validation).
- **Machine Learning:** `GradientBoostingRegressor` (`scikit-learn`) with chronological train/test split, meal-average baseline MAE comparison, and cache invalidation on new waste entries.
- **NLP Feedback:** `TextBlob` polarity scoring classifying reviews into `Positive`, `Neutral`, and `Negative`.
- **DevOps:** Multi-environment `Dockerfile`, automated `pytest` + Vite build in `.github/workflows/ci.yml`, deployed on **Render** and **Vercel**.

---

## Project Structure

```text
MessPulse/
├── .github/workflows/ci.yml      # Automated Pytest + Frontend build CI
├── backend/
│   ├── app/
│   │   ├── routes/               # auth_routes.py, mess_routes.py
│   │   ├── services/             # ml_engine.py, sentiment.py
│   │   ├── auth.py, database.py, main.py, models.py, schemas.py
│   ├── tests/test_api.py         # Auth, RBAC & NLP test suite
│   ├── seed_data.py              # Seeds 500 students, menu, 90-day waste & reviews
│   └── Dockerfile
├── frontend/
│   └── src/components/           # Login.jsx, StudentDashboard.jsx, AdminDashboard.jsx
├── LICENSE                       # MIT License — Krishna Puri Goswami
└── README.md
```

---

## Local Development

```bash
# 1. Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
# Add DATABASE_URL and SECRET_KEY in backend/.env
python seed_data.py
uvicorn app.main:app --reload

# 2. Frontend (in a second terminal)
cd frontend
npm install
npm run dev
```

---

## Author & License

Created by **Krishna Puri Goswami**. Licensed under the [MIT License](LICENSE).