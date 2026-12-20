"use server";
import { server } from "@/lib/server";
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
  const { error } = await (await server()).auth.signInWithPassword(parsed.data);
  if (error) return "Check your campus email and password and try again.";
}

export async function logout() {
  if (!configured) return;
  const { error } = await (await server()).auth.signOut({ scope: "local" });
  if (error) return "Unable to log out. Please retry.";
}

export async function save(input: unknown, signup?: unknown) {
  if (!configured) return setup;
  const parsed = formSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const { photo, name, age, hobbies, course } = parsed.data;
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
  const db = await server();
  if (signup) {
    const auth = credentials.safeParse(signup);
    if (!auth.success) return auth.error.issues[0].message;
    if (!image) return "Add a profile photo.";
    const { data, error } = await db.auth.signUp(auth.data);
    if (error)
      return error.code === "user_already_exists"
        ? "Account already exists. Log in to continue."
        : "Could not sign up. Check your details and try again.";
    if (!data.session)
      return "No session received. Check the project's email confirmation setting.";
  }
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || !campus.safeParse(user.email).success)
    return "Please log in again.";
  const { data: old } = await db
    .from("profiles")
    .select("avatar")
    .eq("id", user.id)
    .maybeSingle();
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
