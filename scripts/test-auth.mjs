import assert from "node:assert/strict";
import { loginError, startProfile } from "../src/lib/auth-feedback.ts";

// No network or real accounts. Exercise the Supabase outcomes seen during signup.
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

response = { data: { session: null }, error: null };
const pending = await startProfile(auth, credentials, false);
assert.equal(pending.resume, true);
assert.match(pending.message, /confirmation email/);

response = { data: {}, error: { code: "email_not_confirmed" } };
assert.deepEqual(await startProfile(auth, credentials, true), pending);
assert.equal(loginError(response.error), pending.message);

response = { data: { session: {} }, error: null };
assert.equal(await startProfile(auth, credentials, true), undefined);
assert.deepEqual(calls, ["signup", "login", "login"]);
assert.equal(await startProfile(auth, credentials, false), undefined);

for (const code of ["over_email_send_rate_limit", "user_already_exists"]) {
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
console.log("Signup recovery, login and email error checks passed.");
