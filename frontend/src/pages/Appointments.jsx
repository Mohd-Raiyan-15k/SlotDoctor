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
    <div className="mx-auto max-w-3xl px-3 py-6 sm:px-4 sm:py-8">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{user.role === "doctor" ? "Patient appointments" : "My appointments"}</h1>
      <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Appointment status">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-[44px] min-w-0 rounded-lg px-2 py-2.5 text-xs font-semibold transition sm:text-sm ${tab === k ? "bg-white text-sky-800 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{l}</button>
        ))}
      </div>
      <div className="mt-4 space-y-3 sm:mt-5 sm:space-y-4">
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
