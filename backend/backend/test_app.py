import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
import main
from ai import Extraction
from database import Base

@pytest.fixture
def client(monkeypatch):
    # temporary database, so your real data is never touched
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    monkeypatch.setattr(main, "engine", engine)
    return TestClient(main.app)

def test_invalid_ai_response_is_rejected():
    with pytest.raises(ValueError):
        Extraction.model_validate_json('{"summary": "missing fields"}')

def test_saving_a_note_creates_task_and_application(client):
    note = {"text": "x", "summary": "Call with Acme", "company": "Acme",
            "actions": [{"description": "Send portfolio", "owner": "Me", "due_date": None}]}
    assert client.post("/notes", json=note).status_code == 200
    assert client.get("/tasks").json()[0]["description"] == "Send portfolio"
    assert client.get("/applications").json()[0]["company"] == "Acme"

def test_ai_failure_gives_clear_error(client, monkeypatch):
    def fail(text):
        raise RuntimeError("503")
    monkeypatch.setattr(main, "extract", fail)
    response = client.post("/extract", json={"text": "hello"})
    assert response.status_code == 502
    