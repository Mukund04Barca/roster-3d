# backend/app/routers/allowance.py

from fastapi import APIRouter

router = APIRouter()

@router.get("/health")
def allowance_health():
    return {"allowance": "ok"}
