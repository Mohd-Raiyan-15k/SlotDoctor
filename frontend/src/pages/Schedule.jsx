import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { ErrorBox } from "../components/ui.jsx";
import { fmtDate, fmtTime, iso, WEEKDAYS } from "../utils.js";

export default function Schedule() {
  const [hours, setHours] = useState([]);
  const [off, setOff] = useState([]);
  const [h, setH] = useState({ weekday: 0, start_time: "10:00", end_time: "13:00" });
  const [o, setO] = useState({ date: "", reason: "" });
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    api("/doctor/availability/").then(setHours);
    api("/doctor/time-off/").then(setOff);
  }, []);
  useEffect(load, [load]);

  async function submit(path, body, after) {
    setError(""); setNote("");
    try { const r = await api(path, { method: "POST", body }); after?.(r); load(); }
    catch (e) { setError(e.message); }
  }
  const remove = async (path) => { await api(path, { method: "DELETE" }); load(); };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-3 py-6 sm:space-y-8 sm:px-4 sm:py-8">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Schedule</h1>
        <p className="text-sm text-slate-600">Set your weekly working hours. Patients can book slots inside these hours, in blocks of your visit length.</p>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {note && <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{note}</p>}

      <section className="card p-4 sm:p-5">
        <h2 className="font-extrabold">Weekly working hours</h2>
        <form className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(140px,1fr)_minmax(140px,1fr)_minmax(140px,1fr)_auto]" onSubmit={(e) => { e.preventDefault(); submit("/doctor/availability/", h); }}>
          <label className="text-sm font-semibold">Day
            <select className="input mt-1 font-normal" value={h.weekday} onChange={(e) => setH({ ...h, weekday: Number(e.target.value) })}>
              {WEEKDAYS.map((n, i) => <option key={n} value={i}>{n}</option>)}
            </select></label>
          <label className="text-sm font-semibold">From<input type="time" className="input mt-1 font-normal" value={h.start_time} onChange={(e) => setH({ ...h, start_time: e.target.value })} required /></label>
          <label className="text-sm font-semibold">To<input type="time" className="input mt-1 font-normal" value={h.end_time} onChange={(e) => setH({ ...h, end_time: e.target.value })} required /></label>
          <button className="btn btn-primary w-full sm:w-auto">Add hours</button>
        </form>
        <ul className="mt-4 divide-y divide-slate-100">
          {WEEKDAYS.map((n, i) => {
            const rows = hours.filter((x) => x.weekday === i);
            return (
              <li key={n} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="w-28 font-semibold">{n}</span>
                {rows.length === 0 && <span className="text-slate-400">Closed</span>}
                {rows.map((r) => (
                  <span key={r.id} className="inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-1">
                    {fmtTime(r.start_time)} - {fmtTime(r.end_time)}
                    <button aria-label="Remove" className="text-slate-500 hover:text-red-600" onClick={() => remove(`/doctor/availability/${r.id}/`)}>x</button>
                  </span>
                ))}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="font-extrabold">Days off</h2>
        <form className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[180px_minmax(0,1fr)_auto]" onSubmit={(e) => { e.preventDefault(); submit("/doctor/time-off/", o, (r) => {
          setO({ date: "", reason: "" });
          if (r.booked_count) setNote(`${r.booked_count} appointment(s) are already booked on that day. Cancel them from the Appointments page so patients are informed.`);
        }); }}>
          <label className="text-sm font-semibold">Date<input type="date" min={iso(new Date())} className="input mt-1 font-normal" value={o.date} onChange={(e) => setO({ ...o, date: e.target.value })} required /></label>
          <label className="text-sm font-semibold sm:flex-1">Reason (optional)<input className="input mt-1 font-normal" maxLength={120} value={o.reason} onChange={(e) => setO({ ...o, reason: e.target.value })} /></label>
          <button className="btn btn-primary w-full sm:w-auto">Mark day off</button>
        </form>
        <ul className="mt-4 space-y-1 text-sm">
          {off.length === 0 && <li className="text-slate-500">No upcoming days off.</li>}
          {off.map((d) => (
            <li key={d.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <span className="min-w-0">{fmtDate(d.date)} {d.reason && <span className="text-slate-500">- {d.reason}</span>}</span>
              <button className="text-red-600 underline" onClick={() => remove(`/doctor/time-off/${d.id}/`)}>Remove</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
