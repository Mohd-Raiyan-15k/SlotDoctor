import { Logo } from "./ui.jsx";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
      <Logo className="text-base" />
      <p className="mx-auto mt-2 max-w-xl px-4">
        ClinicCare helps you book appointments. It does not provide medical
        advice. In an emergency, call 112.
      </p>
      <p className="mx-auto mt-2 max-w-xl px-4">
        © Developed By <b>Mohd Raiyan</b>
      </p>
    </footer>
  );
}
