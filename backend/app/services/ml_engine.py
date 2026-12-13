import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error
from sqlalchemy.orm import Session

from app.models import WasteLog

MEAL_MAP = {"Breakfast": 0, "Lunch": 1, "Dinner": 2}
_MODEL_CACHE: dict | None = None


def invalidate_model_cache():
    global _MODEL_CACHE
    _MODEL_CACHE = None


def _prepare_dataframe(db: Session) -> pd.DataFrame:
    logs = db.query(WasteLog).order_by(WasteLog.log_date.asc(), WasteLog.id.asc()).all()
    if len(logs) < 20:
        return pd.DataFrame()

    df = pd.DataFrame([
        {
            "log_date": pd.to_datetime(log.log_date),
            "meal_type": log.meal_type,
            "meal_code": MEAL_MAP.get(log.meal_type, 1),
            "day_of_week": log.log_date.weekday(),
            "students_present": log.students_present,
            "food_prepared_kg": log.food_prepared_kg,
            "is_weekend": log.is_weekend,
            "is_special_menu": log.is_special_menu,
            "food_wasted_kg": log.food_wasted_kg,
        }
        for log in logs
    ])

    df["rolling_7_waste"] = (
        df.groupby("meal_type")["food_wasted_kg"]
        .transform(lambda s: s.shift(1).rolling(7, min_periods=1).mean())
    )
    df["rolling_7_waste"] = df["rolling_7_waste"].fillna(df["food_wasted_kg"].mean())
    return df


def train_and_evaluate(db: Session) -> dict:
    df = _prepare_dataframe(db)
    if df.empty:
        return {"error": "Not enough waste logs to train model"}

    features = [
        "meal_code",
        "day_of_week",
        "students_present",
        "food_prepared_kg",
        "is_weekend",
        "is_special_menu",
        "rolling_7_waste",
    ]

    split_idx = int(len(df) * 0.8)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]

    meal_means = train_df.groupby("meal_type")["food_wasted_kg"].mean().to_dict()
    baseline_preds = test_df["meal_type"].map(meal_means)
    baseline_mae = float(mean_absolute_error(test_df["food_wasted_kg"], baseline_preds))

    model = GradientBoostingRegressor(
        n_estimators=120, max_depth=3, learning_rate=0.08, random_state=42
    )
    model.fit(train_df[features], train_df["food_wasted_kg"])
    model_preds = model.predict(test_df[features])
    model_mae = float(mean_absolute_error(test_df["food_wasted_kg"], model_preds))

    improvement_pct = round(((baseline_mae - model_mae) / baseline_mae) * 100, 1) if baseline_mae > 0 else 0.0

    return {
        "model": model,
        "features": features,
        "recent_rolling_waste": df.groupby("meal_type")["food_wasted_kg"].apply(lambda s: float(s.tail(7).mean())).to_dict(),
        "metrics": {
            "train_samples": len(train_df),
            "test_samples": len(test_df),
            "baseline_mae_kg": round(baseline_mae, 2),
            "model_mae_kg": round(model_mae, 2),
            "mae_reduction_pct": improvement_pct,
        },
    }


def get_trained_model(db: Session, force_retrain: bool = False) -> dict:
    global _MODEL_CACHE
    if _MODEL_CACHE is None or force_retrain:
        trained = train_and_evaluate(db)
        if "error" in trained:
            return trained
        _MODEL_CACHE = trained
    return _MODEL_CACHE


def predict_meal_waste(
    db: Session,
    meal_type: str,
    day_of_week: int,
    students_present: int,
    food_prepared_kg: float,
    is_special_menu: int = 0,
) -> dict:
    trained = get_trained_model(db)
    if "error" in trained:
        return trained

    is_weekend = 1 if day_of_week >= 5 else 0
    rolling_waste = trained["recent_rolling_waste"].get(meal_type, 20.0)

    X_input = pd.DataFrame([{
        "meal_code": MEAL_MAP.get(meal_type, 1),
        "day_of_week": day_of_week,
        "students_present": students_present,
        "food_prepared_kg": food_prepared_kg,
        "is_weekend": is_weekend,
        "is_special_menu": is_special_menu,
        "rolling_7_waste": rolling_waste,
    }])

    predicted_waste = max(0.0, round(float(trained["model"].predict(X_input)[0]), 2))
    recommended_prepare = max(10.0, round(food_prepared_kg - (predicted_waste * 0.75), 2))

    return {
        "predicted_waste_kg": predicted_waste,
        "recommended_prepare_kg": recommended_prepare,
        "model_metrics": trained["metrics"],
    }