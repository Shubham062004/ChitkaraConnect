# ChitConnect V2 release plan

## 2.0.0 in progress

Follow the [acceptance checklist](V2.0.0-IMPLEMENTATION.md) and [operations runbook](operations.md). Production is running the recovery flow. The package remains at 1.0.0 pending acceptance.

- Keep campus signup instant. Leave email confirmation and email OTP off.
- Preserve student profiles, discovery, approved conversations, group chat and account controls.
- Use the [security review](../SECURITY.md) and [recovery guide](recovery.md) when checking authorization.
- Use synthetic accounts on an isolated stack. Local restore tests cannot establish hosted backup retention. A successful uptime run alone cannot establish alert delivery.

## Verification and next tasks

- `017afaa` documented production recovery activation. `d3ee6ae` recorded the observed MFA session and admin route responses. The operator still needs to verify the review result privately.
- `fb225d9` published the approved roadmap. The SQL suite now checks API responses with the app's validation schemas.
- `59db1f1` added database contract tests. Supabase Free has no managed project backups. `c2aab52` added the [encrypted backup drill](operations.md#encrypted-backups-on-supabase-free) with synthetic data. Production still needs an external repository, direct database access and a verified backup.
- Check guest touch targets at 360, 390 and 430 px in the public browser suite, including the visible photo picker label. Confirm hosted security, backup retention and alert delivery.
- An isolated hosted comparison needs a staging backend. No separate Supabase project, branch or Vercel Preview database URL was visible during review.

## 2.1.0 through 2.9.0

Use the [approved roadmap](V2-ROADMAP.md) for scope. Release in order. Record the changes, update the package and lockfile, verify CI and production for the exact commit, then publish its version tag.
