import { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { addDays, fmtTime, iso } from "../utils.js";

const GROUPS = [["Morning", (h) => h < 12], ["Afternoon", (h) => h >= 12 && h < 17], ["Evening", (h) => h >= 17]];

export default function SlotPicker({ doctorId, value, onChange }) {
  const days = useMemo(() => Array.from({ length: 31 }, (_, i) => addDays(new Date(), i)), []);
  const [date, setDate] = useState(value?.date || iso(days[0]));
  const [slots, setSlots] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setSlots(null); setError("");
    api(`/doctors/${doctorId}/slots/?date=${date}`).then((r) => setSlots(r.slots)).catch((e) => setError(e.message));
  }, [doctorId, date]);

  const open = slots?.filter((s) => s.available).length;
  return (
    <div className="w-full min-w-0">
      <div className="-mx-1 flex w-full min-w-0 max-w-full snap-x gap-2 overflow-x-auto overscroll-x-contain px-1 pb-2" role="listbox" aria-label="Choose a date">
        {days.map((d) => {
          const key = iso(d), active = key === date;
          return (
            <button key={key} role="option" aria-selected={active} onClick={() => { setDate(key); onChange({ date: key, start: null }); }}
              className={`w-16 shrink-0 snap-start rounded-lg border px-2 py-2 text-center ${active ? "border-sky-700 bg-sky-700 text-white" : "border-slate-300 bg-white hover:bg-slate-100"}`}>
              <span className="block text-xs">{d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
              <span className="block text-lg font-extrabold leading-tight">{d.getDate()}</span>
              <span className="block text-xs">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 min-h-[96px]" aria-live="polite">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!error && !slots && <p className="text-sm text-slate-500">Loading slots</p>}
        {slots && slots.length === 0 && <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">The doctor is not available on this day. Try another date.</p>}
        {slots && slots.length > 0 && open === 0 && <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">All slots are taken for this day. Try another date.</p>}
        {slots && GROUPS.map(([label, test]) => {
          const list = slots.filter((s) => test(Number(s.start.slice(0, 2))));
          if (!list.length) return null;
          return (
            <div key={label} className="mb-3">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <div className="flex flex-wrap gap-2">
                {list.map((s) => {
                  const sel = value?.date === date && value?.start === s.start;
                  return (
                    <button key={s.start} disabled={!s.available} aria-pressed={sel} onClick={() => onChange({ date, start: s.start })}
                      className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${sel ? "border-sky-700 bg-sky-700 text-white" : s.available ? "border-sky-300 bg-white text-sky-900 hover:bg-sky-50" : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through"}`}>
                      {fmtTime(s.start)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
