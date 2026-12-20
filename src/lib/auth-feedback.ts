import type { AuthError, SupabaseClient } from "@supabase/supabase-js";

type AuthFailure = Pick<AuthError, "code" | "status">;

const pending =
  "Check your inbox and spam folder for the confirmation email. Open its link, then come back here and log in to finish your profile.";

export function loginError(error: AuthFailure) {
  if (error.code === "email_not_confirmed") return pending;
  if (error.status === 429)
    return "Too many login attempts. Wait a few minutes before trying again.";
  if (error.code === "invalid_credentials")
    return "Check your campus email and password and try again.";
  return "Login is temporarily unavailable. Try again in a few minutes.";
}

// Keep the user's form in place while Auth has an account but no session.
// Retrying with a password must never trigger another signup email.
export async function startProfile(
  auth: Pick<SupabaseClient["auth"], "signUp" | "signInWithPassword">,
  credentials: { email: string; password: string },
  resume: boolean,
) {
  const { data, error } = resume
    ? await auth.signInWithPassword(credentials)
    : await auth.signUp(credentials);
  if (!error && data.session) return;
  if (!error || error.code === "email_not_confirmed")
    return { resume: true, message: pending };
  if (resume) return { resume: true, message: loginError(error) };
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return {
        resume: true,
        message: "Log in with your existing account to continue.",
      };
    case "over_email_send_rate_limit":
      return {
        resume: true,
        message:
          "Too many email requests. Use the latest confirmation link if one arrived, then log in. Otherwise wait before retrying signup.",
      };
    case "email_address_invalid":
      return "Supabase rejected this address. Check the spelling of your full @chitkara.edu.in email.";
    case "email_address_not_authorized":
      return "Email delivery to this address is disabled. The site owner needs to check Supabase email settings.";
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
