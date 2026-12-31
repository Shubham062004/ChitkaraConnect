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
  if (name === "Privacy") {
    const peer = await student("Peer");
    step = "setting up a synthetic block";
    const { room } = await ok(
      db.rpc("swipe", {
        p_target: peer.id,
        p_direction: "right",
        p_round: randomUUID(),
      }),
    );
    assert.equal(
      await ok(
        peer.db.rpc("respond_to_chat_request", {
          p_room: room,
          p_accept: true,
        }),
      ),
      true,
    );
    await ok(db.rpc("close_room", { p_room: room, p_block: true }));
    assert.deepEqual(await ok(peer.db.rpc("my_blocks")), []);
    assert.equal(
      await ok(peer.db.rpc("unblock_student", { p_target: id })),
      false,
    );
    await checkPrivacy(credentials);
    assert.deepEqual(await ok(db.rpc("my_blocks")), []);
    assert.deepEqual(await ok(db.rpc("inbox")), []);
  }
  return { id, db };
}
async function checkPrivacy({ email, password }) {
  const { chromium } = await import("playwright");
  const { spawn } = await import("node:child_process");
  const base = "http://127.0.0.1:39491";
  assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, url);
  assert.equal(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, key);
  const app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "39491",
    ],
    {
      stdio: "ignore",
      env: {
        ...process.env,
        RECOVERY_ENABLED: "false",
        SUPABASE_RECOVERY_SECRET_KEY: "",
        RECOVERY_ADMIN_USER_ID: "",
        RECOVERY_ADMIN_FACTOR_ID: "",
      },
    },
  );
  let browser;
  try {
    for (let i = 0; i < 60; i++) {
      assert.equal(app.exitCode, null);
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
    const p = await browser.newPage({
      viewport: { width: 360, height: 812 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(25000);
    await p.route("**/*", (r) =>
      [base, url].includes(new URL(r.request().url()).origin)
        ? r.continue()
        : r.abort(),
    );
    await p.goto(base + "/login");
    await p.getByLabel("University email").fill(email);
    await p.locator("#login-password").fill(password);
    await p.getByRole("button", { name: "Log in", exact: true }).click();
    await p.waitForURL(base + "/discover");
    step = "privacy switch";
    await p.goto(base + "/profile");
    step = "block list and cancel";
    await p.getByText("Blocked accounts (1)", { exact: true }).click();
    const reverse = p.getByRole("button", { name: "Unblock Synthetic Peer" });
    await reverse.click();
    await p.keyboard.press("Escape");
    await reverse.click();
    step = "confirm unblock";
    await p.getByRole("button", { name: "Confirm unblock" }).click();
    await p.getByText("Blocked accounts (0)", { exact: true }).waitFor();
    console.log("Staging block visibility, cancel and confirm passed.");
    const toggle = p.getByRole("switch", { name: "Pause discovery" });
    await toggle.focus();
    await p.keyboard.press("Space");
    await p.getByRole("switch", { checked: true }).waitFor();
    step = "paused deck";
    await p.goto(base + "/discover");
    await p.getByRole("heading", { name: "Discovery is paused" }).waitFor();
    for (const width of [360, 390, 430]) {
      await p.setViewportSize({ width, height: 812 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    step = "resume discovery";
    await p.getByRole("link", { name: "Manage discovery" }).click();
    await p.getByRole("switch", { checked: true }).click();
    await p.getByRole("switch", { checked: false }).waitFor();
    await p.goto(base + "/discover");
    assert.equal(
      await p.getByRole("heading", { name: "Discovery is paused" }).count(),
      0,
    );
    console.log(
      "Staging keyboard pause, persisted hidden deck and resume passed.",
    );
  } finally {
    await browser?.close();
    app.kill();
  }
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
  if (process.argv.includes("--privacy")) {
    assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, url);
    const { db, id } = await student("Privacy");
    const row = await ok(
      db.from("profiles").select("discovery_paused").eq("id", id).single(),
    );
    assert.equal(row.discovery_paused, false);
  } else {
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
  }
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
