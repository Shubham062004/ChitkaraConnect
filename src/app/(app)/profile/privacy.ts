"use server";

import { revalidatePath } from "next/cache";
import { current, server } from "@/lib/server";

export async function setDiscoveryPaused(paused: boolean) {
  if (typeof paused !== "boolean") return false;
  const user = await current();
  if (user.discoveryPaused === null) return false;
  const { data, error } = await (await server())
    .from("profiles")
    .update({ discovery_paused: paused })
    .eq("id", user.id)
    .select("discovery_paused")
    .single();
  if (error || data?.discovery_paused !== paused) return false;
  revalidatePath("/discover");
  revalidatePath("/profile");
  return true;
}
