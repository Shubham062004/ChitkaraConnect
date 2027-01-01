# ChitConnect V2 roadmap

This is the approved scope. Track progress, blockers, commits and next tasks in [V2 implementation](V2-IMPLEMENTATION.md). [V2.0.0](V2.0.0-IMPLEMENTATION.md) delivers simplified administration. Deferred items live in the [V3 backlog](V3-BACKLOG.md).

## V2.1.0 — Safety, Privacy & Moderation (released)

Reporting users/messages/groups/photos, admin moderation, suspension/bans, appeals, block/unblock, privacy settings, pause discovery, age-appropriate protections, anti-spam, data export, retention, account deletion, privacy policy, terms and community guidelines.

## V2.2.0 — Profile & Advanced Discovery (released)

Campus, student/alumni status, graduation year, optional bio/social links, improved profile editing, campus/course/age/hobby filters, common-interest recommendations, undo swipe, request cancellation, rejection history and friends list. Preserve one profile photo and gesture-only discovery.

## V2.3.0 — Advanced Messaging (released)

Replies, reactions, edit/delete, copy/forward, voice messages, videos, documents, media gallery, search, pin, mute, archive, unread indicators, drafts, retries and improved realtime messaging.

## V2.4.0 — Snaps & Instant Media (released)

Camera/gallery capture, photo/video snaps, view-once and 24-hour expiration, opened status, private storage, atomic consumption, automatic cleanup and reporting. Disclose screenshot limitations.

## V2.5.0 — Advanced Groups (released)

Group photos/covers, categories, search, public/private groups, join requests, invitations, member lists, roles, ownership transfer, remove/ban/leave/delete, announcements, pinned messages, mentions, media, replies, reactions and moderation. Default 250 members, configurable.

## V2.6.0 — Stories & Status (released)

Photo/video/text stories, captions, viewer, progress, 24-hour expiration, viewers list, replies, reactions, deletion, mute, reporting and privacy controls. Connections-only visibility by default.

## V2.7.0 — Notifications & PWA (released)

Notification center, unread badges, request/message/group/story/security notifications, preferences, web push, deep links, installable PWA, service worker, safe caching, offline fallback and update notifications.

## V2.8.0 — Complete Admin Dashboard (released)

Extend the existing administration and moderation panels with RBAC, user/group management, reports, appeals, analytics, announcements, feature flags, maintenance mode, audit logs and system health. No unrestricted private-chat access.

## V2.9.0 — Production Readiness (released)

Architecture audit, optimization, security audit, vulnerability remediation, UI accessibility improvements, unit/integration/E2E/regression tests, CI/CD, documentation and backend readiness.

## Mandatory rules

- Preserve existing features, branding and production data.
- Keep student email OTP verification disabled until late V3/V4.
- Use the profile admin flag and normal password login.
- No native apps, voice/video calls, campus feed, events, clubs or monetization until V3.
- Implement sequentially, one logical change at a time.
- After every small change, UI fix, feature, migration or documentation update, run lint, typecheck and build. Scan for secrets, commit and push to origin/main.
- Verify every push. Stop if it fails. Never force-push.
- Enforce server-side authorization, RLS, privacy and secure storage.
- Never commit secrets or perform destructive production testing.
- Stay on free plans.

## After every version

Update README.md, CHANGELOG.md, ROADMAP.md, relevant documentation and application version. Run the full automated suite once per version. Verify lint, types, tests and build before publishing. Commit and push the release, then push and verify the tag.

Maintain docs/V2-IMPLEMENTATION.md for progress, blockers, commits and next tasks.
