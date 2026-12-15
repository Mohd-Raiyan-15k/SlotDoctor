import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import DoctorCard from "../components/DoctorCard.jsx";
import Triage from "../components/Triage.jsx";

const STEPS = [["Find a doctor", "Search by name, specialty or city and compare fees and reviews."],
  ["Pick a time", "See real-time open slots for the next 30 days and choose what suits you."],
  ["Get confirmed", "Receive an email confirmation. Reschedule or cancel anytime from your account."]];

export default function Landing() {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [specs, setSpecs] = useState([]);
  const [top, setTop] = useState([]);

  useEffect(() => {
    api("/doctors/specializations/").then(setSpecs).catch(() => {});
    api("/doctors/").then((r) => setTop(r.results.slice(0, 3))).catch(() => {});
  }, []);

  return (
    <div>
      <section className="bg-sky-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 md:py-10">
          <h1 className="max-w-2xl text-3xl font-extrabold leading-tight md:text-4xl">Book a doctor appointment in under a minute.</h1>
          <p className="mt-2 max-w-xl text-base text-sky-100 md:text-lg">Choose a specialist, see live availability and confirm your slot. No phone calls, no waiting in line.</p>
          <form onSubmit={(e) => { e.preventDefault(); nav(`/doctors?q=${encodeURIComponent(q)}`); }} className="mt-5 flex max-w-xl flex-col gap-2 sm:flex-row">
            <input className="input border-0" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search doctor, specialty or city" aria-label="Search doctors" />
            <button className="btn bg-amber-400 py-2.5 text-slate-900 hover:bg-amber-300">Search</button>
          </form>
          {specs.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {specs.map((s) => <Link key={s.name} to={`/doctors?specialization=${encodeURIComponent(s.name)}`} className="rounded-full border border-sky-300 px-3 py-1 text-sm hover:bg-sky-800">{s.name}</Link>)}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-6"><Triage /></section>


      {top.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-12">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-2xl font-extrabold">Top rated doctors</h2>
            <Link to="/doctors" className="text-sm font-semibold text-sky-800 underline">See all doctors</Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">{top.map((d) => <DoctorCard key={d.id} d={d} />)}</div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-extrabold">How it works</h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="card p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-700 font-extrabold text-white">{i + 1}</span>
              <h3 className="mt-3 font-extrabold">{t}</h3>
              <p className="mt-1 text-sm text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
