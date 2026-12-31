# Security review for V2 development

Report suspected issues privately to the repository owner. Supply the route, build and sanitized behavior. Exclude credentials, screenshots of messages and student data. Use isolated test accounts only.

| Area | Priority | Control and supporting check |
| --- | --- | --- |
| Account recovery | High | No service secrets in the client. Admin UUID allowlist and pinned authenticator, fresh sign-in, fixed operations, audit events, row locks and one-time digests. PGlite checks grants and replay. Local Supabase accepted a new TOTP factor and denied a second password-only session, then denied the original session on revocation. Two concurrent local PostgreSQL clients produced one success for redemption and consumption. |
| Private conversations | High | Membership and explicit recipient consent enforced by policies and RPCs. Synthetic third-user reads, writes, group joins and object policies run in npm test. |
| Framing and script injection | Medium | V1 had no explicit frame or script policy. Per-request script nonces, frame denial, origin-specific connections and no sniffing. Inline styles support crop and motion libraries. |
| Account discovery | Medium | Generic duplicate and recovery feedback, rate limits and identical public recovery messages. Instant signup still exposes success and cannot establish mailbox ownership. |
| Session abuse | Medium | Reauthentication on sensitive actions. Global sign-out and admin password change invalidated refresh in local Auth. Existing access tokens can survive until expiry. |
| Uploads | Medium | Server actions decode and re-encode JPEG within byte and pixel limits. Public avatar URLs are public by design. Direct Storage clients are subject to bucket and RLS checks, which cannot inspect image bytes. |
| Dependency review | Medium | Updated vulnerable transitive packages in the ESLint dependency tree. GitHub CI audits the lockfile and fails on high or critical advisories. |

Server Actions validate inputs and rely on Next origin enforcement. PostgreSQL uses parameterized calls, fixed search paths for new privileged functions and deny-by-default table access. The server contacts configured Supabase origins only. Keep Realtime private channel authorization enabled. The [Supabase advisor](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) flags authenticated access to security-definer functions. Check each grant against its intended RPC client before changing it. Never grant recovery_command to browser roles.

### Access review

- A read-only hosted catalog check found twelve public security-definer functions. Anonymous callers had execute permission on zero. Ten authenticated RPCs reference the caller's ID. The two restricted functions, `account_storage` and `recovery_command`, deny ordinary client roles. The [advisor warning](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) warrants review whenever signatures or grants change.
- The four private recovery tables have RLS enabled and no browser CRUD grants. Their missing-policy advisory reflects deliberate default denial. The test suite checks both the function allowlist and the private table privileges after applying migrations.
- These catalog checks verify grants. The synthetic cross-user tests exercise authorization behavior. Run both after migrations.

### Hosted V2.0.0 review

The production catalog review found RLS on every checked public and private table. The only policy open to anonymous or public roles in public, private and storage was avatar_read for avatar selection. Chat images were private. All public security-definer functions had configured search paths. All ten authenticated grants referenced auth.uid(). Anonymous roles could execute none of them.

Public pages returned no-store, nonce-based CSP with frame denial and no unsafe-eval, and nosniff. Anonymous requests to Discover, Chats, Groups, Profile, Change password and Password requests redirected to Login. The lockfile audit returned zero advisories.

No high-risk finding remained in these checks. Supabase still reports the intentional function grants and private table policy findings above. [Leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) requires Pro and remains disabled on Free. Local strength rules do not check breach lists. Recheck the catalog and policies after any authorization change.

Production recovery is enabled. A live guest check confirmed the queue redirects to Login, and the browser suite verifies MFA, fresh authorization and revocation against isolated accounts. This review covers the controls listed above.
