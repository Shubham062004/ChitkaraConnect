import assert from "node:assert/strict";
import { onRequestError } from "../src/instrumentation.ts";

const originalErrorLogger = console.error;
const serverErrorEvents = [];
try {
  console.error = (line) => serverErrorEvents.push(JSON.parse(line));
  onRequestError(
    new Error("test-only error message"),
    {
      path: "/chats/private-id?token=example",
      method: "GET",
      headers: { authorization: "example" },
    },
    {
      routerKind: "App Router",
      routeType: "render",
      routePath: "/chats/[room]",
    },
  );
} finally {
  console.error = originalErrorLogger;
}
assert.deepEqual(serverErrorEvents, [
  {
    event: "next.request_error",
    router: "App Router",
    routeType: "render",
    route: "/chats/[room]",
  },
]);
import { policy } from "../src/lib/policy.ts";
const rules = policy("sample", "https://example.invalid/path", false);
assert.match(rules, /'nonce-sample'/);
assert.match(rules, /wss:\/\/example.invalid/);
assert.doesNotMatch(rules, /unsafe-eval|invalid\/path/);
assert.match(rules, /frame-ancestors 'none'/);
import { loginError, signUp } from "../src/lib/auth-feedback.ts";
import { routeFor } from "../src/lib/access.ts";
import {
  credentials,
  registration,
  passwordPair,
  profileFields,
} from "../src/lib/schema.ts";

import { allowAttempt } from "../src/lib/attempts.ts";
assert.ok(allowAttempt("login", 1, 100));
assert.equal(allowAttempt("login", 1, 101), false);
assert.ok(allowAttempt("login", 1, 60100));

const input = { email: "Student@CHITKARA.EDU.IN", password: "test-only" };
assert.equal(credentials.parse(input).email, "student@chitkara.edu.in");
const offCampus = credentials.safeParse({
  ...input,
  email: "name@example.com",
});
assert.equal(offCampus.error.issues[0].message, "Use your Chitkara email");
for (const email of [
  "name@example.com",
  "name@chitkara.edu.in.example",
  "@chitkara.edu.in",
  "a b@chitkara.edu.in",
  "a@b@chitkara.edu.in",
])
  assert.equal(credentials.safeParse({ ...input, email }).success, false);
assert.equal(
  credentials.safeParse({ ...input, password: "short" }).success,
  false,
);

for (const password of [
  "test-only",
  " ".repeat(15),
  "a".repeat(20),
  "password12345",
  "é".repeat(37),
  "CC2-example-value",
]) {
  assert.equal(registration.safeParse({ ...input, password }).success, false);
}
assert.ok(
  registration.safeParse({ ...input, password: "A long campus phrase" })
    .success,
);
assert.equal(
  credentials.safeParse({ ...input, website: "spam" }).success,
  false,
);

let response;
const auth = {
  async signUp(values) {
    assert.deepEqual(values, input);
    return response;
  },
};
response = { data: { session: {} }, error: null };
assert.equal(await signUp(auth, input), undefined);
response = { data: { session: null }, error: null };
assert.equal(
  await signUp(auth, input),
  "Email confirmation is still enabled in Supabase. Turn off Authentication > Sign In / Providers > Email > Confirm email.",
);
for (const code of ["email_exists", "user_already_exists"]) {
  response = { data: {}, error: { code } };
  assert.doesNotMatch(await signUp(auth, input), /already|exists|registered/i);
}
assert.match(loginError({ code: "invalid_credentials" }), /password/);
response = {
  data: {},
  error: { code: "over_email_send_rate_limit", status: 429 },
};
assert.match(await signUp(auth, input), /email sending limit/);
response = {
  data: {},
  error: { code: "over_request_rate_limit", status: 429 },
};
assert.match(await signUp(auth, input), /Too many signup attempts/);

for (const path of [
  "/",
  "/login",
  "/signup",
  "/forgot-password",
  "/admin/password-requests",
  "/change-password",
  "/onboarding",
  "/discover",
  "/groups",
  "/groups/123",
  "/chats",
  "/chats/123",
  "/profile",
  "/profile/edit",
  "/profile/password",
  "/matches",
]) {
  assert.equal(
    routeFor(path, "recovery"),
    path === "/change-password" ? null : "/change-password",
  );
  const entry = ["/login", "/signup", "/forgot-password"].includes(path);
  assert.equal(
    routeFor(path, "guest"),
    entry || path === "/" ? null : "/login",
  );
  assert.equal(
    routeFor(path, "incomplete"),
    path === "/onboarding" ? null : "/onboarding",
  );
  assert.equal(
    routeFor(path, "complete"),
    entry ||
      path === "/" ||
      path === "/change-password" ||
      path === "/onboarding"
      ? "/discover"
      : null,
  );
}
const phrase = "A long campus passphrase";
assert.ok(
  passwordPair.safeParse({ password: phrase, confirm: phrase }).success,
);
assert.equal(
  passwordPair.safeParse({ password: phrase, confirm: "mismatch" }).success,
  false,
);
const fields = { age: 16, name: "Student", hobbies: ["Art"], course: "BCA" };
for (const age of [16, 60])
  assert.ok(profileFields.safeParse({ ...fields, age }).success);
for (const change of [
  { name: " " },
  { age: 15 },
  { age: 61 },
  { hobbies: [] },
  { hobbies: ["a", "b", "c", "d", "e", "f"] },
  { course: "Other" },
])
  assert.equal(
    profileFields.safeParse({ ...fields, ...change }).success,
    false,
  );
console.log(
  "Campus credentials, instant signup, login errors, route protection and onboarding validation passed.",
);
