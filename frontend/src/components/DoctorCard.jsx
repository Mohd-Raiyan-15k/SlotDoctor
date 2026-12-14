import { Link } from "react-router-dom";
import { Avatar, Stars } from "./ui.jsx";

export default function DoctorCard({ d }) {
  return (
    <article className="card flex flex-col p-4">
      <div className="flex gap-3">
        <Avatar name={d.full_name} />
        <div className="min-w-0">
          <h3 className="truncate font-extrabold">Dr. {d.full_name}</h3>
          <p className="text-sm font-semibold text-sky-800">{d.specialization}</p>
          <p className="truncate text-xs text-slate-500">{d.qualification}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
        <span>{d.experience_years} yrs experience</span>
        <span>{d.city}</span>
        <Stars value={d.rating_avg} count={d.rating_count} />
      </div>
      <div className="mt-4 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="font-extrabold">Rs. {d.fee}<span className="text-xs font-normal text-slate-500"> / visit</span></span>
        <Link to={`/doctors/${d.id}`} className="btn btn-primary w-full py-2 sm:w-auto sm:py-1.5">Book appointment</Link>
      </div>
    </article>
  );
}
