# ChitConnect

A phone-first friend discovery app for Chitkara University students and alumni across campuses. Built with Next.js App Router, strict TypeScript, Tailwind, Framer Motion and Supabase Auth, PostgreSQL, Storage and Realtime.

ChitConnect is an independent student community, not an official Chitkara University product.

[Open ChitConnect](https://chitkaraconnect.vercel.app)

## What you can do

- **Discover and connect.** Swipe right to send a chat request. Both people see it under **Chats → Requests**. The recipient can tap the sender’s photo to preview their profile, then use the green tick to accept or the red cross to decline. Accepting moves the conversation to **Messages** for both people and lets them send text and photos. A declined request stays in the sender’s Requests list as **Declined by [name]**.
- **Find and chat in groups.** Joined groups appear first. Explore shows all other campus groups in random order. Creating a group joins it automatically. Open any joined group to see its description and member count and exchange text messages with other members.
- **Manage your account.** Open **Profile → Account** for all five account actions. Choose Change password, enter your current password and confirm the new one. Sign in again after saving. Log out here or on all devices from Profile. Existing V1 passwords still work. New passwords require 12 characters and at most 72 UTF-8 bytes. Deactivate from Profile to hide your profile and conversations until you sign in again. Delete account removes your account and profile data permanently and requires your current password and typing `DELETE`.

## Password recovery and administrator access

Production password recovery is **enabled**. Open [Forgot password](https://chitkaraconnect.vercel.app/forgot-password) from Login and enter your campus email. You can continue using your current password while the request is pending. An administrator reviews each request and manually sends a single-use credential to the registered campus address. Select **Use temporary credential** on Login and set a new password, then sign in normally.

### Administrator sign-in

1. Open [Administrator login](https://chitkaraconnect.vercel.app/admin/login) and sign in with the dedicated account. Replace the initial password when prompted.
2. Sign in again, select **Set up authenticator**, scan the QR code privately and enter the six-digit code on the site.
3. After enrollment, the account owner must verify the dedicated user and the verified TOTP factor in Supabase. The same IDs must be pinned in the database and server configuration. A disabled message after scanning can mean setup is pending or recovery is switched off. Keep your existing authenticator entry.
4. After enrollment, sign in at [Admin login](https://chitkaraconnect.vercel.app/admin/login) and choose **Verify authenticator**. This opens [Password requests](https://chitkaraconnect.vercel.app/admin/password-requests). Enter the admin password and a fresh authenticator code to **Review requests**. Each subsequent action requires fresh credentials. Wait for the code to change before reauthenticating.

Follow [operator setup and revocation](docs/recovery.md) for the database grants and deployment steps. Keep `RECOVERY_ENABLED=false` during setup. Configure `RECOVERY_ADMIN_USER_ID` and `RECOVERY_ADMIN_FACTOR_ID` server-side. Store `SUPABASE_RECOVERY_SECRET_KEY` only in the deployment's sensitive server configuration. Redeploy after configuration changes. Keep passwords, QR codes, authenticator secrets and temporary credentials out of Git, environment files, logs and support messages.

## Run locally on Windows

Use Node.js 22.18+ or 24 LTS, npm and a running Docker Desktop Linux engine. Run PowerShell in the repository root. The checked-in configuration is for the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).

```powershell
npm.cmd ci
npx.cmd --yes supabase@3.7.0 start
npx.cmd --yes supabase@3.7.0 status
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
notepad.exe .env.local
```

Fill in the values on your machine. Do not paste keys into chat, commit them, or share the CLI status output.

| Variable                             | Local value                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| NEXT_PUBLIC_SITE_URL                 | http://localhost:3000                                                          |
| NEXT_PUBLIC_SUPABASE_URL             | Project URL, normally http://127.0.0.1:54321                                   |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Publishable key or legacy anon key                                             |
| SUPABASE_SERVICE_ROLE_KEY            | Local secret or legacy service_role key, used only by the optional seed script |

Save the file. Restart Next.js after changing variables. First startup applies the SQL migrations in `supabase/migrations`. On an existing local stack, use `npx.cmd --yes supabase@3.7.0 migration up --local` for pending migrations.

```powershell
npm.cmd run dev
```

Open [localhost:3000](http://localhost:3000). Sign up with two test identities in separate browser profiles to test requests and group chat. If you want a populated Discover feed, run `npm.cmd run seed` after filling in the local service key in `.env.local`. The seed creates 30 demo accounts with random passwords and locally rendered profile photos. It refuses hosted projects and skips existing addresses. Use `npx.cmd --yes supabase@3.7.0 stop` to stop the local stack.

Without a backend you can still preview the welcome, signup and login screens with `npm.cmd run dev`. Authentication requires a configured Supabase project.

## Hosted Supabase and Vercel

1. Use a fresh, dedicated Supabase project. The trigger on `auth.users` restricts all new accounts and email changes to the campus domain. Enable email/password signup, set the password minimum for new accounts to 12, set **Authentication > Sign In / Providers > Email > Confirm email** to **OFF**, and leave anonymous, phone and social providers disabled. Set the site URL to your production origin.
2. Apply pending migrations and deploy the account deletion Edge Function using the CLI below after verifying the project reference. Do not seed production. [Supabase Edge Function deployment](https://supabase.com/docs/guides/functions/deploy)

```powershell
npx.cmd --yes supabase@3.7.0 login
npx.cmd --yes supabase@3.7.0 link --project-ref YOUR_PROJECT_REF
npx.cmd --yes supabase@3.7.0 db push
npx.cmd --yes supabase@3.7.0 functions deploy delete-account
```

3. Check that Storage has public `avatars` and private `chat-images`. Confirm `conversations`, `messages`, and `group_messages` belong to the `supabase_realtime` publication. Leave Postgres Changes enabled for request updates and chat. [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)
4. In Vercel, import the GitHub repository with the Next.js preset and root directory. Set the three `NEXT_PUBLIC_*` variables using the hosted project URL, publishable key and HTTPS site origin. Deploy and redeploy after changing build-time variables. Keep the seed key local. For recovery, follow the [restricted server setup](docs/recovery.md).
5. Run the acceptance checks below on a staging project before a public rollout.

The [recovery migration](supabase/migrations/20261231061000_private_recovery.sql) and [dedicated operator migration](supabase/migrations/20261231063000_dedicated_operators.sql) are required for recovery. Earlier migrations add [account lifecycle controls](supabase/migrations/20261221010715_account_lifecycle.sql), [recipient approval for direct chats](supabase/migrations/20261221032155_explicit_chat_requests.sql), and [member-only group chat](supabase/migrations/20261221032438_member_group_chat.sql). Apply them before deploying the corresponding app build. The deletion function uses Supabase’s server-side credentials through the Edge Runtime.

### Instant signup and onboarding

For an existing ChitConnect database with the group migrations installed, run [20261220194610_instant_onboarding.sql](supabase/migrations/20261220194610_instant_onboarding.sql) once. Paste the entire file into the SQL editor or use the CLI above. Skip it if it is already listed in migration history. The migration preserves existing profiles and adds an empty row for accounts without one.

Turn off **Confirm email** in the dashboard for each hosted project. This setting is separate from the migration. Local development uses `auth.email.enable_confirmations: false` in `supabase/config.jsonc`. Signup collects one photo, name, age, course, hobbies, university email and password in one form. After Supabase starts the session, the app uploads the photo, saves the profile and opens Discover. An interrupted signup can resume at /onboarding. A missing session produces a configuration error.

The database enforces the campus domain on account creation and email updates. A [Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) can give a clearer error to clients that call Auth directly. It is optional and only covers creation. The profile trigger synchronizes the email, which stays private. The generated `onboarding_complete` flag requires a name, age, hobbies, course and avatar path. The existing `avatar` column stores the path in the avatars bucket.

**Identity limitation** — V1 validates the email string but cannot establish that someone owns that mailbox or attends the university. Public avatars are readable by anyone with the URL. Chat images require an authenticated, visible conversation. This release does not include verification or moderation.

### Troubleshoot signup

- If the app reports that account access is temporarily unavailable, check `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Locally, set them in `.env.local` and restart Next.js. On Vercel, set them for the environment serving your domain and redeploy to load the values.
- If signup returns no session or hits the email sending limit, confirm that **Confirm email** is off in the Supabase project used by that deployment.

## App behavior

- Each tab stores a discovery round ID in session storage. PostgreSQL returns up to ten candidates, prioritizing unseen profiles. The queue preloads the next photos. Skips can repeat only in a new round after exhaustion. Change `recycleSkips` in `src/lib/discovery.ts` to disable automatic recycling. Right swipes remain excluded after ending a chat.
- Only the recipient can accept or decline a pending request. Both people need an accepted conversation to send messages. **End chat** hides a thread for both people. **Block** also stops either person from appearing in the other's Discover feed.
- Only active members can read or post group messages. The database checks group membership on each read and send.
- Direct chats load 30 messages at a time and group chats load 40. Messages support idempotent retries and up to 12 sends per 15 seconds per sender in each chat system. **Delivered** means the recipient’s session acknowledged a direct message. **Seen** means the recipient had the conversation open. Realtime updates are supplemented by periodic refresh.
- Profile photos are cropped to a square. JPEG, PNG and WebP uploads up to 5 MB are compressed to JPEG in the browser and processed again on the server. Photos and text are sent separately.

## Checks and assets

```powershell
npm.cmd run icons
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd start
```

`scripts/generate-icons.mjs` uses Sharp and the bundled Poppins files. It reads the unchanged 512×512 `assets/app-icon.png`, extracts the transparent mark and regenerates the favicon, PNG sizes, maskable icon, social image and manifest in `public`. The welcome illustration is a separate generated asset at `public/campus.webp`.

`npm test` applies the migrations to a disposable PGlite database with stand-ins for the Supabase schemas. It exercises SQL behavior under authenticated roles. It cannot test the hosted Auth, Storage or WebSocket services.

For Supabase Free, see the [encrypted backup procedure](docs/operations.md#encrypted-backups-on-supabase-free). The local drill uses synthetic data. Production backups require separate setup.

See the [V2 release plan](docs/V2-IMPLEMENTATION.md), [architecture notes](docs/architecture.md), [operations runbook](docs/operations.md), [contributing guide](CONTRIBUTING.md), and [changelog](CHANGELOG.md).

## Staging and release status

The [V2.0.0 checklist](docs/V2.0.0-IMPLEMENTATION.md) records the remaining release gates. [Hosted staging tests](docs/operations.md#hosted-staging-tests) use a separate Mumbai project with synthetic accounts.

The V2.1 staging preview adds **Profile → Pause discovery** and **Blocked accounts**. Pausing hides your card from new rounds and stops swipes while leaving chats and groups available. Unblocking can expose shared group messages again. Closed direct chats stay closed. These controls require the staging schema. Keep `supabase/staging` out of production migration runs.

The free [Windows monitor](docs/operations.md#windows-uptime-alerts) reads GitHub’s hosted uptime checks. It needs a signed-in PC. Production backup setup and the operator’s personal review check remain open.

## Manual acceptance checks

Use separate sessions A and B on the same test project. Use a third session C for the privacy checks. Test with only these accounts first.

1. **Signup and onboarding.** Visit / while logged out and check that the welcome screen links to signup and login. Reject a personal email and a new password under twelve characters. Use a campus email and password. With a separate incomplete account, check that /discover, /chats, /profile and /groups redirect to /onboarding. Reject ages outside 16 to 60 and images over 5 MB. Crop one photo, enter a name, choose a custom course and add up to five hobbies. Submit Create account and expect /discover directly. Check profile editing and read-only email. Log out, test a duplicate signup and a wrong password, then log back in. Expect /discover even when revisiting /signup or /onboarding.
2. **Discover.** Check that A never sees A. Drag B left, exhaust the round, and verify that B can return. Drag B right. Reload and cycle through the deck. B must stay absent. With no eligible candidates, check the empty screen. Repeat with mouse, keyboard and reduced motion.
3. **Requests.** Have A swipe right on B. Check that A sees a pending request, B sees the green tick and red cross, and neither can send messages yet. As B, tap A’s photo and check the profile card shows the photo, name, age, course, and hobbies. Close it with the Close button or Escape and check that the request is still pending. Have B accept and check that both see the conversation under Messages and can send. Have A swipe right on C and C decline. Check that A sees **Declined by [name]** and C's Requests list no longer shows the request.
4. **Groups.** Create a group in A and verify automatic membership. Check B cannot read or post before joining. Join as B and confirm the description and member count still appear. Send a message from each session and check that the other sees it.
5. **Realtime.** Test presence, typing, emoji, photos, preview, unread counts, timestamps, delivery and seen status across both sessions. Send over 30 messages at a normal pace and scroll up. Interrupt the connection, reconnect and retry a failed send without duplication. Check C cannot open the thread or download its photos.
6. **End chat and block.** Cancel each action first. End the chat between A and B and verify both lose access. Have B send a request to C, accept as C, then block B from the chat. Check that neither can discover or message the other.
7. **Account controls.** With a disposable account, deactivate from Profile and confirm sign-out. Sign in again and check that the account is restored. On a stack with the `delete-account` Edge Function running, verify that deleting requires the correct password and `DELETE`. After deleting, confirm sign-in fails.
8. **Layout.** Inspect all screens at 360, 390 and 430 CSS pixels and on a wider viewport. Check keyboard focus, touch targets, bottom safe areas, keyboard resizing and the 480px desktop cap.
