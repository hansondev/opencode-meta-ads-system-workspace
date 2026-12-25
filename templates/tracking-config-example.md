# Meta Tracking Configuration

**Status:** ready
**Date set up:** 2026-12-24
**Last verified:** 2026-12-24

> Validator fixture only. This file documents example values used by `templates/campaign-preflight.example.json`. It is not evidence of a live Meta account setup. Never put tokens, passwords, or credential file contents here.

## Account

- **Ad account ID:** act_123456789
- **Currency:** USD
- **Timezone:** America/New_York
- **Business Manager URL:** UNKNOWN (fixture)
- **Account confirmed by:** fixture value for validator tests

## Pixel

- **Pixel ID:** 1234567890
- **Installed on:** example.com (fixture)
- **Install stack and location:** fixture
- **Verification status:** verified
- **Verification evidence:** fixture value for validator tests only

## Credentials

- **Environment variable:** `META_ADS_ACCESS_TOKEN` (name only - never the value)
- **Storage:** platform secret store (fixture documentation)
- **Presence confirmed:** UNKNOWN
- **Required scopes:** `ads_management`, `ads_read`, `pages_read_engagement`
- **Token value or credential contents:** NEVER stored in this file

## Standard Events

| Event name | Trigger action | Page / URL pattern | Parameters sent | Status |
|---|---|---|---|---|
| Lead | example form submit | https://example.com/thank-you | fixture | verified |

## Custom Conversions

| Name | ID | Source event | Rule | Category | Status |
|---|---|---|---|---|---|
| Example Registration | 123456789 | Lead | content_name equals "Example" | Lead | verified |

## Conversion Semantics

- **Primary conversion event:** Lead (fixture custom conversion)
- **Optimization target:** custom conversion 123456789
- **Value and currency semantics:** fixture value; USD
- **Attribution / counting note:** 7d_click (fixture)

## UTM Scheme

- **Required UTMs from strategy:** `[source, campaign, content]`
- **Default landing URL:** https://example.com/
- **Full UTM-tagged URL pattern:** https://example.com/?utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}

## Verification

- **Status:** verified
- **Method:** fixture value for validator tests only
- **Tested page / URL:** https://example.com/ (fixture)
- **Events observed:** PageView, Lead (fixture)
- **Date verified:** 2026-12-24
- **Unresolved gaps:** none (fixture)

## CAPI

- **CAPI: not configured (out of scope)**
- Browser-side pixel and events only. Server-side Conversions API is not implemented or verified in this workspace.

## Open Items

- None for this fixture. Real tracking configs must list every unresolved item.

## Handoff to Campaign Preflight

- `account.ad_account_id`: act_123456789
- `account.currency`: USD
- `account.timezone`: America/New_York
- `account.page_id`: 123456789
- `account.pixel_id`: 1234567890
- `account.landing_url`: https://example.com/
- `custom_conversion_id`: 123456789
- `attribution_window`: 7d_click
- `tracking_readiness`: ready
