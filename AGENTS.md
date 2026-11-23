# Email Job Scheduler - Agent Guidelines

<!-- BEGIN:system-overview -->
## System Overview
A distributed email scheduling and dispatch system built as a TypeScript Turborepo monorepo.

### Monorepo Architecture
- **`apps/web`**: Next.js dashboard UI (Google auth, email search, scheduling interface, stats).
- **`apps/api`**: Express.js REST API server (persists email records, enqueues BullMQ jobs, serves dashboard).
- **`apps/worker`**: BullMQ background worker (consumes email jobs, enforces sender rate limits/delays, sends via Ethereal SMTP, sends Slack alerts on failures/events).
- **`packages/db`**: Relational database schema, migrations, and shared data access layer.
- **`packages/redis`**: Shared Redis client configuration using ioredis (configured for BullMQ and worker limits).
- **`packages/queue`**: Shared BullMQ & Redis connection configuration, queue definitions, and job payloads.
- **`packages/types`**: Shared TypeScript types, interfaces, and enums.
- **`packages/ui`**: Shared UI component library.
<!-- END:system-overview -->

<!-- BEGIN:core-technical-rules -->
## Core Technical Rules
- **Job Engine**: BullMQ with Redis persistence. **No cron jobs**. Use delayed/scheduled BullMQ jobs.
- **Rate Limiting & Delay**: Enforce per-sender hourly limits and inter-email delays at worker level; reschedule jobs if limits are reached.
- **Idempotency**: Prevent duplicate email dispatches using unique job IDs / status checks.
- **Transporter**: Ethereal Email SMTP for testing and preview URLs.
- **Integrations**: Google OAuth for auth, Slack webhooks for alert notifications.
- **Package Manager**: npm workspaces orchestrated with Turborepo. Keep packages decoupled and dependencies explicit.
<!-- END:core-technical-rules -->

<!-- BEGIN:git-commit-push-rules -->
## Git Commit & Push Guidelines
- **Conventional Commits**: Format commit messages as `<type>(<scope>): <short description>`.
  - Types: `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `style`.
  - Scopes: `web`, `api`, `worker`, `db`, `queue`, `types`, `ui`, `repo`.
  - Example: `feat(api): add endpoint for scheduling emails` or `fix(worker): handle rate limit rescheduling`.
- **Atomic Commits**: Keep commits focused and logically grouped per task/package.
- **Pre-Commit Verification**: Run `npm run check-types` and `npm run build` (or relevant turbo checks) before committing to ensure no broken builds or type errors.
- **Secrets & Sensitive Data**: Never commit `.env`, `.env.local`, API keys, OAuth credentials, or private keys. Ensure `.gitignore` is respected.
- **Branching & Push**: Use descriptive branch names (`feat/...`, `fix/...`), pull latest changes before pushing, and rebase or merge cleanly without force pushing to shared/main branches.
<!-- END:git-commit-push-rules -->

<!-- BEGIN:turborepo-agent-rules -->
# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
