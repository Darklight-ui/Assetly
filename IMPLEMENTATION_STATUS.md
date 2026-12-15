# Implementation status

## Implemented in this starter
- Premium responsive landing page
- Registration that creates a user, organization, owner membership, starter categories, main location and free subscription record in one transaction
- Credentials login with bcrypt password verification
- Organization-scoped asset list/create/read/update/delete API handlers and server-side role checks
- Dashboard overview and searchable/filterable/paginated asset list
- Asset create and edit forms with Zod validation, quantity checks and category/location selection
- Category and location management screens with organization-scoped CRUD APIs
- Active workspace selection through a membership-validated httpOnly cookie and dashboard switcher
- Condition quick actions and a role-gated delete confirmation dialog on the asset detail page
- Check-out/check-in APIs, assignment history and check-out form on the asset detail page
- Maintenance APIs, create/edit forms, history and admin-only record deletion
- Installable PWA: manifest, generated icons, install prompt, service worker and offline fallback (no authenticated data cached)
- Asset detail page with audit history, assignment/maintenance history display
- Transactional create/update/delete audit records and analytics events
- Organization-scoped unique asset tags and serial numbers
- QR generation and downloadable PNG; public QR page defaults to disabled
- AI: natural-language inventory search with a deterministic keyword fallback
- AI: photo/receipt scanning that pre-fills the asset form (requires a vision provider)
- AI: auto-categorization and location suggestions on the asset form
- AI: organization-scoped anomaly detection (missing assets, overdue check-outs, stuck repairs, expiring warranties, cost outliers, quantity mismatches, missing category/location) with an optional written brief
- PostgreSQL schema for organizations, memberships, assets, categories, locations, assignments, maintenance, audit, tags, subscriptions, orders and analytics
- CSV import (with template download, auto-created categories/locations, per-row validation) and organization-scoped CSV export; exported cells are guarded against spreadsheet formula injection and unguarded again on re-import
- Bulk asset actions (multi-select, condition/category/location/custodian updates, admin-only bulk delete) with per-asset audit rows
- Reports page (value by category/location, condition breakdown, maintenance spend) computed with SQL-side aggregation
- Organization-wide audit log page with action filters and pagination
- Per-IP rate limiting on registration, sign-in, CSV import, report export and the AI routes; security headers and a session-gated dashboard middleware
- Shared asset validation schema, dashboard error/loading/not-found boundaries, and a health-check endpoint
- ESLint flat config, Prettier, Vitest unit tests (rate limiter, asset schema, AI query interpreter, money formatting, CSV parsing/escaping) and a GitHub Actions CI pipeline

## Not yet implemented / needs verification
- Team invitations and a create-workspace flow for joining additional organizations
- Email verification, password reset, invitation emails and automated end-to-end security tests
- XLSX import/export, report charts, depreciation estimates, notification delivery
- PDF label sheets, NFC programming, physical tag ordering
- Payment provider integration and verified webhooks
- Admin panel, configurable plans/limits and complete billing lifecycle
- File uploads/object storage, data export/deletion workflows, localization, light mode toggle
- PostgreSQL-level immutable audit enforcement
- A shared (Redis-backed) rate-limit store for multi-instance deployments; the current limiter is per process
- A configured AI provider in production (the features run in deterministic fallback mode until `AI_API_KEY` is set)

This status is intentionally explicit: no external payment, email, storage or notification service has been falsely represented as integrated.
