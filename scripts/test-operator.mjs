import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { randomUUID, createHmac } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";

const url = "http://127.0.0.1:54321";
const base = "http://127.0.0.1:39483";
const env = process.env;
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL, url);
assert.ok(env.TEST_PRIVATE && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const local = (key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) =>
  createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
const service = local(env.TEST_PRIVATE);
const email = randomUUID() + "@chitkara.edu.in",
  password = randomUUID(),
  next = randomUUID();
const db = local();
const sql = (query) =>
  execFileSync(
    "docker",
    [
      "exec",
      "supabase_db_ChitkaraConnect",
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-Atq",
      "-c",
      query,
    ],
    { stdio: "pipe" },
  );
function totp(secret) {
  const bits = Array.from(secret.replace(/=+$/, ""), (c) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"),
  ).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  return String(
    (mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000,
  ).padStart(6, "0");
}

let browser, app, id;
let step = "initialization";
async function mobile(page) {
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 812 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
}
try {
  const signup = await db.auth.signUp({ email, password });
  assert.ok(signup.data.session);
  id = signup.data.user.id;
  sql("insert into private.recovery_admins(user_id) values('" + id + "')");
  assert.ok(
    (await db.rpc("recovery_command", { op: "list", args: { actor: id } }))
      .error,
  );
  step = "server startup";
  app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "39483",
    ],
    {
      stdio: "ignore",
      env: { ...env, RECOVERY_ADMIN_USER_ID: id, RECOVERY_ENABLED: "false" },
    },
  );
  for (let i = 0; i < 80; i++) {
    if (app.exitCode !== null) throw Error("test server failed");
    if (
      await fetch(base)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await wait(500);
  }
  browser = await chromium.launch({ channel: env.CHROME_CHANNEL || undefined });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.route("**/*", (r) => {
    const origin = new URL(r.request().url()).origin;
    return origin === url || origin === base ? r.continue() : r.abort();
  });
  page.setDefaultTimeout(22000);
  const login = async (secret) => {
    await page.getByLabel("University email").fill(email);
    await page.locator("#login-password").fill(secret);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(base + "/admin/login");
  };
  step = "guest denial";
  await page.goto(base + "/admin/password-requests");
  assert.equal(page.url(), base + "/login");
  await mobile(page);
  step = "operator login";
  await login(password);
  await page.getByLabel("Current password").waitFor();
  await mobile(page);
  await page.goto(base + "/discover");
  assert.equal(page.url(), base + "/admin/login");
  step = "first rotation";
  await page.getByLabel("Current password").fill(password);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Confirm new password").fill(next);
  await page.getByRole("button", { name: "Save password" }).click();
  await page.waitForURL(base + "/login");
  step = "second login";
  await login(next);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  await page.getByAltText("Private authenticator enrollment QR code").waitFor();
  await mobile(page);
  console.log(
    "Guest denial, operator sign-in, rotation, student exclusion and QR layout passed at 360/390/430.",
  );
  step = "local TOTP";
  assert.ok(
    !(await db.auth.signInWithPassword({ email, password: next })).error,
  );
  const { data: factor } = await db.auth.mfa.enroll({
    factorType: "totp",
    issuer: "Local test",
    friendlyName: "Test factor",
  });
  assert.ok(factor);
  const verified = await db.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code: totp(factor.totp.secret),
  });
  assert.ok(!verified.error);
  sql(
    "update private.recovery_admins set factor_id='" +
      factor.id +
      "' where user_id='" +
      id +
      "'",
  );
  const status = async (client) => (await client.rpc("operator_status")).data;
  assert.equal(await status(db), "authorized");
  const view = async () =>
    (
      await service.rpc("recovery_command", {
        op: "list",
        args: { actor: id, factor: factor.id },
      })
    ).data;
  assert.ok(Array.isArray(await view()));
  const limited = local();
  assert.ok(
    !(await limited.auth.signInWithPassword({ email, password: next })).error,
  );
  assert.equal(await status(limited), "locked");
  sql(
    "update private.recovery_admins set factor_id=null where user_id='" +
      id +
      "'",
  );
  assert.equal(await status(db), "unassigned");
  assert.equal(await view(), false);
  console.log(
    "TOTP, operator grants, password-only denial and revocation passed.",
  );
} catch (e) {
  console.error(
    "Local operator regression failed",
    step,
    e.name,
    e.stack?.match(/test-operator.mjs:\d+/)?.[0],
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  app?.kill();
  if (id) assert.ok(!(await service.auth.admin.deleteUser(id)).error);
}
