import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import Landing from "./pages/Landing.jsx";
import Auth from "./pages/Auth.jsx";
import Doctors from "./pages/Doctors.jsx";
import DoctorDetail from "./pages/DoctorDetail.jsx";
import Appointments from "./pages/Appointments.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Schedule from "./pages/Schedule.jsx";
import Profile from "./pages/Profile.jsx";

function Protected({ role, children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <p className="p-10 text-center text-sm text-slate-500">Loading</p>;
  if (!user) return <Navigate to={role === "doctor" ? "/doctor/login" : "/login"} state={{ from: loc.pathname }} replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function Shell() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="min-w-0 flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/doctor/login" element={<Auth mode="login" requiredRole="doctor" />} />
      <Route path="/register" element={<Auth mode="register" />} />
      <Route element={<Shell />}>
        <Route path="/" element={<Landing />} />
        <Route path="/doctors" element={<Doctors />} />
        <Route path="/doctors/:id" element={<DoctorDetail />} />
        <Route path="/appointments" element={<Protected><Appointments /></Protected>} />
        <Route path="/doctor/appointments" element={<Protected role="doctor"><Appointments /></Protected>} />
        <Route path="/profile" element={<Protected><Profile /></Protected>} />
        <Route path="/dashboard" element={<Protected role="doctor"><Dashboard /></Protected>} />
        <Route path="/schedule" element={<Protected role="doctor"><Schedule /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
