# backend/app/routers/roster.py

from fastapi import APIRouter

router = APIRouter()

@router.get("/health")
def roster_health():
    return {"roster": "ok"}
