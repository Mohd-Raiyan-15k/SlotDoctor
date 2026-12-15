import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import { ErrorBox } from "../components/ui.jsx";
import { SPECIALIZATIONS } from "../utils.js";

export default function Profile() {
  const { user, setUser } = useAuth();
  const isDoctor = user.role === "doctor";
  const [me, setMe] = useState({ full_name: user.full_name, email: user.email, phone: user.phone, gender: user.gender, city: user.city });
  const [doc, setDoc] = useState(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (isDoctor) api("/doctor/me/").then(setDoc); }, [isDoctor]);
  const m = (k) => (e) => setMe({ ...me, [k]: e.target.value });
  const d = (k) => (e) => setDoc({ ...doc, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setMsg(""); setError(""); setBusy(true);
    try {
      setUser(await api("/auth/me/", { method: "PATCH", body: me }));
      if (isDoctor) {
        const { specialization, qualification, experience_years, fee, bio, city, clinic_address, slot_minutes } = doc;
        setDoc(await api("/doctor/me/", { method: "PATCH", body: { specialization, qualification, experience_years: Number(experience_years), fee: Number(fee), bio, city, clinic_address, slot_minutes: Number(slot_minutes) } }));
      }
      setMsg("Profile saved.");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const field = (label, el) => <label className="block text-sm font-semibold">{label}<div className="mt-1 font-normal">{el}</div></label>;

  return (
    <form onSubmit={save} className="mx-auto max-w-2xl space-y-6 px-3 py-6 sm:px-4 sm:py-8">
      <h1 className="text-2xl font-extrabold sm:text-3xl">Profile</h1>
      <section className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5">
        <h2 className="font-extrabold sm:col-span-2">Account</h2>
        {field("Full name", <input className="input" value={me.full_name} onChange={m("full_name")} required />)}
        {field("Email", <input className="input" type="email" value={me.email} onChange={m("email")} required />)}
        {field("Phone", <input className="input" type="tel" value={me.phone} onChange={m("phone")} />)}
        {field("Gender", <select className="input" value={me.gender} onChange={m("gender")}><option value="">Prefer not to say</option><option value="F">Female</option><option value="M">Male</option><option value="O">Other</option></select>)}
        {!isDoctor && field("City", <input className="input" value={me.city} onChange={m("city")} />)}
      </section>

      {isDoctor && doc && (
        <section className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <h2 className="font-extrabold sm:col-span-2">Doctor profile (shown to patients)</h2>
          {field("Specialization *", <><input className="input" list="specs" value={doc.specialization} onChange={d("specialization")} required /><datalist id="specs">{SPECIALIZATIONS.map((s) => <option key={s} value={s} />)}</datalist></>)}
          {field("Qualification", <input className="input" value={doc.qualification} onChange={d("qualification")} placeholder="MBBS, MD" />)}
          {field("Experience (years)", <input className="input" type="number" min="0" max="70" value={doc.experience_years} onChange={d("experience_years")} />)}
          {field("Consultation fee (Rs.)", <input className="input" type="number" min="0" value={doc.fee} onChange={d("fee")} />)}
          {field("City", <input className="input" value={doc.city} onChange={d("city")} />)}
          {field("Visit length", <select className="input" value={doc.slot_minutes} onChange={d("slot_minutes")}>{[15, 20, 30, 45, 60].map((n) => <option key={n} value={n}>{n} minutes</option>)}</select>)}
          <div className="sm:col-span-2">{field("Clinic address", <input className="input" value={doc.clinic_address} onChange={d("clinic_address")} />)}</div>
          <div className="sm:col-span-2">{field("About you", <textarea className="input" rows={4} value={doc.bio} onChange={d("bio")} placeholder="Tell patients about your experience and approach" />)}</div>
        </section>
      )}

      <ErrorBox>{error}</ErrorBox>
      {msg && <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Saving" : "Save changes"}</button>
    </form>
  );
}
