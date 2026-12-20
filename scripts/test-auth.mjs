import assert from "node:assert/strict";
import { loginError, startProfile } from "../src/lib/auth-feedback.ts";

// Never contact the real project or send mail from this test.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.invalid";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test";
let immediate = false;
globalThis.fetch = async (url, options) => {
  assert.equal(url.href, "https://test.invalid/auth/v1/settings");
  assert.equal(options.cache, "no-store");
  return Response.json({
    mailer_autoconfirm: immediate,
    external: { email: true },
    disable_signup: false,
  });
};
const credentials = { email: "test@example.invalid", password: "test-only" };
const calls = [];
let response;
const auth = {
  async signUp(input) {
    assert.deepEqual(input, credentials);
    calls.push("signup");
    return response;
  },
  async signInWithPassword(input) {
    assert.deepEqual(input, credentials);
    calls.push("login");
    return response;
  },
};

const disabled = await startProfile(auth, credentials, false);
assert.equal(disabled.resume, true);
assert.deepEqual(calls, []);
assert.doesNotMatch(disabled.message, /inbox|spam|confirmation|link/i);

response = { data: { session: {} }, error: null };
assert.equal(await startProfile(auth, credentials, true), undefined);
assert.deepEqual(calls, ["login"]);
immediate = true;
assert.equal(await startProfile(auth, credentials, false), undefined);
assert.deepEqual(calls, ["login", "signup"]);

response = { data: { session: null }, error: null };
assert.match(await startProfile(auth, credentials, false), /unavailable/);
assert.doesNotMatch(
  loginError({ code: "email_not_confirmed" }),
  /inbox|spam|confirmation|link/i,
);

for (const code of ["email_exists", "user_already_exists"]) {
  response = { data: {}, error: { code } };
  const result = await startProfile(auth, credentials, false);
  assert.equal(result.resume, true);
  assert.match(result.message, /log in/i);
}
response = { data: {}, error: { code: "email_address_invalid" } };
assert.match(
  await startProfile(auth, credentials, false),
  /rejected this address/,
);
assert.match(loginError({ code: "invalid_credentials" }), /password/);
console.log(
  "Instant signup, no-email guard and existing account login passed.",
);
