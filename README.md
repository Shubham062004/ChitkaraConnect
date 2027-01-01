# ChitConnect 2.9.0

A phone-first friend discovery app for Chitkara University students and alumni across campuses. Built with Next.js App Router, strict TypeScript, Tailwind, Framer Motion and Supabase Auth, PostgreSQL, Storage and Realtime.

ChitConnect is an independent student community, not an official Chitkara University product.

[Open ChitConnect](https://chitkaraconnect.vercel.app)

## Instant media

The snap feature is enabled on staging. In a connected chat open the menu and choose Send a snap. Pick a photo or short video from the camera or gallery. The recipient can open a view-once snap once, or replay a regular snap for 24 hours. A failed download after the server grants access can consume a view. Screenshots and recordings are possible. Use the report flag to send the message reference and explanation for review.

Media stays in a private database table, limited to 2 MB per item and 48 MB in total. Access expires after 24 hours. Only the message and opened status remain after payload cleanup.

Production snap sending stays off. The [private snap migration](supabase/migrations/20270101001600_private_snaps.sql) adds the server API. The [optional scheduler](supabase/optional/snap_expiration.sql) deletes expired payloads every minute and requires explicit authorization for the target environment. Enable the server flag `SNAP_EXPIRY_CONFIGURED=true` only after configuring and verifying cleanup. The staging fixture job is limited to synthetic accounts.

## Advanced groups

Search by name, description or category. Public groups allow direct joins. Private groups require approval or an invitation. New groups default to 250 members and support limits from 2 to 1,000. Directory photos and covers are visible to signed-in students. Group messages and shared photos require active membership.

Open Members to invite connections, review requests, assign moderators, transfer ownership or leave. Owners must transfer before leaving. Deleting a group hides it and preserves stored records. Legacy groups without a recorded owner remain unassigned. Group managers can post announcements, pin messages and moderate posts. Members can reply, mention a sender and react. Apply migrations through `20270101002000_group_media.sql`.

## Stories and status

Open Chats and tap + Story. Share text, a photo or a video with a caption. Visibility defaults to current connections and you can limit it to selected connections. Stories disappear after 24 hours. Open your own story for viewers, reactions and deletion. Reply to a connection privately, report a story or mute its author. Muted authors appear in the composer. Expiration and deletion remove access. Stored files remain until account cleanup. Apply migrations through `20270101002100_stories.sql`.

## Notifications and installation

Open Alerts to see requests, messages, group activity, stories and password changes. Set preferences for each category. Browser push is optional and uses generic text. Disable push on shared devices. The service worker caches only public offline assets. Install from your browser menu and use the update prompt to reload.

Apply migrations through `20270101002300_web_push.sql`. The web-push Edge Function authenticates subscription setup with Supabase Auth and accepts delivery only with a short-lived single-use token. Deploy with gateway JWT verification off for this function only. Set the single private.push_config endpoint to the project's HTTPS function URL. The signing pair is initialized in Vault on first subscription.

## Administration and controls

Use the normal login. Dedicated administrators have `is_admin=true`. Set `admin_scope` explicitly to `moderator` for case reviewers or `owner` for site managers in the Supabase dashboard. Existing administrators receive owner scope. Reviewers see open reports, appeals and aggregate statistics. Only owners can search accounts and groups, set restrictions, manage flags and announcements, change maintenance mode and read the latest 100 audit entries. No dashboard query returns general chat history.

System health shows when the database responded, public RLS configuration and the messages publication. Maintenance pauses the student interface and social interactions while leaving admin access available. Apply migrations through `20270101002400_site_management.sql`.

## V2.9 deployment

The [release review](docs/V2.9-REVIEW.md) covers authorization boundaries, performance, accessibility, automation and known limits. Apply the index and permission migration `20270101002500_access_paths.sql` after the earlier migrations. For hosted projects compare **names** with migration history first. Supabase assigned different timestamps to the hosted migrations. Keep production snaps disabled until an authorized expiry policy is in place.

## What you can do

- **Discover and connect.** Swipe right to send a chat request. Both people see it under **Chats → Requests**. The recipient can tap the sender’s photo to preview their profile, then use the green tick to accept or the red cross to decline. Accepting moves the conversation to **Messages** for both people and lets them send text and photos. A declined request stays in the sender’s Requests list as **Declined by [name]**.
- **Find and chat in groups.** Joined groups appear first. Explore shows all other campus groups in random order. Creating a group joins it automatically. Open any joined group to see its description and member count and exchange text messages with other members.
- **Manage your account.** Open **Profile → Account** for all five account actions. Choose Change password, enter your current password and confirm the new one. Sign in again after saving. Log out here or on all devices from Profile. Existing V1 passwords still work. New passwords require 12 characters and at most 72 UTF-8 bytes. Deactivate from Profile to hide your profile and conversations until you sign in again. Delete account removes your account and profile data permanently and requires your current password and typing `DELETE`.

## Direct messaging

Use the menu beside a message to reply, react, copy text, forward, edit your own text or remove your own message. Removal clears the message in the conversation. Saved copies and forwarded messages can remain. The paperclip lets you record a voice note for up to 60 seconds or share audio, MP4, WebM, PDF or plain text files up to 8 MB. Only open files you trust.

The chat menu has history search, media, pin, mute and archive controls. Muted and archived chats stay out of badge totals. Draft text survives in-app navigation in the same session and clears on refresh. Failed sends have a retry option. Deploy the updated delete-account function alongside migrations through `20270101001500_chat_files.sql` to include private attachments in account deletion.

## Profile and discovery

Edit your profile to add optional campus, student or alumni status, graduation year and bio. Adults can also add Instagram and LinkedIn usernames. Tap About on a profile to read the details. Discovery keeps one photo per person. Use Filters to narrow the deck by campus, age, course and hobby. Shared interests rank profiles within each round.

Undo the latest swipe in Discover or cancel an outgoing pending request in Chats. A one-minute cooldown limits repeat requests. Accepted connections appear under Friends and declined requests remain visible to the sender. Apply forward migrations through `20270101001200_withdraw_requests.sql` for V2.2.

## Safety and privacy

Use the flag on a profile, chat message, photo or group to send a report. In Profile you can pause discovery, manage blocks and download a private JSON export. The export includes authored text and file references. It excludes other people's messages and image files.

Discovery and direct chats separate users aged 16–17 from adults using self-reported ages. Groups are shared across age ranges. Administrators can review individual reports, hide groups, suspend access for seven days, ban an account or restore it on appeal. Restricted students can appeal from Profile. Closing a case ends reviewer access to the case and its private chat image. The database retains records for safety and appeals. See [privacy, terms and community guidelines](https://chitkaraconnect.vercel.app/policies).

Apply forward migrations through `20270101001000_case_retention.sql` before deploying the V2.1 client. Existing accounts keep their data.

## Administrator access

Administrators use [the normal login page](https://chitkaraconnect.vercel.app/login) with their campus email and password. The server checks the signed-in user's `profiles.is_admin` flag and routes authorized users to [/admin](https://chitkaraconnect.vercel.app/admin). Students cannot grant this permission. Use the Supabase dashboard for owner-managed password resets.

Use an empty, dedicated profile for an administrator. Verify ownership independently before setting the flag through the dashboard. Clear it to revoke access. Never assign a role based solely on an email address.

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
4. In Vercel, import the GitHub repository with the Next.js preset and root directory. Set the three `NEXT_PUBLIC_*` variables using the hosted project URL, publishable key and HTTPS site origin. Deploy and redeploy after changing build-time variables. Keep the seed key local.
5. Apply [profile administration](supabase/migrations/20270101000400_profile_admin.sql) after the earlier migrations and before deploying V2.0.0. Leave historical migrations unchanged. Earlier migrations add [account lifecycle controls](supabase/migrations/20261221010715_account_lifecycle.sql), [recipient approval for direct chats](supabase/migrations/20261221032155_explicit_chat_requests.sql), and [member-only group chat](supabase/migrations/20261221032438_member_group_chat.sql). Apply them before deploying the corresponding app build. The deletion function uses Supabase’s server-side credentials through the Edge Runtime.

### Instant signup and onboarding

For an existing ChitConnect database with the group migrations installed, run [20261220194610_instant_onboarding.sql](supabase/migrations/20261220194610_instant_onboarding.sql) once. Paste the entire file into the SQL editor or use the CLI above. Skip it if it is already listed in migration history. The migration preserves existing profiles and adds an empty row for accounts without one.

Turn off **Confirm email** in the dashboard for each hosted project. This setting is separate from the migration. Local development uses `auth.email.enable_confirmations: false` in `supabase/config.jsonc`. Signup collects one photo, name, age, course, hobbies, university email and password in one form. After Supabase starts the session, the app uploads the photo, saves the profile and opens Discover. An interrupted signup can resume at /onboarding. A missing session produces a configuration error.

The database enforces the campus domain on account creation and email updates. A [Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) can give a clearer error to clients that call Auth directly. It is optional and only covers creation. The profile trigger synchronizes the email, which stays private. The generated `onboarding_complete` flag requires a name, age, hobbies, course and avatar path. The existing `avatar` column stores the path in the avatars bucket.

**Identity limitation** — ChitConnect validates the email string but cannot establish that someone owns that mailbox or attends the university. Public avatars are readable by anyone with the URL. Chat images require an authenticated, visible conversation. This release does not include verification or moderation.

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

See the [V2 roadmap](docs/V2-ROADMAP.md), [release progress](docs/V2-IMPLEMENTATION.md), [architecture](docs/architecture.md), [deployment notes](docs/operations.md) and [changelog](CHANGELOG.md). Production migrations live under `supabase/migrations`. Under Profile, pause discovery without losing existing chats or manage blocked accounts. Unblocking leaves closed conversations closed.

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
