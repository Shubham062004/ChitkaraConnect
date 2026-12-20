import type { AuthError, SupabaseClient } from "@supabase/supabase-js";

type AuthFailure = Pick<AuthError, "code" | "status">;

export function loginError(error: AuthFailure) {
  if (error.status === 429)
    return "Too many login attempts. Wait a few minutes before trying again.";
  if (error.code === "invalid_credentials" || error.status === 400)
    return "Check your campus email and password and try again.";
  return "Login is temporarily unavailable. Try again in a few minutes.";
}

export async function signUp(
  auth: Pick<SupabaseClient["auth"], "signUp">,
  credentials: { email: string; password: string },
) {
  const { data, error } = await auth.signUp(credentials);
  if (!error) {
    if (data.session) return;
    return "Email confirmation is still enabled in Supabase. Turn off Authentication > Sign In / Providers > Email > Confirm email.";
  }
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return "This email is already registered. Log in with your existing account.";
    case "email_address_invalid":
      return "Use your Chitkara email";
    case "over_email_send_rate_limit":
      return "The project has reached its email sending limit. Ask the site owner to turn off signup email confirmation.";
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
