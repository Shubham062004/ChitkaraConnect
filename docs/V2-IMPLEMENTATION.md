# V2 progress

## V2.0.0 (v2.0.0 at `e15be2c`)

- `92f6d51` introduced dedicated admin profiles and the normal login route. The forward migration applied to staging and production. Both deny role changes by browser clients. Production retained one admin.
- `6342c09` moved operational drills out of V2. The [version checklist](V2.0.0-IMPLEMENTATION.md) follows the simplified scope. [Deferred work](V3-BACKLOG.md) does not gate releases.
- The public site uses the free Vercel deployment. The separate Mumbai staging project contains only synthetic accounts. Use it only for testing migrations.

## V2.1.0

- Discovery pause and owner-only unblock are implemented for migrated environments (`4786acb`, `2348109`, `1033fe9`, `78485ac`). The forward migrations promote the tested SQL. The normal database suite now covers stale swipes, group visibility and closed-room isolation.
- `ade9ece` promoted discovery controls. `9f14456` added reporting, age bands, throttling, restrictions and appeals. `6c0a2e9` limits access to reported private photos to open cases.
- `920526f` added reporting and review screens. `76c7d47` added the caller-only paged export. `2912410` added case retention and public policies.
- The database suite checks unauthorized and duplicate reports, admin-only review, access after decisions, appeals, age editing, export boundaries and private photo access. Public browser tests include the policies page.
- Released at `59d4e87`.

## V2.2.0

- `8818ed6` extended profiles, exports and the ranked discovery query. `e5305d1` added filter controls and common interest hints. `8d379ff` added withdrawal, friends and history.
- Database coverage includes filtered results, pause, sender ownership, cooldown and re-request. Existing accounts can keep optional fields blank.
- Released at `f0eb891`.

## V2.3.0

- `fd8ee61` added message actions, `07f502c` added chat preferences and drafts, and `2013815` introduced private file storage and account cleanup. `7138533` added the upload and recording controls. `a04f324` added paged search and gallery access.
- The database suite covers membership, reaction and edit permissions, replies, removal, preference isolation and private files. Production confirmed a private 8 MB bucket and an active JWT-protected account deletion function. No production deletion was run.
- Released at `0f8324c`.

## V2.4.0

- `f45233b` added row-locked private opens. `899a2bd` enabled the approved synthetic staging job. `709a8da` added capture and viewing. `71df515` added the optional scheduler and isolation tests.
- Staging reported one preserved synthetic message and zero remaining expired payloads after a successful scheduled run. Local tests cover sender and outsider denial, single-use access, replay and expiry.
- Production snap delivery stays disabled. The deletion authorization covers synthetic staging data only.
- Released at `59453a4`.

## V2.5.0

- `65a2e92` added group permissions, `8a57dfb` connected membership controls and `f4cb96f` added post actions. `86f283b` added group images.
- Local database tests cover private entry, capacity, bans, ownership transfer, member roles and media authorization. Existing groups retain their members and history. Ownerless groups require verified assignment.
- Released at `aa440ef`.

## V2.6.0

- `6058b36` added story permissions and `8373deb` added the composer and viewer. Database checks cover unauthorized viewers, audience selection, owner controls, reactions and mute. Production confirmed RLS and guest denial.
- Released at `9bd8dea`.

## V2.7.0

- `900b79f` added alerts, `f3a9b49` added the worker and `838bc61` added push. Chrome verified offline fallback. Production returned 403 for missing delivery tokens and 401 for unauthenticated subscription setup. No live push sent.
- Released at `5f7536a`.

## V2.8.0

- `52daeff` connected owner and moderator roles to database checks and the dashboard. Database tests cover student denial, moderator limits and owner actions. Production maintenance was left off. No real account was suspended and no announcement was published.
- Released at `9f44ce5`.

## V2.9.0

- `e53a139` added policy and lookup indexes. Hosted checks counted zero unindexed foreign keys on public and private tables. `bc3b209` improved keyboard access and expanded isolated browser tests.
- `be34112` added the Docker messaging regression to GitHub Actions. `6fa8056` refreshed the client schema and tested the RPC list.
- See the [release review](V2.9-REVIEW.md) for security findings, evidence, remaining limits and operational notes.
- End of approved V2 scope. No V3 implementation is included.

The [roadmap](V2-ROADMAP.md) lists each version. Use the corresponding Git tag to reproduce a release.
