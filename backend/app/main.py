from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.routes import auth_routes, mess_routes

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="MessPulse API",
    description="Smart Hostel Mess Management, QR Check-in & ML Waste Forecasting Platform — Created by Krishna Puri Goswami",
    version="1.0.0",
    contact={
        "name": "Krishna Puri Goswami",
    },
    license_info={
        "name": "MIT License",
    },
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(mess_routes.router)


@app.get("/")
def root():
    return {"status": "ok", "service": "MessPulse API"}