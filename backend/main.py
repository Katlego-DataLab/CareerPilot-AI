import os
import secrets
from datetime import date, timedelta
from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from ai import extract
from database import Application, Note, Task, engine

app = FastAPI()

@app.middleware("http")
async def require_password(request, call_next):
    password = os.getenv("APP_PASSWORD")  # not set on your computer, set online
    if password and request.method != "OPTIONS" and request.url.path != "/health":
        given = request.headers.get("x-app-password", "")
        if not secrets.compare_digest(given.encode(), password.encode()):
            return JSONResponse({"detail": "Wrong password. Refresh the page to try again."}, 401)
    return await call_next(request)

app.add_middleware(CORSMiddleware, allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")],
                   allow_methods=["*"], allow_headers=["*"])

Stage = Literal["Saved", "Applied", "Assessment", "Interview", "Offer", "Rejected"]

class TextIn(BaseModel):
    text: str = Field(min_length=1)

class TaskIn(BaseModel):
    description: str
    owner: str | None = None
    due_date: date | None = None

class NoteIn(BaseModel):
    text: str
    summary: str
    company: str | None = None
    job_title: str | None = None
    points: list[str] = []
    applied_date: date | None = None
    actions: list[TaskIn]

class ApplicationIn(BaseModel):
    company: str = Field(min_length=1)
    job_title: str | None = None
    stage: Stage = "Saved"
    applied_date: date | None = None

class ApplicationChange(BaseModel):
    stage: Stage | None = None
    applied_date: date | None = None
    followed_up: bool | None = None

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/extract")
def extract_notes(body: TextIn):
    try:
        return extract(body.text)  # nothing is saved until the user confirms
    except Exception:
        raise HTTPException(502, "The AI is busy or unavailable. Wait a minute, then try again.")

def add_application(db: Session, company: str, job_title: str | None,
                    stage: str = "Saved", applied_date: date | None = None):
    """Find or create an application, and record when it was applied for."""
    if stage == "Saved" and applied_date:
        stage = "Applied"
    elif stage not in ("Saved", "Rejected") and not applied_date:
        applied_date = date.today()
    for item in db.scalars(select(Application)):
        if (item.company.lower(), (item.job_title or "").lower()) == (company.lower(), (job_title or "").lower()):
            item.applied_date = item.applied_date or applied_date
            if item.stage == "Saved":
                item.stage = stage
            return item
    item = Application(company=company, job_title=job_title, stage=stage, applied_date=applied_date)
    db.add(item)
    return item

@app.post("/notes")
def save_note(body: NoteIn):
    with Session(engine) as db:
        note = Note(**body.model_dump(exclude={"actions", "applied_date"}))
        db.add(note)
        db.flush()
        db.add_all(Task(note_id=note.id, **a.model_dump()) for a in body.actions)
        if body.company:
            add_application(db, body.company, body.job_title, applied_date=body.applied_date)
        db.commit()
        return {"id": note.id}

@app.get("/notes")
def list_notes():
    with Session(engine) as db:
        return db.scalars(select(Note).order_by(Note.id.desc())).all()

@app.get("/tasks")
def list_tasks():
    with Session(engine) as db:
        # Done tasks are kept for 3 days, then deleted
        for task in db.scalars(select(Task).where(Task.done)):
            if task.done_at is None:
                task.done_at = date.today()
            elif task.done_at <= date.today() - timedelta(days=3):
                db.delete(task)
        db.commit()
        return db.scalars(select(Task).order_by(Task.done, Task.due_date.is_(None), Task.due_date)).all()

@app.patch("/tasks/{task_id}")
def toggle_task(task_id: int):
    with Session(engine) as db:
        task = db.get(Task, task_id)
        if not task:
            raise HTTPException(404, "Task not found")
        task.done = not task.done
        task.done_at = date.today() if task.done else None
        db.commit()
        return {"done": task.done}

@app.get("/applications")
def list_applications():
    with Session(engine) as db:
        return db.scalars(select(Application).order_by(Application.id.desc())).all()

@app.post("/applications")
def create_application(body: ApplicationIn):
    with Session(engine) as db:
        add_application(db, body.company, body.job_title, body.stage, body.applied_date)
        db.commit()
        return {"ok": True}

@app.patch("/applications/{app_id}")
def move_application(app_id: int, body: ApplicationChange):
    with Session(engine) as db:
        item = db.get(Application, app_id)
        if not item:
            raise HTTPException(404, "Application not found")
        if body.stage:
            item.stage = body.stage
            if body.stage not in ("Saved", "Rejected") and not item.applied_date:
                item.applied_date = date.today()
        if body.followed_up is not None:
            item.followed_up = body.followed_up
        if "applied_date" in body.model_fields_set:
            item.applied_date = body.applied_date
        db.commit()
        return {"stage": item.stage}
