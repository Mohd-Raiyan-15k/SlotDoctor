import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import DoctorCard from "../components/DoctorCard.jsx";
import Triage from "../components/Triage.jsx";
import { Empty, ErrorBox, Spinner } from "../components/ui.jsx";

export default function Doctors() {
  const [sp, setSp] = useSearchParams();
  const [data, setData] = useState(null);
  const [specs, setSpecs] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ q: sp.get("q") || "", city: sp.get("city") || "" });
  const page = Number(sp.get("page") || 1);
  const get = (k) => sp.get(k) || "";

  useEffect(() => { api("/doctors/specializations/").then(setSpecs).catch(() => {}); }, []);
  useEffect(() => {
    const qs = new URLSearchParams();
    ["q", "city", "specialization", "ordering"].forEach((k) => sp.get(k) && qs.set(k, sp.get(k)));
    qs.set("page", page);
    setData(null); setError("");
    api(`/doctors/?${qs}`).then(setData).catch((e) => setError(e.message));
  }, [sp]);

  const update = (patch) => {
    const next = Object.fromEntries([...sp.entries(), ...Object.entries(patch)].filter(([, v]) => v));
    delete next.page;
    setSp(next);
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-4 sm:py-8">
      <h1 className="text-2xl font-extrabold sm:text-3xl">Find a doctor</h1>
      <form onSubmit={(e) => { e.preventDefault(); update(form); }} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1.2fr_1.2fr_auto]">
        <input className="input" placeholder="Doctor, specialty or area" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} aria-label="Search" />
        <input className="input" placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} aria-label="City" />
        <select className="input" value={get("specialization")} onChange={(e) => update({ ...form, specialization: e.target.value })} aria-label="Specialization">
          <option value="">All specialties</option>
          {specs.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.count})</option>)}
        </select>
        <select className="input" value={get("ordering")} onChange={(e) => update({ ...form, ordering: e.target.value })} aria-label="Sort by">
          <option value="">Top rated</option><option value="fee">Fee: low to high</option>
          <option value="-fee">Fee: high to low</option><option value="experience">Most experienced</option>
        </select>
        <button className="btn btn-primary">Search</button>
      </form>

      <div className="mt-6"><ErrorBox>{error}</ErrorBox></div>
      {!data && !error && <Spinner />}
      {data && data.results.length === 0 && (
        <Empty title="No doctors match your search">Try a different name, city or specialty, or <button className="font-semibold text-sky-800 underline" onClick={() => { setForm({ q: "", city: "" }); setSp({}); }}>clear all filters</button>.</Empty>
      )}
      {data && data.results.length > 0 && (
        <>
          <p className="mb-3 text-sm text-slate-600">{data.count} doctor{data.count > 1 ? "s" : ""} found</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.results.map((d) => <DoctorCard key={d.id} d={d} />)}</div>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button className="btn btn-ghost" disabled={!data.previous} onClick={() => setSp({ ...Object.fromEntries(sp), page: page - 1 })}>Previous</button>
            <span className="text-sm text-slate-600">Page {page}</span>
            <button className="btn btn-ghost" disabled={!data.next} onClick={() => setSp({ ...Object.fromEntries(sp), page: page + 1 })}>Next</button>
          </div>
        </>
      )}
      <div className="mt-10"><Triage /></div>
    </div>
  );
}
