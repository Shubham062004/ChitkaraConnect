# Manual password recovery

## Local administrator regression

Run with the local Supabase Docker stack and migrations applied. Use only the loopback API URL and local CLI values for NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and TEST_PRIVATE (local secret key) in the test process. Build against that same local URL. Use `npx playwright install chromium` or set CHROME_CHANNEL to chrome for installed Chrome. Run `npm run test:operator`. The test uses ports 39483 and 39485. It checks password rotation and enrollment UI in Playwright, verifies a synthetic TOTP factor, and exercises student recovery through Login. The enabled local deployment denies a password-only operator, opens the queue with TOTP, requires reauthentication to list a synthetic request, and denies the existing browser session after revocation. Both temporary accounts are removed afterward. No real administrator credentials are needed.

## Operator setup

The hosted migration runner recorded private_recovery as 20261231062902 and dedicated_operators as 20261231062908. Match these by name to the local files below. Do not reapply them. Review migration history before any future CLI push and reconcile version metadata in a maintenance window first.

Use separate Supabase projects and secrets per environment. Leave SUPABASE_RECOVERY_SECRET_KEY empty until setup is complete. This disables recovery UI and preserves V1 authentication. Never put the key in a NEXT_PUBLIC variable, client, ticket or Git. A secret key grants elevated access. Restrict Vercel project membership and rotate it on suspected disclosure.

1. Apply 20261231061000_private_recovery.sql then 20261231063000_dedicated_operators.sql on an isolated project first. Enable TOTP enrollment and verification for administrators. Keep Confirm email off. Leave RECOVERY_ENABLED=false throughout enrollment.
2. Verify the operator personally, require a fresh dedicated account without a student profile and reserve the UUID as shown below. Set RECOVERY_ADMIN_USER_ID on the server and redeploy. Visit /admin/login, sign in, replace the initial password and sign in again. Scan the private QR code in an authenticator app. Enter the code only on the site. Independently check the user ID and verified factor. Do not grant access on the basis of email alone.
3. In the SQL editor, substitute both reviewed UUIDs. Clear factor_id to revoke access and retain student isolation.

```sql
-- Before first password change
insert into private.recovery_admins(user_id) values ('OPERATOR_UUID');
-- Only after password change, personal verification and MFA enrollment
update private.recovery_admins set factor_id='FACTOR_UUID'
where user_id='OPERATOR_UUID' and not must_change;
-- To revoke, set factor_id to null for the same user.
```

4. Set RECOVERY_ADMIN_FACTOR_ID to the reviewed verified factor UUID. Only after operator authorization, set RECOVERY_ENABLED=true and add a dedicated Supabase server secret in the appropriate deployment environment and redeploy. Set RECOVERY_TTL_MINUTES to 1–60 (default 30). Check login immediately. A configured but unavailable recovery database fails closed on authentication rate checks.
5. Visit /admin/password-requests. Each operation requires the admin password and a fresh code from the pinned factor. Search, check history and verify the request independently. Approve, generate once, copy the template and send it manually only to the listed registered address. Mark sent to enable redemption. Revoke a misplaced credential. Never send passwords to support. Admin accounts are excluded from this process.
6. On Login, choose **Use temporary credential**. Enter the email and the credential. Redemption never exchanges it for a Supabase session. It creates an HttpOnly, SameSite Strict recovery cookie with a ten-minute maximum and cannot extend the original expiry. Only /change-password is available. Set a new password, then sign in normally.

Only SHA-256 digests of 256-bit random values reach the database. Row locks serialize redemption, revocation and consumption. Five bad credential attempts revoke a request. An ambiguous password update spends the session. Try normal login before requesting help again. Existing access JWTs can remain valid until expiry even after refresh revocation.
