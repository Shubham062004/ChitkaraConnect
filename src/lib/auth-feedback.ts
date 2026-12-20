import type { AuthError, SupabaseClient } from "@supabase/supabase-js";

type AuthFailure = Pick<AuthError, "code" | "status">;

const unavailable =
  "Instant signup is unavailable. Existing members can still log in.";

// V1 only supports immediate sessions. Don't call signUp if the hosted
// project's settings would send an email or leave a new account pending.
export async function instantSignupEnabled() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apikey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !apikey) return false;
  try {
    const response = await fetch(new URL("/auth/v1/settings", url), {
      headers: { apikey },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const settings = await response.json();
    return (
      settings.mailer_autoconfirm === true &&
      settings.external?.email === true &&
      !settings.disable_signup
    );
  } catch {
    return false;
  }
}

export function loginError(error: AuthFailure) {
  if (error.code === "email_not_confirmed")
    return "This account is inactive. Please contact the site owner.";
  if (error.status === 429)
    return "Too many login attempts. Wait a few minutes before trying again.";
  if (error.code === "invalid_credentials")
    return "Check your campus email and password and try again.";
  return "Login is temporarily unavailable. Try again in a few minutes.";
}

// A duplicate account can finish a profile using its existing password.
export async function startProfile(
  auth: Pick<SupabaseClient["auth"], "signUp" | "signInWithPassword">,
  credentials: { email: string; password: string },
  resume: boolean,
) {
  if (!resume && !(await instantSignupEnabled()))
    return { resume: true, message: unavailable };
  const { data, error } = resume
    ? await auth.signInWithPassword(credentials)
    : await auth.signUp(credentials);
  if (!error && data.session) return;
  if (!error) return unavailable;
  if (resume) return { resume: true, message: loginError(error) };
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return {
        resume: true,
        message: "Log in with your existing account to continue.",
      };
    case "email_address_invalid":
      return "Supabase rejected this address. Check the spelling of your full @chitkara.edu.in email.";
    case "weak_password":
      return "Choose a stronger password with at least 8 characters.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "Email signup is disabled. Please contact the site owner.";
    default:
      return error.status === 429
        ? "Too many signup attempts. Wait a few minutes before trying again."
        : "Signup is temporarily unavailable. Try again in a few minutes.";
  }
}
