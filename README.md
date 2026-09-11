# Reach — Procucev Outreach & Telecalling Platform

**Reach** is a production-grade, internal telecalling, outreach, and multi-channel communication platform designed for **Procucev Enterprise Solutions** (B2B Industrial Procurement Marketplace, India).

The platform manages a database of **900,000 to 3,000,000 buyer and seller contacts**, coordinating a distributed calling team, enforcing telecom compliance (India DLT & DND regulations), and tracking multi-channel outreach across Voice, WhatsApp, SMS, and Email.

> **Architecture Note**: Reach is completely **standalone**. It does not read from or write to the core Procucev marketplace databases (QUA AI, GMT, BFS). Data enters exclusively via file uploads (CSV/XLSX), manual input, or direct external provider integrations (ICS, Apollo.io).

---

## 1. Tech Stack

- **Framework**: Next.js 15+ (App Router, Server Components, Server Actions, TypeScript strict)
- **Database**: Supabase PostgreSQL with Row Level Security (RLS) enabled across all 21 tables
- **ORM & Migrations**: Drizzle ORM (`drizzle-kit`) with checked-in SQL migrations
- **Styling**: Tailwind CSS + shadcn/ui high-density design system
- **State & Tables**: TanStack Query + TanStack Table (cursor-based pagination)
- **Validation**: Zod at every input boundary (actions, forms, webhooks)
- **Testing**: Vitest for unit & integration suites; Playwright for critical E2E flows

---

## 2. Quick Start & Local Setup

### Prerequisites
- Node.js 20+ (Node 24 tested & supported)
- npm 10+
- A Supabase project or PostgreSQL 15+ database

### Installation
```bash
# Clone and enter the repository
cd comms

# Install dependencies
npm install

# Copy environment file
cp .env.example .env.local
```

### Configure Environment Variables
Edit `.env.local` with your database and provider keys:
```ini
# PostgreSQL connection string (Supabase Transaction Pooler or direct)
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:6543/postgres"

# Supabase Auth and API
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# ICS & Apollo Providers (Mocks enabled by default if keys are omitted)
ICS_API_BASE_URL="https://api.ics.example.com/v1"
ICS_AUTH_TOKEN="ics_live_api_token"
APOLLO_API_KEY="apollo_live_api_key"
```

### Database Migrations
```bash
# Generate SQL migrations from schema
npm run db:generate

# Push schema directly to database
npm run db:push

# Or apply checked-in migrations in drizzle/
npm run db:migrate
```

### Run Locally
```bash
# Start the Next.js development server
npm run dev

# Run TypeScript type check
npm run typecheck

# Run unit tests
npm run test:unit
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 3. Role-Based Access Control (RBAC)

Reach enforces strict five-tier role permissions in three places: **Database RLS Policies**, **Server Actions & Route Guards**, and **UI Navigation**.

| Role | Access Scope | Masked PII | Navigation / Capabilities |
|---|---|---|---|
| **Admin** | Full system | No | Users & Teams admin, DLT templates, integrations, system settings, audit log, all contacts |
| **Manager** | Full operational visibility | No | All contacts, assign lists, create/approve campaigns, listen to all recordings, audit log, reports |
| **Team Lead** | Squad-level visibility | No | Own team contacts, assigned callers, team recordings, team performance |
| **Caller** | Assigned contacts only | **Yes** (`+91 98****4321`) | Own calling queue, live calling console, enforced dispositions, follow-ups |
| **Viewer** | Aggregate reports only | **Yes** (No PII) | Read-only executive dashboards and funnels, zero contact-level access |

### Testing Different Roles in Dev Mode
Use the **Persona Switcher** in the top navigation bar or log in directly via `/login` to switch between:
- `Admin`: Arjun Mehta (`admin@procucev.com`)
- `Manager`: Priya Sharma (`manager@procucev.com`)
- `Team Lead`: Rohan Varma (`teamlead@procucev.com`)
- `Caller`: Neha Patel (`caller@procucev.com`)
- `Viewer`: Sanjay Gupta (`viewer@procucev.com`)

---

## 4. Project Structure

```
comms/
├── drizzle/                     # Checked-in SQL migrations & RLS policies
│   ├── 0000_long_jimmy_woo.sql  # Core schema (21 tables, indexes, enums)
│   └── 0001_rls_and_extensions.sql # PostgreSQL RLS policies & Trigram indexes
├── src/
│   ├── app/                     # Next.js App Router
│   │   ├── (auth)/login/        # Role persona login screen
│   │   ├── (dashboard)/         # Authenticated dashboard layout
│   │   │   ├── admin/           # Users, Teams, Audit Log (Admin only)
│   │   │   ├── contacts/        # Database & Ingestion (Phase 2)
│   │   │   ├── calling/         # Calling Console & Work Queue (Phase 3)
│   │   │   ├── follow-ups/      # Follow-up scheduling & escalation (Phase 3)
│   │   │   ├── messaging/       # Composer & DLT Templates (Phase 4)
│   │   │   ├── campaigns/       # Campaign Wizard & Apollo Sync (Phase 5)
│   │   │   ├── delivery-health/ # Delivery diagnostics (Phase 4)
│   │   │   └── reports/         # Materialized analytics (Phase 6)
│   │   └── actions/             # Server Actions (Zod validated, RBAC checked)
│   ├── components/
│   │   ├── layout/              # Persistent Sidebar, Header, RoleSwitcher
│   │   └── ui/                  # High-density UI primitives (Button, Card, Badge)
│   ├── db/
│   │   ├── schema/              # Drizzle ORM table definitions
│   │   ├── seed/                # Seed script for initial roles & dispositions
│   │   └── index.ts             # Drizzle client instance (PgBouncer compatible)
│   └── lib/
│       ├── auth/                # Session resolver, capability matrix, PII masking
│       ├── audit/               # Append-only activity logger
│       └── supabase/            # SSR Supabase client
├── tests/
│   └── unit/                    # Vitest unit tests (RBAC matrix, schema integrity)
├── INTEGRATIONS.md              # Provider adapter contracts, assumptions & mocks
├── SCHEMA.md                    # Entity-Relationship diagram and indexing strategy
└── vitest.config.ts             # Vitest test runner configuration
```

---

## 5. Phased Delivery Roadmap

- [x] **Phase 1 — Foundation**: Next.js 15 app shell, 21-table schema, Supabase RLS, Auth & RBAC (5 roles), Users/Teams Admin, Append-only activity log, Vitest test suite.
- [ ] **Phase 2 — Contact Database**: 200MB streaming CSV/XLSX ingest, deduplication engine, normalisation, merge review queue, 900k seed script, Contact 360 view.
- [ ] **Phase 3 — Calling Operations**: Keyboard-first Calling Console, ICS Click-to-Call adapter, enforced dispositions, inline audio recording player, follow-up escalation engine.
- [ ] **Phase 4 — Multi-Channel Messaging**: DLT & WhatsApp template manager, composer, suppression registry, delivery state tracking, delivery health diagnostic screen.
- [ ] **Phase 5 — Campaigns & Apollo.io**: Multi-channel campaign wizard, rate-limiting queue, drip sequences with channel fallbacks, Apollo.io two-way sequence sync.
- [ ] **Phase 6 — Analytics & Reports**: Materialized view aggregation pipelines, Command Centre, Caller Productivity leaderboard, Procurement Funnel, Database coverage heatmap.
- [ ] **Phase 7 — Scale Hardening**: 3M row load testing, Playwright automated testing for critical paths, security audit.
