import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import AppointmentCard from "../components/AppointmentCard.jsx";
import { Empty, ErrorBox, Spinner } from "../components/ui.jsx";

const TABS = [["upcoming", "Upcoming"], ["past", "Past"], ["cancelled", "Cancelled"]];

export default function Appointments() {
  const { user } = useAuth();
  const [tab, setTab] = useState("upcoming");
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api(`/appointments/?when=${tab}`).then(setList).catch((e) => setError(e.message));
  }, [tab]);
  useEffect(() => { setList(null); setError(""); load(); }, [load]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">{user.role === "doctor" ? "Patient appointments" : "My appointments"}</h1>
      <div className="mt-4 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-semibold sm:px-4 ${tab === k ? "border-sky-700 text-sky-800" : "border-transparent text-slate-600 hover:text-slate-900"}`}>{l}</button>
        ))}
      </div>
      <div className="mt-5 space-y-3">
        <ErrorBox>{error}</ErrorBox>
        {!list && !error && <Spinner />}
        {list?.length === 0 && (
          <Empty title={`No ${tab} appointments`}>
            {tab === "upcoming" && user.role === "patient" && <>Ready to see a doctor? <Link to="/doctors" className="font-semibold text-sky-800 underline">Find a doctor</Link>.</>}
          </Empty>
        )}
        {list?.map((a) => <AppointmentCard key={a.id} a={a} role={user.role} onChange={load} />)}
      </div>
    </div>
  );
}
