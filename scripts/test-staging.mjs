import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

// Intentionally ignore all application environment variables. Never target production.
const url = "https://aljwiuwlqrglxwlxvocz.supabase.co";
const key = process.env.STAGING_PUBLISHABLE_KEY;
assert.ok(
  key?.startsWith("sb_publishable_"),
  "Supply the staging publishable key",
);
const settings = await fetch(url + "/auth/v1/settings", {
  headers: { apikey: key },
  redirect: "error",
});
assert.ok(settings.ok);
assert.equal(
  (await settings.json()).mailer_autoconfirm,
  true,
  "No signup with confirmation enabled",
);
const clients = [];
let step = "signup";
const photo = await sharp({
  create: { width: 120, height: 120, channels: 3, background: "#9056ab" },
})
  .jpeg()
  .toBuffer();
async function ok(query) {
  const { data, error } = await query;
  if (error)
    throw new Error("Staging request failed", {
      cause: error.code ?? error.status,
    });
  return data;
}
async function student(name) {
  const db = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  clients.push(db);
  const credentials = {
    email: "synthetic-" + randomUUID() + "@chitkara.edu.in",
    password: randomUUID() + "Z9!",
  };
  const { session, user } = await ok(db.auth.signUp(credentials));
  assert.ok(session && user);
  const id = user.id;
  const path = id + "/" + randomUUID() + ".jpg";
  await ok(
    db.storage
      .from("avatars")
      .upload(path, photo, { contentType: "image/jpeg" }),
  );
  await ok(
    db.rpc("save_profile", {
      p_name: "Synthetic " + name,
      p_hobbies: ["Coding"],
      p_course: "BCA",
      p_age: 20,
      p_avatar: path,
    }),
  );
  await ok(db.auth.signOut({ scope: "local" }));
  const login = await ok(db.auth.signInWithPassword(credentials));
  assert.equal(login.user.id, id);
  return { id, db };
}
async function timed(db, room) {
  const results = [[], []];
  const read = () => ok(db.rpc("inbox"));
  for (let i = -5; i < 40; i++) {
    for (const shared of i % 2 ? [1, 0] : [0, 1]) {
      const start = performance.now();
      const first = read();
      const [layout, chat] = await Promise.all([
        first,
        shared ? first : read(),
      ]);
      const elapsed = performance.now() - start;
      assert.equal(layout[0].room, room);
      assert.equal(layout[0].request_status, "accepted");
      assert.deepEqual(layout, chat);
      if (i >= 0) results[shared].push(elapsed);
    }
  }
  results.forEach((times, i) => {
    times.sort((a, b) => a - b);
    console.log(
      i ? "Shared" : "Concurrent",
      "40 pairs, median (ms)",
      ((times[19] + times[20]) / 2).toFixed(2),
      "p95",
      times[37].toFixed(2),
    );
  });
}
try {
  const a = await student("Alpha"),
    b = await student("Beta"),
    c = await student("Gamma");
  step = "profiles and recovery permissions";
  assert.deepEqual(
    await ok(c.db.from("profiles").select("id").eq("id", a.id)),
    [],
  );
  const restricted = await c.db.rpc("recovery_command", {
    op: "list",
    args: {},
  });
  assert.equal(restricted.error?.code, "42501");
  step = "request authorization";
  const { room } = await ok(
    a.db.rpc("swipe", {
      p_target: b.id,
      p_direction: "right",
      p_round: randomUUID(),
    }),
  );
  const send = (db, id, body, image = null) =>
    db.rpc("send_message", {
      p_room: room,
      p_id: id,
      p_body: body,
      p_image: image,
    });
  const accept = (db) =>
    ok(db.rpc("respond_to_chat_request", { p_room: room, p_accept: true }));
  assert.ok((await send(a.db, randomUUID(), "pending")).error);
  assert.equal(await accept(c.db), false);
  assert.equal(await accept(b.db), true);
  step = "Realtime subscription";
  await b.db.realtime.setAuth(
    (await ok(b.db.auth.getSession())).session.access_token,
  );
  const id = randomUUID();
  let ready, received;
  const connected = new Promise((resolve) => {
    ready = resolve;
  });
  const event = new Promise((resolve) => {
    received = resolve;
  });
  b.db
    .channel("staging-" + id)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: "conversation_id=eq." + room,
      },
      ({ new: row }) => {
        if (row.id === id) received(true);
      },
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") ready(true);
    });
  const deadline = () => wait(20000, false, { ref: false });
  assert.ok(await Promise.race([connected, deadline()]));
  step = "Realtime insert";
  await ok(send(a.db, id, "Synthetic message"));
  step = "Realtime delivery";
  assert.ok(await Promise.race([event, deadline()]));
  assert.equal((await ok(send(a.db, id, "Synthetic message"))).id, id);
  assert.ok((await send(c.db, randomUUID(), "denied")).error);
  assert.deepEqual(
    await ok(c.db.from("messages").select("id").eq("conversation_id", room)),
    [],
  );
  step = "private image";
  const imageId = randomUUID(),
    path = room + "/" + a.id + "/" + imageId + ".jpg";
  const bucket = (db) => db.storage.from("chat-images");
  await ok(bucket(a.db).upload(path, photo, { contentType: "image/jpeg" }));
  await ok(send(a.db, imageId, null, path));
  assert.ok((await bucket(c.db).download(path)).error);
  const file = await ok(bucket(b.db).download(path));
  assert.ok(photo.equals(Buffer.from(await file.arrayBuffer())));
  step = "group membership";
  const group = await ok(
    a.db
      .from("campus_groups")
      .insert({ name: "Synthetic " + randomUUID().slice(0, 10) })
      .select("id")
      .single(),
  );
  const post = (db) =>
    db.from("group_messages").insert({
      group_id: group.id,
      id: randomUUID(),
      body: "Synthetic group message",
    });
  assert.ok((await post(c.db)).error);
  await ok(b.db.from("group_members").insert({ group_id: group.id }));
  await ok(post(b.db));
  const history = (db) =>
    ok(db.from("group_messages").select("id").eq("group_id", group.id));
  assert.equal((await history(a.db)).length, 1);
  assert.deepEqual(await history(c.db), []);
  console.log(
    "Staging Auth, profile isolation, requests, Realtime, Storage and group checks passed.",
  );
  step = "latency comparison";
  await timed(a.db, room);
} catch (error) {
  console.error(
    "Staging failure",
    step,
    error.code ?? error.cause ?? error.name,
  );
  process.exitCode = 1;
} finally {
  for (const db of clients) {
    await db.removeAllChannels();
    if ((await db.auth.signOut({ scope: "local" })).error) process.exitCode = 1;
  }
}
