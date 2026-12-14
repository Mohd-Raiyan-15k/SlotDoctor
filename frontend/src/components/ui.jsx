import { useEffect } from "react";

export function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold ${className}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-lg leading-none text-white">+</span>
      ClinicCare
    </span>
  );
}

export function Avatar({ name = "", size = "h-12 w-12 text-base" }) {
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return <span className={`flex shrink-0 items-center justify-center rounded-full bg-sky-100 font-extrabold text-sky-800 ${size}`}>{initials || "?"}</span>;
}

export function Stars({ value, count }) {
  if (!value) return <span className="text-xs text-slate-500">No reviews yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm" aria-label={`Rated ${value} out of 5`}>
      <span className="text-amber-500">{"★".repeat(Math.round(value))}<span className="text-slate-300">{"★".repeat(5 - Math.round(value))}</span></span>
      <span className="font-semibold">{value}</span>
      {count != null && <span className="text-slate-500">({count})</span>}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(n)} className={`text-3xl leading-none ${n <= value ? "text-amber-500" : "text-slate-300"}`}>★</button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Close">x</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const ErrorBox = ({ children }) => children ? <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p> : null;
export const Empty = ({ title, children }) => (
  <div className="card border-dashed p-8 text-center"><p className="font-semibold">{title}</p><div className="mt-1 text-sm text-slate-600">{children}</div></div>
);
export const Spinner = () => <p className="py-10 text-center text-sm text-slate-500">Loading</p>;
