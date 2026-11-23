# Email Job Scheduler

A distributed email scheduling and dispatch system built as a TypeScript Turborepo monorepo.

## Monorepo Structure

### Applications (`apps/`)
- **`apps/web`**: Next.js dashboard UI (Google auth, email search, scheduling interface, stats).
- **`apps/api`**: Express.js REST API server (persists email records, enqueues BullMQ jobs, serves dashboard).
- **`apps/worker`**: BullMQ background worker (consumes email jobs, enforces sender rate limits/delays, sends via Ethereal SMTP, sends Slack alerts on failures/events).

### Shared Packages (`packages/`)
- **`packages/db`**: Relational database schema, migrations, and shared data access layer.
- **`packages/redis`**: Shared Redis client connection configuration (ioredis).
- **`packages/queue`**: Shared BullMQ & Redis connection configuration, queue definitions, and job payloads.
- **`packages/types`**: Shared TypeScript types, interfaces, and enums.
- **`packages/ui`**: Shared UI component library.
- **`packages/typescript-config`**: Shared TypeScript configurations.
- **`packages/eslint-config`**: Shared ESLint configurations.

## Scripts

```bash
# Type check all packages
npm run check-types

# Lint all packages
npm run lint

# Start development servers
npm run dev

# Build all packages
npm run build
```
