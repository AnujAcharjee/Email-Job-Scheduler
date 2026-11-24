# Email Job Scheduler

A distributed, reliable email scheduling and dispatch system built with Node.js, Express, Next.js, PostgreSQL, Redis, and BullMQ within a TypeScript Turborepo monorepo.

---

## Architecture Overview

<p align="center">
  <img src="./assets/architecture.png" alt="Email Job Scheduler Architecture" width="100%" />
</p>

### 1. How Scheduling Works
* **Delayed Queue via BullMQ**: The system relies on BullMQ's native delayed job engine backed by Redis Sorted Sets (`zset`). 
* **Target Timestamp Math**: When an email is scheduled for a target timestamp (`scheduledFor`), the API calculates the millisecond difference `delayMs = scheduledFor - Date.now()`.
* **Zero Cron Dependence**: Cron jobs are not used for polling. Redis sorted sets index delayed jobs by execution epoch timestamp. BullMQ automatically promotes jobs from the `delayed` state to the `waiting` state the instant their target time is reached.
* **Bulk Scheduling**: The `/emails/bulk-schedule` endpoint persists records in PostgreSQL using chunked batch insertions and enqueues up to thousands of jobs into BullMQ in a single atomic `addBulk()` roundtrip.

### 2. How Persistence on Restart is Handled
* **Dual-Layer Durability**: Email lifecycle state is persisted in both PostgreSQL and Redis.
  * **PostgreSQL (`emails` table)**: Stores the source-of-truth status (`PENDING`, `SCHEDULED`, `PROCESSING`, `SENT`, `FAILED`, `CANCELLED`), recipient metadata, subject, body, attachment links, scheduled time, dispatched time, and Ethereal preview URLs.
  * **Redis (BullMQ Storage)**: Stores job parameters and delayed timestamps on disk via Redis RDB/AOF persistence.
* **Crash & Reboot Recovery**:
  * If the Express API server restarts, all scheduled emails remain intact in PostgreSQL and Redis.
  * If the Worker crashes during execution, BullMQ's lock mechanism detects stalled jobs and automatically re-queues them according to configured retry policies.
  * If Redis restarts with AOF/RDB enabled, all scheduled and waiting timers resume without loss.

### 3. How Rate Limiting & Concurrency are Implemented
* **Configurable Worker Concurrency**:
  * Controlled via the `WORKER_CONCURRENCY` environment variable (default: `5`).
  * Inside a single worker process, BullMQ processes up to N asynchronous jobs in parallel, matching network I/O throughput to SMTP capacity without overwhelming local or remote resources.
* **Inter-Email Delay (Provider Pacing)**:
  * Tracks `last_sent:sender:<senderId>` in Redis.
  * If the elapsed time since the sender's last dispatch is less than `minDelayMs`, the worker asynchronously waits for `(minDelayMs - elapsed)` before dispatching.
* **Sender-Level Rate Limiting (Tumbling Hour Window)**:
  * Tracks hourly volume per sender using atomic Redis counters keyed by UTC hour: `ratelimit:sender:<senderId>:YYYY-MM-DDTHH` (with a 2-hour TTL).
  * Safe across multiple distributed workers via atomic `INCR` and `GET`.
* **Automatic Rescheduling & RemainingMs Math (Zero Job Dropping)**:
  * When a sender reaches their hourly quota (`currentCount >= hourlyLimit`), the job is never dropped or failed.
  * **RemainingMs Algorithm**: The worker calculates exact milliseconds until the top of the next UTC hour (`:00:00`):
    $$\text{remainingMs} = (60 - \text{minutes} - 1) \times 60000 + (60 - \text{seconds} - 1) \times 1000 + (1000 - \text{ms}) + 5000\text{ (buffer)}$$
  * Re-enqueues into BullMQ with `{ delay: remainingMs }` and updates PostgreSQL status to `RATE_LIMITED`.
  * When the delay elapses, BullMQ automatically promotes the job from `delayed` to `waiting` with a fresh hourly counter starting at `0`.
* **Slack Alert Notifications**:
  * When a sender hits their rate limit or a job exhausts its retry attempts, the worker automatically fires an alert payload to configured Slack webhook URLs (with Redis-backed deduplication per window).

---

## Features Implemented

### Backend (`apps/api`, `apps/worker`, `packages/*`)
<table width="100%">
  <thead>
    <tr>
      <th align="left">Feature</th>
      <th align="left">Description</th>
      <th align="left">Module</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>Scheduled Email Engine</b></td>
      <td>Delayed execution using BullMQ and Redis sorted sets without polling cron jobs.</td>
      <td><code>packages/queue</code></td>
    </tr>
    <tr>
      <td><b>Dual-Layer Persistence</b></td>
      <td>Durable relational modeling in PostgreSQL via Drizzle ORM and Redis job stores.</td>
      <td><code>packages/db</code></td>
    </tr>
    <tr>
      <td><b>Per-Sender Rate Limiting</b></td>
      <td>Hourly sliding-window rate tracking in Redis with automatic job rescheduling.</td>
      <td><code>apps/worker</code></td>
    </tr>
    <tr>
      <td><b>Worker Concurrency Control</b></td>
      <td>Configurable concurrent job processing slots (default: 5).</td>
      <td><code>apps/worker</code></td>
    </tr>
    <tr>
      <td><b>Ethereal SMTP Transporter</b></td>
      <td>Nodemailer test transport with automatic test account creation and preview link generation.</td>
      <td><code>apps/worker</code></td>
    </tr>
    <tr>
      <td><b>Bulk Scheduling API</b></td>
      <td>Optimized batch endpoint handling 1,000+ scheduled emails in under a second.</td>
      <td><code>apps/api</code></td>
    </tr>
    <tr>
      <td><b>Elasticsearch Integration</b></td>
      <td>Dual-write indexing and full-text search across subject, body, and recipient metadata.</td>
      <td><code>apps/api</code>, <code>apps/worker</code></td>
    </tr>
    <tr>
      <td><b>Slack Webhook Alerts</b></td>
      <td>Deduplicated real-time notifications (1 per sender per hourly window) on rate limit hit or failure.</td>
      <td><code>apps/worker</code></td>
    </tr>
    <tr>
      <td><b>Verified Sender Management</b></td>
      <td>Live SMTP handshake verification (<code>transporter.verify()</code>) and 1-click Ethereal sender provisioning.</td>
      <td><code>apps/api</code></td>
    </tr>
    <tr>
      <td><b>Idempotency Guarantees</b></td>
      <td>Unique job ID constraints and transactional status transitions prevent duplicate sends.</td>
      <td><code>apps/worker</code></td>
    </tr>
  </tbody>
</table>

### Frontend (`apps/web`)
<table width="100%">
  <thead>
    <tr>
      <th align="left">Feature</th>
      <th align="left">Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>Authentication</b></td>
      <td>Google OAuth 2.0 integration and mock/local bypass for rapid development.</td>
    </tr>
    <tr>
      <td><b>Unified Dashboard</b></td>
      <td>Aggregated metrics displaying total scheduled, queued, active, sent, and failed counts.</td>
    </tr>
    <tr>
      <td><b>Compose & Schedule Modal</b></td>
      <td>Interactive composer with verified sender dropdown, CSV lead upload, dynamic delay & hourly limit, rich text, and Cloudinary attachments.</td>
    </tr>
    <tr>
      <td><b>Verified Senders Manager</b></td>
      <td>Connect & verify custom SMTP, Gmail, or Ethereal sender accounts via live SMTP handshake.</td>
    </tr>
    <tr>
      <td><b>Filterable Email Table</b></td>
      <td>Paginated table view with status tabs, recipient search, attachment toggles, and sorting controls.</td>
    </tr>
    <tr>
      <td><b>Email Detail Modal</b></td>
      <td>Inspection drawer displaying message headers, full HTML/text body, attachment links, delivery logs, and clickable Ethereal preview links.</td>
    </tr>
    <tr>
      <td><b>Real-Time Queue Monitor</b></td>
      <td>Live BullMQ queue inspector showing Waiting, Active, Delayed, Completed, and Failed counts with a manual trigger button.</td>
    </tr>
    <tr>
      <td><b>Email Templates</b></td>
      <td>Pre-built marketing, sales, and welcome templates ready to load directly into the composer.</td>
    </tr>
    <tr>
      <td><b>Slack Alert Settings</b></td>
      <td>Configuration interface to input and test Slack webhook endpoints.</td>
    </tr>
    <tr>
      <td><b>Light / Dark Theme</b></td>
      <td>Persistent theme toggle defaulting to clean light mode with complete dark mode support.</td>
    </tr>
  </tbody>
</table>

---

## Environment Configuration

The repository includes a comprehensive, annotated template file: [`.env.example`](./.env.example).

To configure your environment:
1. Copy [`.env.example`](./.env.example) to `.env` in the repository root:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` and fill in any customized values. Each variable inside [`.env.example`](./.env.example) contains detailed inline comments explaining its purpose, accepted values, default fallbacks, and whether it is required or optional.


---

## How to Run the Application

You can run the application either using Docker (recommended for full-stack containerization) or natively using the all-in-one development command.

### Option 1: Docker (Recommended)

Run the entire stack (PostgreSQL, Redis, Elasticsearch, Express API, BullMQ Worker, and Next.js Web Dashboard) with Docker Compose:

```bash
# Build and start all services in the background
docker compose up -d --build

# View real-time logs across all services
docker compose logs -f

# Stop all services (preserving persistent volumes)
docker compose down
```

Once running:
* **Web Dashboard**: http://localhost:3000
* **API Health Check**: http://localhost:4000/health

---

### Option 2: All-in-One Local Development Command

If running natively on your host machine with local PostgreSQL and Redis instances:

1. **Install dependencies and push database schema**:
   ```bash
   npm install
   npm run db:push
   ```

2. **Start all services simultaneously**:
   ```bash
   npm run dev
   ```
   This uses Turborepo to launch the Next.js Frontend (port 3000), Express REST API (port 4000), and BullMQ Worker concurrently in a single terminal window.

---

## Project Structure

```
Email-Job-Scheduler/
├── apps/
│   ├── api/                  # Express.js REST API
│   │   ├── src/routes/       # Email, sender, and stats endpoints
│   │   └── src/index.ts      # Server entry point
│   ├── web/                  # Next.js 14 Dashboard UI
│   │   ├── app/              # App router pages & layouts
│   │   ├── components/       # Modals, tables, filters, monitors
│   │   └── context/          # Theme and authentication contexts
│   └── worker/               # BullMQ Background Worker
│       ├── src/processor.ts  # Job consumer & lifecycle handling
│       ├── src/services/     # Mailer, rate-limiter, elasticsearch, slack
│       └── test/             # Concurrency & 1,000+ scale test suites
├── packages/
│   ├── db/                   # Drizzle ORM schema, migrations, connection
│   ├── queue/                # BullMQ queue definitions and worker factory
│   ├── redis/                # Shared ioredis client configurations
│   ├── types/                # Shared TypeScript models and Zod schemas
│   ├── ui/                   # Shared UI primitives
│   └── typescript-config/    # Shared tsconfig bases
├── turbo.json                # Turborepo task pipeline definition
├── .env.example              # Environment variables template
└── package.json              # Monorepo root manifest
```
