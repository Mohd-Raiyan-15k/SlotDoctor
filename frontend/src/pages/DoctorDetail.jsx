import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import SlotPicker from "../components/SlotPicker.jsx";
import { Avatar, ErrorBox, Spinner, Stars } from "../components/ui.jsx";
import { fmtDate, fmtTime, WEEKDAYS } from "../utils.js";

export default function DoctorDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const loc = useLocation();
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  const [pick, setPick] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState(null);
  const [bookError, setBookError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => { api(`/doctors/${id}/`).then(setDoc).catch(() => setError("Doctor not found.")); }, [id]);

  async function book() {
    setBusy(true); setBookError("");
    try {
      setBooked(await api("/appointments/", { method: "POST", body: { doctor: Number(id), date: pick.date, start_time: pick.start, reason } }));
    } catch (e) {
      setBookError(e.message); setPick(null); setRefresh((n) => n + 1);
    } finally { setBusy(false); }
  }

  if (error) return <p className="p-10 text-center">{error} <Link className="underline" to="/doctors">Back to doctors</Link></p>;
  if (!doc) return <Spinner />;
  const byDay = WEEKDAYS.map((n, i) => [n, doc.availability.filter((a) => a.weekday === i)]).filter(([, r]) => r.length);

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-5 px-3 py-6 sm:gap-6 sm:px-4 sm:py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
      <div className="min-w-0 space-y-6">
        <section className="card p-4 sm:p-5">
          <div className="flex items-start gap-3 sm:gap-4">
            <Avatar name={doc.full_name} size="h-20 w-20 text-2xl" />
            <div className="min-w-0 flex-1">
              <h1 className="break-words text-xl font-extrabold sm:text-2xl">Dr. {doc.full_name}</h1>
              <p className="font-semibold text-sky-800">{doc.specialization}</p>
              <p className="text-sm text-slate-600">{doc.qualification}</p>
              <div className="mt-1"><Stars value={doc.rating_avg} count={doc.rating_count} /></div>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs sm:gap-3 sm:text-sm">
            <div className="min-w-0 rounded-lg bg-slate-50 p-2 sm:p-3"><dt className="leading-tight text-slate-500">Experience</dt><dd className="mt-1 break-words text-sm font-extrabold sm:text-base">{doc.experience_years} yrs</dd></div>
            <div className="min-w-0 rounded-lg bg-slate-50 p-2 sm:p-3"><dt className="leading-tight text-slate-500">Fee</dt><dd className="mt-1 break-words text-sm font-extrabold sm:text-base">Rs. {doc.fee}</dd></div>
            <div className="min-w-0 rounded-lg bg-slate-50 p-2 sm:p-3"><dt className="leading-tight text-slate-500">Visit length</dt><dd className="mt-1 break-words text-sm font-extrabold sm:text-base">{doc.slot_minutes} min</dd></div>
          </dl>
          {doc.bio && <p className="mt-4 text-sm leading-relaxed text-slate-700">{doc.bio}</p>}
          <p className="mt-3 text-sm text-slate-600"><span className="font-semibold">Clinic:</span> {doc.clinic_address}{doc.city && `, ${doc.city}`}</p>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="font-extrabold">Weekly schedule</h2>
          {byDay.length === 0 ? <p className="mt-2 text-sm text-slate-600">No working hours published yet.</p> : (
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {byDay.map(([n, r]) => <li key={n} className="flex flex-col gap-1 py-2 sm:flex-row sm:justify-between"><span className="font-semibold">{n}</span><span>{r.map((x) => `${fmtTime(x.start_time)} - ${fmtTime(x.end_time)}`).join(", ")}</span></li>)}
            </ul>
          )}
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="font-extrabold">Patient reviews</h2>
          {doc.reviews.length === 0 ? <p className="mt-2 text-sm text-slate-600">No reviews yet.</p> : (
            <ul className="mt-2 space-y-3">
              {doc.reviews.map((r, i) => (
                <li key={i} className="text-sm"><span className="text-amber-500">{"★".repeat(r.rating)}</span> <span className="font-semibold">{r.patient}</span>
                  {r.comment && <p className="text-slate-700">{r.comment}</p>}</li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="order-first min-w-0 lg:sticky lg:top-20 lg:order-none lg:self-start">
        <div className="card min-w-0 p-4 sm:p-5">
          {booked ? (
            <div role="status">
              <p className="text-lg font-extrabold text-emerald-700">Appointment confirmed</p>
              <p className="mt-2 text-sm">{fmtDate(booked.date)} at {fmtTime(booked.start_time)} with Dr. {doc.full_name}.</p>
              <p className="mt-1 text-sm text-slate-600">{booked.clinic_address}. Pay Rs. {booked.fee} at the clinic. A confirmation email has been sent.</p>
              <Link to="/appointments" className="btn btn-primary mt-4 w-full">View my appointments</Link>
            </div>
          ) : !user ? (
            <div>
              <h2 className="font-extrabold">Book an appointment</h2>
              <p className="mt-1 text-sm text-slate-600">Log in or create a free account to choose a time slot.</p>
              <Link to="/login" state={{ from: loc.pathname }} className="btn btn-primary mt-4 w-full">Log in to book</Link>
              <Link to="/register" state={{ from: loc.pathname }} className="btn btn-ghost mt-2 w-full">Create account</Link>
            </div>
          ) : user.role === "doctor" ? (
            <p className="text-sm text-slate-600">You are logged in as a doctor. Use a patient account to book appointments.</p>
          ) : (
            <div>
              <h2 className="font-extrabold">Book an appointment</h2>
              <div className="mt-3"><SlotPicker key={refresh} doctorId={id} value={pick} onChange={setPick} /></div>
              <label className="mt-2 block text-sm font-semibold">Reason for visit
                <textarea className="input mt-1 font-normal" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. fever for 2 days" />
              </label>
              <div className="mt-3"><ErrorBox>{bookError}</ErrorBox></div>
              {pick?.start && <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm">Selected: <b>{fmtDate(pick.date)}, {fmtTime(pick.start)}</b></p>}
              <button className="btn btn-primary mt-3 w-full" disabled={busy || !pick?.start || reason.trim().length < 3} onClick={book}>
                {busy ? "Booking" : `Confirm booking (Rs. ${doc.fee})`}
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
