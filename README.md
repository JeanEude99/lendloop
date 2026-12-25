# LendLoop — Neighborhood Tool-Lending Board

A full-stack tool-lending application where neighbors can list, browse, borrow, and return tools with automated email notifications and admin moderation.

**Stack:** Next.js 16 (App Router) · Clerk · Convex · n8n · Resend · TypeScript · Tailwind CSS · shadcn/ui

---

## Table of Contents

- [Quick Start](#quick-start)
- [Architecture](#architecture)
- [Data Model](#data-model)
- [Security](#security)
- [n8n Workflow Setup](#n8n-workflow-setup)
- [Seed Data](#seed-data)
- [Environment Variables](#environment-variables)
- [Testing Different Roles](#testing-different-roles)
- [Technology Choices](#technology-choices)
- [Project Structure](#project-structure)

---

## Quick Start

### Prerequisites

- Node.js >= 18
- Docker & Docker Compose (for n8n)
- A [Clerk](https://clerk.com) account (free tier)
- A [Convex](https://convex.dev) account (free tier)
- (Optional) A [Resend](https://resend.com) account for real emails

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/lendloop.git
cd lendloop
npm install
```

### 2. Configure Environment Variables

```bash
cp .env.example .env.local
```

Fill in the values — see [Environment Variables](#environment-variables) for details.

Generate webhook secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# Use the output for N8N_WEBHOOK_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# Use the output for N8N_BEARER_TOKEN
```

### 3. Set Up Convex

```bash
npx convex dev
```

This will prompt you to create a new Convex project. Keep this running — it syncs your functions.

In a separate terminal, set the environment variables in Convex:

```bash
npx convex env set N8N_WEBHOOK_URL "http://localhost:5678/webhook/lendloop-request"
npx convex env set N8N_WEBHOOK_SECRET "<your-32-char-secret>"
npx convex env set N8N_BEARER_TOKEN "<your-32-char-token>"
npx convex env set CONVEX_ADMIN_CLERK_ID "<your-clerk-user-id>"
```

### 4. Set Up Clerk

1. Create a Clerk application at [dashboard.clerk.com](https://dashboard.clerk.com)
2. Copy the **Publishable Key** and **Secret Key** to `.env.local`
3. Copy the **Frontend API URL** (found under API Keys) to both `.env.local` and Convex:
   ```bash
   npx convex env set CLERK_FRONTEND_API_URL "https://your-instance.clerk.accounts.dev"
   ```
4. Enable the Clerk webhook:
   - Go to **Webhooks** in the Clerk dashboard
   - Add endpoint: `<your-convex-url>/clerk-webhook`
   - Subscribe to: `user.created`, `user.updated`, `user.deleted`
   - Copy the **Signing Secret** (starts with `whsec_`) and set it in Convex:
     ```bash
     npx convex env set CLERK_WEBHOOK_SECRET "whsec_..."
     ```

### 5. Start n8n (Docker)

```bash
docker-compose up -d
```

n8n will be available at [http://localhost:5678](http://localhost:5678).

### 6. Import n8n Workflows

1. Open n8n at `http://localhost:5678`
2. Log in with the credentials from your `.env.local` (`N8N_BASIC_AUTH_USER` / `N8N_BASIC_AUTH_PASSWORD`)
3. For each workflow in `n8n-workflows/`:
   - Click **Add workflow** → **Import from file**
   - Select the JSON file
4. Configure credentials in n8n:
   - **Convex Bearer Token:** Create an HTTP Header Auth credential:
     - Header Name: `Authorization`
     - Header Value: `Bearer <your-N8N_BEARER_TOKEN>`
   - **Resend API Key** (optional): Create an HTTP Header Auth credential:
     - Header Name: `Authorization`
     - Header Value: `Bearer <your-RESEND_API_KEY>`
5. Set n8n environment variables (Settings → Variables):
   - `CONVEX_HTTP_URL`: your Convex HTTP actions URL (e.g., `https://your-deployment.convex.site`)
   - `N8N_WEBHOOK_SECRET`: same value as in Convex
   - `APP_URL`: `http://localhost:3000`
   - `RESEND_API_KEY`: your Resend key (leave empty for mock mode)
   - `RESEND_FROM_EMAIL`: sender email address
6. Activate all three workflows
7. Set the **Error Workflow** as the error handler in the other two workflows' settings

### 7. Start Next.js

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 8. Seed Data (Optional)

```bash
npx convex run seed
```

This creates 3 users, 7 tools, 3 borrow requests (pending/approved/declined), 1 active loan, and sample automation events. See [Seed Data](#seed-data).

---

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│                     Next.js 16 (Vercel)                  │
│  App Router │ Tailwind/shadcn │ Clerk (auth UI)          │
│                                                          │
│  ┌─ Public pages (SSR) ──── no auth required ──────────┐ │
│  │  Landing page, public tool browse                   │ │
│  └─────────────────────────────────────────────────────┘ │
│  ┌─ Protected pages ──── Clerk middleware ──────────────┐ │
│  │  Dashboard, My Tools, Browse, Borrow, Admin         │ │
│  └─────────────────────────────────────────────────────┘ │
└────────────────────┬─────────────────────────────────────┘
                     │ Convex React client (real-time subscriptions)
                     ▼
┌──────────────────────────────────────────────────────────┐
│                   Convex (Backend-as-a-Service)           │
│                                                          │
│  ├── Queries (real-time subscriptions)                   │
│  ├── Mutations (transactional writes + RBAC guards)      │
│  ├── Actions (webhook dispatch to n8n)                   │
│  └── HTTP Actions (endpoints for n8n callbacks)          │
│          │ HMAC-signed webhook      │ Bearer token auth  │
└──────────┼──────────────────────────┼────────────────────┘
           ▼                          ▲
┌──────────────────────────────────────────────────────────┐
│                     n8n (Docker)                          │
│                                                          │
│  ├── Request Notification Workflow                        │
│  │   └── Webhook → Verify HMAC → Fetch email → Send     │
│  │       (Resend or mock) → Log event                    │
│  ├── Overdue Reminder Workflow                            │
│  │   └── Cron 09:00 UTC → Fetch overdue → Filter →      │
│  │       Send reminder → Mark reminded (idempotent)      │
│  └── Error Workflow                                       │
│      └── Error Trigger → Log details → Persist to Convex │
└──────────────────────────────────────────────────────────┘
```

### Request Flow

1. User authenticates via **Clerk** (hosted UI)
2. Clerk webhook syncs user data to **Convex** `users` table
3. All mutations verify RBAC via `requireAuth`/`requireAdmin` helpers
4. On borrow request create/approve/decline, Convex schedules a webhook dispatch action
5. The action signs the payload with **HMAC-SHA256** and POSTs to n8n
6. n8n verifies the signature, fetches the recipient email from Convex (data minimization), sends the email via **Resend** (or logs mock), and writes the event back to Convex
7. The overdue reminder workflow runs on a **daily cron** (09:00 UTC), independently fetching overdue loans

---

## Data Model

### Tables

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `users` | Synced from Clerk | clerkId, email, name, role (user/admin), isTrustedLender, isSuspended |
| `tools` | Tool listings | name, category, condition, description, ownerId, isAvailable, isSuspended |
| `borrowRequests` | Borrow request lifecycle | toolId, borrowerId, startDate, endDate, status (pending/approved/declined/cancelled) |
| `loans` | Active and completed loans | toolId, borrowerId, lenderId, startDate, endDate, status (active/returned/overdue), lastReminderSentAt |
| `automationEvents` | Audit trail for all automations | type, status, referenceId, payload (no PII), attempts |

### Indexes

- `users.by_clerk_id` — Clerk webhook lookups
- `users.by_email` — email lookups
- `tools.by_owner` — "My Tools" page
- `tools.by_category` — category filter
- `tools.by_available` — public browse (composite: isAvailable + isSuspended)
- `borrowRequests.by_tool` — overlap checks, incoming requests
- `borrowRequests.by_borrower` — "My Requests"
- `loans.by_tool/borrower/lender/status` — various views
- `automationEvents.by_reference` — activity timeline per loan

---

## Security

### HMAC-SHA256 Webhook Signing

Convex actions sign webhook payloads using the Web Crypto API (`crypto.subtle.sign`). The signature is sent as `X-Signature-256: sha256=<hex>`. n8n verifies using `crypto.createHmac` with timing-safe comparison. Invalid signatures are rejected with HTTP 401.

### Bearer Token Authentication (n8n → Convex)

All n8n callbacks to Convex HTTP endpoints include an `Authorization: Bearer <token>` header. The `verifyBearerToken` function in `convex/http.ts` validates this before processing any request.

### RBAC Enforcement

- `convex/lib/auth.ts` exports `requireAuth` (any authenticated user) and `requireAdmin` (admin role only)
- Every mutation and sensitive query calls one of these helpers server-side
- The admin role is bootstrapped via the `CONVEX_ADMIN_CLERK_ID` environment variable or the `setAdmin` mutation
- Suspended users cannot create tools or submit borrow requests (server-side check)
- Admins cannot suspend other admins

### Data Minimization

- Webhook payloads contain only: eventType, requestId, toolName, borrowerName, lenderName — **no email addresses**
- n8n fetches recipient emails from Convex via authenticated HTTP query, not from the webhook payload
- `automationEvents` store only: type, status, referenceId, timestamp, channel, success — **no PII**

### Secrets Management

All secrets are stored exclusively in environment variables (NFR-1):
- Convex: `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `N8N_BEARER_TOKEN`, `CONVEX_ADMIN_CLERK_ID`, `CLERK_FRONTEND_API_URL`
- Next.js: Clerk keys
- n8n: credentials stored in n8n's encrypted credential store, not in workflow JSON
- The exported n8n workflow JSON files contain **no hardcoded secrets**

---

## n8n Workflow Setup

### Workflow Files

| File | Purpose | Trigger |
|------|---------|---------|
| `request-notification-workflow.json` | Email on request create/approve/decline | Webhook (POST) |
| `overdue-reminder-workflow.json` | Daily overdue loan reminders | Cron (09:00 UTC) |
| `error-workflow.json` | Captures failures from other workflows | Error Trigger |

### Credential Setup in n8n

1. **Convex Bearer Token** — used by all HTTP Request nodes calling Convex:
   - Type: HTTP Header Auth
   - Header Name: `Authorization`
   - Header Value: `Bearer <N8N_BEARER_TOKEN value>`

2. **Resend API Key** (optional) — used by email-sending nodes:
   - Type: HTTP Header Auth
   - Header Name: `Authorization`
   - Header Value: `Bearer <RESEND_API_KEY value>`

### Mock Mode

If `RESEND_API_KEY` is not set in n8n, emails are logged to the n8n console and recorded in Convex with `channel: 'mock'`. This allows full evaluation of the workflow logic without a Resend account.

---

## Seed Data

Run `npx convex run seed` to populate the database with:

| Entity | Count | Details |
|--------|-------|---------|
| Users | 3 | Alice (admin, trusted lender), Bob (regular user), Clara (regular user, trusted lender) |
| Tools | 7 | Across power_tools, automotive, garden, cleaning, hand_tools categories |
| Borrow Requests | 3 | 1 approved, 1 pending, 1 declined |
| Loans | 1 | Active loan (Bob borrowing Alice's drill) |
| Automation Events | 2 | Sample notification events for the active loan |

**Note:** Seed users have `clerkId` values like `seed_alice_admin` — they won't match real Clerk accounts. For testing with real auth, sign in via Clerk and set the first user as admin:

```bash
npx convex run users:setAdmin '{"userId": "<user-id-from-convex-dashboard>"}'
```

Or set `CONVEX_ADMIN_CLERK_ID` to your Clerk user ID before first sign-in.

---

## Environment Variables

See `.env.example` for the full list. Key variables:

| Variable | Where | Description |
|----------|-------|-------------|
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex deployment URL |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk publishable key |
| `CLERK_SECRET_KEY` | Next.js | Clerk secret key |
| `CLERK_FRONTEND_API_URL` | Convex | Clerk Frontend API URL for auth config |
| `CLERK_WEBHOOK_SECRET` | Convex | Clerk webhook signing secret (starts with `whsec_`) |
| `CONVEX_ADMIN_CLERK_ID` | Convex | Clerk user ID of the first admin |
| `N8N_WEBHOOK_URL` | Convex | n8n webhook endpoint URL |
| `N8N_WEBHOOK_SECRET` | Convex + n8n | Shared HMAC secret (min 32 chars) |
| `N8N_BEARER_TOKEN` | Convex + n8n | Bearer token for n8n → Convex callbacks |
| `RESEND_API_KEY` | n8n | Resend API key (optional — mock mode if absent) |

---

## Testing Different Roles

### Regular User
1. Sign up via Clerk on the app
2. You can: browse tools, create listings, submit borrow requests, manage your loans

### Admin User
1. Sign in, then find your Clerk user ID (Clerk dashboard → Users → click user → User ID)
2. Set as admin:
   ```bash
   npx convex env set CONVEX_ADMIN_CLERK_ID "user_2abc..."
   ```
   Or from the Convex dashboard, run the `setAdmin` mutation
3. Refresh the app — the "Admin" link appears in the header
4. Admin can: view all users, trust/suspend users, remove any tool, view all loans, see automation logs

---

## Technology Choices

| Technology | Rationale |
|-----------|-----------|
| **Next.js 16 (App Router)** | Modern React with server components, file-based routing, built-in optimizations. Required by assignment. |
| **Clerk** | Managed authentication with prebuilt UI components, webhook-based user sync, JWT verification. Required by assignment. |
| **Convex** | Real-time backend-as-a-service with reactive queries (live updates without polling), transactional mutations, built-in scheduling, and serverless HTTP actions. Required by assignment. |
| **n8n** | Self-hosted workflow automation with visual editor, webhook handling, cron scheduling, and error workflows. Required by assignment. |
| **Resend** | Developer-friendly transactional email API with generous free tier (100 emails/day). Simple REST API, no SMTP config needed. |
| **Tailwind CSS + shadcn/ui** | Utility-first CSS with accessible, composable component library. Consistent design with minimal custom CSS. |
| **TypeScript** | End-to-end type safety from Convex schema to React components. Catches errors at compile time. |

---

## Project Structure

```
lendloop/
├── convex/                      # Backend (Convex)
│   ├── schema.ts                # Database schema (5 tables, 12 indexes)
│   ├── users.ts                 # User CRUD + admin bootstrap
│   ├── tools.ts                 # Tool queries + mutations
│   ├── borrowRequests.ts        # Borrow request lifecycle
│   ├── loans.ts                 # Loan management
│   ├── admin.ts                 # Admin queries + mutations
│   ├── automationEvents.ts      # Automation event logging + queries
│   ├── webhooks.ts              # HMAC-signed webhook dispatch
│   ├── http.ts                  # HTTP router (Clerk webhook + n8n callbacks)
│   ├── seed.ts                  # Seed data script
│   ├── auth.config.ts           # Clerk auth config
│   └── lib/
│       └── auth.ts              # RBAC helpers (requireAuth, requireAdmin)
├── src/
│   ├── app/
│   │   ├── page.tsx             # Landing page (public)
│   │   ├── layout.tsx           # Root layout with providers
│   │   ├── browse/page.tsx      # Authenticated tool browse
│   │   ├── my-tools/page.tsx    # User's tool management
│   │   ├── dashboard/page.tsx   # User dashboard
│   │   ├── borrow/[toolId]/     # Borrow request form
│   │   ├── admin/page.tsx       # Admin panel
│   │   ├── sign-in/             # Clerk sign-in
│   │   └── sign-up/             # Clerk sign-up
│   ├── components/
│   │   ├── layout/Header.tsx    # Responsive navigation
│   │   ├── tools/               # ToolCard, ToolGrid, ToolFormDialog, etc.
│   │   ├── dashboard/           # IncomingRequests, MyRequests, ActiveLoans, AutomationTimeline
│   │   ├── ui/                  # shadcn/ui components
│   │   └── ConvexClientProvider.tsx
│   ├── lib/categories.ts        # Category/condition constants
│   └── middleware.ts            # Clerk route protection
├── n8n-workflows/               # Exported n8n workflow JSON files
│   ├── request-notification-workflow.json
│   ├── overdue-reminder-workflow.json
│   └── error-workflow.json
├── docker-compose.yml           # n8n Docker setup
├── .env.example                 # Environment variable template
├── PRODUCTION.md                # Production readiness notes
└── package.json
```
