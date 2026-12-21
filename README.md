# ChitConnect 1.0.0

A phone-first friend discovery app for Chitkara University students and alumni across campuses. Built with Next.js App Router, strict TypeScript, Tailwind, Framer Motion and Supabase Auth, PostgreSQL, Storage and Realtime.

ChitConnect is an independent student community, not an official Chitkara University product.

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
npm.cmd run seed
npm.cmd run dev
```

Open [localhost:3000](http://localhost:3000). Sign up with two test identities in different browser profiles before seeding if you want to test mutual swipes quickly. The optional seed creates 30 fake accounts with random passwords and locally rendered initials for photos. It refuses hosted projects and skips existing addresses. Remove the local service key from the environment when finished seeding. Use `npx.cmd --yes supabase@3.7.0 stop` to stop the local stack.

Without a backend you can still preview the welcome, signup and login screens with `npm.cmd run dev`. Authentication requires a configured Supabase project.

## Hosted Supabase and Vercel

1. Use a fresh, dedicated Supabase project. The trigger on `auth.users` restricts all new accounts and email changes to the campus domain. Enable email/password signup, set the password minimum to 8, set **Authentication > Sign In / Providers > Email > Confirm email** to **OFF**, and leave anonymous, phone and social providers disabled. Set the site URL to your production origin.
2. Apply all pending migrations once in filename order using the Supabase SQL editor, or use the CLI below after verifying the project reference. Do not seed production.

```powershell
npx.cmd --yes supabase@3.7.0 login
npx.cmd --yes supabase@3.7.0 link --project-ref YOUR_PROJECT_REF
npx.cmd --yes supabase@3.7.0 db push
```

3. Check that Storage has public `avatars` and private `chat-images`. Confirm `conversations` and `messages` belong to the `supabase_realtime` publication. The first migration installs policies for private presence and typing channels. Leave Postgres Changes enabled. See [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization).
4. In Vercel, import the GitHub repository with the Next.js preset and root directory. Set only the three `NEXT_PUBLIC_*` variables using the hosted project URL, publishable key and HTTPS site origin. Deploy and redeploy after changing build-time variables. Never put the service role key in Vercel or in a public variable.
5. Run the two-account checks below on a staging project before a public rollout.

### Instant signup and onboarding

For an existing ChitConnect database with the group migrations installed, run [20261220194610_instant_onboarding.sql](supabase/migrations/20261220194610_instant_onboarding.sql) once. Paste the entire file into the SQL editor or use the CLI above. Skip it if it is already listed in migration history. The migration preserves existing profiles and adds an empty row for accounts without one.

Turn off **Confirm email** in the dashboard for each hosted project. This setting is separate from the migration. Local development uses `auth.email.enable_confirmations: false` in `supabase/config.jsonc`. Signup collects one photo, name, age, course, hobbies, university email and password in one form. After Supabase starts the session, the app uploads the photo, saves the profile and opens Discover. An interrupted signup can resume at /onboarding. A missing session produces a configuration error.

The database enforces the campus domain on account creation and email updates. A [Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) can give a clearer error to clients that call Auth directly. It is optional and only covers creation. The profile trigger synchronizes the email, which stays private. The generated `onboarding_complete` flag requires a name, age, hobbies, course and avatar path. The existing `avatar` column stores the path in the avatars bucket.

**Identity limitation** — V1 validates the email string but cannot establish that someone owns that mailbox or attends the university. Public avatars are readable by anyone with the URL. Chat images require an authenticated, visible conversation. This release does not include verification or moderation.

## App behavior

- Each tab stores a discovery round ID in session storage. PostgreSQL returns up to ten candidates, prioritizing unseen profiles. The queue preloads the next photos. Skips can repeat only in a new round after exhaustion. Change `recycleSkips` in `src/lib/discovery.ts` to disable automatic recycling. Right swipes remain excluded after ending a chat.
- A right swipe puts a request in both people's Requests tab. The recipient uses the tick to accept or the cross to decline. Acceptance opens a conversation in Messages for both people. If declined, the sender sees the outcome in Requests. End chat hides a thread for both people. Block prevents discovery in both directions.
- Groups lists joined groups first, followed by all other groups in random order. Creators join automatically. Open a joined group to see its description and member count and send text messages. Only active group members can read or post messages.
- The database serializes pair changes, checks membership and enforces idempotent retries and at most 12 sends per 15 seconds per sender. The chat loads 30 messages per page. Delivered means a visible recipient session acknowledged the message. Seen means the recipient had the conversation open. Realtime updates are supplemented by periodic refresh.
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

## Manual acceptance checks

Use separate sessions A and B on the same test project. Use a third session C for the privacy checks. Test with only these accounts first.

1. **Signup and onboarding.** Visit / while logged out and check that the welcome screen links to signup and login. Reject a personal email and a password under eight characters. Use a campus email and password. With a separate incomplete account, check that /discover, /chats, /profile and /groups redirect to /onboarding. Reject ages outside 16 to 60 and images over 5 MB. Crop one photo, enter a name, choose a custom course and add up to five hobbies. Submit Create account and expect /discover directly. Check profile editing and read-only email. Log out, test a duplicate signup and a wrong password, then log back in. Expect /discover even when revisiting /signup or /onboarding.
2. **Discover.** Check that A never sees A. Drag B left, exhaust the round, and verify that B can return. Drag B right. Reload and cycle through the deck. B must stay absent. With no eligible candidates, check the empty screen. Repeat with mouse, keyboard and reduced motion.
3. **Requests.** Have A swipe right on B. Check that both Requests tabs show the request and that neither can send yet. Have B accept with the green tick and check that both can message. Repeat with a third account and use the red cross. Check that the sender sees who declined.
4. **Groups.** Create a group in A and verify automatic membership. Check B cannot read or post before joining. Join as B and confirm the description and member count still appear. Send a message from each session and check that the other sees it.
5. **Realtime.** Test presence, typing, emoji, photos, preview, unread counts, timestamps, delivery and seen status across both sessions. Send over 30 messages at a normal pace and scroll up. Interrupt the connection, reconnect and retry a failed send without duplication. Check C cannot open the thread or download its photos.
6. **End chat and block.** Cancel each action first. End the chat between A and B and verify both lose access. Start a separate thread with C and block. Confirm the pair cannot discover each other or send messages in either direction.
7. **Layout.** Inspect all screens at 360, 390 and 430 CSS pixels and on a wider viewport. Check keyboard focus, touch targets, bottom safe areas, keyboard resizing and the 480px desktop cap.
