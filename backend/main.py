from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from models import PlanRequest, GenerateResponse, ShortlistRequest, ShortlistRecord
from generator import generate_floor_plan_options
from database import init_db, save_shortlist, get_shortlists

app = FastAPI(title="AI Real Estate Architect Platform - Module 1")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup_event() -> None:
    init_db()

@app.post("/generate", response_model=GenerateResponse)
def generate_floor_plans(request: PlanRequest) -> GenerateResponse:
    try:
        layouts = generate_floor_plan_options(request)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return GenerateResponse(layouts=layouts)

@app.post("/shortlist", response_model=ShortlistRecord)
def shortlist_plan(request: ShortlistRequest) -> ShortlistRecord:
    record = save_shortlist(request.layout_id, request.user_note)
    return record

@app.get("/shortlist", response_model=list[ShortlistRecord])
def read_shortlist() -> list[ShortlistRecord]:
    return get_shortlists()
