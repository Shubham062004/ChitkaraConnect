"use server";
import { server } from "@/lib/server";
import { person } from "@/lib/schema";
import { batchSchema, swipeSchema } from "@/lib/discovery";
import { z } from "zod";

export async function batch(input: unknown) {
  const { data, error } = await (
    await server()
  ).rpc("deck", batchSchema.parse(input));
  if (error) throw new Error("Deck unavailable");
  return z.array(person).parse(data);
}
export async function swipe(input: unknown) {
  const { data, error } = await (
    await server()
  ).rpc("swipe", swipeSchema.parse(input));
  if (error)
    return {
      error: error.message.includes("unavailable") ? "gone" : "retry",
    } as const;
  return {
    result: z
      .object({ room: z.uuid(), matched: z.boolean() })
      .nullable()
      .parse(data),
  };
}
