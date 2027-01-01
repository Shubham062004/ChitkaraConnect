<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## ChitConnect delivery rules

- Inspect status, branch, remote, migration history, tests and README first. Fetch origin/main and fast-forward only. Preserve user edits, production data and applied migrations.
- Make one independent change at a time, including docs and minor fixes. For each change run npm run lint, npm run typecheck and npm run build. Run npm test and version-specific regressions once per version. Verify the affected behavior and review the diff.
- Stage only intended paths. Inspect the staged diff and scan it for secrets before a Conventional Commit. Immediately push to origin/main and verify the remote SHA matches HEAD. Report each pushed commit. Stop and report a failed push. Never force push, rewrite history or commit credentials.
- Use isolated synthetic accounts for tests. Never run destructive tests against production. Test forward migrations before authorized application. Ask before paid services.
- Keep docs and docs/V2.0.0-IMPLEMENTATION.md current. Keep email confirmation disabled. Do not add email OTP or verification badges.
- Release versions sequentially after their automated code checks pass. Update version, README, changelog and roadmap, verify a clean synchronized tree and verify the remote tag. No manual or hosted drills gate V2.
