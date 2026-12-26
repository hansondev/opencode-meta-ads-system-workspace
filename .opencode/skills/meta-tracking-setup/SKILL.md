---
name: meta-tracking-setup
description: Guide Meta ad tracking setup for an account and landing page - pixel installation, standard events, optional custom conversions, UTM scheme, verification, and a secret-free tracking config
---

# Meta Tracking Setup

Set up and document Meta ad measurement before campaigns run. This skill guides the user through account confirmation, pixel installation, standard events, optional custom conversions, UTM tagging, and verification, then writes a secret-free readiness record to `tracking/tracking-config.md`.

This skill is a guided setup and documentation workflow. It does not prove a pixel fired unless verification evidence was actually observed.

## Non-negotiable rules

- **No secrets in prompts, commands, logs, or files.** Never ask the user to paste an access token or app secret into chat, `$ARGUMENTS`, a shell command, a log file, `tracking/tracking-config.md`, or any workspace file. Reference the environment variable name only (for example `META_ADS_ACCESS_TOKEN`). Never print, echo, or log a token value, and never read `.env` directly or quote its contents. Only `node scripts/workspace-account.mjs read` may resolve the non-secret `META_ADS_ACCOUNT_ID` from `.env`.
- **Check before assuming tool capability.** Read-only discovery through connected Meta tools, the official Meta CLI, or an SDK is allowed only after confirming that interface is actually available and authenticated in this session. If it is unavailable, guide the user manually with the steps below. Never claim an API read or verification happened when it did not.
- **CAPI is not configured and is out of scope.** Do not configure, claim, or imply server-side Conversions API / Stape / Zapier CAPI coverage. The tracking config must state `CAPI: not configured (out of scope)`.
- **Evidence over assumptions.** Every verification row records what was observed, where, when, and by what method. If pixel helper or Events Manager evidence is missing, mark verification `not verified` or `UNKNOWN` - never fabricate a firing event.
- **Landing-page writes require permission.** Prepare the exact snippet and install location. Only edit landing-page source files when the user explicitly asks and the target site lives in an approved workspace; otherwise present the snippet for the user to install.
- **Unknown stays UNKNOWN.** Do not guess account IDs, pixel IDs, currency, timezone, or custom conversion IDs. Any missing required field stays `UNKNOWN` and blocks campaign preflight.
- **Current Meta behavior is unverified until checked.** Do not present old API quirks as current facts; if Meta's current Events Manager UI or API differs, follow what the user sees and record it.

## Readiness inputs to collect

Check these before writing the config:

1. Ad account ID (`act_...`), currency (ISO code), timezone, and Business Manager access.
2. Access credential availability: `META_ADS_ACCESS_TOKEN` set in the environment or platform secret store (report only `set` / `not set`), with scopes `ads_management`, `ads_read`, `pages_read_engagement` if the interface reports them. Never display the value.
3. Pixel ID and whether the base code is installed on the landing pages.
4. Standard event(s) and the exact action/page that triggers each one.
5. Optional custom conversion(s) and their IDs/rules.
6. Default landing URL and the UTM scheme appended to ad destination URLs.
7. Verification evidence (see Step 7).
8. Tracking readiness status for handoff to campaign preflight.

If the user runs a command/slash entry point, `$ARGUMENTS` may supply a starting point such as a landing URL, stack, or step name. If arguments contain anything that looks like a secret, stop and tell the user to keep it in an environment variable instead; do not repeat it.

## Step 1 - Confirm account and business setup

Resolve the workspace's single account first with `node scripts/workspace-account.mjs read`. If it is missing or invalid, stop and point to `templates/pre-setup-prompt.md`; if the user supplies a different account or existing tracking records another, stop and explain that a fresh clone is required for another account. Use the resolved `act_<digits>` ID as the default and compare it with read-only account metadata when a connected Meta interface is available.

Ask whether the user already has a Meta Business account, ad account, and Facebook Page.

- If yes: confirm the resolved ad account ID, then collect currency, timezone, required Facebook Page ID (preflight requires `account.page_id` in the tracking handoff), and default landing URL. Normalize a bare numeric ad account ID only through `workspace-account.mjs normalize` when the user confirms the number. Have the user confirm the account opens at `https://business.facebook.com/adsmanager/manage/campaigns?act=<NUMERIC_ID>` and is theirs. If it is not the configured account, stop rather than switching.
- If no: walk them through creating a Business account and ad account in Meta Business Suite, choosing currency and timezone. Warn that currency and timezone are hard to change later. A funding source is only charged for actual ad spend; campaigns are created paused. After creating an account, it must match the workspace's single-account setup or be confirmed in a fresh clone.

If a connected Meta interface is confirmed available, use a read-only call to verify the ad account, currency, and timezone, and record that check as evidence. Otherwise record what the user confirmed and mark unverified items `UNKNOWN`.

## Step 2 - Confirm credential handling (no tokens in chat)

The campaign workflow reads `META_ADS_ACCESS_TOKEN` from the local environment or platform secret storage (the workspace MCP config references `${env:META_ADS_ACCESS_TOKEN}`). The tracking skill never stores or prints the token.

Guide the user locally, without asking them to paste the raw token into chat:

1. In Meta Business Suite, open System Users for the business, create or select a system user (for example named for their automation tool), and assign the ad account and Page assets.
2. Generate a token with `ads_management`, `ads_read`, and `pages_read_engagement` scopes. Prefer a long-lived system-user token.
3. Store it in their OS environment or a secret manager as `META_ADS_ACCESS_TOKEN`. On Windows, set a user environment variable from their own terminal using a secure prompt so the value is not written into shell history, for example:

   ```powershell
   $secure = Read-Host -AsSecureString
   $token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
   [Environment]::SetEnvironmentVariable('META_ADS_ACCESS_TOKEN', $token, 'User')
   Remove-Variable token, $secure
   ```

   Restart the terminal/editor after setting it. Do not paste this command's value into chat.
4. Verify only the presence of the variable, never the value. If using an API check, ensure errors do not include the token or full request URL.

Record in the tracking config only the variable name, storage type, required scopes, and date confirmed. If credential verification is unavailable, mark it `UNKNOWN`.

## Step 3 - Get the Pixel ID

Ask for the Pixel ID from Events Manager (`https://business.facebook.com/events_manager`). If the user has no pixel, guide them to connect a data source → Web → Meta Pixel and name it for the brand. Confirm the pixel belongs to the business/account; if a connected read-only interface is confirmed available, verify the pixel read-only and record it.

## Step 4 - Install the base pixel snippet

Ask what the landing page is built with and adapt the install location. The base snippet goes in the `<head>` and fires `PageView`; replace `YOUR_PIXEL_ID` with the actual pixel ID (pixel IDs are public, not secrets):

```html
<!-- Meta Pixel Code -->
<script>
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', 'YOUR_PIXEL_ID');
fbq('track', 'PageView');
</script>
<noscript><img height="1" width="1" style="display:none"
src="https://www.facebook.com/tr?id=YOUR_PIXEL_ID&ev=PageView&noscript=1"
/></noscript>
<!-- End Meta Pixel Code -->
```

Install locations by stack (adapt to the project's actual structure, do not invent files):

- **Next.js (App Router):** render the snippet in the root layout `<head>` (for example `app/layout.tsx`) using the framework's script mechanism or inline script with `dangerouslySetInnerHTML`, and keep it on every page that should track.
- **Next.js (Pages Router):** add to `pages/_document.tsx` inside `<Head>`.
- **Plain HTML:** paste inside `<head>` of every page.
- **Webflow:** Project Settings → Custom Code → Head Code.
- **Framer:** Site Settings → Custom Code → End of `<head>`.
- **WordPress:** a headers/footers plugin's head section, or a child theme's `header.php` inside `<head>`.
- **Shopify:** Online Store → Themes → Edit Code → `theme.liquid` inside `<head>`.
- **Other:** provide the snippet and confirm the head location with the user.

Only change landing-page files when the user explicitly approves editing that site's files. Other platforms receive copy-paste instructions. Tell the user to publish/deploy the change before expecting it to fire. The pixel does not reliably fire on `localhost`; use a public staging or production URL for verification.

## Step 5 - Configure standard event(s)

Ask: "What action on your landing page should count as a conversion?" Choose from Meta's standard event vocabulary; if the desired action does not match exactly, pick the closest standard event and narrow it with a Custom Conversion (Step 6). Common choices:

- **Lead** - newsletter, free guide, contact form, lead-magnet opt-in.
- **CompleteRegistration** - webinar registration, free account signup.
- **InitiateCheckout** - reached checkout without completing.
- **Purchase** - completed payment.
- **Subscribe** - paid or recurring subscription started.
- Other standard events (AddToCart, ViewContent, Schedule, SubmitApplication, Contact) as appropriate.

Fire on the thank-you page on load, or in the submit handler after a confirmed success. For dynamic/SPA sites, fire once per conversion and avoid duplicate fires on re-render/back-navigation.

Example shape (substitute the real event name and parameters):

```html
<script>
  fbq('track', 'Lead', {
    content_name: 'YOUR_LEAD_MAGNET_NAME',
    content_category: 'lead-magnet',
    value: 0.00,
    currency: 'USD'
  });
</script>
```

Rules:

- Keep `content_name` consistent because custom conversions filter on it.
- For `Purchase`, use the actual order value and the account currency; do not send fake values.
- Only include parameters that are accurate for that conversion. Do not invent missing values.
- Record every standard event configured, the trigger action, page/URL, parameters, and status in the tracking config.

## Step 6 - Optional Custom Conversion

Ask whether the user needs a custom conversion. Explain: a Custom Conversion narrows a standard event by URL pattern or parameter (for example `content_name equals "Webinar Registration"` or URL contains `/thank-you/webinar`), so campaigns can optimize toward one specific funnel step.

If yes, guide in Events Manager (`https://business.facebook.com/events_manager` → Custom Conversions → Create):

1. Select the pixel as the source.
2. Select the standard event this conversion is built on.
3. Add a rule using URL contains / `content_name` equals / value condition as appropriate.
4. Give a descriptive name (for example `Webinar Registration - Cold`).
5. Choose the closest category.
6. Save and copy the Custom Conversion ID.

If a confirmed read-only Meta interface supports reading custom conversions, verify the ID/name/rule read-only and record the evidence; if it is not available or fails, record what the user supplied and mark verification `not verified`. Never create or edit a custom conversion without explicit approval.

Important: Custom Conversions are immutable. If the funnel URL or event changes, create a NEW custom conversion and update the tracking config; do not promise an edit is possible. Record the ID as the value used in campaign `promoted_object.custom_conversion_id`.

If the user does not need one, record `Custom conversions: none (standard event optimization)`.

## Step 7 - Configure UTMs and default landing URL

Use the canonical Meta dynamic-parameter scheme on every ad destination URL:

```text
utm_source=meta
utm_medium=paid
utm_campaign={{campaign.name}}
utm_content={{ad.name}}
utm_term={{adset.name}}
```

Meta substitutes the `{{...}}` parameters at click time. The destination URL must preserve existing query parameters and include the UTMs; keep the scheme consistent with the `required_utms` declared in the strategy handoff (for example `[source, campaign, content]`).

Ask for the default landing URL (the destination new campaigns should use). Record the base URL and the full UTM-tagged URL pattern. Verify that the final URL is public and reachable where possible. If the user wants different values, record the approved scheme rather than silently substituting.

## Step 8 - Verify the pixel and events

Guide verification using only public pages (do not submit real payments or enter sensitive data unnecessarily):

1. Install the Meta Pixel Helper browser extension and open the public landing page in a clean/incognito window with ad blockers disabled for the test.
2. Confirm the pixel is detected with the expected Pixel ID and a green `PageView`.
3. Complete a test conversion action on the public page (for example submit a test lead form) and confirm the expected standard event appears with its parameters.
4. Check Events Manager → Test Events / event diagnostics if the user has access; confirm receipt and event details.
5. If a confirmed read-only Meta interface is available, read pixel/event status and record what it actually returned.

If something does not fire, troubleshooting order: confirm the snippet is in `<head>` and published; disable ad blockers; test incognito; use a public URL rather than localhost; check for duplicate/blocked scripts; confirm event fires once. Do not claim a fix worked until re-tested.

Verification status values recorded in the tracking config: `verified`, `partially verified` (with exact gap), `not verified`, or `UNKNOWN`. Always include what was tested, which events were observed, the page/URL, and the date/time.

## Step 9 - Write `tracking/tracking-config.md`

After collecting evidence, write `tracking/tracking-config.md` from the template at `.opencode/skills/meta-tracking-setup/templates/tracking-config-template.md` (relative to this skill's directory). Create the `tracking/` directory if missing. If the file already exists and records a different account ID, stop instead of overwriting; preserve existing confirmed tracking data unless the user reviews and approves a change. Required content:

- Setup status (`ready` only when all preflight-required fields are known and pixel/event verification is recorded; otherwise `draft` or `blocked`).
- Account: ad account ID, currency, timezone, Business Manager URL (no secrets).
- Pixel: pixel ID, installed pages/domain, install stack/location, verification status.
- Credentials: env var name only, required scopes, whether presence was confirmed; never the token value or raw credential file content.
- Standard events: event names, triggers, URL/page, parameters, status.
- Custom conversions: name, ID, source event, rule, category, status.
- Conversion semantics: primary conversion, optimization target ID, value/currency semantics.
- UTM scheme and default landing URL.
- Verification: status, method, page tested, events observed, date, unresolved gaps.
- `CAPI: not configured (out of scope)` - always present; note that server-side CAPI is a separate project and not implemented here.
- Exact Handoff keys parsed by preflight: `account.ad_account_id`, `account.currency`, `account.timezone`, `account.page_id` (required numeric ID), `account.pixel_id`, `account.landing_url`, `custom_conversion_id` (digits or `none`), `attribution_window`, `tracking_readiness` (`ready` only when Status is ready and verification is `verified`).
- Open items / unknowns that must be resolved before campaign preflight.

Never write tokens, passwords, cookies, app secrets, or credential file contents into the config, template output, logs, or summary replies. Run a final grep/read of the written file to confirm no secret-looking values were included and that `CAPI: not configured (out of scope)` is present.

## Step 10 - Hand off and state gaps

Report:

- Path written: `tracking/tracking-config.md`.
- Readiness: `ready`, `draft`, or `blocked`, with the exact missing fields.
- Handoff fields for campaign preflight: `account` (ad account ID, currency, timezone), `Page`, `pixel`, landing `URL` and UTM scheme, custom conversion ID if any, and verification status.
- Reminder that campaigns must still pass strategy validation and campaign preflight, and that creation is paused until explicitly approved and activation requires separate explicit approval.
- Reminder that CAPI remains not configured and out of scope.

If any required field is missing or verification is unconfirmed, say so plainly and leave the config `draft`/`blocked` rather than marking tracking ready.
