import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import AppointmentCard from "../components/AppointmentCard.jsx";
import { Empty, Spinner } from "../components/ui.jsx";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [today, setToday] = useState(null);

  const load = useCallback(() => {
    api("/doctor/dashboard/").then(setStats).catch(() => {});
    api("/appointments/?when=today").then(setToday).catch(() => setToday([]));
  }, []);
  useEffect(load, [load]);

  if (!stats) return <Spinner />;
  const cards = [["Today", stats.today], ["Upcoming", stats.upcoming], ["Completed visits", stats.completed],
    ["Patients", stats.patients], ["Earnings", `Rs. ${stats.earnings}`]];

  return (
    <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
      <h1 className="text-2xl font-extrabold sm:text-3xl">Doctor dashboard</h1>
      {(!stats.profile_complete || !stats.has_availability) && (
        <div role="alert" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-semibold">Patients cannot find you yet.</p>
          <ul className="mt-1 list-disc pl-5">
            {!stats.profile_complete && <li>Complete your <Link to="/profile" className="font-semibold underline">profile</Link> (specialization is required).</li>}
            {!stats.has_availability && <li>Add your working hours in <Link to="/schedule" className="font-semibold underline">Schedule</Link> so slots appear.</li>}
          </ul>
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {cards.map(([l, v]) => <div key={l} className="card min-w-0 p-3 sm:p-4"><p className="text-xs text-slate-500">{l}</p><p className="break-words text-xl font-extrabold sm:text-2xl">{v}</p></div>)}
      </div>
      <div className="mt-8 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-extrabold">Today's appointments</h2>
        <Link to="/doctor/appointments" className="text-sm font-semibold text-sky-800 underline">All patient appointments</Link>
      </div>
      <div className="mt-3 space-y-3">
        {!today && <Spinner />}
        {today?.length === 0 && <Empty title="Nothing scheduled for today">Enjoy the quiet. New bookings will appear here.</Empty>}
        {today?.map((a) => <AppointmentCard key={a.id} a={a} role="doctor" onChange={load} />)}
      </div>
    </div>
  );
}
