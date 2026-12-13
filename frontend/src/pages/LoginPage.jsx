import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Ticket } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import heroConcertImg from "../assets/hero-concert.jpg";
import { getErrorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { BrandStarburst } from "../components/Layout";
import { FadeIn } from "../components/MotionPrimitives";
import StatusMessage from "../components/StatusMessage";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { user, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const explicitRedirect = location.state?.from;

  if (user) {
    const destination = explicitRedirect || (user.role === "ADMIN" ? "/admin" : "/events");
    return <Navigate to={destination} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      const destination =
        explicitRedirect || (loggedInUser?.role === "ADMIN" ? "/admin" : "/events");
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to log in."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FadeIn>
      <section className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-obsidian-850 shadow-elevated md:grid-cols-5">
        <div className="relative flex flex-col justify-between overflow-hidden bg-obsidian-950 p-8 text-white md:col-span-2">
          <img
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-45"
            src={heroConcertImg}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-obsidian-950/70 via-obsidian-950/60 to-obsidian-950/95"
          />

          <div className="relative">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/20 text-brand-400 ring-1 ring-brand-500/40">
              <BrandStarburst className="h-5 w-5" />
            </span>
            <h1 className="mt-6 font-display text-2xl font-extrabold uppercase tracking-wide">
              Welcome <span className="text-brand-500">back</span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              Sign in to reserve seats, track upcoming passes, or manage events if you are an
              administrator.
            </p>
          </div>

          <ul className="relative mt-8 space-y-3 text-xs text-zinc-300">
            <li className="flex items-center gap-2.5">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-400" />
              Role-aware access for customers and admins
            </li>
            <li className="flex items-center gap-2.5">
              <Ticket aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-400" />
              Guaranteed price snapshot at booking time
            </li>
          </ul>
        </div>

        <form className="space-y-5 p-8 md:col-span-3" onSubmit={handleSubmit} noValidate>
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Log in to your account
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Enter your registered email and password.
            </p>
          </div>

          {error && <StatusMessage tone="error">{error}</StatusMessage>}

          <div>
            <label className="label" htmlFor="login-email">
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
                id="login-email"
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
            <label className="label" htmlFor="login-password">
              Password
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              />
              <input
                autoComplete="current-password"
                className="input pl-10 pr-11"
                id="login-password"
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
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
          </div>

          <button
            className="btn btn-primary w-full py-3 text-xs uppercase tracking-widest"
            disabled={submitting}
            type="submit"
          >
            {submitting ? "Logging in…" : "Log in"}
            {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
          </button>

          <p className="border-t border-white/10 pt-4 text-center text-sm text-zinc-400">
            New here?{" "}
            <Link className="font-semibold text-brand-400 hover:underline" to="/register">
              Create an account
            </Link>
          </p>
        </form>
      </section>
    </FadeIn>
  );
}
