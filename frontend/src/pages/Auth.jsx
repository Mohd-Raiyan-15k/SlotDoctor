import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { ErrorBox, Logo } from "../components/ui.jsx";

export default function Auth({ mode, requiredRole }) {
  const isLogin = mode === "login";
  const { user, login, register, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ full_name: "", phone: "", email: "", username: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const home = (u) => loc.state?.from || (u.role === "doctor" ? "/dashboard" : "/doctors");

  useEffect(() => {
    if (user && requiredRole && user.role !== requiredRole) logout();
  }, [user, requiredRole]);

  if (user && (!requiredRole || user.role === requiredRole)) return <Navigate to={home(user)} replace />;

  async function submit(e) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const u = isLogin ? await login(f.username, f.password, requiredRole === "doctor") : await register(f);
      nav(home(u), { replace: true });
    } catch (err) {
      setError(err.message.startsWith("No active account") ? "Wrong username or password." : err.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-3 sm:p-4">
      <Link to="/"><Logo className="mb-5 text-2xl" /></Link>
      <form onSubmit={submit} className="card w-full max-w-md space-y-3 p-4 shadow-sm sm:p-6">
        <h1 className="text-2xl font-extrabold">{requiredRole === "doctor" ? "Doctor sign in" : isLogin ? "Welcome back" : "Create your account"}</h1>
        {!isLogin && <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">Patient accounts can be created here. Doctor accounts are provided by the ClinicCare administrator.</p>}
        {isLogin && requiredRole === "doctor" && <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">This sign-in is for doctor accounts created by a ClinicCare superuser.</p>}
        {!isLogin && <label className="block text-sm font-semibold">Full name<input className="input mt-1 font-normal" value={f.full_name} onChange={set("full_name")} required /></label>}
        {!isLogin && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold">Email<input className="input mt-1 font-normal" type="email" value={f.email} onChange={set("email")} required /></label>
            <label className="block text-sm font-semibold">Phone<input className="input mt-1 font-normal" type="tel" value={f.phone} onChange={set("phone")} /></label>
          </div>
        )}
        <label className="block text-sm font-semibold">Username<input className="input mt-1 font-normal" value={f.username} onChange={set("username")} autoComplete="username" required /></label>
        <label className="block text-sm font-semibold">Password
          <input className="input mt-1 font-normal" type="password" minLength={isLogin ? undefined : 6} value={f.password} onChange={set("password")}
            autoComplete={isLogin ? "current-password" : "new-password"} placeholder={isLogin ? "" : "At least 6 characters"} required />
        </label>
        <ErrorBox>{error}</ErrorBox>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Please wait" : requiredRole === "doctor" ? "Doctor sign in" : isLogin ? "Log in" : "Create account"}</button>
        <p className="text-center text-sm text-slate-600">
          {requiredRole === "doctor" ? "Patient? " : isLogin ? "New to ClinicCare? " : "Already have an account? "}
          {requiredRole === "doctor" ? <Link className="font-semibold text-sky-800 underline" to="/login">Patient sign in</Link> : <Link className="font-semibold text-sky-800 underline" to={isLogin ? "/register" : "/login"} state={loc.state}>{isLogin ? "Create an account" : "Log in"}</Link>}
        </p>
        {isLogin && !requiredRole && <p className="text-center text-sm text-slate-600">Doctor? <Link className="font-semibold text-sky-800 underline" to="/doctor/login">Doctor sign in</Link></p>}
      </form>
    </div>
  );
}
