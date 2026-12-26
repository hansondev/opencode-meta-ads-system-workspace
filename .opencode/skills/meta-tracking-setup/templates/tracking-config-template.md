# Meta Tracking Configuration

**Status:** UNKNOWN (draft | ready | blocked)
**Date set up:** UNKNOWN
**Last verified:** UNKNOWN

This file documents non-secret tracking setup for campaign preflight and disaster
recovery. It must never contain access tokens, app secrets, passwords, cookies, or
credential file contents. Replace missing facts with `UNKNOWN`; do not invent IDs
or claim verification that was not observed.

## Account

- **Workspace account setting:** `META_ADS_ACCOUNT_ID` (resolve only with `node scripts/workspace-account.mjs read`; never read `.env` directly)
- **Ad account ID:** UNKNOWN (format `act_XXXXXXXXX`; must match the workspace setting)
- **Currency:** UNKNOWN (3-letter ISO code, for example `USD`)
- **Timezone:** UNKNOWN (IANA timezone, for example `America/New_York`)
- **Business Manager URL:** UNKNOWN
- **Account confirmed by:** UNKNOWN (user confirmation or read-only check + date)

## Pixel

- **Pixel ID:** UNKNOWN
- **Installed on:** UNKNOWN (domain / pages)
- **Install stack and location:** UNKNOWN (for example Next.js root layout head, Webflow head code, plain HTML head)
- **Verification status:** UNKNOWN (`verified` | `partially verified` | `not verified`)
- **Verification evidence:** UNKNOWN (page tested, tool used, what was observed, date)

## Credentials

- **Environment variable:** `META_ADS_ACCESS_TOKEN` (name only - never the value)
- **Storage:** UNKNOWN (OS user environment variable or platform secret store)
- **Presence confirmed:** UNKNOWN (`set` | `not set` | `UNKNOWN`)
- **Required scopes:** `ads_management`, `ads_read`, `pages_read_engagement`
- **Token value or credential contents:** NEVER stored in this file

## Standard Events

| Event name | Trigger action | Page / URL pattern | Parameters sent | Status |
|---|---|---|---|---|
| UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |

Event names come from Meta's standard event vocabulary (for example `Lead`,
`CompleteRegistration`, `Purchase`, `InitiateCheckout`).

## Custom Conversions

| Name | ID | Source event | Rule | Category | Status |
|---|---|---|---|---|---|
| none | - | - | - | - | not created |

Custom conversions are immutable; if the funnel rule changes, create a new custom
conversion and update this table. Use the ID as `promoted_object.custom_conversion_id`
in campaign strategy handoff.

## Conversion Semantics

- **Primary conversion event:** UNKNOWN
- **Optimization target:** UNKNOWN (standard event or custom conversion ID)
- **Value and currency semantics:** UNKNOWN (what a conversion is worth and which currency the value is in)
- **Attribution / counting note:** UNKNOWN (state the account attribution setting/window used for reporting, for example `7d_click`; browser pixel only unless separately changed)

## UTM Scheme

Append to every ad destination URL:

```text
utm_source=meta
utm_medium=paid
utm_campaign={{campaign.name}}
utm_content={{ad.name}}
utm_term={{adset.name}}
```

- **Required UTMs from strategy:** UNKNOWN (for example `[source, campaign, content]`)
- **Default landing URL:** UNKNOWN
- **Full UTM-tagged URL pattern:** UNKNOWN

## Verification

- **Status:** UNKNOWN (`verified` | `partially verified` | `not verified`)
- **Method:** UNKNOWN (Meta Pixel Helper, Events Manager Test Events, or confirmed read-only Meta check)
- **Tested page / URL:** UNKNOWN
- **Events observed:** UNKNOWN
- **Date verified:** UNKNOWN
- **Unresolved gaps:** UNKNOWN

## CAPI

- **CAPI: not configured (out of scope)**
- Browser-side pixel and events only. Server-side Conversions API is not implemented or verified in this workspace; do not claim server-side event coverage.

## Open Items

- UNKNOWN (list missing IDs, unverified events, pending page deploys, or other blockers before campaign preflight)

## Handoff to Campaign Preflight

These exact keys are parsed by `scripts/validate-campaign-preflight.mjs`. Replace every `UNKNOWN` with confirmed, observed values; do not invent IDs.

- `account.ad_account_id`: UNKNOWN
- `account.currency`: UNKNOWN
- `account.timezone`: UNKNOWN
- `account.page_id`: UNKNOWN
- `account.pixel_id`: UNKNOWN
- `account.landing_url`: UNKNOWN
- `custom_conversion_id`: UNKNOWN (use `none` when the campaign optimizes a standard event with no custom conversion)
- `attribution_window`: UNKNOWN (for example `7d_click` or the exact account attribution setting used for reporting)
- `tracking_readiness`: UNKNOWN (`ready` only when required fields are known and verification is recorded)
