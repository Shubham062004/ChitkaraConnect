"use client";

import Link from "next/link";
import { useState } from "react";
import { login, signup } from "@/app/auth";
import { campus, credentials } from "@/lib/schema";
import { Logo } from "./logo";
import "./form.css";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signin = mode === "login";
  const [busy, setBusy] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [error, setError] = useState("");
  return (
    <main className="account">
      <header className="flex justify-center">
        <Logo />
      </header>
      <h1>{signin ? "Welcome back" : "Create account"}</h1>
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
            const result = signin
              ? await login(input.data)
              : await signup(input.data);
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
                setError("");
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
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            placeholder={signin ? "Your password" : "At least 8 characters"}
            autoComplete={signin ? "current-password" : "new-password"}
            onChange={() => setError("")}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : signin ? "Log in" : "Create account"}
        </button>
      </form>
      <Link
        className="flex min-h-12 items-center justify-center text-sm text-purple-300 mt-3"
        href={signin ? "/signup" : "/login"}
      >
        {signin ? "Create an account" : "Already registered? Log in"}
      </Link>
    </main>
  );
}
