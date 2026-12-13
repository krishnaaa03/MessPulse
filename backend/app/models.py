from datetime import datetime, date
from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    roll_number = Column(String(30), unique=True, index=True, nullable=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="student", nullable=False)  # "student" or "admin"
    hostel_block = Column(String(20), default="Block A")
    created_at = Column(DateTime, default=datetime.utcnow)

    attendances = relationship("Attendance", back_populates="student")
    feedbacks = relationship("Feedback", back_populates="student")


class Menu(Base):
    __tablename__ = "menus"

    id = Column(Integer, primary_key=True, index=True)
    day_of_week = Column(String(15), nullable=False)  # Monday..Sunday
    meal_type = Column(String(20), nullable=False)    # Breakfast, Lunch, Dinner
    items = Column(Text, nullable=False)
    calories = Column(Integer, default=650)


class Attendance(Base):
    __tablename__ = "attendances"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    meal_date = Column(Date, default=date.today, index=True)
    meal_type = Column(String(20), nullable=False)  # Breakfast, Lunch, Dinner
    marked_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("User", back_populates="attendances")


class WasteLog(Base):
    __tablename__ = "waste_logs"

    id = Column(Integer, primary_key=True, index=True)
    log_date = Column(Date, nullable=False, index=True)
    meal_type = Column(String(20), nullable=False)  # Breakfast, Lunch, Dinner
    students_present = Column(Integer, nullable=False)
    food_prepared_kg = Column(Float, nullable=False)
    food_wasted_kg = Column(Float, nullable=False)
    is_weekend = Column(Integer, default=0)  # 0 or 1
    is_special_menu = Column(Integer, default=0)  # 0 or 1


class Feedback(Base):
    __tablename__ = "feedbacks"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    meal_type = Column(String(20), nullable=False)
    rating = Column(Integer, nullable=False)  # 1 to 5
    comment = Column(Text, nullable=False)
    sentiment_score = Column(Float, default=0.0)
    sentiment_label = Column(String(20), default="Neutral")
    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("User", back_populates="feedbacks")