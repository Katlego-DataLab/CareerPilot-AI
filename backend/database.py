import os
from datetime import date
from sqlalchemy import JSON, ForeignKey, create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

# Online: DATABASE_URL points to Postgres. On your computer: a local SQLite file.
url = os.getenv("DATABASE_URL", "sqlite:///careerpilot.db").replace("postgresql://", "postgresql+psycopg://", 1)
engine = create_engine(url, pool_pre_ping=True)

class Base(DeclarativeBase):
    pass

class Note(Base):
    __tablename__ = "notes"
    id: Mapped[int] = mapped_column(primary_key=True)
    text: Mapped[str]
    summary: Mapped[str]
    company: Mapped[str | None]
    job_title: Mapped[str | None]
    points: Mapped[list | None] = mapped_column(JSON)

class Task(Base):
    __tablename__ = "tasks"
    id: Mapped[int] = mapped_column(primary_key=True)
    note_id: Mapped[int] = mapped_column(ForeignKey("notes.id"))
    description: Mapped[str]
    owner: Mapped[str | None]
    due_date: Mapped[date | None]
    done: Mapped[bool] = mapped_column(default=False)
    done_at: Mapped[date | None]

class Application(Base):
    __tablename__ = "applications"
    id: Mapped[int] = mapped_column(primary_key=True)
    company: Mapped[str]
    job_title: Mapped[str | None]
    stage: Mapped[str] = mapped_column(default="Saved")
    applied_date: Mapped[date | None]
    followed_up: Mapped[bool] = mapped_column(default=False)

Base.metadata.create_all(engine)

# Add newer columns to an existing database without losing saved data
with engine.begin() as connection:
    for table, column, kind in [("notes", "points", "JSON"), ("applications", "applied_date", "DATE"),
                                ("applications", "followed_up", "BOOLEAN DEFAULT 0"),
                                ("tasks", "done_at", "DATE")]:
        if column not in [c["name"] for c in inspect(connection).get_columns(table)]:
            connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {kind}"))
