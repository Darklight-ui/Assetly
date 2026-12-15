# Assetly — Asset Inventory MVP

A Nigeria-first asset inventory starter built with Next.js App Router, TypeScript, Tailwind CSS v4, PostgreSQL, Prisma, Auth.js Credentials, Zod and QRCode. It includes the initial product architecture and working MVP paths for registration, sign-in, organization-scoped asset CRUD APIs, an inventory dashboard, audit records and QR code generation.

> **Production status:** this is an MVP starter, not a fully audited production SaaS. Email verification, password reset, subscription checkout, admin operations, PDF label sheets and legal/privacy workflows still need implementation and testing. Do not claim those features are live. Per-IP rate limiting, CSV import/export, bulk asset actions, an audit-log view, reports and a CI pipeline are implemented (see below).

## Architecture

- **Web:** Next.js App Router and TypeScript; Tailwind CSS v4; server-rendered dashboard overview.
- **Auth:** Auth.js credentials provider with bcrypt password hashing and JWT session strategy. The initial organization membership is created transactionally during registration.
- **Data:** PostgreSQL + Prisma. Organization-scoped unique asset tags and serial numbers; indexes for common filters; audit rows created in the same transaction as asset writes.
- **QR tags:** QR code encodes a public HTTPS URL (`/tag/{opaque-token}`), never an app deep link. Public pages default to disabled and expose only explicitly approved fields.
- **AI:** optional, provider-agnostic features (natural-language search, photo/receipt extraction, auto-categorization, anomaly detection) that talk to any OpenAI-compatible endpoint. With no `AI_API_KEY` configured, search and insights fall back to deterministic keyword matching and rule-based detection, so the product keeps working.
- **PWA:** installable manifest, generated icons, install prompt and a service worker that caches only static assets plus an offline fallback. Authenticated dashboard HTML and API responses are never cached.
- **Payments/files:** adapter environment placeholders only; no payment or object-storage provider is represented as integrated.

## Requirements

- Node.js 20.9+
- PostgreSQL 15+ (local or managed)
- npm

## Run locally

1. Create a PostgreSQL database named `asset_inventory`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `AUTH_SECRET` and `NEXT_PUBLIC_APP_URL`. Generate a secret with `openssl rand -base64 32`.
3. Install dependencies: `npm install`.
4. Generate Prisma Client: `npm run db:generate`.
5. Create and apply the first migration: `npm run db:migrate -- --name init`.
6. Start Next.js: `npm run dev`.
7. Open `http://localhost:3000`, register an account and create your organization.

## Environment variables

- `DATABASE_URL`: PostgreSQL connection string. Use SSL and a least-privileged DB role in production.
- `AUTH_SECRET`: long random secret; never expose it to client code.
- `AUTH_URL`: canonical application URL for Auth.js (set to your deployed HTTPS URL in production).
- `NEXT_PUBLIC_APP_URL`: canonical base URL used to build QR destinations. Must be HTTPS in production.
- `OBJECT_STORAGE_*`: reserved for a future private object storage adapter; uploads are not implemented.
- `PAYMENT_PROVIDER_SECRET_KEY`: reserved integration point only; payments are not implemented.
- `AI_API_KEY`: optional key for any OpenAI-compatible chat-completions provider. Leave empty to run the AI features in deterministic fallback mode.
- `AI_BASE_URL`: provider base URL (default `https://api.openai.com/v1`). Point this at a gateway or self-hosted service to keep data on infrastructure you control.
- `AI_MODEL`: model for text tasks such as query interpretation, classification and the insights brief (default `gpt-4o-mini`).
- `AI_VISION_MODEL`: vision-capable model for photo/receipt extraction. Defaults to `AI_MODEL`.
- `AI_REQUEST_TIMEOUT_MS`: per-request timeout in milliseconds (default `20000`, clamped to 2–60s).

## Security, operations and tooling

- **Security headers** (`next.config.ts`): CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP and HSTS in production.
- **Middleware** (`src/middleware.ts`): redirects signed-out visitors away from `/dashboard/*` (a UX shortcut; pages and APIs still authorize server-side) and rate-limits credential sign-in callbacks.
- **Rate limiting** (`src/lib/rate-limit.ts`): a dependency-free fixed-window limiter applied to registration, sign-in, CSV import, report export and the AI routes. Counters are per process; for multi-instance deployments swap in a shared store behind the same `rateLimit` signature.
- **Error and loading boundaries**: `src/app/dashboard/error.tsx`, `loading.tsx` and a root `not-found.tsx`.
- **Lint, typecheck, tests**: `npm run lint`, `npm run typecheck`, `npm test` (Vitest covers the rate limiter, asset schema, AI query interpreter, money formatting and CSV escaping). `npm run format` applies Prettier.
- **CI**: `.github/workflows/ci.yml` runs install → Prisma generate → lint → typecheck → test → build on push and pull requests.

## MVP routes

- `/`: marketing landing page
- `/register`, `/login`: account creation and login
- `/dashboard`: overview and workspace summary
- `/dashboard/assets`: searchable, filterable, paginated inventory list with multi-select bulk actions and CSV import/export
- `/dashboard/assets/new`: validated asset creation form with category/location selection
- `/dashboard/assets/[id]`: asset detail, condition quick actions, check-out/check-in and maintenance forms
- `/dashboard/assets/[id]/edit`: validated asset edit form
- `/dashboard/categories`, `/dashboard/locations`: taxonomy management
- `/dashboard/tags`: QR generator and PNG download
- `/dashboard/insights`: AI-assisted audit insights and anomaly review
- `/dashboard/reports`: value by category/location, condition breakdown and maintenance spend (SQL-side aggregation)
- `/dashboard/audit`: organization-scoped audit log with action filters and pagination
- `GET/POST /api/assets`: list/create assets
- `GET/PATCH/DELETE /api/assets/[id]`: read/update/delete assets
- `POST /api/assets/bulk`: apply a condition/category/location/custodian change to up to 200 assets, or delete them
- `GET/POST /api/assets/import`: download the CSV template / import assets from CSV (creates missing categories and locations)
- `GET /api/reports/export`: organization-scoped CSV export
- `GET /api/health`: database liveness probe (`SELECT 1`), returns 503 when the database is unreachable
- `POST /api/ai/search`: natural-language inventory search
- `POST /api/ai/classify`: suggest a category and location for an asset
- `POST /api/ai/extract-asset`: read asset fields from a photo, label or receipt
- `POST /api/ai/insights/brief`: optional AI-written summary of the deterministic insights
- `GET/POST /api/categories`, `PATCH/DELETE /api/categories/[id]`: category management
- `GET/POST /api/locations`, `PATCH/DELETE /api/locations/[id]`: location management
- `POST /api/organization/active`: switch the active workspace (membership-validated)
- `GET/POST /api/assets/[id]/assignments`: assignment history and check-out
- `PATCH/DELETE /api/assignments/[id]`: check-in and record correction
- `GET/POST /api/assets/[id]/maintenance`: maintenance history and new records
- `PATCH/DELETE /api/maintenance/[id]`: update or remove maintenance records
- `GET /api/labels/[assetId]`: authenticated QR data URL generation
- `GET /api/public-assets/[token]`: token-based public data endpoint
- `GET /api/organization/active`: current workspace, role and capabilities
- `/tag/[token]`: public-safe tag page, only when `publicEnabled` is true
- `/offline`: static offline fallback served by the service worker
- `/manifest.webmanifest`, `/sw.js`: PWA manifest and service worker

## PWA

Assetly is installable from supported browsers:

- `src/app/manifest.ts` defines the manifest served at `/manifest.webmanifest` (standalone display, theme colors and shortcuts to Assets, Add asset and QR labels).
- Icons live in `public/icons/` and are regenerated with `node scripts/generate-icons.mjs` (also wired to `predev`/`prebuild`, so `npm run dev` and `npm run build` regenerate them automatically). The script has no image dependencies; it rasterizes the brand mark and encodes the PNGs itself.
- `public/sw.js` precaches the offline page and icons, serves `/_next/static` and image assets cache-first, and falls back to `/offline` when a navigation fails.
- Authenticated dashboard HTML and `/api/*` responses are **never** cached, so inventory data cannot leak between accounts or on shared devices.
- The service worker registers only in production. In development it unregisters any existing worker so hot reload is never served stale content.
- The login page shows an **Install app** button when the browser fires `beforeinstallprompt` (Chromium-based browsers). On iOS Safari, use Share → Add to Home Screen.
- Installability requires HTTPS in production; `localhost` works for development.

## AI features

All four features are organization-scoped, read-only unless the user confirms a write through the normal validated asset endpoints, and safe to run without an AI provider.

1. **Natural-language search** (`POST /api/ai/search`): the assets page has an **Ask AI** mode. A question like "damaged laptops in the Lagos office" is turned into a validated filter (keywords, condition, category, location, custodian, cost range) and executed server-side. The model never sees another tenant's data and never emits SQL. With no provider configured, a built-in keyword interpreter handles the same question.
2. **Photo / receipt scanning** (`POST /api/ai/extract-asset`): on **Add asset**, upload an image and the vision model pre-fills name, serial, supplier, cost, dates, category and location for review. This feature requires a configured vision-capable provider; the endpoint returns a clear `503` when it is not enabled.
3. **Auto-categorization** (`POST /api/ai/classify`): a **Suggest category & location** button on the asset form matches a typed asset to existing categories/locations. Read-only: it only ever returns ids that already belong to the workspace.
4. **Audit insights** (`GET /api/ai/insights`, `/dashboard/insights`): deterministic rules flag missing assets, overdue check-outs, repairs stuck over 60 days, expiring warranties, cost outliers, quantity mismatches and missing category/location data. A dashboard card and a page surface the findings; an optional AI brief summarizes them.

Privacy and safety defaults:

- Detection and query building run on your own data. Only the optional written brief and the extraction call send data to a provider; both are minimize-by-design and contain no serial numbers unless you explicitly scan an image.
- Filters are validated with Zod and constrained to organization-scoped ids. The AI never performs writes.
- AI actions degrade to deterministic behaviour on provider errors or timeouts; the UI always labels whether a result came from AI or the fallback.

## Tenant isolation and production hardening

1. Asset APIs resolve the active organization from an httpOnly cookie and re-validate that membership on every request; an organization ID supplied by a browser is never trusted. The dashboard exposes an explicit workspace selector. Keep this validation when adding team invitations or cross-organization reporting.
2. Role checks are enforced in API handlers. Expand permission tests before adding team invitations or bulk operations.
3. Asset tag and serial number uniqueness is scoped to an organization. PostgreSQL permits multiple `NULL` serial numbers under the unique constraint.
4. Audit events are written transactionally with create/update/delete. For strong immutability, use a separate DB role that cannot update/delete audit rows and add PostgreSQL triggers/policies; app-level append-only conventions alone are not a security boundary.
5. Add email verification, password reset, CSRF review, account deletion/export and broader permission tests before production. The in-memory rate limiter should be replaced with a shared store for multi-instance deployments.
6. Public tag records expose only name, asset tag, condition and a specifically entered public description. Never add serial numbers, custodian names, internal notes, purchase cost or exact room details to the public response by default.
7. CSV exports prefix any cell that starts with `=`, `+`, `-` or `@` with an apostrophe so a crafted asset name cannot run as a spreadsheet formula; the importer strips that guard back off. Keep this behaviour if you add more exports.
8. File storage and payments are not integrated. Do not store uploads in a public bucket or mark orders paid without verified provider webhooks.
9. Use HTTPS, secure headers, database backups, migration review and monitoring in deployment.
10. AI features are optional and provider-agnostic. The `/api/ai/*` routes are rate limited per IP. Before enabling a provider in production, confirm your provider's data-retention terms and prefer an `AI_BASE_URL` on infrastructure you control. Never log raw model prompts that may contain customer or inventory data.

## Recommended next build order

1. Generate A4/Letter PDF label sheets and print layouts.
2. Add email verification/password reset, and move rate limiting to a shared store.
3. Add object storage, then a real Nigerian payment provider integration with verified webhooks.
4. Add team invites, role management, plan limits and platform administration.

## Deployment

Deploy the Next.js application to a Node-compatible hosting platform and PostgreSQL to a managed database. Configure the environment variables in the hosting dashboard, run `npm run db:deploy` as a release step, and set both `AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the canonical HTTPS domain. Never commit `.env`. Test signup, login, tenant isolation, asset CRUD, duplicate tags, public-disabled QR links and database restoration before launch.
