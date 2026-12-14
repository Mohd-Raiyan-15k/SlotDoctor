import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { ErrorBox } from "./ui.jsx";

export default function Triage() {
  const [text, setText] = useState("");
  const [res, setRes] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(e) {
    e.preventDefault();
    setError(""); setRes(null); setBusy(true);
    try { setRes(await api("/triage/", { method: "POST", body: { text } })); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="card p-4">
      <h2 className="font-extrabold">Not sure which doctor to see?</h2>
      <p className="text-sm text-slate-600">Describe your symptoms and we will suggest the right type of doctor.</p>
      <form onSubmit={ask} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input className="input" value={text} maxLength={500} onChange={(e) => setText(e.target.value)}
          placeholder="e.g. tooth pain and swollen gums" aria-label="Describe your symptoms" required minLength={3} />
        <button className="btn btn-primary whitespace-nowrap" disabled={busy}>{busy ? "Thinking" : "Suggest a doctor"}</button>
      </form>
      <div className="mt-3 space-y-2">
        <ErrorBox>{error}</ErrorBox>
        {res?.emergency && <p role="alert" className="rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white">These symptoms can be serious. If this is an emergency, call 112 now instead of booking online.</p>}
        {res && res.suggestions.length === 0 && <p className="text-sm text-slate-600">We could not match that. Try the search above or pick a General Physician.</p>}
        {res?.suggestions.map((s) => (
          <Link key={s.name} to={`/doctors?specialization=${encodeURIComponent(s.name)}`} className="block rounded-lg border border-sky-200 bg-sky-50 p-3 hover:bg-sky-100">
            <span className="font-semibold text-sky-900">{s.name}</span>
            <span className="block text-sm text-slate-600">{s.reason}</span>
          </Link>
        ))}
        {res && <p className="text-xs text-slate-500">{res.disclaimer}</p>}
      </div>
    </div>
  );
}
