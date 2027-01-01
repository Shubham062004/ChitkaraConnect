import { z } from "zod";
export const recycleSkips = true;
export const filters = z
  .object({
    p_campus: z.enum(["Punjab", "Himachal Pradesh"]).nullable().default(null),
    p_course: z.string().trim().max(80).nullable().default(null),
    p_hobby: z.string().trim().max(24).nullable().default(null),
    p_min: z.number().int().min(16).max(60).default(16),
    p_max: z.number().int().min(16).max(60).default(60),
  })
  .refine((f) => f.p_min <= f.p_max, "Minimum age cannot exceed maximum age.");
export type Filters = z.infer<typeof filters>;
export const batchSchema = z
  .object({
    p_round: z.uuid(),
    p_queued: z.array(z.uuid()).max(20),
  })
  .and(filters);
export const swipeSchema = z.object({
  p_target: z.uuid(),
  p_direction: z.enum(["right", "left"]),
  p_round: z.uuid(),
});
