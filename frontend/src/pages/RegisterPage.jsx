import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Sparkles, User } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import posterMusicImg from "../assets/poster-music.jpg";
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
      <section className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-obsidian-850 shadow-elevated md:grid-cols-5">
        <div className="relative flex flex-col justify-between overflow-hidden bg-obsidian-950 p-8 text-white md:col-span-2">
          <img
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-45"
            src={posterMusicImg}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-obsidian-950/70 via-obsidian-950/60 to-obsidian-950/95"
          />

          <div className="relative">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/20 text-brand-400 ring-1 ring-brand-500/40">
              <Sparkles aria-hidden="true" className="h-5 w-5" />
            </span>
            <h1 className="mt-6 font-display text-2xl font-extrabold uppercase tracking-wide">
              Create an <span className="text-brand-500">account</span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              Register once, then book seats for any upcoming event with instant confirmation.
            </p>
          </div>

          <ul className="relative mt-8 space-y-3 text-xs text-zinc-300">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-400" />
              Manage all your tickets in My Bookings
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-400" />
              Cancel eligible bookings before start time
            </li>
          </ul>
        </div>

        <form className="space-y-4 p-8 md:col-span-3" onSubmit={handleSubmit} noValidate>
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Get started
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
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
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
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
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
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
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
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
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                onClick={() => setShowPassword((visible) => !visible)}
                type="button"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p
              className={`mt-1.5 text-xs font-medium ${
                password.length > 0 && passwordLongEnough ? "text-emerald-400" : "text-zinc-500"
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
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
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

          <button
            className="btn btn-primary w-full py-3 text-xs uppercase tracking-widest"
            disabled={submitting}
            type="submit"
          >
            {submitting ? "Creating account…" : "Create account"}
            {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
          </button>

          <p className="border-t border-white/10 pt-4 text-center text-sm text-zinc-400">
            Already registered?{" "}
            <Link className="font-semibold text-brand-400 hover:underline" to="/login">
              Log in
            </Link>
          </p>
        </form>
      </section>
    </FadeIn>
  );
}
