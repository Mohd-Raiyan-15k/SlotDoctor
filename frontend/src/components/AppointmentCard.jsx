import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { fmtDate, fmtTime, parseISO, STATUS_STYLE } from "../utils.js";
import { ErrorBox, Modal, StarInput } from "./ui.jsx";
import SlotPicker from "./SlotPicker.jsx";

export default function AppointmentCard({ a, role, onChange }) {
  const [modal, setModal] = useState(null); // cancel | reschedule | review | complete
  const [pick, setPick] = useState(null);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isDoctor = role === "doctor";
  const d = parseISO(a.date);

  async function run(path, body) {
    setBusy(true); setError("");
    try { await api(`/appointments/${a.id}/${path}/`, { method: "POST", body: body || {} }); setModal(null); onChange(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const close = () => { setModal(null); setError(""); };

  return (
    <article className="card p-4 sm:flex sm:items-start sm:gap-4">
      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-sky-50 text-sky-900 sm:h-16 sm:w-16">
        <span className="text-xs font-semibold uppercase">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
        <span className="text-xl font-extrabold leading-none sm:text-2xl">{d.getDate()}</span>
      </div>
      <div className="mt-3 min-w-0 sm:mt-0 sm:flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="min-w-0 break-words font-extrabold leading-snug">{isDoctor ? a.patient_name : `Dr. ${a.doctor_name}`}</h3>
          <span className={`shrink-0 rounded px-2 py-1 text-xs font-semibold capitalize ${STATUS_STYLE[a.status]}`}>{a.status}</span>
        </div>
        <p className="mt-1 break-words text-sm text-slate-600">
          {fmtDate(a.date)}, {fmtTime(a.start_time)} to {fmtTime(a.end_time)}
          {!isDoctor && <> - {a.specialization}</>}
        </p>
        {isDoctor && a.patient_phone && <p className="text-sm text-slate-600">Phone: {a.patient_phone}</p>}
        {!isDoctor && a.clinic_address && <p className="break-words text-sm text-slate-500">{a.clinic_address}</p>}
        <p className="mt-2 break-words text-sm"><span className="font-semibold">Reason:</span> {a.reason}</p>
        {a.notes && <p className="mt-2 break-words rounded-md bg-emerald-50 p-3 text-sm"><span className="font-semibold">Doctor's notes:</span> {a.notes}</p>}
        {a.status === "cancelled" && <p className="mt-1 text-xs text-slate-500">Cancelled by {a.cancelled_by}</p>}
        {a.review && <p className="mt-2 break-words text-sm text-amber-600">{"★".repeat(a.review.rating)}<span className="text-slate-600"> {a.review.comment}</span></p>}

        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {a.can_complete && <button className="btn btn-primary w-full sm:w-auto sm:py-1.5" onClick={() => setModal("complete")}>Mark completed</button>}
          {a.can_review && <button className="btn btn-primary w-full sm:w-auto sm:py-1.5" onClick={() => setModal("review")}>Rate this visit</button>}
          {!isDoctor && a.can_cancel && <button className="btn btn-ghost w-full sm:w-auto sm:py-1.5" onClick={() => { setPick(null); setModal("reschedule"); }}>Reschedule</button>}
          {a.can_cancel && <button className="btn btn-danger w-full sm:w-auto sm:py-1.5" onClick={() => setModal("cancel")}>Cancel</button>}
          {!isDoctor && <Link to={`/doctors/${a.doctor}`} className="btn btn-ghost w-full sm:w-auto sm:py-1.5">View doctor</Link>}
        </div>
      </div>

      {modal === "cancel" && (
        <Modal title="Cancel this appointment?" onClose={close}>
          <p className="text-sm text-slate-600">{fmtDate(a.date)} at {fmtTime(a.start_time)}. The slot will be released for other patients.</p>
          <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className="btn btn-ghost" onClick={close}>Keep it</button>
            <button className="btn btn-danger" disabled={busy} onClick={() => run("cancel")}>Yes, cancel</button>
          </div>
        </Modal>
      )}
      {modal === "reschedule" && (
        <Modal title="Choose a new time" onClose={close}>
          <SlotPicker doctorId={a.doctor} value={pick} onChange={setPick} />
          <ErrorBox>{error}</ErrorBox>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className="btn btn-ghost" onClick={close}>Close</button>
            <button className="btn btn-primary" disabled={busy || !pick?.start} onClick={() => run("reschedule", { date: pick.date, start_time: pick.start })}>Confirm new time</button>
          </div>
        </Modal>
      )}
      {modal === "review" && (
        <Modal title={`Rate your visit with Dr. ${a.doctor_name}`} onClose={close}>
          <StarInput value={rating} onChange={setRating} />
          <textarea className="input mt-3" rows={3} maxLength={500} placeholder="Share your experience (optional)" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className="btn btn-ghost" onClick={close}>Not now</button>
            <button className="btn btn-primary" disabled={busy || !rating} onClick={() => run("review", { rating, comment: text })}>Submit review</button>
          </div>
        </Modal>
      )}
      {modal === "complete" && (
        <Modal title="Complete visit" onClose={close}>
          <label className="block text-sm font-semibold">Notes for the patient (optional)
            <textarea className="input mt-1 font-normal" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Diagnosis summary, advice, follow-up" />
          </label>
          <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className="btn btn-ghost" onClick={close}>Close</button>
            <button className="btn btn-primary" disabled={busy} onClick={() => run("complete", { notes: text })}>Mark completed</button>
          </div>
        </Modal>
      )}
    </article>
  );
}
