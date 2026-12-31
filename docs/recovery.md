# Manual password recovery

Use separate Supabase projects and secrets per environment. Leave SUPABASE_RECOVERY_SECRET_KEY empty until setup is complete. This disables recovery UI and preserves V1 authentication. Never put the key in a NEXT_PUBLIC variable, client, ticket or Git. A secret key grants elevated access. Restrict Vercel project membership and rotate it on suspected disclosure.

1. Apply 20261231061000_private_recovery.sql on an isolated project first. Enable TOTP enrollment and verification for administrators. Keep Confirm email off.
2. Verify the operator personally, require a complete campus profile and enroll their authenticator through a trusted Supabase client using auth.mfa.enroll, challenge and verify. Independently check the user ID and verified factor. Do not grant access on the basis of email alone.
3. In the SQL editor, substitute both reviewed UUIDs. Remove the row to revoke access.

```sql
insert into private.recovery_admins(user_id,factor_id)
select user_id,id from auth.mfa_factors
where user_id='OPERATOR_UUID' and id='FACTOR_UUID'
  and factor_type='totp' and status='verified';
```

4. Add a dedicated Supabase server secret in the appropriate deployment environment and redeploy. Set RECOVERY_TTL_MINUTES to 1–60 (default 30). Check login immediately. A configured but unavailable recovery database fails closed on authentication rate checks.
5. Visit /admin/password-requests. Each operation requires the admin password and a fresh code from the pinned factor. Search, check history and verify the request independently. Approve, generate once, copy the template and send it manually only to the listed registered address. Mark sent to enable redemption. Revoke a misplaced credential. Never send passwords to support. Admin accounts are excluded from this process.
