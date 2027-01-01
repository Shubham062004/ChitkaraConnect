# Operations

## V2 releases

Each independent change requires lint, typecheck, build, diff review, secret scan, a Conventional Commit and a verified push to main. Stop on any push failure. Run the full version suite before tagging. Match the package and lockfile versions to the release and verify the remote tag points to the release commit. Use the existing free Vercel integration.

Apply only reviewed forward migrations after isolated tests. Keep production data intact. Restore application code with a new revert commit if necessary. Check schema compatibility first.

## Hosted staging tests

Use only ChitConnect Staging in Mumbai. The connector assigned migration timestamps on application. Compare migration names and order before future updates to avoid replaying SQL. Never copy production identities or credentials.

Supply the staging publishable key as STAGING_PUBLISHABLE_KEY in the current shell and run `npm run test:staging`. The script pins the staging URL and checks email auto-confirmation before signup. Each run intentionally seeds three synthetic accounts with random passwords, sample JPEGs and one group. It signs out and retains the fixtures. Check quotas before repeating. No service credentials are required.

The script checks student access, private data isolation, direct and group messaging and Realtime.

Run `npm run test:staging -- --privacy` after building with the staging public URL and publishable key, without production credentials. It runs a loopback browser on port 39491 with two new synthetic students. It tests pause, resume and the block list, including cancel, confirmation and denial of reverse access. On machines with Chrome installed set CHROME_CHANNEL to chrome. Restore your normal build environment afterwards.

## Isolated messaging regression

Build locally with the local Supabase URL and publishable key. Supply TEST_URL and TEST_PRIVATE through a trusted process environment for the loopback stack. Run `npm run test:chat` with Chromium installed. The script exercises disposable students, message delivery and private image permissions.
