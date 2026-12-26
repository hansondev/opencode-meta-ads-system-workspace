# Rebuild Field Reference for the Meta Launcher (OpenCode Workspace)

Adapted for this workspace from `skills/meta-ad-launcher/references/rebuild-fields.md` in `mrpaidsocial/hermes-ad-agent` (commit `9a705d7ffa5827269d75e23b3f136309fbb3f321`, MIT; see `docs/META-AD-LAUNCHER-ADAPTATION.md`). It tells the mirror/destination step which fields make up a campaign, ad set, ad, and creative (including Advantage+ creative enhancements opted in or out), how to read them with the interfaces this workspace allows, how to turn a reference into a clean write, and how to prove the copy is exact afterwards.

The upstream reference was verified on 3 September 2026 against the Meta Ads MCP tool schemas, the compiled `meta-ads` 1.1.0 CLI, and Marketing API v25/v26 docs. Server and CLI versions change: always trust your live tool list, `--help`, and the API's own response over this document. Anything that cannot be confirmed is marked UNVERIFIED or reported as a gap.

**Workspace compatibility notes:**

- There is no direct Graph API tier in this workspace. Do not run `curl` against `graph.facebook.com`, do not read `.env` for an access token, and do not add a direct HTTP token path. Use only the connected `meta-ads` MCP read tools or the installed official `meta ads` CLI.
- There is no upstream account-snapshot store here. When a live reference read is needed, keep the raw JSON in the gitignored run folder `ad-runs/<run>/reference/` (never in git, never pasted into chat). An account audit report under `reports/meta-account-audit/` is a dated hint only and is not a rebuild store.
- Every reference value you intend to write must be shown in the preview and represented in the approved strategy/tracking/preflight before any write. If a value is not in the approved plan, stop and update the plan first.

---

## 1. Read tiers available here

An exact mirror needs raw API objects, not a summary. Two read tiers are available in this workspace, in descending fidelity:

| Tier | How | Fidelity | Needs |
|---|---|---|---|
| **B: Meta Ads CLI `get --fields`** | `meta ads <resource> get <ID> --fields <list> --output json` where `<resource>` is `campaign`, `adset`, or `ad`; creatives via `meta ads creative get <ID> --output json` | Complete for campaigns, ad sets, and ads (`--fields` passes Graph field names through). Creative: whether `get` returns `degrees_of_freedom_spec` and `asset_feed_spec` is UNVERIFIED on 1.1.0; fall back to the MCP creative read or treat those fields as gaps | Meta Ads CLI installed and authenticated |
| **C: Meta Ads MCP** | `ads_get_ad_entities` with `fields` at `campaign` / `adset` / `ad` level; `ads_get_creatives` with `creative_ids` | Partial. Strong on targeting and delivery settings, blind to attribution, frequency caps, bid constraints, and every creative spec (see section 4). Values come back display-formatted and need normalization (section 5) | Connected `meta-ads` MCP |

**Practical rule.** If the CLI is installed and authenticated to the same account, use Tier B for the reference read. If only the MCP is connected, mirror what it exposes, list the rest as gaps in the plan, and mark them `unverifiable on this tier` in the verify report. Never guess a missing field. If neither can read a required field, ask the user for the value or choose the new-structure path.

Tier B command shape:

```bash
meta ads campaign get <ID> --fields <list> --output json
meta ads adset get <ID> --fields <list> --output json
meta ads ad get <ID> --fields <list> --output json
meta ads creative get <ID> --output json
```

Never print credentials or config files. `meta auth status` only tells you whether the CLI is authenticated. Talk only to the same account confirmed in the preflight (`meta ads adaccount current` or `meta ads adaccount list --output json`); pass `--ad-account-id <act_ID>` where needed.

---

## 2. Reference storage in this workspace

Do not create or write upstream account snapshot directories. Keep reference data only in the run folder:

```text
ad-runs/<YYYY-MM-DD>-<slug>/
  ledger.json
  copy-pool.txt
  reference/
    campaign.json
    adset.json
    ad.json
    creative.json
  targeting.json
  promoted.json
  dof.json
  feed.json
```

The workspace `ad-runs/` tree is gitignored and holds IDs, targeting, and copy; it must never be committed or pasted into chat in full. Summaries in chat should use IDs and labels, not raw account data.

---

## 3. Fields to capture, by entity

Request these on Tier B. On Tier C, request the subset the MCP supports (section 4) and record the rest as gaps.

### Campaign

`id, name, status, effective_status, objective, buying_type, bid_strategy, daily_budget, lifetime_budget, spend_cap, budget_remaining, special_ad_categories, special_ad_category_country, promoted_object, is_skadnetwork_attribution, smart_promotion_type, pacing_type, budget_schedule_specs, is_budget_schedule_enabled, start_time, stop_time, source_campaign_id, adlabels, created_time, updated_time`

Budget mode is inferred: a campaign with `daily_budget` or `lifetime_budget` set is CBO; otherwise the ad sets carry budgets (ABO).

### Ad set

`id, name, campaign_id, status, effective_status, targeting, promoted_object, optimization_goal, optimization_sub_event, billing_event, bid_strategy, bid_amount, bid_constraints, attribution_spec, frequency_control_specs, pacing_type, adset_schedule, destination_type, is_dynamic_creative, dsa_beneficiary, dsa_payor, multi_optimization_goal_weight, targeting_optimization_types, daily_budget, lifetime_budget, budget_remaining, daily_min_spend_target, daily_spend_cap, start_time, end_time, learning_stage_info, source_adset_id, budget_schedule_specs, adlabels, created_time, updated_time`

**The targeting object.** These keys are writable and must be carried verbatim when present:

- Location: `geo_locations` (`countries`, `regions`, `cities`, `zips`, `places`, `custom_locations`, `location_types`), `excluded_geo_locations`
- Demographics: `age_min`, `age_max`, `age_range`, `genders`, `locales`, `relationship_statuses`, `education_statuses`, `education_schools`, `education_majors`, `college_years`, `work_employers`, `work_positions`, `life_events`, `industries`, `income`, `family_statuses`
- Audiences: `custom_audiences`, `excluded_custom_audiences`, `connections`, `excluded_connections`, `friends_of_connections`
- Detailed targeting: `flexible_spec` (each entry may hold `interests`, `behaviors`, and demographic keys), `exclusions`, `interests`, `behaviors`, `user_adclusters`
- Placements: `publisher_platforms`, `facebook_positions`, `instagram_positions`, `messenger_positions`, `audience_network_positions`, `threads_positions`, `device_platforms`
- Devices: `user_os`, `user_device`, `excluded_user_device`, `wireless_carrier`, `app_install_state`
- Automation and safety: `targeting_automation` (`advantage_audience`: 1 or 0, plus `individual_setting`), `brand_safety_content_filter_levels`, `excluded_publisher_categories`

Absence of every placement key means Advantage+ placements (all placements). Absence of `targeting_automation` on a new ad set means Advantage+ audience is on by default (the MCP and CLI both apply that default); to hard-cap age, gender, or geo, set `targeting_automation.advantage_audience` to 0 explicitly. When the reference carries `targeting_automation`, write it exactly as read so the new ad set lands on the same setting.

**Read-only echoes inside targeting** (present on read, must be stripped before any write): `effective_publisher_platforms`, `effective_facebook_positions`, `effective_instagram_positions`, `effective_messenger_positions`, `effective_audience_network_positions`, `effective_threads_positions`, `effective_device_platforms`, `effective_brand_safety_content_filter_levels`, `targeting_relaxation_types`, `targeting_optimization`, `dt_consolidation_state`, `page_types` (deprecated), and `location_types` inside `geo_locations` when the API added it.

The `effective_*` arrays are still valuable: they tell you exactly where the reference ad set actually delivers, which is what "all placements" resolved to. Use them in the plan's placements summary; do not write them back.

### Ad

`id, name, adset_id, campaign_id, status, effective_status, creative, tracking_specs, conversion_domain, adlabels, bid_amount, source_ad_id, ad_schedule_start_time, ad_schedule_end_time, display_sequence, engagement_audience, preview_shareable_link, created_time, updated_time`

`creative` returns `{ "id": "<CREATIVE_ID>" }`; read the creative separately by that id.

### Creative

`id, name, status, object_type, object_story_spec, asset_feed_spec, degrees_of_freedom_spec, url_tags, contextual_multi_ads, instagram_user_id, effective_object_story_id, effective_instagram_media_id, object_story_id, call_to_action_type, image_hash, image_url, video_id, thumbnail_url, product_set_id, template_url, platform_customizations, portrait_customizations, use_page_actor_override, authorization_category, body, title, link_url, link_og_id, image_crops, applink_treatment`

Three sub-objects carry the rebuild:

- `object_story_spec`: `page_id`, `instagram_user_id`, and exactly one of `link_data` (link, message, name, description, caption, call_to_action, image_hash, child_attachments for carousels, multi_share_optimized, multi_share_end_card), `video_data` (video_id, image_hash or image_url thumbnail, title, message, link_description, call_to_action), `photo_data`, or `template_data` (catalog).
- `asset_feed_spec`: the multi-variant creative (`bodies`, `titles`, `descriptions`, `link_urls`, `call_to_action_types`, `images`, `videos`, `ad_formats`, `optimization_type`, `asset_customization_rules` for placement customization). Present on dynamic creative and flexible ads; absent on single-variant creatives.
- `degrees_of_freedom_spec`: `{ "creative_features_spec": { "<feature>": { "enroll_status": "OPT_IN" | "OPT_OUT", "customizations": { ... } } } }`. This is where Advantage+ creative enhancements live. Feature keys documented on the v26.0 Ad Creative Features Spec reference: `adapt_to_placement` (customizations `aspect_ratio_config`, `image_crop_style`), `add_text_overlay`, `ads_with_benefits`, `biz_ai`, `creative_stickers`, `customize_product_recommendation`, `description_automation`, `fb_feed_tag`, `fb_reels_tag`, `fb_story_tag`, `generate_cta`, `hide_price`, `ig_feed_tag`, `ig_reels_tag`, `ig_stream_tag`, `image_animation`, `image_background_gen`, `image_templates`, `image_touchups`, `inline_comment`, `local_store_extension`, `media_order`, `media_type_automation`, `multi_photo_to_video`, `music_generation`, `pac_relaxation`, `product_extensions`, `profile_card`, `profile_extension`, `replace_media_text`, `reveal_details_over_time`, `show_destination_blurbs`, `show_summary`, `site_extensions`, `standard_enhancements`, `standard_enhancements_catalog`, `text_extraction_for_headline`, `text_extraction_for_tap_target`, `text_optimizations`, `text_overlay_translation`, `text_translation`, `translate_voiceover`, `video_highlights`, `video_to_image`, `wa_mm_image_filtering`, `wa_mm_text_truncation_length`. Meta adds features over time; carry whatever keys the read returns and treat a missing key as "platform default", not as opted out.

---

## 4. Capability matrix (workspace adaptation)

Read = can the route return the field as stored. Write = can the route set it on create. Graph API is omitted entirely: no direct Graph read or write exists in this workspace.

| Field or object | MCP read | CLI read | MCP write | CLI write |
|---|---|---|---|---|
| Campaign objective, buying_type, bid_strategy, budgets, spend_cap, pacing, smart_promotion_type, special_ad_category_country | yes | yes (`--fields`) | yes | yes (`--objective`, `--bid-strategy`, `--daily-budget`, `--lifetime-budget`, `--pacing-type`) |
| Campaign `special_ad_categories` | no (only the country list) | yes | yes | yes (`--special-ad-categories`) |
| Campaign copy-from (`source_campaign_id`) | n/a | n/a | yes (`source_campaign_id`) | UNVERIFIED |
| Ad set `targeting` (full object) | yes (normalize, section 5) | yes | yes (`targeting` raw JSON) | yes (`--targeting '<json>'` or `--targeting @file.json`) |
| Ad set `promoted_object` | yes | yes | yes | yes (`--promoted-object` JSON or `@file`, or `--pixel-id` + `--custom-event-type`) |
| Ad set optimization_goal, billing_event, destination_type, bid_strategy, bid_amount, budgets, pacing, start/end | yes (bid_strategy as a display label) | yes | yes | yes |
| Ad set `attribution_spec` | no (windows only via `learning_stage_info.attribution_windows`) | yes | yes | yes (`--attribution-spec`) |
| Ad set `frequency_control_specs`, `bid_constraints`, `adset_schedule`, `is_dynamic_creative`, `dsa_beneficiary`, `dsa_payor` | no | yes | yes | dsa yes (`--dsa-beneficiary`, `--dsa-payor`); the others UNVERIFIED on 1.1.0 |
| Ad set placement controls | via `targeting` | via `targeting` | yes (`targeting` keys, or `placement` / `placement_soft_opt_out`) | via `--targeting` JSON |
| Ad set copy-from (`source_adset_id`) | n/a | n/a | yes (`source_adset_id`) | UNVERIFIED |
| Ad `creative_id` link | yes (`creative_id`) | yes (`creative`) | yes (`creative` with `creative_id`) | yes (`--creative-id`) |
| Ad `tracking_specs`, `conversion_domain`, `adlabels` | conversion_domain yes; others no | yes | yes | yes (`--tracking-specs`, `--conversion-domain`) |
| Ad copy-from (`source_ad_id`) | n/a | n/a | yes (`source_ad_id`, draft mode) | UNVERIFIED |
| Creative `object_story_spec` | no (flattened: body, title, link_url, image_hash, video_id, call_to_action_type, child_attachments) | UNVERIFIED (`creative get`) | yes (`ads_create_creative` fields, or inline `object_story_spec` on `ads_create_ad`) | yes (`--object-story-spec` JSON or `@file`) |
| Creative `asset_feed_spec` (multi-variant text and media) | no | UNVERIFIED | no (scalar `message` / `headline` / `description` only; the one flexible 5 / 5 / 3 creative this workspace requires is built on the CLI) | yes (`--asset-feed-spec` JSON or `@file`; shortcuts `--bodies`, `--titles`, `--descriptions`, `--images`, `--videos`, `--call-to-actions`) |
| Creative `degrees_of_freedom_spec` (enhancements on or off) | no | UNVERIFIED | yes (`degrees_of_freedom_spec` as a JSON string; shortcuts `advantage_plus_creative`, `advantage_plus_creative_features`) | yes (`--degrees-of-freedom-spec` JSON or `@dof.json`) |
| Creative `url_tags`, `contextual_multi_ads`, `authorization_category`, `applink_treatment` | no | UNVERIFIED | no parameter exposed (UNVERIFIED whether inline `creative` JSON on `ads_create_ad` passes them through) | yes (`--url-tags`, `--contextual-multi-ads`, `--authorization-category`, `--applink-treatment`) |
| Creative `instagram_user_id` | effective media id only | UNVERIFIED | yes (`instagram_user_id`) | yes (`--instagram-actor-id`) |
| Creative media upload (image or video file) | n/a | n/a | `ads_creative_upload_image` / `ads_creative_upload_video` take public URLs only, never a local path; a "new and being gradually rolled out" reply means unavailable for the account, not bad credentials | yes (`--image ./file` / `--video ./file` upload a local file inside `creative create`) |

Bottom line: **full-fidelity capture needs Tier B (the CLI)**; **full-fidelity rebuild needs the CLI for the creative**, because it covers every creative-level field natively (including `asset_feed_spec` and local media upload). On an MCP-only setup the launcher stops before the creative and lets the user choose (install/configure the CLI route, or explicitly accept a single-variant creative); it never splits the pool across several ads and never writes through the Graph API. Any field neither route can write is listed as a gap in the plan and a delta in the verify report, not silently ignored.

---

## 5. Normalizing MCP reads

The MCP returns display-formatted values in places. Before a Tier C read is used as a reference, apply these transformations and note them in the plan:

- **Index-keyed arrays.** Lists inside `targeting` and `promoted_object` can arrive as objects with string indexes, for example `{"0": "US", "1": "CA"}`. Convert them back to arrays (`["US", "CA"]`) before storing or writing.
- **Currency strings.** `daily_budget`, `lifetime_budget`, `spend_cap`, `bid_amount` arrive like `"$50.00 USD"`. Keep both the display string and the integer minor-unit value (`5000`); every write takes minor units.
- **Bid strategy labels.** `bid_strategy` arrives as a label. Map: `Highest volume` or `Lowest cost` to `LOWEST_COST_WITHOUT_CAP`; `Cost per result goal` or `Cost cap` to `COST_CAP`; `Bid cap` to `LOWEST_COST_WITH_BID_CAP`; `ROAS goal` or `Minimum ROAS` to `LOWEST_COST_WITH_MIN_ROAS`. If a label is not in this list, keep the label and mark the enum UNVERIFIED rather than guessing.
- **Attribution.** The MCP does not return `attribution_spec`. `learning_stage_info.attribution_windows` (for example `["7d_click", "1d_view"]`) reveals the windows in use; record it as an observation and, on rebuild, express it as `attribution_spec` (`[{"event_type":"CLICK_THROUGH","window_days":7},{"event_type":"VIEW_THROUGH","window_days":1}]`) only after the user confirms and the value is in the approved plan.
- **Times.** ISO strings with offsets; keep as returned.

Tier B returns the raw API shapes and needs none of this. Any snapshot line already normalized still carries Tier C gaps if it came from the MCP; re-check the gaps before writing.

---

## 6. Cloning rules (mirror mode)

When rebuilding from a captured reference, start from the raw object and apply, in order:

1. **Strip identity and state**: `id`, `account_id`, `created_time`, `updated_time`, `status`, `effective_status`, `budget_remaining`, `learning_stage_info`, `preview_shareable_link`, `effective_object_story_id`, `effective_instagram_media_id`, `_captured_via`, `_captured_at`.
2. **Strip read-only echoes** listed in section 3 (all `effective_*` keys, `targeting_relaxation_types`, `targeting_optimization`, `dt_consolidation_state`, `page_types`, `multi_optimization_goal_weight`, `targeting_optimization_types`, `is_budget_schedule_enabled`, `campaign_group_active_time`).
3. **Re-parent**: set the new `campaign_id` (ad set) or `adset_id` (ad); never reuse the source parent unless the user chose "existing structure".
4. **Record provenance** where the backend accepts it: set `source_campaign_id`, `source_adset_id`, or `source_ad_id` to the reference id so Meta's own lineage shows the copy. If the backend has no flag for it (UNVERIFIED on 1.1.0), report it as a known delta rather than failing.
5. **Rename** using the approved strategy naming convention and the user's approved name.
6. **Budgets and schedule**: carry the budget mode (CBO or ABO) exactly; set amounts from the approved strategy/brief and the budget cap; drop `start_time` and `end_time` unless the user asked for and approved a schedule.
7. **Status**: always `PAUSED` on every entity.
8. **Creative**: reuse `object_story_spec` shape with the new media (`image_hash` or `video_id`) and the approved copy; carry `degrees_of_freedom_spec` verbatim (the enhancement enrollment is the point of mirroring), carry `url_tags`, `contextual_multi_ads`, `instagram_user_id`, and `call_to_action` unless the brief changes them; carry `asset_feed_spec` structure with the approved copy pool inside it (CLI only; `ads_create_creative` cannot write it, and the one-flexible-creative-per-asset rule applies whether or not the reference was multi-variant).
9. **Special ad categories** carry over exactly; they change what targeting is legal.
10. **Fastest exact copy on the MCP**: `ads_create_campaign` with `source_campaign_id`, then `ads_create_ad_set` with `source_adset_id` plus the new name and parent (and the full `targeting` JSON as a belt-and-braces override), then `ads_create_creative` with the mirrored `degrees_of_freedom_spec` (only when the user accepted single-variant or the live schema supports the full pool), then `ads_create_ad` with `creative_id` and the mirrored `tracking_specs` and `conversion_domain`.

The output of steps 1 to 9 is the **cleaned reference**: one JSON object per entity that contains only writable fields, the new name, the new parent, the provenance field when supported, the user-approved budget, and `PAUSED`. Keep it in the run folder (`ad-runs/<run>/`, never in git, never in chat): the write step sends it, and the verify step diffs against it.

What the cleaned reference must still show the user before any create (the plan summary): objective and buying type, special ad categories, budget mode and the amount versus the cap, optimization goal and billing event, bid strategy (and bid amount or constraints if present), attribution windows, targeting summary (geo, ages, genders, audiences included and excluded, detailed targeting, `targeting_automation`), placements (explicit keys, or "Advantage+ placements" when absent, with the reference's `effective_*` arrays as the observed resolution), destination type and promoted object, tracking specs and conversion domain, and the enhancement enrollment per feature (`OPT_IN` / `OPT_OUT` list, or "platform defaults" when the reference has no `degrees_of_freedom_spec`).

Three things the mirror never copies, whatever the reference says: the status (always `PAUSED`), the budget amount (mode yes, amount from the approved plan and cap), and any activation (separate conversation).

---

## 7. Verify after create

A mirror is only exact if you check it. After creating, read the new entity back with the same tier used for the reference (Tier B preferred) and compare field by field against the cleaned reference spec:

- Campaign: `objective`, `buying_type`, `bid_strategy`, `special_ad_categories`, `special_ad_category_country`, `spend_cap`, `pacing_type`, `smart_promotion_type`, and budget mode.
- Ad set: `targeting` (deep compare after stripping read-only echoes and, on a Tier C read-back, after section 5 normalization), `promoted_object`, `optimization_goal`, `billing_event`, `bid_strategy`, `bid_amount`, `attribution_spec`, `frequency_control_specs`, `destination_type`, `pacing_type`, `is_dynamic_creative`, budget mode.
- Ad: `creative.id` set, `tracking_specs`, `conversion_domain`.
- Creative: `degrees_of_freedom_spec.creative_features_spec` per feature (`enroll_status` must match), `url_tags`, `instagram_user_id`, `call_to_action_type`, media ids, and the flexible copy assertion (5 bodies, 5 titles, 3 descriptions).

Report every delta to the user with the field name, expected value, and actual value, and never silently accept a difference. Expected, harmless deltas: new ids, `PAUSED` status, the new name, new parent ids, new media hashes, `source_*` provenance (when set), and any `effective_*` echoes the platform recomputes.

Rules for the comparison itself:

- Deep-compare `targeting` after stripping the read-only echoes from the read-back and after applying section 5 normalization if the read-back came from the MCP. Array order inside `flexible_spec`, `custom_audiences`, and placement lists is not a delta; a missing or extra element is.
- A key present in the cleaned reference but absent in the read-back is a delta (report `actual: absent`). A key absent from the reference but present in the read-back is a delta unless it is on the harmless list or is a platform default the reference never carried (say which).
- When the read-back tier cannot see a field (Tier C cannot read `attribution_spec` or any creative spec), report that field as `unverifiable on this tier`, not as matched.
- A verify read that fails is not a pass. Say the read failed, keep the created IDs in the report, and mark the mirror unverified.
- If a delta is a real mismatch, show it and propose the exact update or delete-and-recreate; wait for the user's confirmation. Do not re-create on your own.

---

## 8. Known limits and open items

- **MCP-only setups cannot read creative enhancement enrollment or ad set attribution / frequency settings.** The plan must list these as gaps and recommend the CLI route.
- **Whether `meta ads creative get` returns `degrees_of_freedom_spec` and `asset_feed_spec` is UNVERIFIED** on 1.1.0; the live MCP creative read or `--help`/live schema decides.
- **CLI flags for `frequency_control_specs`, `bid_constraints`, `adset_schedule`, `is_dynamic_creative`, and the `source_*` copy-from fields are UNVERIFIED** on 1.1.0 (`meta ads adset create --help` is authoritative). When a native flag is missing on the backend in use, check whether the other backend's live schema takes the field; if neither does, the field cannot be set on this setup: say so in the plan and list it as a delta in the verify report.
- **No direct Graph API writes or reads are supported by this workspace.** Every read uses the MCP or CLI; every write goes through the MCP or CLI. If neither backend can write a field, stop and say so.
- **Never treat a missing key as a setting.** Absent placement keys mean Advantage+ placements; an absent `degrees_of_freedom_spec` means platform defaults; carry these as observed defaults, not as opt-outs.
