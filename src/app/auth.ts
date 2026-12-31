"use server";
import { server } from "@/lib/server";
import { loginError, signUp } from "@/lib/auth-feedback";
import {
  campus,
  credentials,
  registration,
  passwordPair,
  formSchema,
  isConfigured,
  setup,
} from "@/lib/schema";
import sharp from "sharp";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { configuredOperator, operator } from "@/lib/operator";
import { account } from "@/lib/server";
import { command, isolatedAuth, recoveryEnabled } from "@/lib/recovery";
import { allowAttempt } from "@/lib/attempts";

async function allowed(action: string, email: string) {
  const ip = process.env.VERCEL
    ? (await headers()).get("x-vercel-forwarded-for")
    : null;
  const key = createHash("sha256").update(email).digest("hex");
  if ((ip && !allowAttempt(action + ip, 40)) || !allowAttempt(action + key, 8))
    return false;
  if (!recoveryEnabled()) return true;
  return (
    (await command("limit", { bucket: action + key }).catch(() => false)) ===
    true
  );
}

export async function login(input: unknown) {
  if (!isConfigured()) return setup;
  const parsed = credentials.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;

  if (!(await allowed("login", parsed.data.email)))
    return loginError({ status: 429, code: undefined });
  const db = await server();
  const { data, error } = await db.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return loginError(error);
  if (configuredOperator(data.user.id)) return { destination: "/admin/login" };
  let profile: {
    onboarding_complete: boolean | null;
    deactivated_at?: string | null;
  } | null = null;
  const { data: fullProfile, error: lookupError } = await db
    .from("profiles")
    .select("onboarding_complete,deactivated_at")
    .eq("id", data.user.id)
    .maybeSingle();
  if (lookupError?.code === "42703") {
    const { data: basicProfile, error: basicError } = await db
      .from("profiles")
      .select("onboarding_complete")
      .eq("id", data.user.id)
      .maybeSingle();
    if (basicError) return "Could not load your profile. Reload to try again.";
    profile = basicProfile;
  } else if (lookupError) {
    return "Could not load your profile. Reload to try again.";
  } else {
    profile = fullProfile;
  }
  if (profile?.deactivated_at) {
    const { error: reactivationError } = await db.rpc("reactivate_my_account");
    if (reactivationError)
      return "Could not reactivate your account. Try again.";
  }
  return {
    destination: profile?.onboarding_complete ? "/discover" : "/onboarding",
  };
}

export async function signup(input: unknown) {
  if (!isConfigured()) return setup;
  const parsed = registration.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  if (!(await allowed("signup", parsed.data.email)))
    return "Wait a minute before trying again.";
  return signUp((await server()).auth, {
    email: parsed.data.email,
    password: parsed.data.password,
  });
}

export async function changePassword(form: FormData) {
  const user = await account();
  if (!user || (!user.profile && (await operator())?.state !== "initial"))
    return "Log in to change your password.";
  const values = passwordPair.safeParse(Object.fromEntries(form));
  if (!values.success) return values.error.issues[0].message;
  const password = form.get("current");
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  )
    return "Enter your current password.";
  if (values.data.password === password)
    return "Choose a different new password.";
  if (!(await allowed("change", user.email)))
    return "Wait a minute before trying again.";
  // Reauthenticate independently even when the Auth provider ignores current_password.
  const { auth } = isolatedAuth();
  const proof = await auth.signInWithPassword({ email: user.email, password });
  if (proof.error) return "Check your current password and try again.";
  try {
    if (proof.data.user.id !== user.id) return "Log in again.";
    const { error } = await auth.updateUser({
      password: values.data.password,
      current_password: password,
    });
    if (error)
      return "Could not update the password. Check your details and retry.";
    if ((await auth.signOut({ scope: "global" })).error)
      return "Password changed. Use Log out all devices from Profile.";
  } finally {
    await auth.signOut({ scope: "local" });
  }
  await (await server()).auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function logout(everywhere = false) {
  if (!isConfigured()) return;
  const { error } = await (
    await server()
  ).auth.signOut({ scope: everywhere === true ? "global" : "local" });
  if (error) return "Unable to log out. Please retry.";
}

export async function deactivateAccount() {
  if (!isConfigured()) return setup;
  const db = await server();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return "Please log in again.";
  const { error } = await db.rpc("deactivate_my_account");
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") {
      return "Account deactivation isn’t enabled on the server yet. Apply the latest Supabase migration first.";
    }
    return "Could not deactivate your account. Try again.";
  }
  await db.auth.signOut({ scope: "global" });
}

export async function deleteAccount(confirmation: unknown, password: unknown) {
  if (!isConfigured()) return setup;
  if (
    confirmation !== "DELETE" ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return "Enter your password and type DELETE.";
  }
  const db = await server();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return "Please log in again.";
  const { data, error, response } = await db.functions.invoke(
    "delete-account",
    {
      body: { confirmation, password },
    },
  );
  if (error || data?.deleted !== true) {
    if (response?.status === 403) return "Check your password and try again.";
    if (response?.status === 404) {
      return "Account deletion isn’t enabled on the server yet. Deploy the delete-account function first.";
    }
    if (response?.status === 429) return "Wait a few minutes before retrying.";
    return "Could not finish deleting your account. Try again.";
  }
  await db.auth.signOut({ scope: "local" });
}

export async function save(input: unknown) {
  if (!isConfigured()) return setup;
  const parsed = formSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const { photo, name, age, hobbies, course } = parsed.data;
  const db = await server();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || !campus.safeParse(user.email).success)
    return "Please log in again.";
  const { data: old, error: lookupError } = await db
    .from("profiles")
    .select("avatar")
    .eq("id", user.id)
    .maybeSingle();
  if (lookupError) return "Unable to load your profile. Reload to try again.";
  let image: Buffer | undefined;
  if (photo) {
    try {
      const src = sharp(await photo.arrayBuffer(), {
        limitInputPixels: 16000000,
      });
      const meta = await src.metadata();
      if (meta.format !== "jpeg" || meta.width !== meta.height)
        return "Crop your photo to a square.";
      image = await src
        .resize(900, 900, { withoutEnlargement: true })
        .jpeg({ quality: 86 })
        .toBuffer();
    } catch {
      return "Choose a different photo.";
    }
  }
  let path = old?.avatar;
  const bucket = db.storage.from("avatars");
  if (image) {
    path = user.id + "/" + crypto.randomUUID() + ".jpg";
    const { error } = await bucket.upload(path, image, {
      contentType: "image/jpeg",
    });
    if (error) return "Photo upload failed. Please try again.";
  }
  if (!path) return "Add a profile photo.";
  const { error } = await db.rpc("save_profile", {
    p_name: name,
    p_age: age,
    p_hobbies: hobbies,
    p_course: course,
    p_avatar: path,
  });
  if (error) {
    if (image) await bucket.remove([path]);
    return "Could not save your profile. Reload and try again.";
  }
  if (image && old?.avatar) await bucket.remove([old.avatar]);
}
