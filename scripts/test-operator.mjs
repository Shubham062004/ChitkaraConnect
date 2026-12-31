import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { randomUUID, randomBytes, createHash, createHmac } from "node:crypto";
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

async function waitForApp(origin, process) {
  for (let i = 0; i < 80; i++) {
    if (process.exitCode !== null) throw new Error("Test server exited");
    if (
      await fetch(origin)
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await wait(500);
  }
  throw new Error("Test server did not become ready");
}

let browser, app, id, recoveryApp, studentId;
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
  await waitForApp(base, app);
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
  step = "student recovery";
  const studentEmail = randomUUID() + "@chitkara.edu.in";
  const oldPassword = randomUUID();
  const newPassword = randomUUID();
  const student = await service.auth.admin.createUser({
    email: studentEmail,
    password: oldPassword,
    email_confirm: true,
  });
  assert.ifError(student.error);
  studentId = student.data.user.id;
  const recoveryBase = "http://127.0.0.1:39485";
  recoveryApp = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "39485",
    ],
    {
      stdio: "ignore",
      env: {
        ...env,
        RECOVERY_ENABLED: "true",
        RECOVERY_ADMIN_USER_ID: id,
        RECOVERY_ADMIN_FACTOR_ID: factor.id,
        SUPABASE_RECOVERY_SECRET_KEY: env.TEST_PRIVATE,
        NEXT_PUBLIC_SITE_URL: recoveryBase,
      },
    },
  );
  await waitForApp(recoveryBase, recoveryApp);
  step = "operator queue MFA";
  const adminPage = await browser.newPage({
    viewport: { width: 390, height: 812 },
  });
  adminPage.setDefaultTimeout(22000);
  await adminPage.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return [url, recoveryBase].includes(origin)
      ? route.continue()
      : route.abort();
  });
  const queueUrl = recoveryBase + "/admin/password-requests";
  await adminPage.goto(queueUrl);
  assert.equal(adminPage.url(), recoveryBase + "/login");
  await adminPage.getByLabel("University email").fill(email);
  await adminPage.locator("#login-password").fill(next);
  await adminPage.getByRole("button", { name: "Log in", exact: true }).click();
  await adminPage.waitForURL(recoveryBase + "/admin/login");
  await adminPage.goto(queueUrl);
  await adminPage.getByRole("heading", { name: "404", exact: true }).waitFor();
  await adminPage.goto(recoveryBase + "/admin/login");
  // Wait for a new time step so we never reuse the enrollment proof.
  const freshCode = async () => {
    await wait(31000 - (Date.now() % 30000));
    return totp(factor.totp.secret);
  };
  await adminPage.getByLabel("Authenticator code").fill(await freshCode());
  await adminPage.getByRole("button", { name: "Verify authenticator" }).click();
  await adminPage.waitForURL(queueUrl);
  await adminPage.getByRole("heading", { name: "Password requests" }).waitFor();
  await mobile(adminPage);
  console.log(
    "Administrator browser denied password-only access and opened the queue after TOTP.",
  );
  step = "student recovery";
  const studentPage = await browser.newPage({
    viewport: { width: 390, height: 812 },
  });
  await studentPage.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return [url, recoveryBase].includes(origin)
      ? route.continue()
      : route.abort();
  });
  const rpc = async (op, args) => {
    const result = await service.rpc("recovery_command", { op, args });
    assert.ifError(result.error);
    return result.data;
  };
  await studentPage.goto(recoveryBase + "/forgot-password");
  async function requestRecovery(address) {
    await studentPage.getByLabel("University email").fill(address);
    await studentPage
      .getByRole("button", { name: "Request password help" })
      .click();
    await studentPage.getByText(/If this account is eligible/).waitFor();
  }
  await requestRecovery(randomUUID() + "@chitkara.edu.in");
  await studentPage.reload();
  await requestRecovery(studentEmail);
  step = "queue reauthentication";
  await adminPage.getByLabel("Find a request").fill(studentEmail);
  const review = async (secret, code) => {
    await adminPage.getByLabel("Admin password").fill(secret);
    await adminPage.getByLabel("Authenticator code").fill(code);
    await adminPage.getByRole("button", { name: "Review requests" }).click();
  };
  await review(randomUUID(), totp(factor.totp.secret));
  await adminPage
    .getByText(/Check your password and a fresh authenticator code/)
    .waitFor();
  assert.equal(
    await adminPage.getByText(studentEmail, { exact: true }).count(),
    0,
  );
  await review(next, await freshCode());
  await adminPage.getByText(studentEmail, { exact: true }).waitFor();
  console.log(
    "Queue access denied on invalid reauthentication and allowed after a fresh password and TOTP.",
  );
  step = "student recovery";
  const studentAuth = local().auth;
  assert.ifError(
    (
      await studentAuth.signInWithPassword({
        email: studentEmail,
        password: oldPassword,
      })
    ).error,
  );
  const admin = { actor: id, factor: factor.id };
  const [request] = await rpc("list", { ...admin, search: studentEmail });
  assert.equal(request.status, "pending");
  const token = "CC2-" + randomBytes(32).toString("base64url");
  const target = { ...admin, id: request.id };
  assert.equal(await rpc("approve", target), true);
  assert.equal(
    await rpc("issue", {
      ...target,
      hash: createHash("sha256").update(token).digest("hex"),
    }),
    studentEmail,
  );
  assert.equal(await rpc("sent", target), true);
  async function submitTemporaryCredential() {
    await studentPage.goto(recoveryBase + "/login");
    await studentPage
      .getByRole("button", { name: "Use temporary credential" })
      .click();
    await studentPage.getByLabel("University email").fill(studentEmail);
    await studentPage.getByLabel("Temporary credential").fill(token);
    await studentPage
      .getByRole("button", { name: "Log in", exact: true })
      .click();
  }
  await submitTemporaryCredential();
  await studentPage.waitForURL(recoveryBase + "/change-password");
  await mobile(studentPage);
  const sessionCookies = await studentPage.context().cookies();
  assert.ok(
    sessionCookies.some(
      (cookie) =>
        cookie.name === "cc-recovery" && cookie.httpOnly && cookie.secure,
    ),
  );
  assert.ok(
    !sessionCookies.some((cookie) => cookie.name.includes("-auth-token")),
  );
  for (const path of [
    "/discover",
    "/chats",
    "/groups",
    "/profile",
    "/admin/password-requests",
  ]) {
    await studentPage.goto(recoveryBase + path);
    assert.equal(studentPage.url(), recoveryBase + "/change-password");
  }
  await studentPage
    .getByLabel("New password", { exact: true })
    .fill(newPassword);
  await studentPage.getByLabel("Confirm new password").fill(newPassword);
  await studentPage.getByRole("button", { name: "Save password" }).click();
  await studentPage.waitForURL(recoveryBase + "/login");
  assert.ok(
    !(await studentPage.context().cookies()).some(
      (cookie) => cookie.name === "cc-recovery",
    ),
  );
  assert.ok((await studentAuth.refreshSession()).error);
  assert.ok(
    (
      await studentAuth.signInWithPassword({
        email: studentEmail,
        password: oldPassword,
      })
    ).error,
  );
  assert.ifError(
    (
      await studentAuth.signInWithPassword({
        email: studentEmail,
        password: newPassword,
      })
    ).error,
  );
  await submitTemporaryCredential();
  await studentPage
    .getByText(/Check the email and temporary credential/)
    .waitFor();
  console.log(
    "Browser recovery passed: neutral responses, restricted cookie, protected pages, password update, revoked refresh and replay denial.",
  );

  sql(
    "update private.recovery_admins set factor_id=null where user_id='" +
      id +
      "'",
  );
  assert.equal(await status(db), "unassigned");
  assert.equal(await view(), false);
  step = "revoked browser session";
  await adminPage.reload();
  assert.equal(
    await adminPage.getByRole("heading", { name: "Password requests" }).count(),
    0,
  );
  assert.equal(
    await adminPage.getByText(studentEmail, { exact: true }).count(),
    0,
  );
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
  recoveryApp?.kill();
  if (studentId)
    assert.ifError((await service.auth.admin.deleteUser(studentId)).error);
  if (id) assert.ok(!(await service.auth.admin.deleteUser(id)).error);
}
