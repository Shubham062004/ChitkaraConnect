"use server";
import { server } from "@/lib/server";
import { outbound, closure, message } from "@/lib/messages";
import sharp from "sharp";
import { z } from "zod";

export async function respond(room: string, accept: boolean) {
  const id = z.uuid().safeParse(room);
  if (!id.success || typeof accept !== "boolean") return false;
  const { data, error } = await (
    await server()
  ).rpc("respond_to_chat_request", {
    p_room: id.data,
    p_accept: accept,
  });
  return !error && data === true;
}

export async function close(input: unknown) {
  const { room, block } = closure.parse(input);
  const { error } = await (
    await server()
  ).rpc("close_room", { p_room: room, p_block: block });
  return !error;
}

export async function send(input: unknown) {
  const { room, id, body, file, parent } = outbound.parse(input);
  const db = await server();
  let path = null;
  if (file) {
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) throw new Error("Log in again.");
    const raw = sharp(await file.arrayBuffer(), { limitInputPixels: 16000000 });
    if ((await raw.metadata()).format !== "jpeg")
      throw new Error("Invalid image");
    const jpeg = await raw
      .resize(1440, 1440, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    path = room + "/" + user.id + "/" + id + ".jpg";
    const { error } = await db.storage
      .from("chat-images")
      .upload(path, jpeg, { contentType: "image/jpeg" });
    if (error && !/already exists|duplicate/i.test(error.message))
      return { error: "Photo upload failed." };
  }
  const { data, error } = await db.rpc(parent ? "send_reply" : "send_message", {
    ...(parent ? { p_parent: parent } : {}),
    p_room: room,
    p_id: id,
    p_body: body ?? null,
    p_image: path,
  });
  if (error)
    return {
      error: /^Wait|^Slow down|^Conversation unavailable/.test(error.message)
        ? error.message
        : "Message failed.",
    };
  return { message: message.parse(data) };
}
