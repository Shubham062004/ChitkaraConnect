# Operations

## Environment and release checks

Use local Supabase with synthetic accounts for development. Link Vercel Preview to an isolated Supabase project before testing changes that need hosted Auth, Storage, or Realtime. Keep preview and production keys separate. Run the GitHub **Verify** workflow for the candidate SHA and check that both jobs passed. Vercel's deployment status confirms build and promotion. It does not prove that the GitHub verification passed.

Before tagging a release, compare the candidate SHA, passing GitHub checks, and the production deployment SHA. Repeat the read-only production smoke checks and the synthetic acceptance suite on the isolated stack. For a production rollback of recovery, set RECOVERY_ENABLED=false in Vercel Production, redeploy the live build, then verify /forgot-password returns 404 and Login hides the recovery controls. Preserve the operator's pinned factor during temporary downtime. For immediate authorization revocation, follow the [operator revocation instructions](recovery.md).

Run the following from the linked project in PowerShell before tagging. The check requires the final package version, a completed implementation checklist, a clean synchronized main branch, successful Verify jobs and a matching production deployment. It is read-only.

```powershell
npx.cmd vercel api /v13/deployments/chitkaraconnect.vercel.app | npm.cmd run verify:release
```

## Monitoring and response

- **Availability** runs hourly and on demand in GitHub Actions. It checks the public welcome and login pages and reports only the path and HTTP status. GitHub may delay scheduled jobs.
- **App errors and performance** are reviewed in Vercel Logs and deployment metrics. Filter for `next.request_error` to group server errors by route template and route type. This event excludes the error text, request URL, body and headers. Compare error rates and latency with the previous healthy deployment over the same time window.
- **Auth, database, and Storage** are reviewed in Supabase Logs and Advisors. Check for sustained Auth failures or rate limits, failed queries, or Storage errors. Review recovery audit events only through the authorized admin workflow.
- During an incident, record the first failure time, deployment SHA, symptom, and provider status. Use error codes, aggregate counts and request IDs. Keep passwords, recovery credentials, tokens, personal identifiers and private messages out of incident notes.
- If a recent application deployment caused the issue, use Vercel to promote the previous healthy build after confirming schema compatibility. Use a tested forward migration for a database correction.

## Isolated messaging regression

With local Supabase on port 54321 and migrations applied, build with the local publishable key and local API URL as described in [the operator test instructions](recovery.md). Run `npm run test:chat` with the same environment. Three disposable accounts exercise an accepted request, Realtime delivery, private photos, a Storage download and restore with checksum comparison, and group membership. The test server listens on loopback port 39489. The script removes its own accounts and objects in cleanup.

## Local database recovery check

With the isolated Supabase stack running, run `npm run test:restore`. This creates two temporary databases in the local Docker container, applies the migrations to synthetic Auth, Storage and Realtime schemas, and restores an in-memory custom archive to the second database. It checks profile isolation, membership, operator state and RPC grants. Both temporary databases are dropped after the drill. This covers schema and data restoration. Hosted backups and Storage objects need the separate checks below.

## Backups and restore drill

1. Review the project's backup availability and retention in Supabase. Record the latest successful verified backup and the expected recovery point. If managed backups are insufficient, export an encrypted logical backup using a separately authorized operator account and approved storage.
2. Keep a separate encrypted backup of Storage objects, with bucket names and a checksum inventory. Supabase database backups include Storage metadata while object bytes require a separate copy. [Supabase database backups](https://supabase.com/docs/guides/platform/backups)
3. Restore into a private isolated environment with recovery disabled. Restore database and Storage together. Before connecting the app, verify migration versions, constraints, row policies and object counts. Never overwrite production as a drill.
4. Run lint, typecheck, tests, and build. With synthetic identities, verify login, profile, chat requests, group chat, image upload, and unauthorized access denial.
5. Record the restore date, backup age, duration, and validation outcomes. Verify access to the backup and restore process before any destructive recovery operation.
