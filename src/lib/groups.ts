import { z } from "zod";

export const groupInput = z.object({
  category: z.string().trim().min(1).max(32).default("General"),
  capacity: z.coerce.number().int().min(2).max(1000).default(250),
  approval_required: z
    .union([z.boolean(), z.literal("on")])
    .transform((v) => v === true || v === "on")
    .default(false),
  name: z
    .string()
    .trim()
    .min(1, "Give your group a name.")
    .max(48, "Keep the name under 49 characters."),
  description: z
    .string()
    .trim()
    .max(160, "Keep the description to 160 characters."),
});
export const campusGroup = groupInput.extend({
  id: z.uuid(),
  photo: z.string().nullish(),
  cover: z.string().nullish(),
  member_count: z.number().int().nonnegative(),
  joined_at: z.string().nullable(),
  membership_state: z.string().nullish(),
  owner: z.boolean().nullish(),
  moderator: z.boolean().nullish(),
});
export type CampusGroup = z.infer<typeof campusGroup>;
export const membership = z.uuid();

export const groupPost = z.object({
  media: z.string().max(160).nullish(),
  parent: z.uuid().nullish(),
  mentioned: z.uuid().nullish(),
  announcement: z.boolean().optional(),
  id: z.uuid(),
  group_id: membership,
  body: z.string().trim().min(1).max(2000),
});
export const groupMessage = groupPost.extend({
  pinned: z.boolean().optional(),
  removed: z.boolean().optional(),
  reactions: z.record(z.string(), z.string()).optional(),
  sender: z.uuid(),
  sender_name: z.string(),
  created_at: z.string(),
});
export type GroupMessage = z.infer<typeof groupMessage>;
export const groupHistoryLimit = 40;
