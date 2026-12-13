from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, Menu, Attendance, WasteLog, Feedback
from app.schemas import MenuOut, AttendanceMark, WasteLogCreate, FeedbackCreate
from app.auth import get_current_user, require_admin
from app.services.sentiment import analyze_sentiment
from app.services.ml_engine import predict_meal_waste, get_trained_model, invalidate_model_cache

router = APIRouter(prefix="/api", tags=["Mess Operations"])


# --- 1. Weekly Menu ---
@router.get("/menu", response_model=list[MenuOut])
def get_menu(db: Session = Depends(get_db)):
    return db.query(Menu).order_by(Menu.id.asc()).all()


# --- 2. QR Attendance ---
@router.post("/attendance/mark")
def mark_attendance(
    payload: AttendanceMark,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    student = db.query(User).filter(User.roll_number == payload.roll_number).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student roll number not found")

    today = date.today()
    existing = (
        db.query(Attendance)
        .filter(
            Attendance.user_id == student.id,
            Attendance.meal_date == today,
            Attendance.meal_type == payload.meal_type,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Attendance already marked for this meal today")

    record = Attendance(user_id=student.id, meal_date=today, meal_type=payload.meal_type)
    db.add(record)
    db.commit()
    return {
        "message": f"Attendance marked for {student.name} ({student.roll_number})",
        "meal_type": payload.meal_type,
        "date": str(today),
    }


@router.get("/attendance/my")
def my_attendance(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    records = (
        db.query(Attendance)
        .filter(Attendance.user_id == current_user.id)
        .order_by(Attendance.marked_at.desc())
        .limit(20)
        .all()
    )
    return [
        {"id": r.id, "meal_date": str(r.meal_date), "meal_type": r.meal_type, "marked_at": r.marked_at.isoformat()}
        for r in records
    ]


# --- 3. Waste Logs & ML Forecasting ---
@router.get("/waste/logs")
def get_waste_logs(limit: int = 30, db: Session = Depends(get_db)):
    logs = db.query(WasteLog).order_by(WasteLog.log_date.desc(), WasteLog.id.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "log_date": str(l.log_date),
            "meal_type": l.meal_type,
            "students_present": l.students_present,
            "food_prepared_kg": l.food_prepared_kg,
            "food_wasted_kg": l.food_wasted_kg,
            "is_weekend": l.is_weekend,
            "is_special_menu": l.is_special_menu,
        }
        for l in reversed(logs)
    ]


@router.post("/waste/log")
def add_waste_log(
    payload: WasteLogCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    log = WasteLog(**payload.model_dump())
    db.add(log)
    db.commit()
    db.refresh(log)
    invalidate_model_cache()
    return {"message": "Waste log recorded", "id": log.id}


@router.get("/ml/predict")
def get_waste_prediction(
    meal_type: str = "Lunch",
    day_of_week: int = 0,
    students_present: int = 420,
    food_prepared_kg: float = 180.0,
    is_special_menu: int = 0,
    db: Session = Depends(get_db),
):
    return predict_meal_waste(
        db=db,
        meal_type=meal_type,
        day_of_week=day_of_week,
        students_present=students_present,
        food_prepared_kg=food_prepared_kg,
        is_special_menu=is_special_menu,
    )


# --- 4. Feedback & Sentiment Analysis ---
@router.post("/feedback")
def submit_feedback(
    payload: FeedbackCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    score, label = analyze_sentiment(payload.comment)
    fb = Feedback(
        user_id=current_user.id,
        meal_type=payload.meal_type,
        rating=payload.rating,
        comment=payload.comment,
        sentiment_score=score,
        sentiment_label=label,
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    return {
        "id": fb.id,
        "sentiment_score": score,
        "sentiment_label": label,
        "message": "Feedback submitted successfully",
    }


@router.get("/feedback")
def list_feedback(limit: int = 20, db: Session = Depends(get_db)):
    items = db.query(Feedback).order_by(Feedback.created_at.desc()).limit(limit).all()
    return [
        {
            "id": f.id,
            "meal_type": f.meal_type,
            "rating": f.rating,
            "comment": f.comment,
            "sentiment_score": f.sentiment_score,
            "sentiment_label": f.sentiment_label,
            "created_at": f.created_at.isoformat(),
        }
        for f in items
    ]


# --- 5. Admin Analytics Summary ---
@router.get("/analytics/summary")
def analytics_summary(db: Session = Depends(get_db)):
    total_students = db.query(User).filter(User.role == "student").count()
    today_attendance = db.query(Attendance).filter(Attendance.meal_date == date.today()).count()
    avg_waste = db.query(func.avg(WasteLog.food_wasted_kg)).scalar() or 0.0
    avg_rating = db.query(func.avg(Feedback.rating)).scalar() or 0.0

    sentiment_counts = (
        db.query(Feedback.sentiment_label, func.count(Feedback.id))
        .group_by(Feedback.sentiment_label)
        .all()
    )
    sentiment_breakdown = {label: count for label, count in sentiment_counts}
    ml_info = get_trained_model(db).get("metrics", {})

    return {
        "total_students": total_students,
        "today_attendance": today_attendance,
        "avg_waste_kg": round(float(avg_waste), 2),
        "avg_rating": round(float(avg_rating), 2),
        "sentiment_breakdown": sentiment_breakdown,
        "ml_metrics": ml_info,
    }