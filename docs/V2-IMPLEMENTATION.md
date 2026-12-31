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
- `59db1f1` added database contract tests. Supabase Free has no managed project backups. `c2aab52` added the [encrypted backup drill](operations.md#encrypted-backups-on-supabase-free) with synthetic data. A dry-run retention test covers seven daily and four weekly snapshots. Production still needs an approved repository, direct database access and a verified backup.
- `f226e95` fixed the welcome link and added guest touch target checks at 360, 390 and 430 px. See the [hosted security review](../SECURITY.md#hosted-v200-review) and [local comparison](architecture.md#performance).
- Confirm production backup retention and hosted failure delivery. The hourly Windows task runs at limited privilege when the owner is signed in. Its first invocation returned 0. `c1c093c` verified a labeled notification in Windows history. The [Windows alert drill](operations.md#windows-uptime-alerts) checks local receipt from the hosted uptime feed. The [scheduled uptime check](https://github.com/Shubham062004/ChitkaraConnect/actions/runs/52999777343) passed without triggering an alert.
- `1031c30` recorded the security review. The separate free Mumbai staging project has all ten migrations applied in order. No users, profiles, conversations, groups, messages or Storage objects existed before testing. Email confirmation is off. `95400ec` added [staging tests](operations.md#hosted-staging-tests). In 40 paired samples, concurrent inbox calls measured 127.54 ms median and 284.43 ms p95. A shared call measured 123.97 ms median and 242.96 ms p95. The integration and browser runs seeded nine synthetic accounts in total. The staging project has no administrator. No production data was copied.

## 2.1.0 staging preparation

- `445772e` verified retention in a synthetic repository for V2.0.0. Production acceptance is still open.
- `4786acb` applied only to staging. The pause-discovery SQL under `supabase/staging` is excluded from production migration pushes. Test with `npm run test:privacy`. It hides paused accounts from new decks and prevents swipes from cached cards while preserving accepted chats. Promote only after the V2.0.0 release and staged validation.
- `2348109` added the discovery control. Profile shows Pause discovery when the database exposes the setting. The staging browser check covers keyboard activation, a fresh Discover load and resume. Production stays on the V2.0 schema.

- `1033fe9` added owner-only unblock functions and `78485ac` added the Profile interface. The staging block list exposes only accounts the caller blocked. Unblocking restores visibility of shared group messages but keeps closed conversations inaccessible. The SQL suite checks inactive profiles and unauthorized reversal. Profile supports cancel and confirm with closed-room regression coverage. Next, prepare private reporting and moderation in staging.

## 2.1.0 through 2.9.0

Use the [approved roadmap](V2-ROADMAP.md) for scope. Release in order. Record the changes, update the package and lockfile, verify CI and production for the exact commit, then publish its version tag.
