# Production Readiness Notes

This document outlines what changes would be needed to take LendLoop from a take-home exercise to a production-ready service. Each section explains the **what**, **why**, and **how**.

---

## 1. Scaling Strategy

### Next.js → Vercel

**What:** Deploy on Vercel with automatic horizontal scaling and edge functions.

**Why:** Vercel provides zero-config deployment for Next.js with automatic scaling, CDN-cached static assets, and edge-rendered pages for sub-100ms response times globally. No server provisioning needed.

**How:**
- Connect the GitHub repo to Vercel
- Set environment variables in the Vercel dashboard
- Enable ISR (Incremental Static Regeneration) for the public landing page
- Use Edge Runtime for the middleware (already compatible)

### Convex

**What:** Convex scales automatically as a managed service.

**Why:** Convex handles query indexing, caching, and real-time subscriptions without manual scaling. The free tier supports development and low-traffic production; paid tiers add higher throughput and guaranteed SLAs.

**How:**
- Monitor dashboard metrics (query latency, function invocations)
- Upgrade to Team plan if approaching free tier limits
- Use `ctx.db.query().withIndex()` consistently (already done) for optimal read performance

### n8n

**What:** Move from single Docker container to n8n Cloud or Kubernetes for high availability.

**Why:** A single Docker container is a single point of failure. If the container crashes, notifications and reminders stop. For production, we need redundancy and health monitoring.

**How:**
- Option A: Migrate to [n8n Cloud](https://n8n.io/cloud/) (managed, includes HA)
- Option B: Deploy on Kubernetes with 2+ replicas, shared PostgreSQL for execution data, and Redis for queue mode
- Configure worker mode for separating webhook receivers from workflow executors
- Add health checks and auto-restart policies

### Resend

**What:** Upgrade from free tier (100 emails/day) to paid tier.

**Why:** 100 emails/day is sufficient for development but would be exhausted quickly with real users. The $20/month tier handles 50,000 emails.

**How:**
- Upgrade Resend plan
- Set up a custom sending domain with SPF/DKIM/DMARC to avoid spam folders
- Configure bounce and complaint handling

---

## 2. Monitoring & Observability

### Application Monitoring (Sentry)

**What:** Add error tracking and performance monitoring with Sentry.

**Why:** Client-side and server-side errors need to be caught, aggregated, and alerted on — not just logged to console. Sentry provides stack traces, breadcrumbs, and release tracking.

**How:**
- Install `@sentry/nextjs`
- Configure `sentry.client.config.ts` and `sentry.server.config.ts`
- Set up source maps upload in CI
- Create alert rules for error spikes and slow transactions

### Infrastructure Monitoring (Datadog / Grafana)

**What:** Centralized metrics and dashboards for all services.

**Why:** We need visibility into: Convex function latency, n8n workflow execution times, email delivery rates, and webhook success rates — in one place, with alerting.

**How:**
- Convex: Export metrics via Convex dashboard API or custom logging action
- n8n: Enable execution logging → push metrics to Datadog via HTTP node or log parsing
- Resend: Use Resend webhooks (delivery, bounce, complaint) → store in a time-series database
- Set up dashboards: p50/p95/p99 latency, error rate, email delivery rate
- Alert on: >1% error rate, >5s p95 latency, consecutive n8n workflow failures

### Structured Logging

**What:** Replace `console.log` with structured JSON logging.

**Why:** Structured logs are searchable, filterable, and can be piped to centralized logging (CloudWatch, Datadog Logs). Console output is ephemeral and hard to query.

**How:**
- Use a lightweight logger (pino) in Next.js API routes
- Convex: use `console.log` with JSON.stringify (Convex captures function logs)
- n8n: execution logs are built-in; configure log retention and export

---

## 3. CI/CD Pipeline (GitHub Actions)

### What

Automated testing, linting, type-checking, and deployment on every push and PR.

### Why

Manual deployment is error-prone and slow. CI catches type errors, test failures, and security issues before they reach production. CD ensures consistent, repeatable deployments.

### How

```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npx tsc --noEmit          # Type check
      - run: npx eslint .               # Lint
      - run: npx convex codegen         # Verify Convex schema
      - run: npm test                   # Unit tests (when added)

  deploy:
    needs: check
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npx convex deploy          # Deploy Convex functions
      # Vercel deploys automatically via GitHub integration
```

### Additional CI Steps (Future)

- **E2E tests** with Playwright against a staging Convex deployment
- **Dependency audit** with `npm audit` and Snyk
- **Bundle size tracking** to prevent regression
- **Preview deployments** on PRs via Vercel

---

## 4. Database Migration Strategy (Convex Schema Evolution)

### What

Convex uses a schema-first approach. Schema changes are deployed alongside function changes.

### Why

Unlike traditional databases, Convex doesn't use SQL migrations. Schema changes are validated at deploy time, and Convex rejects deployments that break existing data. Understanding this model is critical for safe production changes.

### How

**Adding a field:**
- Add the field as `v.optional()` to the schema
- Deploy — existing documents are unaffected (field is `undefined`)
- Backfill with a migration action if needed
- Once all documents have the field, remove `v.optional()` in a follow-up deploy

**Removing a field:**
- Stop reading/writing the field in functions
- Deploy — the field is ignored but still present in documents
- Run a migration action to `patch` documents and remove the field
- Remove the field from the schema

**Renaming a field:**
- This is effectively add + migrate + remove
- Add the new field → backfill → switch reads → remove old field

**Index changes:**
- Adding an index: deploy the schema change — Convex builds the index automatically
- Removing an index: remove it from the schema and deploy

**Safety rules:**
- Never deploy a required field (non-optional) if existing documents don't have it
- Always test schema changes against a development Convex deployment first
- Use `npx convex deploy --preview` to validate before production deploy

---

## 5. Rate Limiting

### What

Throttle API requests, mutations, and webhook processing to prevent abuse.

### Why

Without rate limiting, a malicious or buggy client could: spam borrow requests, trigger thousands of webhook dispatches, or exhaust Resend's email quota. Rate limiting protects both the system and third-party services.

### How

**Convex Mutations:**
- Implement a token-bucket rate limiter as a Convex function
- Store rate limit state in a dedicated table: `{ userId, bucket, tokens, lastRefill }`
- Check before expensive operations: `borrowRequests.create` (5/minute), `tools.create` (10/hour)
- Return `429 Too Many Requests` equivalent errors

**n8n Webhooks:**
- Configure n8n's built-in rate limiting (if available) or add a rate-check node
- Convex webhook dispatch already has natural backpressure (scheduler queue)

**Resend:**
- Resend free tier is 100 emails/day — the mock fallback prevents failures
- In production: implement a daily email counter in Convex and skip sending when near the limit

**Next.js API (if added):**
- Use `@upstash/ratelimit` with Vercel KV for edge-compatible rate limiting

---

## 6. Additional Security

### HTTPS Everywhere

**What:** TLS on all connections.
**Why:** Prevents man-in-the-middle attacks on webhook payloads and bearer tokens.
**How:** Vercel, Convex, and Resend use HTTPS by default. For n8n in production, terminate TLS at the load balancer or use a reverse proxy (nginx/Caddy).

### CORS Policy

**What:** Restrict which origins can call Convex HTTP endpoints.
**Why:** Prevents unauthorized cross-origin requests to the n8n callback endpoints.
**How:** Configure CORS headers in `convex/http.ts` to allow only the app's domain and n8n's internal IP.

### Content Security Policy (CSP)

**What:** HTTP headers that restrict which scripts, styles, and connections the browser allows.
**Why:** Prevents XSS attacks by blocking inline scripts and unauthorized external resources.
**How:** Add CSP headers in `next.config.ts` or middleware:
```
default-src 'self'; script-src 'self' https://clerk.com; connect-src 'self' https://*.convex.cloud wss://*.convex.cloud;
```

### Audit Logging

**What:** Track all state-changing operations with who, what, when.
**Why:** Compliance, debugging, and security investigation.
**How:** Already partially implemented via `automationEvents`. Extend to log all admin actions (already done), user sign-in events (via Clerk webhooks), and sensitive mutations.

### GDPR / Data Deletion

**What:** Allow users to request complete deletion of their data.
**Why:** GDPR right to erasure; also good practice for user trust.
**How:**
- Create a `deleteMyAccount` mutation that:
  1. Cancels all pending borrow requests
  2. Marks active loans as returned
  3. Deletes all user's tools
  4. Removes the user record
  5. Triggers Clerk account deletion via API
- Webhook payloads already use data minimization (no PII stored)
- `automationEvents` store no email addresses

### Webhook Replay Prevention

**What:** Prevent replayed webhook payloads from being processed twice.
**Why:** An attacker who captures a valid webhook could replay it to trigger duplicate actions.
**How:**
- Already in place: the signed payload carries a `timestamp` and n8n rejects anything older than 5 minutes
- Store processed webhook IDs in a short-TTL table to detect replays

---

## 7. Secrets Rotation Procedure

### HMAC Webhook Secret (`N8N_WEBHOOK_SECRET`)

1. Generate a new secret
2. Update `.env`, then recreate the container: `docker compose up -d`
3. Update Convex: `npx convex env set N8N_WEBHOOK_SECRET "<new-secret>"`
4. Both services read the secret at runtime — no restart needed for Convex

**Zero-downtime rotation:** To avoid rejected webhooks during the transition, temporarily accept both old and new secrets by checking against an array. Remove the old secret after confirming all systems are updated.

### Bearer Token (`N8N_BEARER_TOKEN`)

Same procedure as the webhook secret. Update both sides, then run `scripts/setup-n8n.mjs` in the container again to refresh the stored credential.

### Resend API Key

1. Generate a new key in the Resend dashboard
2. Update in n8n credentials
3. Revoke the old key in Resend dashboard

### Clerk Keys

1. Rotate in the Clerk dashboard (Settings → API Keys → Rotate)
2. Update `CLERK_SECRET_KEY` in `.env.local` / Vercel
3. Update `CLERK_FRONTEND_API_URL` if the instance changes
4. Clerk handles the transition gracefully — existing sessions remain valid

---

## 8. Internationalization

**What:** Offer the app and its emails in more than one language, starting with English and French.

**Why:** Neighbourhoods are often multilingual, and browser translation does not cover emails. The app is English-only for now, to stay within the scope of the assignment.

**How:**
- Move UI strings into one message file per language, using a library such as `next-intl`
- Add a `locale` field to the `users` table and a language switcher that updates it
- Return error codes instead of English sentences from Convex, and translate them in the UI
- Pass the active locale to the date helpers in `src/lib/dates.ts`, which use `en-US` today
- Return the recipient's `locale` with their email address, so n8n picks the matching template

---

## Summary

| Area | Current State | Production Action |
|------|--------------|-------------------|
| Hosting | Local dev | Vercel + Convex Cloud + n8n Cloud |
| Auth | Clerk free tier | Clerk Pro (custom domain, branding) |
| Email | Resend free / mock | Resend paid + custom domain |
| Monitoring | Console logs | Sentry + Datadog dashboards |
| CI/CD | GitHub Actions (lint, types, tests) | Add Vercel auto-deploy |
| Rate Limiting | None | Token-bucket in Convex + edge rate limit |
| Security | HMAC + Bearer + RBAC | Add CSP, CORS, replay prevention, GDPR |
| Database | Convex free tier | Convex Team plan + migration procedures |
| Secrets | .env files | Vault / Vercel encrypted env vars + rotation SOP |
| Languages | English only | English + French, saved per user |
