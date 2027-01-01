import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { randomUUID, createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import sharp from "sharp";

const url = "http://127.0.0.1:54321";
const base = "http://127.0.0.1:39489";
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, url);

assert.equal(process.env.TEST_URL, url);
assert.ok(process.env.TEST_PRIVATE);
const local = (key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) =>
  createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
const service = local(process.env.TEST_PRIVATE);
const students = [],
  objects = [];
let app, browser, groupId;
let step = "synthetic users";
const unwrap = async (work) => {
  const { data, error } = await work;
  assert.ifError(error);
  return data;
};
const photo = await sharp({
  create: { width: 120, height: 120, channels: 3, background: "#8958d8" },
})
  .jpeg()
  .toBuffer();
const checksum = (bytes) => createHash("sha256").update(bytes).digest("hex");
async function member(name, width) {
  const email = randomUUID() + "@chitkara.edu.in",
    password = randomUUID();
  const { user } = await unwrap(
    service.auth.admin.createUser({ email, password, email_confirm: true }),
  );
  const db = local();
  const student = { id: user.id, db };
  students.push(student);
  await unwrap(db.auth.signInWithPassword({ email, password }));
  const avatar = user.id + "/" + randomUUID() + ".jpg";
  await unwrap(
    db.storage
      .from("avatars")
      .upload(avatar, photo, { contentType: "image/jpeg" }),
  );
  objects.push(["avatars", avatar]);
  await unwrap(
    db.rpc("save_profile", {
      p_name: name,
      p_age: 20,
      p_hobbies: ["Coding"],
      p_course: "BCA",
      p_avatar: avatar,
    }),
  );
  const page = await browser.newPage({ viewport: { width, height: 812 } });
  page.setDefaultTimeout(18000);
  await page.route("**/*", (r) =>
    [url, base].includes(new URL(r.request().url()).origin)
      ? r.continue()
      : r.abort(),
  );
  await page.goto(base + "/login");
  await page.getByLabel("University email").fill(email);
  await page.locator("#login-password").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(base + "/discover");
  return { ...student, page };
}
try {
  app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "39489",
    ],
    { stdio: "ignore" },
  );
  for (let i = 0; i < 80; i++) {
    if (app.exitCode !== null) throw Error("Local server failed");
    if (
      await fetch(base)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await wait(500);
  }
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || undefined,
  });
  const a = await member("Campus Alpha", 360),
    b = await member("Campus Beta", 390),
    outsider = await member("Campus Gamma", 430);
  step = "requests";
  const { room } = await unwrap(
    a.db.rpc("swipe", {
      p_target: b.id,
      p_direction: "right",
      p_round: randomUUID(),
    }),
  );
  const path = base + "/chats/" + room;
  await b.page.goto(base + "/chats?tab=requests");
  await b.page
    .getByRole("button", { name: "View profile for Campus Alpha" })
    .click();
  await b.page.getByLabel("Close profile").click();
  await b.page
    .getByRole("button", { name: "Accept request from Campus Alpha" })
    .click();
  await b.page.waitForURL(path);
  await a.page.goto(path);
  await outsider.page.goto(path);
  await outsider.page.waitForURL(base + "/chats?tab=requests");
  assert.deepEqual(
    await unwrap(
      outsider.db.from("messages").select("id").eq("conversation_id", room),
    ),
    [],
  );
  step = "chat menu keyboard support";
  const menu = a.page.getByRole("button", { name: "Chat menu" });
  await menu.focus();
  await a.page.keyboard.press("Enter");
  await a.page.getByRole("dialog", { name: "Chat options" }).waitFor();
  await a.page.keyboard.press("Escape");
  await a.page
    .getByRole("dialog", { name: "Chat options" })
    .waitFor({ state: "hidden" });
  step = "direct message";
  const body = randomUUID();
  let ready;
  const subscription = new Promise((resolve) => {
    ready = resolve;
  });
  const live = new Promise((resolve) => {
    const alarm = setTimeout(() => resolve(false), 18000);
    b.db
      .channel("local-direct-" + randomUUID())
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: "conversation_id=eq." + room,
        },
        ({ new: msg }) => {
          if (msg.body === body) {
            clearTimeout(alarm);
            resolve(true);
          }
        },
      )
      .subscribe((state) => {
        if (state === "SUBSCRIBED") ready(true);
      });
  });
  assert.ok(
    await Promise.race([subscription, wait(12000, false, { ref: false })]),
  );
  await a.page.getByLabel("Message", { exact: true }).fill(body);
  await a.page.getByRole("button", { name: "Send", exact: true }).click();
  const [received] = await Promise.all([
    live,
    b.page
      .locator(".bubble")
      .filter({ hasText: body })
      .waitFor({ timeout: 30000 }),
  ]);
  assert.ok(received);
  console.log(
    "Request profile, acceptance, direct Realtime event and received bubble passed.",
  );
  step = "message actions";
  const bubble = b.page.locator(".bubble").filter({ hasText: body });
  await bubble.getByRole("button", { name: "Message actions" }).click();
  await b.page.getByRole("button", { name: "👍", exact: true }).click();
  await a.page
    .locator(".bubble")
    .filter({ hasText: body })
    .getByRole("button", { name: "Message actions" })
    .filter({ hasText: "👍" })
    .waitFor();
  step = "private photo";
  await a.page.getByLabel("Choose photo").setInputFiles({
    name: "local.jpg",
    mimeType: "image/jpeg",
    buffer: photo,
  });
  await a.page.getByLabel("Remove photo").waitFor();
  await a.page.getByRole("button", { name: "Send", exact: true }).click();
  await b.page
    .getByRole("img", { name: "Shared photo" })
    .waitFor({ timeout: 30000 });
  const { image } = await unwrap(
    a.db
      .from("messages")
      .select("image")
      .eq("conversation_id", room)
      .not("image", "is", null)
      .single(),
  );
  objects.push(["chat-images", image]);
  assert.ok(
    (await outsider.db.storage.from("chat-images").download(image)).error,
  );
  step = "Storage restore";
  const bucket = a.db.storage.from("chat-images");
  const bytes = Buffer.from(
    await (await unwrap(bucket.download(image))).arrayBuffer(),
  );
  const backupBucket = service.storage.from("chat-images");
  await unwrap(backupBucket.remove([image]));
  await unwrap(
    backupBucket.upload(image, bytes, { contentType: "image/jpeg" }),
  );
  const restored = await unwrap(
    b.db.storage.from("chat-images").download(image),
  );
  assert.equal(
    checksum(Buffer.from(await restored.arrayBuffer())),
    checksum(bytes),
  );
  console.log(
    "Private image isolation and byte-for-byte Storage restore passed.",
  );
  step = "group";
  const group = await unwrap(
    a.db
      .from("campus_groups")
      .insert({ name: "Regression " + randomUUID() })
      .select("id")
      .single(),
  );
  groupId = group.id;
  await unwrap(b.db.from("group_members").insert({ group_id: groupId }));
  const groupUrl = base + "/groups/" + groupId;
  await Promise.all([a.page.goto(groupUrl), b.page.goto(groupUrl)]);
  const line = randomUUID();
  await b.page.getByLabel("Group message", { exact: true }).fill(line);
  await b.page.getByRole("button", { name: "Send group message" }).click();
  await a.page.getByText(line).waitFor({ timeout: 30000 });
  assert.deepEqual(
    await unwrap(
      outsider.db.from("group_messages").select("id").eq("group_id", groupId),
    ),
    [],
  );
  console.log(
    "Three isolated student sessions passed request acceptance, message sync, photo privacy and restore, and group membership.",
  );
} catch (e) {
  console.error(
    "Local messaging failure",
    step,
    e.name,
    e.code,
    e.stack?.match(/test-chat.mjs:\d+/)?.[0],
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  app?.kill();
  if (groupId)
    await unwrap(service.from("campus_groups").delete().eq("id", groupId));
  for (const [bucket, path] of objects)
    await unwrap(service.storage.from(bucket).remove([path]));
  for (const member of students) {
    await member.db.removeAllChannels();
    await unwrap(service.auth.admin.deleteUser(member.id));
  }
}
