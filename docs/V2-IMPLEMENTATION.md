# ChitConnect V2 release plan

## 2.0.0 in progress

Follow the [acceptance checklist](V2.0.0-IMPLEMENTATION.md) and [operations runbook](operations.md). Production is running the recovery flow. The package remains at 1.0.0 pending acceptance.

- Keep campus signup instant. Leave email confirmation and email OTP off.
- Preserve student profiles, discovery, approved conversations, group chat and account controls.
- Use the [security review](../SECURITY.md) and [recovery guide](recovery.md) when checking authorization.
- Use synthetic accounts on an isolated stack. Local restore tests cannot establish hosted backup retention. A successful uptime run alone cannot establish alert delivery.

## 2.1.0 through 2.9.0

Release in order once the scope and acceptance criteria for each version are available. Record the changes, update the package and lockfile, verify CI and production for the exact commit, then publish its version tag.
