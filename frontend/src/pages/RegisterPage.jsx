import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Sparkles, User } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { getErrorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { FadeIn } from "../components/MotionPrimitives";
import StatusMessage from "../components/StatusMessage";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === "ADMIN" ? "/admin" : "/events"} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!fullName.trim()) {
      setError("Enter your full name.");
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({ fullName: fullName.trim(), email: email.trim(), password });
      navigate("/events", { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to create your account."));
    } finally {
      setSubmitting(false);
    }
  }

  const passwordLongEnough = password.length >= 8;

  return (
    <FadeIn>
      <section className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-elevated md:grid-cols-5">
        <div className="flex flex-col justify-between bg-gradient-to-br from-brand-700 via-indigo-800 to-slate-900 p-8 text-white md:col-span-2">
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
              <Sparkles aria-hidden="true" className="h-5 w-5" />
            </span>
            <h1 className="mt-6 text-2xl font-extrabold tracking-tight">Create an account</h1>
            <p className="mt-2 text-sm leading-relaxed text-indigo-100">
              Register once, then book seats for any upcoming event with instant confirmation.
            </p>
          </div>

          <ul className="mt-8 space-y-3 text-xs text-indigo-100">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-300" />
              Manage all your tickets in My Bookings
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-300" />
              Cancel eligible bookings before start time
            </li>
          </ul>
        </div>

        <form className="space-y-4 p-8 md:col-span-3" onSubmit={handleSubmit} noValidate>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Get started</h2>
            <p className="mt-1 text-sm text-slate-600">
              Customer accounts are created immediately.
            </p>
          </div>

          {error && <StatusMessage tone="error">{error}</StatusMessage>}

          <div>
            <label className="label" htmlFor="register-name">
              Full name
            </label>
            <div className="relative">
              <User
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                autoComplete="name"
                className="input pl-10"
                id="register-name"
                name="fullName"
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Alex Morgan"
                required
                type="text"
                value={fullName}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="register-email">
              Email
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                autoComplete="email"
                className="input pl-10"
                id="register-email"
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="register-password">
              Password
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                autoComplete="new-password"
                className="input pl-10 pr-11"
                id="register-password"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Minimum 8 characters"
                required
                type={showPassword ? "text" : "password"}
                value={password}
              />
              <button
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                onClick={() => setShowPassword((visible) => !visible)}
                type="button"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p
              className={`mt-1.5 text-xs font-medium ${
                password.length > 0 && passwordLongEnough ? "text-emerald-600" : "text-slate-500"
              }`}
            >
              At least 8 characters.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="register-confirm-password">
              Confirm password
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                autoComplete="new-password"
                className="input pl-10"
                id="register-confirm-password"
                minLength={8}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter your password"
                required
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
              />
            </div>
          </div>

          <button className="btn btn-primary w-full" disabled={submitting} type="submit">
            {submitting ? "Creating account…" : "Create account"}
            {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
          </button>

          <p className="border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
            Already registered?{" "}
            <Link className="font-semibold text-brand-700 hover:underline" to="/login">
              Log in
            </Link>
          </p>
        </form>
      </section>
    </FadeIn>
  );
}
