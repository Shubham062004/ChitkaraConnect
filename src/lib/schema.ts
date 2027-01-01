import { z } from "zod";

export const courses = [
  "B.E. CSE",
  "B.E. ECE",
  "B.E. ME",
  "B.E. Civil",
  "BCA",
  "MCA",
  "BBA",
  "MBA",
  "B.Com",
  "B.Pharm",
  "D.Pharm",
  "B.Sc Nursing",
  "B.Des",
  "B.Arch",
  "M.Tech",
  "Other",
];
export const interests =
  "Music Gaming Coding Fitness Travel Reading Movies Photography Art Sports Cooking Dance Anime Fashion Entrepreneurship".split(
    " ",
  );
export const campusEmailMessage = "Use your Chitkara email";
export const campus = z
  .string()
  .trim()
  .max(254, campusEmailMessage)
  .regex(/^[^@\s]+@chitkara\.edu\.in$/i, campusEmailMessage)
  .toLowerCase();
export const credentials = z.object({
  email: campus,
  website: z.literal("", { error: "Check the form and try again." }).optional(),
  password: z.string().min(8, "Use at least 8 characters.").max(128),
});
// Keep accepting V1 credentials on login. Apply this policy only when setting a password.
export const newPassword = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(72, "Use at most 72 bytes.")
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    "Use at most 72 bytes.",
  )
  .refine(
    (value) =>
      !value.includes("\0") &&
      value.trim().length >= 12 &&
      !/^(.)\1+$|^(password|chitkara|qwerty|12345678)\d*$/i.test(value),
    "Choose a less predictable passphrase.",
  );
export const passwordPair = z
  .object({
    password: newPassword,
    confirm: z.string().max(72),
  })
  .refine((data) => data.password === data.confirm, "Passwords must match.");

export const registration = credentials.extend({ password: newPassword });

export const photo = z
  .file()
  .min(1)
  .max(5 * 1024 * 1024, "Choose an image up to 5 MB.")
  .mime(
    ["image/jpeg", "image/png", "image/webp"],
    "Choose a JPEG, PNG or WebP.",
  );
export const hobby = z.string().trim().min(1).max(24);
export const profileFields = z.object({
  campus: z.enum(["Punjab", "Himachal Pradesh"]).nullish(),
  affiliation: z.enum(["Student", "Alumni"]).nullish(),
  graduation_year: z.number().int().min(1980).max(2100).nullish(),
  bio: z.string().trim().max(180).nullish(),
  instagram: z
    .string()
    .regex(/^[a-zA-Z0-9_.]{1,30}$/, "Enter your Instagram username without @.")
    .nullish(),
  linkedin: z
    .string()
    .regex(
      /^[a-zA-Z0-9-]{1,80}$/,
      "Enter only the last part of your LinkedIn profile URL.",
    )
    .nullish(),
  name: z.string().trim().min(1, "Enter your name.").max(80),
  age: z
    .number()
    .int()
    .min(16, "Enter an age from 16 to 60.")
    .max(60, "Enter an age from 16 to 60."),
  course: z
    .string()
    .trim()
    .min(1, "Choose your course.")
    .max(80)
    .refine((v) => v !== "Other", "Enter your course."),
  hobbies: z
    .array(hobby)
    .min(1, "Choose at least one hobby.")
    .max(5)
    .refine(
      (h) => new Set(h.map((s) => s.toLowerCase())).size === h.length,
      "Choose different hobbies.",
    ),
});
export const person = profileFields.extend({
  id: z.uuid(),
  avatar: z.string().min(1),
});
export type Person = z.infer<typeof person>;
export const formSchema = profileFields.extend({ photo: photo.optional() });
export type ProfileInput = z.infer<typeof formSchema>;
export function isConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  return Boolean(url && key && /^https?:\/\//.test(url));
}
export const configured = isConfigured();
export const setup =
  "Account access is temporarily unavailable. Please contact the site owner.";
export function avatar(path: string) {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL +
    "/storage/v1/object/public/avatars/" +
    path
  );
}
