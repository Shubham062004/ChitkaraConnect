"use client";
import { useState } from "react";
import { browser } from "@/lib/browser";

export function Authenticator({ enroll }: { enroll: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [setup, setSetup] = useState<{ id: string; qr: string }>();
  async function submit(form: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { mfa } = browser().auth;
      if (enroll && !setup) {
        const result = await mfa.enroll({
          factorType: "totp",
          issuer: "ChitConnect",
          friendlyName: "Recovery " + crypto.randomUUID().slice(0, 8),
        });
        if (result.error) throw new Error();
        setSetup({ id: result.data.id, qr: result.data.totp.qr_code });
        return;
      }
      const factorId = setup?.id ?? (await mfa.listFactors()).data?.totp[0]?.id;
      const code = String(form.get("code"));
      if (!factorId || !/^\d{6}$/.test(code)) throw new Error();
      const proof = await mfa.challengeAndVerify({ factorId, code });
      if (proof.error) throw new Error();
      setSetup(undefined);
      window.location.replace("/admin/login");
    } catch {
      setError("Check your authenticator and try a fresh code.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form action={submit}>
      {enroll && !setup ? (
        <p>
          Set up a private authenticator app. Do not share the QR code or take a
          screenshot.
        </p>
      ) : (
        <>
          {setup && (
            <>
              <p>
                Scan the QR code with your authenticator, then enter the current
                six-digit code.
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element -- A sensitive data URL must stay on this device. */}
              <img
                src={setup.qr}
                width={240}
                height={240}
                className="mx-auto bg-white p-2"
                alt="Private authenticator enrollment QR code"
              />
            </>
          )}
          <label>
            Authenticator code
            <input
              name="code"
              inputMode="numeric"
              type="password"
              autoComplete="off"
              pattern="[0-9]{6}"
              required
            />
          </label>
        </>
      )}
      <p role="alert">{error}</p>
      <button disabled={busy} className="primary">
        {busy
          ? "Working…"
          : enroll && !setup
            ? "Set up authenticator"
            : "Verify authenticator"}
      </button>
    </form>
  );
}
