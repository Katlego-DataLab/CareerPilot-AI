# CareerPilot AI

**Turn messy job-search notes into summaries, action items and an organised application tracker.**

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_API-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

- **Demo video:** [Watch on Loom](https://www.loom.com/share/623461675b7e4814a1262759e85da48e)
- **Live app:** [career-pilot-ai-ccs2.vercel.app](https://career-pilot-ai-ccs2.vercel.app) (password protected because it holds my own applications; use the steps below to run your own copy)

## Why I built it
I built this as the mini project for The Innoverse's Junior Developer application. The brief asked for an AI organiser that makes sense of messy notes and keeps action items in one place.

I chose to focus on job hunting because I've been there. Details get scattered across emails, notes, voice notes and memory, and it's easy to miss a deadline or forget to follow up. CareerPilot AI is the assistant I wished I had.

## Features

- **AI capture:** paste an email or notes, or record a voice note.
- **Review before saving:** check and correct the summary, key points, dates and action items.
- **Tasks:** action items from all notes, with owner and due date where the text gives them. Completed tasks are deleted after 3 days.
- **Follow-up reminders:** applications still marked Applied after 5 days.
- **Application pipeline:** Saved, Applied, Assessment, Interview, Offer, Rejected.
- **AI notes:** searchable bullet-point notes.
- **Calendar and monthly summary:** application dates, task deadlines and current stages.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, plain CSS |
| Backend | Python, FastAPI, Pydantic |
| AI | Google Gemini API (`gemini-3.8-flash` and `gemini-3.5-flash-lite`, one as backup) |
| Database | SQLAlchemy, with SQLite locally and PostgreSQL (Neon) online |
| Voice | Browser speech recognition |
| Testing | pytest |
| Hosting | Vercel (frontend and backend) |

## How it works

```
Note or voice transcript
  -> React frontend
  -> FastAPI /extract
  -> Gemini (structured JSON, validated with Pydantic)
  -> you review and confirm
  -> database
  -> tasks, pipeline, notes and calendar
```

## Project structure

```
backend/    main.py (API), ai.py (extraction), database.py (models), test_app.py
frontend/   src/App.tsx, Calendar.tsx, VoiceButton.tsx, index.css
samples/    three test notes
```

## Run it locally

You need Python 3.12+, Node.js LTS and a free [Gemini API key](https://aistudio.google.com/apikey). These commands are for Windows PowerShell.

**Backend**

```powershell
git clone https://github.com/Katlego-DataLab/CareerPilot-AI.git
cd CareerPilot-AI
python -m venv .venv
.venv\Scripts\Activate.ps1
cd backend
pip install -r requirements.txt
```

Create `backend/.env`:

```
GEMINI_API_KEY=your_key_here
```

Then start the server:

```powershell
python -m uvicorn main:app --reload
```

**Frontend** (in a second terminal, from the project folder)

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

**Tests** (from `backend`, with the virtual environment active)

```powershell
python -m pytest -q
```

The three tests cover rejecting an invalid AI response, saving a note with its task and application, and returning a clear error when the AI fails.

## Sample notes

| File | What it tests |
|---|---|
| `1-recruiter-email.txt` | A clear deadline, a relative date ("tomorrow") and a named owner |
| `2-meeting-notes.txt` | Messy notes with no clear owner or dates |
| `3-voice-note.txt` | A spoken transcript with filler words and "next Wednesday" |

## Decisions and why

- **Separate React and FastAPI apps:** more work than a single Python app, but it keeps the screens, API, AI and data apart.
- **Review before saving:** AI can be wrong, so nothing extracted is stored until I confirm it.
- **Structured output with Pydantic:** the app gets predictable fields instead of free text.
- **Backup model:** I hit 503 "high demand" errors, so a second model is tried if the first fails.
- **SQLite locally, PostgreSQL online:** easy to run on a laptop, while online data survives restarts.
- **Password protection:** the live app holds personal information.

## How I used AI to build it

I used ChatGPT to plan the idea and compare tech stacks. I used Claude to write and update code, explain errors and guide deployment. I ran the code myself, tested the app, reported what did not work and asked for changes to the layout, tasks, notes and calendar.

## Where the AI got it wrong

In the first test, the model set a task owner to "I" instead of naming me in a consistent way. I updated the prompt so that "I" and "me" become "Me". The review screen also lets me correct any mistake before saving.

## Limitations and what I would improve

- There is one shared password and no separate user accounts.
- Voice input depends on browser support, and the browser may send audio to an online speech service.
- Notes are sent to Google's Gemini API, so avoid pasting sensitive information.
- The monthly summary shows each application's current stage, not its history.
- Saved applications cannot yet be deleted or renamed.
- Next I would add user accounts, stage history, editing and deleting, and more tests.

---

<p align="center">Built with 🤍 by <strong>Katlego Mathebula</strong></p>
