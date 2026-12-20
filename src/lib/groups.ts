import { z } from "zod";

export const groupInput = z.object({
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
  member_count: z.number().int().nonnegative(),
  joined_at: z.string().nullable(),
});
export type CampusGroup = z.infer<typeof campusGroup>;
export const membership = z.uuid();
