# Upstream Dashboard Readiness — Security & Data-Integrity Review

**Status: BLOCKED — do not deploy the upstream `meta-ads-dashboard` as-is.**

- **Upstream source:** `bosar-academy/meta-ads-dashboard`
- **Reviewed revision:** `86110375426243bf34a005f65875c002c16952a1` (recorded in `docs/UPSTREAM-REVISIONS.json`)
- **Review type:** static code review only. No upstream app was built, started, deployed, or sent live traffic for this review. No credentials or secrets were read. No live verification evidence exists yet; every checklist item below is unchecked until a reviewer records actual evidence.
- **Scope:** authentication and route protection, cron/refresh/AI endpoints, Graph API pagination and scoping, missing-data handling, conversion semantics, timezone/currency basis, and secret handling.

**Deployment decision rule:** the dashboard stays blocked until every item in [Unblock checklist](#unblock-checklist) is implemented and every [verification item](#verification-checklist) has recorded, reproducible evidence. A pass in one environment (for example local dev with SQLite) is not evidence for production.

## Architecture summary relevant to findings

The app is a Next.js App Router dashboard. Data comes from the Meta Marketing API via `lib/meta.ts`, is persisted to libsql/Turso through Prisma (`lib/db.ts`), and is served by route handlers under `app/api/`. There is no `middleware.ts`/`proxy.ts` in the reviewed revision. The only interactive gate is a client React component (`components/password-gate.tsx`) wrapped around the dashboard layout. The only route handler with an authorization check is the cron sync route.

## Findings

### F-01 — Client-side password gate; no server-side session

**Severity: critical.** Evidence:

- `components/password-gate.tsx:6,11,21-24`: authentication is a `localStorage` entry (`aif-ads-auth`) containing an expiry timestamp. Setting that key in a browser marks the user authenticated without contacting the server.
- `app/(dashboard)/layout.tsx`: wraps dashboard children in `<PasswordGate>`; the check is in the client bundle only.
- `app/api/auth/route.ts:5-12`: compares the submitted password to `process.env.DASHBOARD_PASSWORD` with `===` (not constant-time), returns `{ success: true }`, and sets **no cookie or session token**. A 500 response distinguishes "password not configured" from "wrong password". No rate limit or lockout.
- API route handlers do not check the password or any session. There is no server-side gate on pages or routes.

**Impact:** anyone who can reach the deployment can call every API route directly and read/write data as the operator, regardless of the password screen.

**Required fix:** server-side authentication on every page and API route (middleware or per-route session verification), issuing a server-verified session (for example `httpOnly`, `Secure`, `SameSite` cookie or an auth provider), constant-time password or hash verification, throttling/lockout on login, logout/expiry, and no auth decisions in client storage.

### F-02 — Unauthenticated API routes

**Severity: critical.** Every route below is reachable without authentication in the reviewed revision (except the cron bearer check noted):

| Route | Method | What it exposes or does | Evidence |
|---|---|---|---|
| `/api/dashboard/state` | GET | Calls live Meta insights/ads, reads/writes-dependent DB (snapshots, adDaily, action log), Airtable funnel; returns `meta.adAccountId`, `meta.campaignId`, spend, registrations, ads, targets, anomalies, phase, and action log | `app/api/dashboard/state/route.ts:31` onward; no auth check |
| `/api/plan` | GET | Returns the contents of `public/plan.md` (campaign plan, offer/target details) to anyone | `app/api/plan/route.ts:6-8`, `lib/plan-context.ts` |
| `/api/refresh` | POST | Triggers the cron sync (Meta API calls + DB snapshot/adDaily writes) and internally supplies `CRON_SECRET` | `app/api/refresh/route.ts:8-16`; no auth check |
| `/api/insights/summary` | POST | Calls Anthropic with the server's `ANTHROPIC_API_KEY` using caller-supplied metric JSON; no schema validation; prompt includes `plan.md`; raw Anthropic error text returned | `app/api/insights/summary/route.ts:38-56,119-130`; no auth check |
| `/api/insights/brief` | POST | Calls Anthropic with the server's key using caller-supplied ad names/metrics; returns generated brief; raw error/partial model output returned | `app/api/insights/brief/route.ts:14-31,74-88`; no auth check |
| `/api/auth` | POST | Password oracle with no rate limit; 500 vs 401 reveals whether `DASHBOARD_PASSWORD` is set | `app/api/auth/route.ts:3-12` |
| `/api/cron/sync-meta` | GET/POST | Intended secret bearer check; see F-03 | `app/api/cron/sync-meta/route.ts:17-22,122-125` |

**Impact:** unauthenticated exposure of advertising/business data, paid AI spend, Meta API quota, and database writes; prompt content from `plan.md` and caller-supplied strings goes to a third-party model without access control.

**Required fix:** server-side auth on all of the above (except cron with a validated secret), method allow-listing, request schema validation, body-size caps, rate limits, cost caps for AI routes, and response errors that do not leak internals or model output.

### F-03 — Refresh wrapper supplies the cron secret; weak cron authorization

**Severity: high.** Evidence:

- `app/api/refresh/route.ts:8-16`: a public `POST /api/refresh` reads `process.env.CRON_SECRET` and calls `/api/cron/sync-meta` with `Authorization: Bearer <cronSecret>` (or no header if empty). Callers never need the secret; the wrapper attaches it for them. No method/body validation, no rate limit, no idempotency.
- It builds the target URL from `req.url` (`new URL("/api/cron/sync-meta", req.url)`), so the internal origin is derived from the request URL/host.
- `app/api/cron/sync-meta/route.ts:17-22`: if `CRON_SECRET` is unset, `authorized()` returns `process.env.NODE_ENV !== "production"` (fail-open outside production). Otherwise it compares the header with `===` (not timing-safe) and accepts both `GET` and `POST` (`POST` delegates to `GET`).
- Each invocation performs multiple Meta reads, an optional Airtable read, a `snapshot.create`, and per-ad `adDaily.upsert` loops. Airtable failure is caught and coerced to zeros before writing the snapshot (see F-06).

**Impact:** anonymous users can trigger repeated paid-API and database-write work; secret comparison is timing-unsafe; missing secret configuration changes behavior by environment rather than failing closed everywhere.

**Required fix:** require an authenticated session (plus CSRF protection) for the UI refresh action; do not attach the cron secret on behalf of anonymous callers; use a dedicated, rate-limited internal endpoint or job; require a configured secret in every environment and fail closed when absent; constant-time comparison; restrict methods; add request rate limiting and deduplication/locking.

### F-04 — Pagination ignored; single-page responses treated as complete

**Severity: high.** Evidence:

- `lib/meta.ts:72-85` (`fetchInsights`): returns `(json.data ?? [])` and ignores `paging.next` / `paging.cursors.after`. Used by `getAccountRollup`, `getAdDaily`, `getAdCumulative`, and `getAccountTimeseries`. Ad-level daily rows and ad-level cumulative rows can exceed one page and be silently truncated.
- `lib/meta.ts:165-186` (`listCampaignAds`): requests `limit=50` and returns `json.data ?? []`, ignoring paging.
- No caller compares returned row counts against expected counts or flags partial data.

**Impact:** totals and per-ad tables can under-report spend/conversions/ads with no warning; CPR and creative rankings can be wrong.

**Required fix:** follow pagination (`paging.next` or `after` cursor) with a hard page cap that raises an explicit error/partial flag when hit; apply to insights and ads listing; add fixture tests for multi-page responses and cap overflow.

### F-05 — Blank `META_CAMPAIGN_ID` produces account-wide rollup with campaign-shaped metadata

**Severity: high.** Evidence:

- `lib/meta.ts:87-91` (`filterCampaign`): blank `META_CAMPAIGN_ID` returns `undefined`, so no `campaign.id` filter is sent and insights are **account-level across all campaigns** (documented as "blank = full account rollup" in the upstream README).
- `lib/meta.ts:165-172` (`listCampaignAds`): builds `${GRAPH_BASE}/${campaignId()}/ads`. With `META_CAMPAIGN_ID` blank this becomes `/undefined/ads`; in `app/api/dashboard/state/route.ts:50` the failure is swallowed by `.catch(() => [])`, leaving ad metadata/status/thumbnails empty while account metrics render normally.
- `app/api/dashboard/state/route.ts:198-200`: returns `campaignId: process.env.META_CAMPAIGN_ID ?? null` alongside the rollup; `app/(dashboard)/page.tsx` footer prints `Campaign {state.meta.campaignId}`. When set, insights filter with `campaign.id IN` while the ads list reads the campaign node; the two can reflect different scopes when the ID is wrong or missing.

**Impact:** an operator can read account-wide numbers as if they belong to the configured campaign, and be missing the ad metadata needed to explain them.

**Required fix:** make scope explicit (`account` vs `campaign`) in configuration, response, and UI; require a valid campaign ID for campaign scope; do not build `/undefined/ads`; surface ads-list errors instead of swallowing them; test both scoped and account-wide modes.

### F-06 — Missing or failed data is coerced to null, empty, or zero

**Severity: high.** Evidence:

- `app/api/dashboard/state/route.ts:45-60`: each data source uses `.catch(() => null)` or `.catch(() => [])`, erasing failures (auth errors, rate limits, DB errors, missing env) before rendering.
- `app/api/dashboard/state/route.ts:75-76`: `pack(null)` returns an all-zero object (`spendCents: 0`, `impressions: 0`, `registrations: 0`, ...). A missing rollup row or failed call is therefore displayed as zero spend and zero conversions.
- `app/api/dashboard/state/route.ts:94-105`: Airtable funnel failure is caught and replaced with zero funnel counts.
- `app/api/cron/sync-meta/route.ts:28-33`: Airtable failure produces zero funnel counts that are persisted into the snapshot; `accountRegistrations` becomes zero when records are missing, and `cprCents` becomes `null`.
- `lib/meta.ts:197-207`: `extractRegistrations` returns `0` when `actions` is missing or no matching action exists (cannot distinguish "no actions field" from "zero conversions").
- `lib/meta.ts:210-225`: `toCents`, `toFloat`, and `toInt` return `0` for missing, empty, or unparsable values.
- `app/api/insights/summary/route.ts:28-29,69-77`: `fmtMoney` maps falsy cents (including `0` and failed reads) to `"$0"`; missing arrays/counters default to `0`/`[]` in the AI prompt, so the model can narrate false zeros. The route trusts caller-supplied state rather than server-derived metrics.
- Date/currency basis: `lib/meta.ts:93-109` computes `last_Nd` boundaries with `new Date()` and `toISOString()` (server UTC date), not the ad account timezone, and mixes `date_preset` (account-timezone semantics) with explicit `time_range` (inclusive of today, i.e. partial current day) across windows. `toCents` assumes a two-decimal currency and UI/AI text hard-codes `$`; account currency is never read.

**Impact:** failed or partial fetches appear as real zero performance, partial "today" windows are compared with complete prior windows, and day boundaries/currency can be wrong for non-UTC or non-USD accounts.

**Required fix:** represent results as value or `UNAVAILABLE` with reason; never coalesce errors/missing fields to zero; remove `.catch` fallbacks that fabricate data; validate numeric parsing; fetch account timezone/currency and build all windows in the account timezone with documented inclusive boundaries; pass source metadata and statuses to the UI/AI or compute server-side; test null, error, malformed, zero-conversion, non-USD, and non-UTC cases.

### F-07 — Lead fallback silently replaces the configured custom conversion

**Severity: high.** Evidence:

- `lib/meta.ts:197-207` (`extractRegistrations`): builds `offsite_conversion.custom.${ccId}`; when `META_CUSTOM_CONVERSION_ID` is unset the tag is `offsite_conversion.custom.undefined`, which never matches. If the tag is absent, it falls back to `offsite_conversion.fb_pixel_lead` and returns that count as registrations. The comment describes a "defensive" custom fallback, but the matched action is Lead.
- Callers (`app/api/dashboard/state/route.ts`, `app/api/cron/sync-meta/route.ts`) label the result "registrations" and compute `cprCents` from it. No action type is returned or displayed.

**Impact:** with a configured custom conversion that is missing from `actions[]` (or a missing conversion ID), Lead counts are silently reported and costed as the configured conversion — a semantic mismatch that can invert decisions.

**Required fix:** require a valid configured conversion ID/action type; do not fall back; mark configured conversion `UNAVAILABLE` when absent; if Lead is shown, expose it separately with its action type; return the matched `action_type` in API responses; add tests for unset ID, absent custom action, Lead-only, and both present.

### F-08 — Secret handling and token exposure

**Severity: medium-high.** Evidence:

- `lib/meta.ts:77,172` (and other Graph calls): appends `META_MARKETING_TOKEN` as the `access_token` query parameter on every request. Query strings can be captured by proxies, request logging, tracing, and error-reporting tools; upstream error paths echo Graph response text.
- `app/api/auth/route.ts:5-9`: plaintext environment password compared with `===`; `DASHBOARD_PASSWORD`, `CRON_SECRET`, `ANTHROPIC_API_KEY`, `AIRTABLE_*`, `TURSO_AUTH_TOKEN` are read from environment (appropriate) but there is no evidence of rotation, least-privilege separation, or secret scanning. `.env*` is gitignored in the upstream repo (good baseline).
- `lib/meta.ts:231-246` exports `pauseAd` and `setAdsetBudget` write helpers in the same module used by read paths. No current route exposes them, but any future unauthenticated route importing them would permit live mutations with the dashboard token.
- `app/api/insights/*` return raw provider error text (`msg`) to callers.

**Required fix:** use Authorization headers or SDK calls instead of `access_token` in URLs; rotate any token that was used in query strings; use a read-only-scoped Meta token for reporting and keep write credentials out of the dashboard runtime; redact errors and logs; add secret scanning and a documented rotation policy; ensure no write helper is reachable from unauthenticated or reporting-only routes.

## Unblock checklist

All items are **unchecked** and **unverified**. Complete each with code changes plus recorded evidence before deployment.

- [ ] **Server-side auth on every route and page.** Session-based auth enforced server-side for dashboard pages, `/api/dashboard/state`, `/api/plan`, `/api/refresh`, `/api/insights/summary`, `/api/insights/brief`, and `/api/auth` flow. Client `localStorage` flag is not trusted. Session cookies are `httpOnly`, `Secure`, `SameSite`, expire, and can be revoked. Login is rate-limited with constant-time password/hash verification and no configuration oracle.
- [ ] **Protect refresh, cron, and AI endpoints.** Refresh requires an authenticated session and CSRF protection; it does not attach the cron secret for callers. Cron requires a configured secret in all environments (fail closed), constant-time compare, method restriction, and rate limiting. AI endpoints require authentication, request schema validation, body-size caps, per-user/IP rate limits, and cost/usage caps; errors do not leak provider text.
- [ ] **Pagination fixes.** All Meta insights and ads listing calls follow `paging.next`/`after` to exhaustion with a capped page count that fails loudly/returns `PARTIAL` when exceeded. Multi-page fixtures cover rollups, timeseries, ad cumulative, ad daily, and ads list.
- [ ] **Missing-data semantics.** API and UI distinguish a real zero from `UNAVAILABLE` (error/missing/permission/no row). No `.catch(() => null/[])` feeding zero-valued displays or AI prompts. Account timezone and currency are fetched and used for all date boundaries and amount formatting; windows and attribution are consistent and documented; conversion with zero conversions shows `N/A`, not `$0`.
- [ ] **Conversion validation.** A configured conversion ID/action type is required for conversion metrics; `extractRegistrations` (or replacement) never silently falls back to `offsite_conversion.fb_pixel_lead`; responses include the matched action type; mismatch is surfaced; tests cover unset ID, absent custom action, Lead-only, both present, and zero conversions.
- [ ] **Secrets management.** Secrets live in env/secret storage only; no tokens in URLs, logs, errors, client bundles, or reports. Dashboard uses a read-only Meta token; write credentials are not deployed to it; rotation is documented and any previously URL-exposed token is rotated; secret scanning and `.env*` ignore rules are verified.
- [ ] **Reconcile against source.** Reported totals (spend, impressions, clicks, conversions) have been compared with Meta Ads Manager or a direct read-only Graph query for the same account, campaign scope, account timezone, date range, attribution window, and currency. Differences are zero or explained; conversion action matches the configured semantics. Reconciliation records are attached.
- [ ] **Scope and test baseline.** Campaign vs account scope is explicit in config, API, and UI; ads-list failures are not swallowed. The upstream repo currently has no automated tests, so regression tests exist for auth, cron/refresh, pagination, missing data, conversion fallback, and scope, and they pass in CI.

## Verification checklist

Every item below is **NOT YET VERIFIED**; do not mark complete without attaching command output, screenshots/harvested headers, or a reviewed test report with date, commit, and environment. Placeholders: `$DASHBOARD_URL` is a deployed test environment URL, `$SESSION_COOKIE` is an authenticated test session from a dedicated test account. Never paste real tokens into evidence.

- [ ] **Bypass test — unauthenticated dashboard access**
  - Command: `curl -i "$DASHBOARD_URL/"` and `curl -i "$DASHBOARD_URL/api/dashboard/state"`
  - Expected evidence: redirect to login or `401`/`403` JSON; no metric or plan data in the body. Record status line and a redacted body excerpt.
  - Evidence: `PENDING — not run`

- [ ] **Bypass test — every API route rejects anonymous requests**
  - Commands:
    - `curl -i "$DASHBOARD_URL/api/plan"`
    - `curl -i -X POST "$DASHBOARD_URL/api/refresh"`
    - `curl -i -X POST -H "Content-Type: application/json" -d '{}' "$DASHBOARD_URL/api/insights/summary"`
    - `curl -i -X POST -H "Content-Type: application/json" -d '{}' "$DASHBOARD_URL/api/insights/brief"`
    - `curl -i -X GET "$DASHBOARD_URL/api/cron/sync-meta"` (no bearer)
  - Expected evidence: `401`/`403` on all; no provider call, DB write, or AI text triggered (check server logs/counters for zero new rows/calls). Record each status code.
  - Evidence: `PENDING — not run`

- [ ] **Login and session controls**
  - Command: repeated wrong-password submissions to `/api/auth` and a correct login; inspect response headers (`Set-Cookie`) and decoded cookie attributes.
  - Expected evidence: throttling after a small number of attempts; identical responses for wrong password vs misconfigured server; no password oracle; success sets a session cookie with `HttpOnly`, `Secure`, `SameSite`; no `success: true` response alone that grants access without cookie. Record headers/redacted response and rate-limit behavior.
  - Evidence: `PENDING — not run`

- [ ] **Refresh and cron protection**
  - Commands: authenticated `POST /api/refresh` (with session + CSRF as implemented); anonymous `POST /api/refresh`; cron with wrong/missing/valid secret from a non-production environment.
  - Expected evidence: anonymous refresh rejected; authenticated refresh rate-limited and CSRF-protected; cron fails closed when secret is missing in every environment; wrong secret rejected uniformly; valid secret accepted only on allowed method. Record status codes and evidence that no secret was attached for anonymous requests (code reference plus logs).
  - Evidence: `PENDING — not run`

- [ ] **Pagination and truncation**
  - Command: run the test suite (for example `npm test` once tests exist) and/or a read-only script against a test account whose 30-day ad-daily result spans multiple pages.
  - Expected evidence: test output showing cursor traversal across synthetic pages; live/test run row count equals direct Graph API paged count; page-cap overflow returns an explicit error/`PARTIAL`, not silent totals. Attach test output and counts.
  - Evidence: `PENDING — not run`

- [ ] **Missing-data vs zero semantics**
  - Command: tests plus a staging run with one data source forced to fail (invalid Meta token or simulated API/DB/Airtable error) and a separate run with genuinely zero spend.
  - Expected evidence: failed source renders `UNAVAILABLE` in API/UI/AI prompt, never `0` or `"$0"`; real zero renders as zero; non-USD account renders its own currency; non-UTC account's day windows align with account timezone boundaries. Attach fixture test output and staging screenshots/JSON.
  - Evidence: `PENDING — not run`

- [ ] **Conversion semantics**
  - Command: unit tests/fixtures for `actions[]` cases: configured custom conversion present; configured ID missing so tag is `custom.undefined`; only `offsite_conversion.fb_pixel_lead` present; custom + Lead both present; zero conversions.
  - Expected evidence: custom-only is counted; Lead-only produces `UNAVAILABLE` for configured conversion plus separately labeled Lead (or is not counted); response exposes matched `action_type`; zero conversions shows `N/A` cost, not `$0`. Attach test names and output.
  - Evidence: `PENDING — not run`

- [ ] **Campaign scope**
  - Command: test with `META_CAMPAIGN_ID` set to a valid campaign and another with it blank/scope=`account`.
  - Expected evidence: blank is labeled account-level across API and UI; configured campaign filters every query consistently; ads list does not request `/undefined/ads`; ads-list errors surface. Attach responses for both modes.
  - Evidence: `PENDING — not run`

- [ ] **Secrets exposure scan**
  - Commands: `git grep -nE "access_token|ANTHROPIC_API_KEY|CRON_SECRET|DASHBOARD_PASSWORD|TURSO_AUTH_TOKEN|META_MARKETING_TOKEN" -- . ':!package-lock.json'` (review hits; adjust paths as needed), inspect committed history for `.env*`, and scan built client bundles for secret names/values.
  - Expected evidence: no secret values committed; Graph calls do not place tokens in URLs; client bundles contain no server secret names/values; logs/error responses redact tokens and provider internals. Attach grep summary and bundle scan output. Rotate any token previously placed in query strings and record rotation date.
  - Evidence: `PENDING — not run`

- [ ] **Reconcile against source data**
  - Command: read-only comparison for one complete week plus 30-day context: export spend, impressions, clicks, and conversions from the corrected dashboard/API and from Meta Ads Manager or a direct read-only Graph insights query for the same account, campaign scope, account timezone, date range, attribution setting, and currency.
  - Expected evidence: a signed/dated reconciliation table showing source query parameters, both values, and difference (expected zero or explained, e.g. known time-of-collection boundary). Conversion action type must match the configured target; any Lead fallback must appear separately. Attach the table and raw query parameters (redacted).
  - Evidence: `PENDING — not run`

- [ ] **Scope baseline build/tests**
  - Commands: `npm run lint`, `npm run build`, and project tests in the corrected dashboard repo (the reviewed revision has no test script; add one).
  - Expected evidence: all pass at the reviewed commit of the fixes; test list covers auth, cron/refresh, AI protection, pagination, scope, missing data, conversion semantics. Attach build/lint/test output with commit hash.
  - Evidence: `PENDING — not run`

## Sign-off

Deployment remains **BLOCKED** until:

1. Every unblock checklist item is implemented and linked to a commit.
2. Every verification item is checked with attached evidence (commands, outputs, test results, reconciliation table).
3. An independent reviewer (not the implementer) records the review date, commit hash, environment, and any accepted residual risks.

Until then, use the local read-only `meta-report` workflow for reporting and do not deploy the upstream dashboard.
