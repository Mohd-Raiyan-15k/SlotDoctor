import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { Logo } from "./ui.jsx";

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("cliniccare-theme") === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("cliniccare-theme", dark ? "dark" : "light");
  }, [dark]);
  const themeButton = <button type="button" className="btn btn-ghost h-10 w-10 p-0" onClick={() => setDark(!dark)} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} title={dark ? "Switch to light theme" : "Switch to dark theme"}>
    {dark ? <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="4"/><path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg> : <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/></svg>}
  </button>;
  const link = ({ isActive }) => `rounded-md px-3 py-2 text-sm font-semibold ${isActive ? "bg-sky-100 text-sky-900" : "text-slate-700 hover:bg-slate-100"}`;
  const displayName = (user?.full_name || user?.username || "").trim().replace(/^Dr\.?\s+/i, "");
  const firstName = displayName.split(/\s+/)[0] || "Account";
  const items = [["/doctors", "Find doctors"]];
  if (user?.role === "patient") items.push(["/appointments", "My appointments"]);
  if (user?.role === "doctor") items.push(["/dashboard", "Dashboard"], ["/doctor/appointments", "Patient appointments"], ["/schedule", "Schedule"]);
  if (user) items.push(["/profile", "Profile"]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/"><Logo className="text-lg" /></Link>
        <nav className="hidden items-center gap-1 md:flex">
          {items.map(([to, label]) => <NavLink key={to} to={to} className={link}>{label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {themeButton}
          {user ? (
            <>
              <span className="text-sm text-slate-600">{user.full_name || user.username}</span>
              <button className="btn btn-ghost py-1.5" onClick={() => { logout(); nav("/"); }}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost py-1.5">Log in</Link>
              <Link to="/doctor/login" className="btn btn-ghost py-1.5">Doctor sign in</Link>
              <Link to="/register" className="btn btn-primary py-1.5">Sign up</Link>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 md:hidden">{themeButton}<button className="btn btn-ghost max-w-[9rem] truncate py-1.5" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Close account menu" : user ? `Open menu for ${firstName}` : "Open menu"}>{user ? firstName : "Menu"}</button></div>
      </div>
      {open && (
        <div className="space-y-1 border-t border-slate-200 px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
          {items.map(([to, label]) => <NavLink key={to} to={to} className={(s) => `block ${link(s)}`}>{label}</NavLink>)}
          {user
            ? <button className="btn btn-ghost mt-2 w-full" onClick={() => { logout(); nav("/"); }}>Log out</button>
            : <div className="flex flex-wrap gap-2 pt-2"><Link to="/login" className="btn btn-ghost flex-1">Log in</Link><Link to="/doctor/login" className="btn btn-ghost flex-1">Doctor sign in</Link><Link to="/register" className="btn btn-primary flex-1">Sign up</Link></div>}
        </div>
      )}
    </header>
  );
}
