"use server";
import { server } from "@/lib/server";
import { loginError, signUp } from "@/lib/auth-feedback";
import {
  configured,
  credentials,
  formSchema,
  setup,
  campus,
} from "@/lib/schema";
import sharp from "sharp";

export async function login(input: unknown) {
  if (!configured) return setup;
  const parsed = credentials.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;

  const db = await server();
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (error) return loginError(error);
  const { data: profile, error: lookupError } = await db
    .from("profiles")
    .select("onboarding_complete")
    .eq("id", data.user.id)
    .maybeSingle();
  if (lookupError) return "Could not load your profile. Reload to try again.";
  return {
    destination: profile?.onboarding_complete ? "/discover" : "/onboarding",
  };
}

export async function signup(input: unknown) {
  if (!configured) return setup;
  const parsed = credentials.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const problem = await signUp((await server()).auth, parsed.data);
  if (problem) return problem;
  return { destination: "/onboarding" };
}

export async function logout() {
  if (!configured) return;
  const { error } = await (await server()).auth.signOut({ scope: "local" });
  if (error) return "Unable to log out. Please retry.";
}

export async function save(input: unknown) {
  if (!configured) return setup;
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
    if (error) return "Upload failed. Reload to retry with your account.";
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
