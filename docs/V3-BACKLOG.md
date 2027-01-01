# Deferred work

The following items are outside V2 and do not gate releases.

- Admin MFA and TOTP, step-up authentication and a reviewed password recovery workflow. Keep historical data private. Review the [unapplied cleanup draft](../supabase/v3/cleanup_legacy_recovery.sql) separately before any action.
- Restic database and Storage backups, retention, restore drills and off-site key management.
- Uptime monitoring, alert delivery and operational dashboards.
- Hosted staging latency comparisons, performance and load testing.
- Formal accessibility audit. Continue basic keyboard and mobile UI checks in V2.
- Email OTP verification remains disabled until late V3 or V4.

Historical experimental tools are available in Git at `52d0e11`. Never reuse retired credentials.
