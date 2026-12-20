import { z } from "zod";
export const recycleSkips = true;
export const batchSchema = z.object({
  p_round: z.uuid(),
  p_queued: z.array(z.uuid()).max(20),
});
export const swipeSchema = z.object({
  p_target: z.uuid(),
  p_direction: z.enum(["right", "left"]),
  p_round: z.uuid(),
});
