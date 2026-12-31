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

### Windows uptime alerts

Run `powershell.exe -NoProfile -File scripts/check-uptime.ps1 -TestDelivery` while signed in. This reads the latest completed hosted workflow, sends a labeled test locally and checks Windows notification history for the unique test tag. It does not trigger a production failure or send email.

Without the switch, the script notifies on failure, a gap of more than four hours, or a failure to retrieve status. Run it periodically under the interactive user with Task Scheduler. Use a reviewed copy outside the working tree. The PC must be on, signed in, connected and able to show PowerShell notifications. A successful test proves local notification delivery only. The configured Windows task is named `ChitConnect uptime`. It uses a reviewed copy in `%LOCALAPPDATA%\ChitConnect`. Inspect the last result with `Get-ScheduledTaskInfo -TaskName 'ChitConnect uptime'` and pause it with `Disable-ScheduledTask -TaskName 'ChitConnect uptime'`. Git pushes do not replace the installed copy.

## Hosted staging tests

Use only ChitConnect Staging in Mumbai. The connector assigned migration timestamps on application. Compare migration names and order before future updates to avoid replaying SQL. Keep recovery disabled on staging and never copy production identities or credentials.

Supply the staging publishable key as STAGING_PUBLISHABLE_KEY in the current shell and run `npm run test:staging`. The script pins the staging URL and checks email auto-confirmation before signup. Each run intentionally seeds three synthetic accounts with random passwords, sample JPEGs and one group. It signs out and retains the fixtures. Check quotas before repeating. No service credentials are required.

The script checks student access, private data isolation, direct and group messaging and Realtime. It measures inbox latency with five warm-up pairs and 40 measured pairs, alternating the order of concurrent calls and a shared request. This measures the hosted API from the test machine.

Run `npm run test:staging -- --privacy` after building with the staging public URL and publishable key, recovery off and no recovery credentials. It runs a loopback browser on port 39491 with two new synthetic students. It tests pause, resume and the block list, including cancel, confirmation and denial of reverse access. On machines with Chrome installed set CHROME_CHANNEL to chrome. Restore your normal build environment afterwards.

## Isolated messaging regression

With local Supabase on port 54321 and migrations applied, build with the local publishable key and local API URL as described in [the operator test instructions](recovery.md). Run `npm run test:chat` with the same environment. Three disposable accounts exercise an accepted request, Realtime delivery, private photos, a Storage download and restore with checksum comparison, and group membership. The test server listens on loopback port 39489. The script removes its own accounts and objects in cleanup.

## Local database recovery check

With the isolated Supabase stack running, run `npm run test:restore`. This creates two temporary databases in the local Docker container, applies the migrations to synthetic Auth, Storage and Realtime schemas, and restores an in-memory custom archive to the second database. It checks profile isolation, membership, operator state and RPC grants. Both temporary databases are dropped after the drill. This covers schema and data restoration. Hosted backups and Storage objects need the separate checks below.

## Encrypted backups on Supabase Free

The production dashboard reports no managed backups on Free. Use [restic](https://restic.readthedocs.io/en/stable/040_backup.html) with a dedicated repository on an owner-controlled removable drive stored off-site. No subscription is needed. Do not use the source tree, public URLs, GitHub artifacts or a shared folder. Account for Storage egress against the project's free quota.

1. Install Python 3.11+, restic and PostgreSQL client tools compatible with the server. Set CHIT_BACKUP_DIR to the absolute external directory. Run `restic -r "$env:CHIT_BACKUP_DIR" init` in PowerShell. Keep a unique random repository password in a password manager with a separate offline recovery copy.
2. Use the direct database host in PGHOST, PGUSER with full dump and Storage inventory access, PGSSLROOTCERT for the trusted CA, and the standard protected libpq password store. Set BACKUP_PROJECT_REF and supply BACKUP_STORAGE_KEY (a dedicated Supabase secret key) privately to this process through a secret manager. Never save secrets in the project. The script requires direct database connectivity and certificate verification.
3. During a quiet window run `python -B scripts/backup.py`. Restic prompts for its password. The script streams a custom PostgreSQL archive and both image buckets into an encrypted snapshot and reads it back with `check --read-data`. A failed export or changed object inventory fails the job. Concurrent database and object writes are not transactional across services. Treat any nonzero exit as an incident.
4. Run daily when quota allows. Review snapshot dates with `restic -r "$env:CHIT_BACKUP_DIR" snapshots`. Target seven daily and four weekly copies. Preview retention with `restic -r "$env:CHIT_BACKUP_DIR" forget --tag chitconnect --keep-daily 7 --keep-weekly 4 --dry-run`. Review before any deletion. Disconnect and secure the drive after each run.
5. For a drill, use `restic -r "$env:CHIT_BACKUP_DIR" restore SNAPSHOT_ID --target PRIVATE_DIRECTORY` only on an isolated encrypted volume. Inspect database.dump with pg_restore. Restore selectively into a compatible environment with matching roles and extensions. Reconcile managed Auth and Storage schemas before importing. Re-upload each numbered object using manifest.json for bucket, path, type and ownership. Verify sizes and SHA-256. Keep recovery disabled and invalidate restored sessions and outstanding credentials. Provider configuration, global roles and Vault keys require separate recovery plans.

Run `npm run test:backup` on the local Docker stack with restic and Python on PATH. It uses a disposable database and synthetic object bytes, checks rejection of a changing inventory and incorrect password, previews retention against five weeks of dated fixtures, and restores the decrypted dump. This does not prove production connectivity, scheduling or retention.

## Backups and restore drill

1. Review the project's backup availability and retention in Supabase. Record the latest successful verified backup and the expected recovery point. If managed backups are insufficient, export an encrypted logical backup using a separately authorized operator account and approved storage.
2. Keep a separate encrypted backup of Storage objects, with bucket names and a checksum inventory. Supabase database backups include Storage metadata while object bytes require a separate copy. [Supabase database backups](https://supabase.com/docs/guides/platform/backups)
3. Restore into a private isolated environment with recovery disabled. Restore database and Storage together. Before connecting the app, verify migration versions, constraints, row policies and object counts. Never overwrite production as a drill.
4. Run lint, typecheck, tests, and build. With synthetic identities, verify login, profile, chat requests, group chat, image upload, and unauthorized access denial.
5. Record the restore date, backup age, duration, and validation outcomes. Verify access to the backup and restore process before any destructive recovery operation.
