# ChitConnect security

Report issues privately to the owner with a sanitized reproduction. Keep credentials, private messages and identifiers out of reports.

- Signup checks the campus domain in the app and database. Instant signup does not prove mailbox ownership. Never promote an account based on its email alone.
- Only the database owner manages `profiles.is_admin`. The browser cannot insert or edit the flag. Student write policies prevent role escalation. The server checks the active role and queries a security-invoker view protected by profile RLS on each admin page request.
- Direct messages require accepted requests. Group messages require membership. Public avatar links are shareable. Chat images use private Storage policies.
- Keep CSP, upload limits, input validation, RLS, dependency checks and Git secret scanning enabled. Never store passwords, tokens or privileged keys in Git.
- Keep historical migration files intact. SQL outside the migration directory is excluded from deployment.
