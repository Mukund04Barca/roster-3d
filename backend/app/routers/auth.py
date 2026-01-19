from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

# Temporary in-memory users (matches your requirement)
USERS = {
    "sumeet@bank.com": {
        "password": "sumeet123",
        "role": "manager",
        "name": "Sumeet"
    },
    "mukund@bank.com": {
        "password": "mukund123",
        "role": "admin",
        "name": "Mukund"
    }
}

class LoginRequest(BaseModel):
    email: str
    password: str

class LoginResponse(BaseModel):
    name: str
    role: str
    token: str

@router.post("/login", response_model=LoginResponse)
def login(data: LoginRequest):
    user = USERS.get(data.email)
    if not user or user["password"] != data.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    # simple token for now (we’ll replace with JWT later)
    return {
        "name": user["name"],
        "role": user["role"],
        "token": f"mock-token-{data.email}"
    }

@router.get("/health")
def health():
    return {"status": "Auth OK"}
