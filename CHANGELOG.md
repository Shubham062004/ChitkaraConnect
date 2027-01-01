# Changelog

## 2.9.0

- Added indexes for foreign keys, private media lookup and unread counts. Added checks for RLS and missing indexes.
- Improved keyboard focus, status announcements and regression coverage. Added a local Supabase browser job to CI and updated public database types.

## 2.8.0

- Added role checks, account and group controls, announcements, feature flags, maintenance, aggregate statistics, health and audit views.

## 2.7.0

- Added the notification center, badges, deep links, per-category settings, opt-in generic push and an offline fallback.

## 2.6.0

- Added text and media stories, audience selection, progress, viewers, reactions, replies, reporting and mute controls.

## 2.5.0

- Added group search, categories, membership limits, private approval, invitations and role controls.
- Added directory images, member photos, announcements, pins, replies, reactions, mentions and moderation.

## 2.4.0

- Added camera and gallery snaps with one-time or 24-hour access, opened status and reporting.
- Verified the synthetic staging cleanup job. Production snap storage and cleanup remain disabled.

## 2.3.0

- Added private replies, reactions, message editing, removal, copying and forwarding.
- Added voice notes, videos, documents and a searchable history with a media gallery.
- Added private pins, mute, archive and in-memory drafts. Updated unread counts and realtime refreshes.

## 2.2.0

- Added optional campus and alumni details, graduation year, bios and adult social links.
- Added filters, shared-interest ranking, undo, request cancellation, a friends list and decline history.

## 2.1.0

- Added student reports, restricted evidence review, group hiding, suspensions, bans and appeals.
- Separated minors and adults in direct connections, limited new requests and reports, and added a private data export.
- Published privacy, retention, terms and community guidelines.

- Added a discovery pause switch and server-side swipe restrictions.
- Added a private block list and confirmed unblock flow. Previously closed direct chats stay closed.

## 2.0.0

- Unified administrator and student login. Dedicated profiles use a database-managed role and an RLS-protected admin view.
- Kept instant campus signup, password changes, logout on one or all devices, deactivation and account deletion.
- Added stronger new password validation, rate limits, browser security headers, automated permission tests and Git secret checks.
- Shared the inbox query across the chat layout and room. Improved profile controls, request previews and mobile touch targets.

## 1.0.0

Campus signup and profiles, student discovery, direct chat requests and messaging, group chat, and account controls.
