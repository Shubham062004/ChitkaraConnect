import { chromium } from "playwright";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const base = "http://127.0.0.1:39487";
const app = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-p",
    "39487",
    "-H",
    "127.0.0.1",
  ],
  {
    stdio: "ignore",
    env: { ...process.env, RECOVERY_ENABLED: "false" },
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
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(10000);
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.name));
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === base
      ? route.continue()
      : route.abort(),
  );
  for (const path of ["/", "/login", "/signup"]) {
    const response = await page.goto(base + path);
    assert.equal(response.status(), 200);
    assert.match(response.headers()["cache-control"], /no-store/);
    assert.match(
      response.headers()["content-security-policy"],
      /frame-ancestors 'none'/,
    );
    for (const width of [360, 390, 430]) {
      await page.setViewportSize({ width, height: 812 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path + " overflow at " + width,
      );
      const small = await page
        .locator("a, button, input:not([type=hidden])")
        .evaluateAll((controls) =>
          controls.flatMap((control) => {
            const target = control.matches("input.sr-only")
              ? control.labels?.[0]
              : control;
            if (!target) return ["Missing label"];
            const rect = target.getBoundingClientRect();
            if (!rect.width && !rect.height) return [];
            return rect.width < 44 || rect.height < 44 ? [target.tagName] : [];
          }),
        );
      assert.deepEqual(small, [], path + " touch targets at " + width);
    }
  }
  await page.goto(base + "/login");
  assert.equal(await page.locator("a[href='/forgot-password']").count(), 0);
  assert.equal(
    await page.getByRole("button", { name: /temporary credential/i }).count(),
    0,
  );
  const email = page.getByLabel("University email");
  await email.focus();
  await page.keyboard.type("synthetic@example.org");
  await page.keyboard.press("Tab");
  await page
    .getByRole("alert")
    .filter({ hasText: /Use your Chitkara email/i })
    .waitFor();
  assert.equal(await email.getAttribute("aria-invalid"), "true");
  const password = page.locator("#login-password");
  await password.focus();
  await page.keyboard.press("Tab");
  const toggle = page.getByRole("button", { name: "Show password" });
  assert.ok(await toggle.evaluate((e) => e === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await password.getAttribute("type"), "text");
  await page.keyboard.press("Enter");
  assert.equal(await password.getAttribute("type"), "password");
  assert.equal((await page.goto(base + "/forgot-password")).status(), 404);
  for (const path of [
    "/admin/password-requests",
    "/profile",
    "/chats",
    "/groups",
    "/discover",
  ]) {
    await page.goto(base + path);
    assert.equal(page.url(), base + "/login");
  }
  assert.deepEqual(failures, []);
  console.log(
    "Guest access, disabled recovery, mobile layout, CSP and keyboard navigation passed.",
  );
} finally {
  await browser?.close();
  app.kill();
}
