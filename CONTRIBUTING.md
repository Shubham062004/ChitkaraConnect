# Contributing

Use an isolated Supabase stack and synthetic accounts. Follow the local setup in the [README](README.md) and the per-change Git rules in [AGENTS.md](AGENTS.md).

For each independent change, run lint, typecheck, tests, and build. Run the [local browser regression](docs/recovery.md) for authentication and recovery changes. Review the staged diff for secrets and push the Conventional Commit only after the checks pass.

Keep migrations forward-only and verify them locally before hosted application. For deployment, rollback and recovery, follow the [operations runbook](docs/operations.md).
