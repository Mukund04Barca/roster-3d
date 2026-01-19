from fastapi import FastAPI
from app.routers import auth, roster, allowance

app = FastAPI(title="Roster Management System")

app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(roster.router, prefix="/roster", tags=["Roster"])
app.include_router(allowance.router, prefix="/allowance", tags=["Allowance"])

@app.get("/")
def root():
    return {"status": "Roster backend running"}
