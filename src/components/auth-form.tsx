"use client";

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { redeem } from "@/app/change-password/actions";
import { login } from "@/app/auth";
import { campus, credentials } from "@/lib/schema";
import { Logo } from "./logo";
import "./form.css";

export function LoginForm({ recovery }: { recovery: boolean }) {
  const [temporary, setTemporary] = useState(false);
  const [busy, setBusy] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [error, setError] = useState("");
  return (
    <main className="account login-page">
      <div className="login-scene" aria-hidden="true">
        <Image
          src="/campus.webp"
          alt=""
          fill
          sizes="(max-width: 480px) 100vw, 480px"
          preload
        />
      </div>
      <div className="login-glow" aria-hidden="true" />

      <header className="login-header">
        <Link href="/" className="icon login-back" aria-label="Back to home">
          <ArrowLeft size={20} />
        </Link>
        <div className="login-brand">
          <Logo />
        </div>
      </header>

      <section className="login-content" aria-labelledby="login-heading">
        <div className="login-panel">
          <span className="login-badge">
            <GraduationCap size={14} aria-hidden />
            Chitkara University only
          </span>
          <h1 id="login-heading">
            Welcome back<span className="gradient">.</span>
          </h1>
          <p className="login-subtitle">
            Sign in with your campus email to reconnect with your circle.
          </p>

          <form
            method="post"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setError("");
              setEmailError("");
              const input = credentials.safeParse(
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              if (!input.success) {
                const issue = input.error.issues[0];
                if (issue.path[0] === "email") setEmailError(issue.message);
                else setError(issue.message);
                return;
              }
              setBusy(true);
              try {
                const result = await (temporary ? redeem : login)(input.data);
                if (typeof result === "string") {
                  setError(result);
                  setBusy(false);
                  return;
                }
                window.location.replace(result.destination);
              } catch {
                setError("Connection failed. Try again.");
                setBusy(false);
              }
            }}
          >
            <CredentialsFields
              key={String(temporary)}
              temporary={temporary}
              signin
              emailError={emailError}
              setEmailError={setEmailError}
              clearError={() => setError("")}
            />
            {error && (
              <p role="alert" className="login-alert">
                <AlertCircle size={16} aria-hidden />
                <span>{error}</span>
              </p>
            )}
            <button className="primary login-submit" disabled={busy}>
              {busy ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden />
                  Logging in…
                </>
              ) : (
                <>
                  Log in <ArrowRight size={18} aria-hidden />
                </>
              )}
            </button>
          </form>

          {recovery && (
            <button
              type="button"
              disabled={busy}
              aria-pressed={temporary}
              className="secondary mt-3 w-full"
              onClick={() => {
                setError("");
                setTemporary(!temporary);
              }}
            >
              {temporary
                ? "Use my normal password"
                : "Use temporary credential"}
            </button>
          )}
          {recovery && (
            <Link
              className="flex justify-center items-center min-h-11 text-purple-300"
              href="/forgot-password"
            >
              Forgot password?
            </Link>
          )}
          <div className="login-divider" aria-hidden="true">
            <span>New to ChitConnect?</span>
          </div>

          <Link className="secondary login-signup" href="/signup">
            Create an account
          </Link>
        </div>

        <p className="login-footnote">
          <ShieldCheck size={14} aria-hidden />
          <span>Independent student app</span>
        </p>
      </section>
    </main>
  );
}

export function CredentialsFields({
  temporary = false,
  signin = false,
  emailError,
  setEmailError,
  clearError,
}: {
  temporary?: boolean;
  signin?: boolean;
  emailError: string;
  setEmailError: (message: string) => void;
  clearError: () => void;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const emailId = signin ? "login-email" : "signup-email";
  const passwordId = signin ? "login-password" : "signup-password";

  const trap = (
    <div hidden>
      <input
        aria-hidden="true"
        tabIndex={-1}
        name="website"
        autoComplete="off"
      />
    </div>
  );

  if (!signin) {
    return (
      <>
        {trap}
        <div>
          <label>
            University email
            <input
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              required
              placeholder="you@chitkara.edu.in"
              aria-invalid={!!emailError}
              aria-describedby={emailError ? "email-error" : undefined}
              onChange={() => {
                setEmailError("");
                clearError();
              }}
              onBlur={(e) => {
                const value = e.currentTarget.value;
                const result = campus.safeParse(value);
                if (value && !result.success)
                  setEmailError(result.error.issues[0].message);
              }}
            />
          </label>
          {emailError && (
            <p id="email-error" role="alert">
              {emailError}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={passwordId}>Password</label>
          <input
            id={passwordId}
            name="password"
            type="password"
            required
            minLength={12}
            maxLength={72}
            placeholder="At least 12 characters"
            autoComplete="new-password"
            onChange={() => clearError()}
          />
        </div>
      </>
    );
  }

  return (
    <>
      {trap}
      <div className="login-field">
        <label htmlFor={emailId}>University email</label>
        <div
          className="login-input-wrap"
          data-invalid={!!emailError || undefined}
        >
          <Mail size={18} className="login-input-icon" aria-hidden />
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            required
            placeholder="you@chitkara.edu.in"
            aria-invalid={!!emailError}
            aria-describedby={emailError ? "email-error" : undefined}
            onChange={() => {
              setEmailError("");
              clearError();
            }}
            onBlur={(e) => {
              const value = e.currentTarget.value;
              const result = campus.safeParse(value);
              if (value && !result.success)
                setEmailError(result.error.issues[0].message);
            }}
          />
        </div>
        {emailError && (
          <p id="email-error" role="alert" className="login-field-error">
            <AlertCircle size={14} aria-hidden />
            <span>{emailError}</span>
          </p>
        )}
      </div>

      <div className="login-field">
        <label htmlFor={passwordId}>
          {temporary ? "Temporary credential" : "Password"}
        </label>
        <div className="login-input-wrap login-password">
          <Lock size={18} className="login-input-icon" aria-hidden />
          <input
            id={passwordId}
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            maxLength={128}
            placeholder={
              temporary ? "Paste your credential" : "Enter your password"
            }
            autoComplete={temporary ? "off" : "current-password"}
            onChange={() => clearError()}
          />
          <button
            type="button"
            className="icon login-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? (
              <EyeOff size={18} aria-hidden />
            ) : (
              <Eye size={18} aria-hidden />
            )}
          </button>
        </div>
      </div>
    </>
  );
}
