from datetime import date, datetime
from pydantic import BaseModel, Field


class UserRegister(BaseModel):
    name: str
    email: str
    password: str = Field(min_length=6)
    roll_number: str | None = None
    hostel_block: str = "Block A"
    role: str = "student"


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    roll_number: str | None
    role: str
    hostel_block: str

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class MenuOut(BaseModel):
    id: int
    day_of_week: str
    meal_type: str
    items: str
    calories: int

    class Config:
        from_attributes = True


class AttendanceMark(BaseModel):
    roll_number: str
    meal_type: str  # Breakfast, Lunch, Dinner


class WasteLogCreate(BaseModel):
    log_date: date
    meal_type: str
    students_present: int
    food_prepared_kg: float
    food_wasted_kg: float
    is_weekend: int = 0
    is_special_menu: int = 0


class FeedbackCreate(BaseModel):
    meal_type: str
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3)