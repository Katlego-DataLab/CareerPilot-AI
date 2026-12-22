import { useState } from "react";

type Job = { id: number; company: string; job_title: string | null; stage: string; applied_date: string | null };
type Task = { id: number; description: string; due_date: string | null; done: boolean };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function Calendar({ jobs, tasks, stages }: { jobs: Job[]; tasks: Task[]; stages: string[] }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const blanks = (new Date(year, month, 1).getDay() + 6) % 7; // week starts on Monday
  const days = new Date(year, month + 1, 0).getDate();
  const applied = jobs.filter(j => j.applied_date?.startsWith(prefix));

  return (
    <>
      <section>
        <div className="pickers">
          <select aria-label="Month" value={month} onChange={e => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
          <select aria-label="Year" value={year} onChange={e => setYear(Number(e.target.value))}>
            {[2026, 2027, 2028].map(y => <option key={y}>{y}</option>)}
          </select>
        </div>
        <div className="calendar">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => <strong key={d}>{d}</strong>)}
          {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const date = `${prefix}-${String(i + 1).padStart(2, "0")}`;
            return (
              <div className="date" key={date}>
                {i + 1}
                {applied.filter(j => j.applied_date === date).map(j => (
                  <small className="mint" key={j.id}>📌 {j.company}: {j.job_title ?? "role not stated"}</small>
                ))}
                {tasks.filter(t => !t.done && t.due_date === date).map(t => (
                  <small className="peach" key={t.id}>Due: {t.description}</small>
                ))}
              </div>
            );
          })}
        </div>
      </section>
      <section>
        <h2>{MONTHS[month]} {year} summary</h2>
        <p>You applied for {applied.length} {applied.length === 1 ? "job" : "jobs"}. Bars show where those applications stand now.</p>
        {stages.filter(s => s !== "Saved").map(stage => {
          const count = applied.filter(j => j.stage === stage).length;
          return (
            <div className="bar" key={stage}>
              <span>{stage}</span>
              <div><div style={{ width: `${applied.length ? (count / applied.length) * 100 : 0}%` }} /></div>
              <strong>{count}</strong>
            </div>
          );
        })}
      </section>
    </>
  );
}
