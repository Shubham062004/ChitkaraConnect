"use client";

import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { login } from "@/app/auth";
import { campus, credentials } from "@/lib/schema";
import { Logo } from "./logo";
import "./form.css";

export function LoginForm() {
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
      <header className="relative flex items-center justify-center">
        <Link
          href="/"
          className="icon absolute left-0"
          aria-label="Back to home"
        >
          <ArrowLeft />
        </Link>
        <Logo />
      </header>
      <section className="login-panel" aria-labelledby="login-heading">
        <h1 id="login-heading">Welcome back</h1>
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
              const result = await login(input.data);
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
            signin
            emailError={emailError}
            setEmailError={setEmailError}
            clearError={() => setError("")}
          />
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? (
              "Logging in…"
            ) : (
              <>
                Log in <ArrowRight size={18} aria-hidden />
              </>
            )}
          </button>
        </form>
        <Link className="login-signup" href="/signup">
          Create an account
        </Link>
      </section>
    </main>
  );
}

export function CredentialsFields({
  signin = false,
  emailError,
  setEmailError,
  clearError,
}: {
  signin?: boolean;
  emailError: string;
  setEmailError: (message: string) => void;
  clearError: () => void;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const passwordId = signin ? "login-password" : "signup-password";
  return (
    <>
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
        <div className={signin ? "login-password" : undefined}>
          <input
            id={passwordId}
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            maxLength={128}
            placeholder={signin ? "Your password" : "At least 8 characters"}
            autoComplete={signin ? "current-password" : "new-password"}
            onChange={() => clearError()}
          />
          {signin && (
            <button
              type="button"
              className="icon"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? (
                <EyeOff size={18} aria-hidden />
              ) : (
                <Eye size={18} aria-hidden />
              )}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
