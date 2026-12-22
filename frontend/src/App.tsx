import { useEffect, useState } from "react";
import VoiceButton from "./VoiceButton";
import Calendar from "./Calendar";

const online = window.location.hostname !== "localhost";
const API = online ? "https://career-pilot-ai-jj4f.vercel.app" : "http://localhost:8000";

// The online version asks for your password once and remembers it in this browser
 if (online && !localStorage.getItem("password")) {
  localStorage.setItem("password", window.prompt("Password") ?? "");
}
const STAGES = ["Saved", "Applied", "Assessment", "Interview", "Offer", "Rejected"];
const PAGES = ["Dashboard", "Applications", "AI notes", "Tasks", "Calendar"];

type Action = { description: string; owner: string | null; due_date: string | null };
type Draft = { summary: string; company: string | null; job_title: string | null; points: string[]; applied_date: string | null; actions: Action[] };
type Task = Action & { id: number; done: boolean };
type Job = { id: number; company: string; job_title: string | null; stage: string; applied_date: string | null; followed_up: boolean };
type Note = { id: number; text: string; summary: string; company: string | null; job_title: string | null; points: string[] | null };

async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", "X-App-Password": localStorage.getItem("password") ?? "" },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => { throw new Error("Cannot reach the backend. Check that it is running."); });
  if (res.status === 401) localStorage.removeItem("password");
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(typeof data.detail === "string" ? data.detail : "That did not save. Check the fields and try again.");
  }
  return res.json();
}

// Today's date in local time, as YYYY-MM-DD
const day = (offset = 0) => new Date(Date.now() + offset * 86400000).toLocaleDateString("en-CA");

export default function App() {
  const [page, setPage] = useState("Dashboard");
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [filter, setFilter] = useState("open");
  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const [t, j, n] = await Promise.all([api("/tasks"), api("/applications"), api("/notes")]);
    setTasks(t); setJobs(j); setNotes(n);
  }
  async function run(work: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await work(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  useEffect(() => { run(load); }, []);

  const organise = () => run(async () => {
    const result: Draft = await api("/extract", "POST", { text });
    result.actions = result.actions.map(a => ({
      ...a, due_date: /^\d{4}-\d{2}-\d{2}$/.test(a.due_date ?? "") ? a.due_date : null,
    }));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(result.applied_date ?? "")) result.applied_date = null;
    setDraft(result);
  });
  const save = () => run(async () => {
    await api("/notes", "POST", { text, ...draft });
    setDraft(null); setText("");
    await load();
  });
  const edit = (i: number, change: Partial<Action>) =>
    setDraft({ ...draft!, actions: draft!.actions.map((a, n) => (n === i ? { ...a, ...change } : a)) });
  const change = (path: string, body?: unknown, method = "PATCH") =>
    run(async () => { await api(path, method, body); await load(); });

  const open = tasks.filter(t => !t.done);
  const cards = [
    ["Applications", jobs.length, "mint"],
    ["At interview stage", jobs.filter(j => j.stage === "Interview").length, "lavender"],
    ["Pending tasks", open.length, "peach"],
    ["Due in 7 days", open.filter(t => t.due_date && t.due_date >= day() && t.due_date <= day(7)).length, "mint"],
  ] as const;

  // Applied 5 or more days ago, still waiting, and not followed up yet
  const followUps = jobs.filter(j => j.stage === "Applied" && !j.followed_up && j.applied_date && j.applied_date <= day(-5));

  const taskList = (
    <section>
      {followUps.length > 0 && <h2>Follow up with companies</h2>}
      {followUps.map(j => (
        <label className="task" key={j.id}>
          <input type="checkbox" checked={false} onChange={() => change(`/applications/${j.id}`, { followed_up: true })} />
          <span>
            <strong>Follow up with {j.company}: is the {j.job_title ?? "position"} still open?</strong>
            <small>Applied on {j.applied_date}</small>
          </span>
        </label>
      ))}
      <h2>My tasks</h2>
      {[["open", "All"], ["done", "Done"]].map(([key, label]) => (
        <button key={key} className={filter === key ? "" : "quiet"} onClick={() => setFilter(key)}>{label}</button>
      ))}
      {tasks.filter(t => t.done === (filter === "done")).map(t => (
        <label className="task" key={t.id}>
          <input type="checkbox" checked={t.done} onChange={() => change(`/tasks/${t.id}`)} />
          <span>
            <strong>{t.description}</strong>
            <small>
              Owner: {t.owner ?? "unknown"}. Due: {t.due_date ?? "no date"}
              {!t.done && t.due_date && t.due_date < day() && <b> (overdue)</b>}
            </small>
          </span>
        </label>
      ))}
      {filter === "open" && open.length === 0 && <p>No tasks to do. Capture a note on the dashboard to add one.</p>}
      {filter === "done" && <p>Done tasks are deleted after 3 days. Untick one to bring it back.</p>}
    </section>
  );

  const pipeline = (
    <section>
      <h2>Application pipeline</h2>
      <div className="pipeline">
        {STAGES.map(stage => (
          <div className="stage" key={stage}>
            <h3>{stage} ({jobs.filter(j => j.stage === stage).length})</h3>
            {jobs.filter(j => j.stage === stage).map(j => (
              <div className="job" key={j.id}>
                <strong>{j.company}</strong>
                <small>{j.job_title ?? "Role not stated"}</small>
                <select aria-label={`Stage for ${j.company}`} value={j.stage}
                  onChange={e => change(`/applications/${j.id}`, { stage: e.target.value })}>
                  {STAGES.map(s => <option key={s}>{s}</option>)}
                </select>
                <label>Applied on
                  <input type="date" value={j.applied_date ?? ""}
                    onChange={e => change(`/applications/${j.id}`, { applied_date: e.target.value || null })} />
                </label>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="shell">
      <nav>
        <h1>CareerPilot AI</h1>
        {PAGES.map(p => (
          <button key={p} className={page === p ? "active" : ""} onClick={() => setPage(p)}>{p}</button>
        ))}
      </nav>
      <main>
        <h2 className="title">{page}</h2>
        {error && <p className="error" role="alert">{error}</p>}

        {page === "Dashboard" && (
          <>
            <div className="cards">
              {cards.map(([label, value, tone]) => (
                <div className={`card ${tone}`} key={label}><strong>{value}</strong>{label}</div>
              ))}
            </div>
            <div className="columns">
              <section className="capture">
                <h2>AI capture</h2>
                <VoiceButton onText={words => setText(t => (t + " " + words).trim())} />
                <textarea rows={9} value={text} onChange={e => setText(e.target.value)}
                  placeholder="Paste a recruiter email, meeting notes or a voice-note transcript" />
                <button onClick={organise} disabled={busy || !text.trim()}>
                  {busy ? "Working..." : "Organise"}
                </button>
              </section>
              <section className="results">
                <h2>AI extraction results</h2>
                {!draft ? <p>Your summary and action items appear here for you to check before saving.</p> : (
                  <>
                    <label>Summary
                      <textarea rows={3} value={draft.summary} onChange={e => setDraft({ ...draft, summary: e.target.value })} />
                    </label>
                    <input placeholder="Company" value={draft.company ?? ""}
                      onChange={e => setDraft({ ...draft, company: e.target.value || null })} />
                    <input placeholder="Job title" value={draft.job_title ?? ""}
                      onChange={e => setDraft({ ...draft, job_title: e.target.value || null })} />
                    <label>Key points (one per line)
                      <textarea rows={6} value={draft.points.join("\n")} onChange={e => setDraft({ ...draft, points: e.target.value.split("\n") })} />
                    </label>
                    <label>Date applied (leave empty if not applied yet)
                      <input type="date" value={draft.applied_date ?? ""} onChange={e => setDraft({ ...draft, applied_date: e.target.value || null })} />
                    </label>
                    {draft.actions.map((a, i) => (
                      <div className="row" key={i}>
                        <input aria-label="Action" value={a.description} onChange={e => edit(i, { description: e.target.value })} />
                        <input placeholder="Owner unknown" value={a.owner ?? ""} onChange={e => edit(i, { owner: e.target.value || null })} />
                        <input aria-label="Due date" type="date" value={a.due_date ?? ""} onChange={e => edit(i, { due_date: e.target.value || null })} />
                        <button className="quiet" onClick={() => setDraft({ ...draft, actions: draft.actions.filter((_, n) => n !== i) })}>Remove</button>
                      </div>
                    ))}
                    <button onClick={save} disabled={busy}>Confirm and save</button>
                    <button className="quiet" onClick={() => setDraft(null)}>Discard</button>
                  </>
                )}
              </section>
            </div>
            {taskList}
            {pipeline}
          </>
        )}

        {page === "Applications" && (
          <>
            <section>
              <h2>Add an application</h2>
              <input placeholder="Company" value={company} onChange={e => setCompany(e.target.value)} />
              <input placeholder="Job title" value={title} onChange={e => setTitle(e.target.value)} />
              <button disabled={busy || !company.trim()} onClick={() => run(async () => {
                await api("/applications", "POST", { company: company.trim(), job_title: title.trim() || null });
                setCompany(""); setTitle(""); await load();
              })}>Add application</button>
            </section>
            {pipeline}
          </>
        )}

        {page === "AI notes" && (
          <section>
            <input placeholder="Search your notes" value={search} onChange={e => setSearch(e.target.value)} />
            {notes.filter(n => `${n.text} ${n.summary} ${n.company} ${n.job_title}`.toLowerCase().includes(search.toLowerCase())).map(n => (
              <article key={n.id}>
                <h3>{[n.job_title, n.company].filter(Boolean).join(" at ") || "General note"}</h3>
                <ul>{(n.points?.filter(p => p.trim()).length ? n.points.filter(p => p.trim()) : [n.summary]).map((p, i) => <li key={i}>{p}</li>)}</ul>
                <details><summary>Original note</summary><p>{n.text}</p></details>
              </article>
            ))}
            {notes.length === 0 && <p>No saved notes yet.</p>}
          </section>
        )}

        {page === "Tasks" && taskList}
        {page === "Calendar" && <Calendar jobs={jobs} tasks={tasks} stages={STAGES} />}
      </main>
    </div>
  );
}
