import random
from datetime import date, timedelta
from textblob import TextBlob

from app.database import SessionLocal, engine, Base
from app.models import User, Menu, WasteLog, Feedback
from app.auth import hash_password

random.seed(42)

WEEKLY_MENU = [
    ("Monday", "Breakfast", "Aloo Paratha, Curd, Tea", 620),
    ("Monday", "Lunch", "Rajma Chawal, Jeera Aloo, Roti, Salad", 780),
    ("Monday", "Dinner", "Paneer Butter Masala, Dal Tadka, Roti, Rice", 820),
    ("Tuesday", "Breakfast", "Poha, Boiled Eggs / Sprouts, Coffee", 540),
    ("Tuesday", "Lunch", "Chole Bhature, Boondi Raita, Onion Salad", 860),
    ("Tuesday", "Dinner", "Mix Veg, Dal Makhani, Roti, Gulab Jamun", 850),
    ("Wednesday", "Breakfast", "Idli Sambar, Coconut Chutney, Tea", 520),
    ("Wednesday", "Lunch", "Kadhi Pakora, Rice, Bhindi Fry, Roti", 740),
    ("Wednesday", "Dinner", "Egg Curry / Matar Paneer, Pulao, Roti", 810),
    ("Thursday", "Breakfast", "Upma, Banana, Bread Butter, Tea", 560),
    ("Thursday", "Lunch", "Dal Fry, Aloo Gobhi, Rice, Roti, Curd", 730),
    ("Thursday", "Dinner", "Chana Masala, Jeera Rice, Roti, Kheer", 830),
    ("Friday", "Breakfast", "Masala Dosa, Sambar, Coffee", 590),
    ("Friday", "Lunch", "Veg Biryani, Raita, Mirchi Salan", 840),
    ("Friday", "Dinner", "Shahi Paneer, Dal Tadka, Naan, Rice", 890),
    ("Saturday", "Breakfast", "Puri Bhaji, Halwa, Tea", 680),
    ("Saturday", "Lunch", "Khichdi, Aloo Chokha, Papad, Curd", 690),
    ("Saturday", "Dinner", "Chilli Paneer, Fried Rice, Manchurian", 870),
    ("Sunday", "Breakfast", "Chole Kulche, Lassi, Tea", 710),
    ("Sunday", "Lunch", "Special Thali: Paneer, Dal, Pulao, Sweet", 920),
    ("Sunday", "Dinner", "Dal Tadka, Aloo Matar, Roti, Rice", 720),
]

SAMPLE_COMMENTS = [
    ("Lunch", 5, "Rajma chawal was delicious and served hot today!"),
    ("Dinner", 4, "Paneer curry tasted really good, roti was soft."),
    ("Breakfast", 2, "Poha was too dry and tea was cold."),
    ("Lunch", 5, "Special Sunday thali was amazing, loved the sweet."),
    ("Dinner", 1, "Dal was watery and rice was undercooked. Very disappointing."),
    ("Breakfast", 4, "Masala dosa and sambar were fresh and crispy."),
    ("Lunch", 3, "Average taste today, salad was okay."),
    ("Dinner", 2, "Food was too oily and spicy for dinner."),
    ("Breakfast", 5, "Best aloo paratha of the week, great job mess team!"),
    ("Lunch", 4, "Chole bhature was tasty, quick serving queue."),
    ("Dinner", 3, "Food quality is decent but portion size could be better."),
    ("Lunch", 1, "Terrible experience, stale bread and cold curry."),
]


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # 1. Admin & Demo Student
        if not db.query(User).filter(User.email == "admin@mess.edu").first():
            db.add(User(
                name="Mess Admin",
                email="admin@mess.edu",
                roll_number="ADMIN001",
                hashed_password=hash_password("admin123"),
                role="admin",
                hostel_block="Admin Block",
            ))

        demo_student = db.query(User).filter(User.email == "student@mess.edu").first()
        if not demo_student:
            demo_student = User(
                name="Aarav Sharma",
                email="student@mess.edu",
                roll_number="CS2024001",
                hashed_password=hash_password("student123"),
                role="student",
                hostel_block="Block A",
            )
            db.add(demo_student)
            db.flush()

        # 2. 500 Students (bulk insert for speed)
        existing_count = db.query(User).filter(User.role == "student").count()
        if existing_count < 500:
            default_hash = hash_password("pass123")
            blocks = ["Block A", "Block B", "Block C", "Block D"]
            new_students = [
                User(
                    name=f"Student {i}",
                    email=f"student{i}@mess.edu",
                    roll_number=f"HOSTEL24{i:04d}",
                    hashed_password=default_hash,
                    role="student",
                    hostel_block=random.choice(blocks),
                )
                for i in range(existing_count + 1, 501)
            ]
            db.bulk_save_objects(new_students)

        # 3. Weekly Menu
        if db.query(Menu).count() == 0:
            for day, meal, items, cals in WEEKLY_MENU:
                db.add(Menu(day_of_week=day, meal_type=meal, items=items, calories=cals))

        # 4. 90 Days of Realistic Waste Logs (270 rows)
        if db.query(WasteLog).count() == 0:
            today = date.today()
            meal_base = {"Breakfast": 340, "Lunch": 440, "Dinner": 410}
            for days_ago in range(90, 0, -1):
                d = today - timedelta(days=days_ago)
                is_weekend = 1 if d.weekday() >= 5 else 0
                for meal in ["Breakfast", "Lunch", "Dinner"]:
                    is_special = 1 if (d.weekday() == 6 and meal == "Lunch") or (d.weekday() == 4 and meal == "Dinner") else 0
                    # Weekend pe kam students aate hain, special menu pe zyada
                    present = meal_base[meal] - (75 if is_weekend else 0) + (45 if is_special else 0) + random.randint(-20, 20)
                    present = max(180, min(500, present))

                    # Prepared food slightly lags attendance changes -> realistic waste pattern
                    prepared_kg = round((meal_base[meal] * 0.42) + random.uniform(-6, 8), 2)
                    expected_consumed = present * 0.36 + (12 if is_special else 0)
                    noise = random.uniform(-2.5, 2.5)
                    wasted_kg = round(max(4.0, (prepared_kg - expected_consumed) + (9.0 if is_weekend else 0) + noise), 2)

                    db.add(WasteLog(
                        log_date=d,
                        meal_type=meal,
                        students_present=present,
                        food_prepared_kg=prepared_kg,
                        food_wasted_kg=wasted_kg,
                        is_weekend=is_weekend,
                        is_special_menu=is_special,
                    ))

        # 5. Sample Feedbacks with TextBlob Sentiment
        if db.query(Feedback).count() == 0:
            for i in range(36):
                meal, rating, comment = SAMPLE_COMMENTS[i % len(SAMPLE_COMMENTS)]
                polarity = round(TextBlob(comment).sentiment.polarity, 3)
                label = "Positive" if polarity > 0.1 else ("Negative" if polarity < -0.1 else "Neutral")
                db.add(Feedback(
                    user_id=demo_student.id,
                    meal_type=meal,
                    rating=rating,
                    comment=comment,
                    sentiment_score=polarity,
                    sentiment_label=label,
                ))

        db.commit()
        print("Seed completed: 500 students, 21 menu items, 270 waste logs, 36 feedbacks!")
    finally:
        db.close()


if __name__ == "__main__":
    seed()