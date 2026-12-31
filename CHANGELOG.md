# Changelog

## Staging only (target 2.1.0)

- Added a discovery pause switch and server-side swipe restrictions.
- Added a private block list and confirmed unblock flow. Previously closed direct chats stay closed.

## Unreleased (target 2.0.0)

- Tested hosted staging signup, privacy, Realtime and image storage. Added a Windows uptime notification drill and synthetic backup retention checks.

- Added stronger validation for new passwords, password changes with reauthentication, and logout from all devices.
- Added manual recovery with single-use credentials, an expiring restricted session, and a dedicated administrator with TOTP. Production recovery is enabled. Administrators must reauthenticate to review requests.
- Added browser security headers, dependency and secret scanning, automated checks, and hourly public uptime monitoring.
- Added a sender profile preview in Requests, grouped profile settings, and a themed scrollbar.
- Shared the inbox query across the chat room and its layout.
- Added database response validation tests, a 44 px mobile touch target check and a synthetic encrypted backup and restore drill.

## 1.0.0

Campus signup and profiles, student discovery, direct chat requests and messaging, group chat, and account controls.
