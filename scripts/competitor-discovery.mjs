#!/usr/bin/env node

/**
 * OpenCode Meta competitor discovery compiler.
 *
 * Uses evidence collected by the agent from the `meta-ads-library` MCP server
 * (list_advertisers, search_ads, get_ad, view_ad_creative, backend_status).
 * This script makes no network calls and requires no provider token. It reads
 * an MCP evidence JSON file, normalizes ads, aggregates advertisers, scores
 * research signals, and writes evidence files under research/competitors/.
 */

import { promises as fs, existsSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MCP_SERVER = "meta-ads-library";
export const MCP_PROVIDER = "meta-ads-library MCP";
export const MCP_TOOLS = Object.freeze([
  "backend_status",
  "list_advertisers",
  "search_ads",
  "get_ad",
  "view_ad_creative",
  "ad_library_url",
]);
export const MAX_ADS_PER_SEARCH = 200;
export const DEFAULT_MAX_PER_KEYWORD = 200;
export const DEFAULT_COUNTRIES = Object.freeze(["US"]);

export const OUTPUT_FILES = Object.freeze({
  raw_ads: "raw-ads.json",
  competitors: "competitors.json",
  report: "report.md",
  top_10_handoff: "top-10-handoff.json",
  run_manifest: "run-manifest.json",
});

export const DEFAULT_LIMITATIONS = Object.freeze([
  "Ad longevity and ad volume are research signals, not proof of profitability, revenue, or conversion performance.",
  "Meta Ad Library exposes public advertiser Page IDs, not the underlying Meta ad account ID; ad_account_id is recorded only when an MCP response actually returns it.",
  "search_ads returns at most 200 ads per call and may report has_more or total_available. Returned counts are observed evidence, not guaranteed complete totals.",
  "Copy, headlines, destination links, images, and visual observations are captured only when search_ads, get_ad, or view_ad_creative returned them. Missing fields are unknown, not evidence of absence.",
  "Spend and reach are published only for EU and political or issue ads; null elsewhere is expected and is not a failed lookup.",
  "Results may include duplicate, stale, or off-niche advertisers; validate relevance and maintain deny lists before use.",
]);

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(SCRIPT_DIR, "..");
const COMPETITORS_ROOT = path.join("research", "competitors");

export class CliError extends Error {
  constructor(message, exitCode = 2) {
    super(message);
    this.name = "CliError";
    this.exitCode = exitCode;
  }
}

export function sanitizeLabel(label) {
  const normalized = String(label ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  if (!normalized || normalized === "." || normalized === "..") return "scan";
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(normalized)) return `${normalized}-scan`;
  return normalized;
}

function parseDateValue(value) {
  if (value === undefined || value === null || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = Math.abs(value) < 1e11 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      const ms = Math.abs(num) < 1e11 ? num * 1000 : num;
      const date = new Date(ms);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

function formatDate(date = new Date()) {
  const resolved = parseDateValue(date) ?? new Date();
  return resolved.toISOString().slice(0, 10);
}

function normalizeTimestamp(timestamp = new Date()) {
  const resolved = parseDateValue(timestamp);
  return resolved ? resolved.toISOString() : String(timestamp ?? "");
}

function canonicalizePath(candidate) {
  let current = path.resolve(candidate);
  const tail = [];
  while (!existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    tail.unshift(path.basename(current));
    current = parent;
  }
  const real = realpathSync(current);
  return tail.length ? path.join(real, ...tail) : real;
}

function isWithinPath(root, candidate) {
  const norm = (p) => (process.platform === "win32" ? p.toLowerCase() : p);
  const rel = path.relative(norm(root), norm(candidate));
  return rel === "" || (!rel.startsWith(`..${path.sep}`) && rel !== ".." && !path.isAbsolute(rel));
}

export function buildOutputPaths({
  workspaceRoot = WORKSPACE_ROOT,
  label = "scan",
  mode = "scan",
  date = new Date(),
  outputDir = null,
} = {}) {
  if (typeof workspaceRoot !== "string" || !workspaceRoot.trim()) {
    throw new CliError("A workspace root is required to build output paths.");
  }
  const root = path.resolve(workspaceRoot);
  const allowedRoot = path.resolve(root, COMPETITORS_ROOT);
  let resolvedDir;

  if (outputDir !== null && outputDir !== undefined && String(outputDir).trim() !== "") {
    const raw = String(outputDir);
    if (raw.includes("\0")) {
      throw new CliError("Invalid --output-dir: null bytes are not allowed.");
    }
    const candidate = path.resolve(root, raw);
    const rel = path.relative(allowedRoot, candidate);
    const escapes =
      rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
    if (escapes) {
      throw new CliError(
        "Invalid --output-dir: must be inside research/competitors/ (path traversal is not allowed).",
      );
    }
    resolvedDir = candidate;
  } else {
    const safeLabel = sanitizeLabel(label);
    const safeMode = sanitizeLabel(mode || "run");
    resolvedDir = path.join(allowedRoot, safeLabel, `${formatDate(date)}-${safeMode}`);
  }

  const realRoot = canonicalizePath(root);
  const realAllowed = canonicalizePath(allowedRoot);
  const realResolved = canonicalizePath(resolvedDir);
  if (!isWithinPath(realRoot, realAllowed) || !isWithinPath(realAllowed, realResolved)) {
    throw new CliError(
      "Invalid output directory: resolved path escapes research/competitors/ inside the workspace (including via links).",
    );
  }

  return {
    outputDir: resolvedDir,
    files: {
      rawAds: path.join(resolvedDir, OUTPUT_FILES.raw_ads),
      competitors: path.join(resolvedDir, OUTPUT_FILES.competitors),
      report: path.join(resolvedDir, OUTPUT_FILES.report),
      top10Handoff: path.join(resolvedDir, OUTPUT_FILES.top_10_handoff),
      runManifest: path.join(resolvedDir, OUTPUT_FILES.run_manifest),
    },
  };
}

export function expandCountries(countryArg = "US") {
  const raw = String(countryArg ?? "US").trim();
  if (!raw) return [...DEFAULT_COUNTRIES];
  if (raw.toUpperCase() === "ALL") return ["ALL"];
  const parts = raw
    .split(",")
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean);
  return parts.length ? [...new Set(parts)] : [...DEFAULT_COUNTRIES];
}

export function parseArgs(argv = []) {
  const opts = { help: false, input: null, label: null, mode: null, country: null, outputDir: null };
  let i = 0;
  const nextValue = (flag) => {
    const value = argv[i + 1];
    if (value === undefined || String(value).startsWith("--")) {
      throw new CliError(`Missing value for ${flag}. Run with --help for usage.`);
    }
    i += 1;
    return value;
  };

  for (; i < argv.length; i += 1) {
    const arg = String(argv[i]);
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--input") {
      if (opts.input !== null) throw new CliError("--input may only be provided once.");
      opts.input = nextValue(arg);
    } else if (arg === "--label") {
      if (opts.label !== null) throw new CliError("--label may only be provided once.");
      opts.label = nextValue(arg);
    } else if (arg === "--mode") {
      if (opts.mode !== null) throw new CliError("--mode may only be provided once.");
      opts.mode = nextValue(arg);
    } else if (arg === "--country") {
      opts.country = nextValue(arg);
    } else if (arg === "--output-dir") {
      opts.outputDir = nextValue(arg);
    } else {
      throw new CliError(`Unknown argument: ${arg}. Run with --help for usage.`);
    }
  }

  if (opts.help) return opts;
  if (!opts.input) {
    throw new CliError(
      "Missing --input <path>. Collect MCP evidence first, write mcp-collected.json, then pass --input <path>. Run with --help for usage.",
    );
  }
  if (opts.mode) {
    const mode = String(opts.mode).toLowerCase();
    if (!["seed", "keywords", "pages", "scan"].includes(mode)) {
      throw new CliError("--mode must be one of: seed, keywords, pages, scan.");
    }
    opts.mode = mode;
  }
  return opts;
}

export function helpText() {
  return `OpenCode Meta competitor discovery (${MCP_PROVIDER} evidence compiler)

Usage:
  node scripts/competitor-discovery.mjs --input <mcp-collected.json> [options]
  node scripts/competitor-discovery.mjs --help

The agent first calls the ${MCP_SERVER} MCP tools (backend_status,
list_advertisers, search_ads, get_ad, view_ad_creative), writes a
mcp-collected.json evidence file, then runs this offline compiler. This script
makes no network calls and uses no Apify or provider token.

Options:
  --input <path>            Required JSON file containing calls/args/results collected from MCP
  --label <label>           Output label (default: input label or mode-derived label)
  --mode <mode>             seed | keywords | pages | scan (overrides input mode)
  --country <codes>         Country code(s), comma-separated or ALL (overrides input countries)
  --output-dir <path>       Output directory; must stay inside research/competitors/
  --help, -h                Show this help without reading input

Input shape:
  {
    "mode": "pages",
    "label": "noom",
    "countries": ["US"],
    "active_status": "all",
    "terms": [],
    "page_ids": ["102201386497398"],
    "segment": null,
    "backend": { "backend": "browser", "costs_money_per_request": false },
    "calls": [
      { "tool": "list_advertisers", "args": { "query": "Noom" }, "result": { ... } },
      { "tool": "search_ads", "args": { "page_id": "...", "active_status": "active" }, "result": { ... } },
      { "tool": "search_ads", "args": { "page_id": "...", "active_status": "inactive" }, "result": { ... } },
      { "tool": "get_ad", "args": { "library_id": "..." }, "result": { ... } }
    ],
    "observations": [
      { "library_id": "...", "tool": "view_ad_creative", "summary": "visual hook seen", "image_urls": [] }
    ]
  }

Output (default: research/competitors/<label>/<YYYY-MM-DD>-<mode>/):
  raw-ads.json, competitors.json, report.md, top-10-handoff.json, run-manifest.json

Limitations:
  Ad longevity and ad volume are research signals, not proof of profitability,
  revenue, or conversion performance. Public data may omit ad account IDs,
  headlines, images, or complete historical totals.`;
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function firstValue(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    return value;
  }
  return undefined;
}

function isEmptyValue(value) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0)
  );
}

function safeHttpUrl(value) {
  try {
    const parsed = new URL(String(value ?? "").trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {
    // Ignore values that are not URLs.
  }
  return null;
}

function normalizeCountries(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : item != null ? String(item).trim() : ""))
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeName(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function daysActive(start, end, now = new Date()) {
  const startDate = parseDateValue(start);
  if (!startDate) return 0;
  const endDate = parseDateValue(end) ?? parseDateValue(now) ?? new Date();
  const diff = endDate.getTime() - startDate.getTime();
  return Math.max(0, Math.floor(diff / 86400000));
}

function adViews(ad) {
  const views = [];
  const seen = new Set();
  const add = (value) => {
    if (isPlainObject(value) && !seen.has(value)) {
      seen.add(value);
      views.push(value);
    }
  };
  add(ad);
  add(ad?.snapshot);
  add(ad?.creative);
  add(ad?.snapshot?.creative);
  return views;
}

function pickField(ad, names) {
  const views = adViews(ad);
  for (const name of names) {
    for (const view of views) {
      if (!isEmptyValue(view[name])) return view[name];
    }
  }
  return undefined;
}

function textValue(value) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (isPlainObject(value) && typeof value.text === "string") return value.text.trim();
  return "";
}

function numberOrNull(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function booleanOrNull(value) {
  if (typeof value === "boolean") return value;
  if (value === "true" || value === 1) return true;
  if (value === "false" || value === 0) return false;
  return null;
}

function dateText(value) {
  if (value === undefined || value === null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === "number") {
    const date = parseDateValue(value);
    return date ? date.toISOString() : String(value);
  }
  return String(value).trim() || null;
}

function stringList(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : item != null ? String(item).trim() : ""))
      .filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) return [value.trim()];
  return [];
}

function collectHttpUrls(value, out, depth = 0) {
  if (depth > 3 || value === undefined || value === null) return;
  if (typeof value === "string") {
    const url = safeHttpUrl(value);
    if (url) out.push(url);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 100)) collectHttpUrls(item, out, depth + 1);
    return;
  }
  if (isPlainObject(value)) {
    for (const key of ["url", "uri", "src", "href", "link", "image_url", "original_image_url", "resized_image_url"]) {
      if (key in value) collectHttpUrls(value[key], out, depth + 1);
    }
  }
}

function collectFieldUrls(ad, names) {
  const urls = [];
  for (const view of adViews(ad)) {
    for (const name of names) collectHttpUrls(view[name], urls);
  }
  return [...new Set(urls)];
}

function collectFieldTexts(ad, names) {
  const texts = [];
  for (const view of adViews(ad)) {
    for (const name of names) {
      const value = view[name];
      if (Array.isArray(value)) {
        for (const item of value) {
          const text = textValue(item);
          if (text) texts.push(text);
        }
      } else {
        const text = textValue(value);
        if (text) texts.push(text);
      }
    }
  }
  const seen = new Set();
  return texts.filter((text) => {
    const key = text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeCards(ad) {
  const rawCards = pickField(ad, ["cards", "carousel_cards", "carouselCards"]);
  if (!Array.isArray(rawCards)) return [];
  return rawCards
    .filter((card) => isPlainObject(card))
    .map((card) => {
      const linkUrls = [];
      for (const name of ["link_url", "linkUrl", "landing_url", "destination_url", "url"]) {
        collectHttpUrls(card[name], linkUrls);
      }
      const imageUrls = [];
      for (const name of ["image_url", "imageUrl", "image", "images", "original_image_url", "resized_image_url"]) {
        collectHttpUrls(card[name], imageUrls);
      }
      const cta = textValue(firstValue(card.cta, card.call_to_action, card.callToAction));
      return {
        headline: textValue(firstValue(card.headline, card.title)),
        body: textValue(firstValue(card.body, card.text, card.description)),
        cta: cta || null,
        landing_url: linkUrls[0] ?? null,
        image_url: imageUrls[0] ?? null,
      };
    })
    .filter((card) => card.headline || card.body || card.landing_url || card.image_url);
}

export function extractLibraryId(ad) {
  if (!isPlainObject(ad)) return null;
  const raw = pickField(ad, ["library_id", "ad_library_id", "ad_archive_id", "adArchiveId", "id"]);
  return raw === undefined ? null : String(raw);
}

function mergeRaw(base, detail) {
  const output = { ...(isPlainObject(base) ? base : {}) };
  if (!isPlainObject(detail)) return output;
  for (const [key, value] of Object.entries(detail)) {
    if (value === undefined) continue;
    if (isPlainObject(value) && isPlainObject(output[key])) {
      output[key] = mergeRaw(output[key], value);
    } else if (!isEmptyValue(value)) {
      output[key] = value;
    }
  }
  return output;
}

export function normalizeAd(raw, { now = new Date(), observations = [], sources = {} } = {}) {
  const ad = isPlainObject(raw) ? raw : {};
  const libraryId = extractLibraryId(ad);
  const pageIdRaw = pickField(ad, ["page_id", "pageId", "advertiser_page_id"]);
  const pageId = pageIdRaw === undefined ? null : String(pageIdRaw);
  const advertiser =
    textValue(firstValue(pickField(ad, ["advertiser", "page_name", "pageName", "advertiser_name"]))) ||
    (pageId ? `Page ${pageId}` : "");
  const accountIdRaw = pickField(ad, [
    "ad_account_id",
    "adAccountId",
    "advertiser_account_id",
    "account_id",
  ]);
  const adAccountId = accountIdRaw === undefined ? null : String(accountIdRaw);

  const active = booleanOrNull(pickField(ad, ["active", "is_active", "isActive"]));
  const started = dateText(
    pickField(ad, ["started", "start_date", "startDate", "ad_delivery_start_time", "creation_time"]),
  );
  const stopped = dateText(
    pickField(ad, ["stopped", "end_date", "endDate", "ad_delivery_stop_time", "end_time"]),
  );
  const suppliedDays = numberOrNull(pickField(ad, ["days_active", "daysActive"]));
  const days = suppliedDays ?? (started ? daysActive(started, active === true ? now : stopped ?? now, now) : 0);
  const countries = normalizeCountries(
    firstValue(
      pickField(ad, ["targeted_or_reached_countries", "targetedOrReachedCountries", "countries"]),
      pickField(ad, ["ad_reached_countries"]),
    ),
  );

  const cards = normalizeCards(ad);
  const headlines = collectFieldTexts(ad, ["headlines", "headline", "title"]);
  for (const card of cards) {
    if (card.headline && !headlines.some((item) => item.toLowerCase() === card.headline.toLowerCase())) {
      headlines.push(card.headline);
    }
  }
  const body = textValue(firstValue(pickField(ad, ["body", "text", "ad_creative_body"])));

  const destinationLinks = collectFieldUrls(ad, [
    "link_url",
    "linkUrl",
    "landing_url",
    "destination_url",
    "destination_links",
    "link_urls",
  ]);
  for (const card of cards) {
    if (card.landing_url) destinationLinks.push(card.landing_url);
  }
  const uniqueLinks = [...new Set(destinationLinks)];
  const landingUrl = uniqueLinks[0] ?? null;
  let landingDomain = textValue(pickField(ad, ["landing_domain", "link_domain"])) || null;
  if (!landingDomain && landingUrl) {
    try {
      landingDomain = new URL(landingUrl).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      landingDomain = null;
    }
  }

  const imageUrls = collectFieldUrls(ad, [
    "image_urls",
    "imageUrls",
    "images",
    "image_url",
    "imageUrl",
    "image",
    "original_image_url",
    "resized_image_url",
    "thumbnail_url",
    "picture",
  ]);
  for (const card of cards) {
    if (card.image_url) imageUrls.push(card.image_url);
  }

  const observationList = (Array.isArray(observations) ? observations : []).filter((item) => isPlainObject(item));
  const observedImageUrls = [];
  const observedNotes = [];
  for (const observation of observationList) {
    const summary = textValue(firstValue(observation.summary, observation.notes, observation.description));
    if (summary) observedNotes.push(summary);
    for (const name of ["image_urls", "images", "image_url"]) {
      collectHttpUrls(observation[name], observedImageUrls);
    }
  }
  const baseNotes = textValue(pickField(ad, ["creative_notes", "visual_summary", "creative_observation"]));
  const notes = [baseNotes, ...observedNotes].filter(Boolean);
  const allImageUrls = [...new Set([...imageUrls, ...observedImageUrls])];

  const formats = stringList(pickField(ad, ["format", "creative_type", "display_format"]));
  const platforms = stringList(pickField(ad, ["platforms", "publisher_platforms"]));
  const cta = textValue(pickField(ad, ["cta", "call_to_action", "callToAction", "cta_type"])) || null;
  const format = formats[0] ? formats[0].toUpperCase() : null;
  const spend = firstValue(pickField(ad, ["spend"]), null) ?? null;
  const reach = firstValue(pickField(ad, ["reach"]), null) ?? null;
  const details = textValue(pickField(ad, ["details"])) || null;
  const status = active === true ? "active" : active === false ? "inactive" : "unknown";

  return {
    library_id: libraryId,
    ad_key: libraryId ?? `${pageId ?? (advertiser || "ad")}:${started ?? ""}:${body.slice(0, 24)}`,
    ad_library_url: libraryId
      ? `https://www.facebook.com/ads/library/?id=${encodeURIComponent(libraryId)}`
      : null,
    advertiser,
    advertiser_id: pageId,
    page_id: pageId,
    ad_account_id: adAccountId,
    active,
    status,
    started,
    stopped,
    days_active: days,
    countries,
    platforms,
    format,
    cta,
    landing_domain: landingDomain,
    landing_url: landingUrl,
    destination_links: uniqueLinks,
    body,
    headlines,
    headline: headlines[0] ?? "",
    cards,
    image_urls: allImageUrls,
    creative_notes: notes.join("\n\n") || null,
    spend: isPlainObject(spend) || Array.isArray(spend) || typeof spend !== "object" ? spend : null,
    reach: isPlainObject(reach) || Array.isArray(reach) || typeof reach !== "object" ? reach : null,
    details,
    evidence: {
      search: Boolean(sources.search),
      get_ad: Boolean(sources.get_ad),
      view_ad_creative: Boolean(sources.view_ad_creative) || observationList.length > 0,
    },
  };
}

export function scoreThreat(advertiser = {}) {
  const days = Number(advertiser?.max_days_active) || 0;
  const hasStatusCounts =
    Object.prototype.hasOwnProperty.call(advertiser, "active_ad_count") ||
    Object.prototype.hasOwnProperty.call(advertiser, "unknown_status_ad_count");
  const ads = hasStatusCounts
    ? (Number(advertiser?.active_ad_count) || 0) + (Number(advertiser?.unknown_status_ad_count) || 0)
    : Number(advertiser?.ad_count) || 0;
  const countries = Array.isArray(advertiser?.countries) ? advertiser.countries.length : 0;
  let score = 0;

  if (days >= 180) score += 40;
  else if (days >= 60) score += 30;
  else if (days >= 30) score += 20;
  else if (days >= 14) score += 10;

  if (ads >= 100) score += 35;
  else if (ads >= 20) score += 25;
  else if (ads >= 5) score += 15;
  else if (ads >= 2) score += 5;

  if (countries >= 5) score += 20;
  else if (countries >= 2) score += 10;
  else if (countries >= 1) score += 5;

  return score;
}

export function threatLabel(score) {
  if (score >= 50) return "Top Threat";
  if (score >= 25) return "Watch List";
  return "Noise";
}

function hookKey(ad) {
  const headline = String(ad.headline ?? "").trim();
  const body = String(ad.body ?? "").trim();
  if (headline || body) return `${headline.slice(0, 80)}|${body.slice(0, 80)}`;
  if (ad.creative_notes) return `notes:${ad.library_id ?? ad.ad_key}`;
  if (ad.image_urls?.length) return `image:${ad.library_id ?? ad.image_urls[0]}`;
  return null;
}

function buildHook(ad) {
  const headline = String(ad.headline ?? "").trim();
  const body = String(ad.body ?? "").trim();
  return {
    key: hookKey(ad),
    days: Number(ad.days_active) || 0,
    active: ad.active,
    library_id: ad.library_id,
    archive_id: ad.library_id,
    format: ad.format,
    headline,
    title: headline,
    body: body.slice(0, 500),
    cta: ad.cta,
    link_url: ad.landing_url ?? "",
    landing_url: ad.landing_url,
    destination_links: Array.isArray(ad.destination_links) ? ad.destination_links : [],
    image_urls: Array.isArray(ad.image_urls) ? ad.image_urls : [],
    creative_notes: ad.creative_notes,
  };
}

function mergeHook(existing, candidate) {
  if (candidate.days > existing.days) existing.days = candidate.days;
  if (candidate.active === true) existing.active = true;
  else if (existing.active === null) existing.active = candidate.active;
  for (const field of ["format", "headline", "title", "body", "cta", "link_url", "landing_url", "creative_notes"]) {
    if (isEmptyValue(existing[field]) && !isEmptyValue(candidate[field])) existing[field] = candidate[field];
  }
  for (const field of ["destination_links", "image_urls"]) {
    existing[field] = [...new Set([...(existing[field] ?? []), ...(candidate[field] ?? [])])];
  }
  if (!existing.library_id && candidate.library_id) {
    existing.library_id = candidate.library_id;
    existing.archive_id = candidate.library_id;
  }
}

export function aggregateByAdvertiser(ads = [], { now = new Date(), coverage = [], advertiserLookups = null } = {}) {
  if (!Array.isArray(ads)) throw new TypeError("ads must be an array");
  const nowDate = parseDateValue(now) ?? new Date();
  const byPage = new Map();

  for (const inputAd of ads) {
    if (!isPlainObject(inputAd)) continue;
    const ad =
      isPlainObject(inputAd.evidence) && Array.isArray(inputAd.headlines)
        ? inputAd
        : normalizeAd(inputAd, { now: nowDate });
    const pageId = ad.page_id;
    if (!pageId) continue;
    const pageName = String(ad.advertiser ?? "").trim();

    let entry = byPage.get(pageId);
    if (!entry) {
      entry = {
        page_name: null,
        page_id: pageId,
        page_url: `https://www.facebook.com/${pageId}`,
        ad_count: 0,
        active_ad_count: 0,
        inactive_ad_count: 0,
        unknown_status_ad_count: 0,
        max_days_active: 0,
        min_days_active: null,
        countries: new Set(),
        link_domains: new Set(),
        ad_account_ids: new Set(),
        unique_hooks: [],
      };
      byPage.set(pageId, entry);
    }
    entry.page_name = pageName || entry.page_name || `Page ${pageId}`;
    entry.ad_count += 1;
    if (ad.active === true) entry.active_ad_count += 1;
    else if (ad.active === false) entry.inactive_ad_count += 1;
    else entry.unknown_status_ad_count += 1;

    const days = Number(ad.days_active) || 0;
    if (days > entry.max_days_active) entry.max_days_active = days;
    if (entry.min_days_active === null || days < entry.min_days_active) entry.min_days_active = days;

    for (const country of normalizeCountries(ad.countries)) entry.countries.add(country);
    if (ad.landing_domain) entry.link_domains.add(ad.landing_domain);
    if (ad.ad_account_id) entry.ad_account_ids.add(String(ad.ad_account_id));

    const headline = String(ad.headline ?? "");
    const body = String(ad.body ?? "");
    if (body.includes("{{") || headline.includes("{{")) continue;
    const hook = buildHook(ad);
    if (!hook.key) continue;
    const existing = entry.unique_hooks.find((item) => item.key === hook.key);
    if (!existing) entry.unique_hooks.push(hook);
    else mergeHook(existing, hook);
  }

  const advertisers = [];
  for (const entry of byPage.values()) {
    const accountIds = [...entry.ad_account_ids].sort();
    const advertiser = {
      page_name: entry.page_name || `Page ${entry.page_id}`,
      advertiser_id: entry.page_id,
      page_id: entry.page_id,
      page_url: entry.page_url,
      ad_count: entry.ad_count,
      active_ad_count: entry.active_ad_count,
      inactive_ad_count: entry.inactive_ad_count,
      unknown_status_ad_count: entry.unknown_status_ad_count,
      ad_account_id: accountIds[0] ?? null,
      ad_account_ids: accountIds,
      max_days_active: entry.max_days_active,
      min_days_active: entry.min_days_active ?? 0,
      countries: [...entry.countries].sort(),
      link_domains: [...entry.link_domains].sort(),
      unique_hooks: [...entry.unique_hooks].sort((a, b) => (b.days || 0) - (a.days || 0)),
    };
    advertiser.threat_score = scoreThreat(advertiser);
    advertiser.threat_label = threatLabel(advertiser.threat_score);
    if (Array.isArray(coverage)) {
      advertiser.search_coverage = coverage.filter(
        (item) => String(item?.args?.page_id ?? "") === String(entry.page_id),
      );
    }
    if (advertiserLookups && typeof advertiserLookups.get === "function") {
      const lookup = advertiserLookups.get(String(entry.page_id));
      if (lookup) advertiser.advertiser_directory = lookup;
    }
    advertisers.push(advertiser);
  }
  return advertisers;
}

export function rankAdvertisers(advertisers = []) {
  return (Array.isArray(advertisers) ? advertisers : [])
    .filter((advertiser) => isPlainObject(advertiser))
    .map((advertiser) => {
      const score =
        typeof advertiser.threat_score === "number"
          ? advertiser.threat_score
          : scoreThreat(advertiser);
      return {
        ...advertiser,
        threat_score: score,
        threat_label: threatLabel(score),
      };
    })
    .sort(
      (a, b) =>
        (Number(b.threat_score) || 0) - (Number(a.threat_score) || 0) ||
        (Number(b.max_days_active) || 0) - (Number(a.max_days_active) || 0) ||
        (Number(b.ad_count) || 0) - (Number(a.ad_count) || 0) ||
        String(a.page_name ?? "").localeCompare(String(b.page_name ?? "")),
    );
}

export function buildTop10Handoff(advertisers = []) {
  const ranked = rankAdvertisers(advertisers)
    .filter((advertiser) => (Number(advertiser.ad_count) || 0) > 0)
    .slice(0, 10);

  return ranked.map((advertiser, index) => {
    const hooks = Array.isArray(advertiser.unique_hooks)
      ? advertiser.unique_hooks
      : Array.isArray(advertiser.top_hooks)
        ? advertiser.top_hooks
        : [];
    const pageId = advertiser.page_id;
    return {
      rank: index + 1,
      advertiser_id: pageId,
      page_id: pageId,
      page_name: advertiser.page_name ?? `Page ${pageId}`,
      page_url: advertiser.page_url ?? `https://www.facebook.com/${pageId}`,
      ad_account_id: advertiser.ad_account_id ?? null,
      ad_account_ids: Array.isArray(advertiser.ad_account_ids) ? advertiser.ad_account_ids : [],
      active_ad_count: Number(advertiser.active_ad_count) || 0,
      inactive_ad_count: Number(advertiser.inactive_ad_count) || 0,
      unknown_status_ad_count: Number(advertiser.unknown_status_ad_count) || 0,
      ad_count: Number(advertiser.ad_count) || 0,
      max_days_active: Number(advertiser.max_days_active) || 0,
      min_days_active: Number(advertiser.min_days_active) || 0,
      countries: Array.isArray(advertiser.countries) ? advertiser.countries : [],
      link_domains: Array.isArray(advertiser.link_domains) ? advertiser.link_domains : [],
      search_coverage: Array.isArray(advertiser.search_coverage) ? advertiser.search_coverage : [],
      threat_score: advertiser.threat_score,
      threat_label: advertiser.threat_label,
      top_hooks: hooks.slice(0, 5).map((hook) => {
        const libraryId = hook.library_id ?? hook.archive_id ?? null;
        const headline = hook.headline ?? hook.title ?? "";
        return {
          library_id: libraryId,
          archive_id: hook.archive_id ?? libraryId,
          days: Number(hook.days) || 0,
          active: hook.active ?? null,
          format: hook.format ?? null,
          headline,
          title: hook.title ?? headline,
          body: hook.body ?? "",
          cta: hook.cta ?? null,
          link_url: hook.link_url ?? "",
          landing_url: hook.landing_url ?? hook.link_url ?? null,
          destination_links: Array.isArray(hook.destination_links) ? hook.destination_links : [],
          image_urls: Array.isArray(hook.image_urls) ? hook.image_urls : [],
          creative_notes: hook.creative_notes ?? null,
          ad_library_url: libraryId
            ? `https://www.facebook.com/ads/library/?id=${encodeURIComponent(libraryId)}`
            : null,
        };
      }),
    };
  });
}

function normalizeBackend(backend) {
  if (typeof backend === "string" && backend.trim()) return { backend: backend.trim() };
  if (!isPlainObject(backend)) return null;
  const normalized = {};
  for (const key of ["backend", "needs_api_key", "costs_money_per_request", "transcription_available", "eu_transparency_available", "tracked_advertisers", "note"]) {
    if (backend[key] !== undefined) normalized[key] = backend[key];
  }
  return Object.keys(normalized).length ? normalized : null;
}

export function buildRunManifest({
  mode,
  label = "scan",
  countries = DEFAULT_COUNTRIES,
  timestamp = new Date(),
  terms = [],
  pageIds = [],
  segment = null,
  activeStatus = "all",
  backend = null,
  ads = [],
  advertisers = [],
  calls = [],
  coverage = [],
  limitations = DEFAULT_LIMITATIONS,
} = {}) {
  const callList = Array.isArray(calls) ? calls : [];
  const toolsUsed = [...new Set(callList.map((call) => call?.tool).filter(Boolean))];
  const normalizedBackend = normalizeBackend(backend);
  return {
    schema_version: 2,
    mode,
    label: sanitizeLabel(label),
    countries: Array.isArray(countries) ? countries : expandCountries(countries),
    timestamp: normalizeTimestamp(timestamp),
    provider: MCP_PROVIDER,
    mcp_server: MCP_SERVER,
    backend: normalizedBackend,
    active_status: activeStatus || "all",
    segment: segment ?? null,
    terms: Array.isArray(terms) ? terms.map(String) : [],
    page_ids: (Array.isArray(pageIds) ? pageIds : []).map(String),
    outputs: { ...OUTPUT_FILES },
    tools_used: toolsUsed,
    calls: callList,
    coverage: Array.isArray(coverage) ? coverage : [],
    counts: {
      raw_ads: Array.isArray(ads) ? ads.length : 0,
      advertisers: Array.isArray(advertisers) ? advertisers.length : 0,
    },
    limitations: [...(Array.isArray(limitations) && limitations.length ? limitations : DEFAULT_LIMITATIONS)],
  };
}

function inlineText(value, maxLength) {
  const cleaned = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1)}…` : cleaned;
}

function escapeMarkdown(value) {
  return String(value ?? "").replace(/\\/g, "\\\\").replace(/([`*_{}\[\]<>#|])/g, "\\$1");
}

function renderCount(value) {
  return Number.isFinite(Number(value)) ? String(Number(value)) : "unknown";
}

function formatCoverageValue(value) {
  if (value === true) return "true";
  if (value === false) return "false";
  if (value === null || value === undefined || value === "") return "unknown";
  return inlineText(value, 80);
}

function renderSearchCoverageSummary(advertiser) {
  const coverage = Array.isArray(advertiser.search_coverage) ? advertiser.search_coverage : [];
  if (!coverage.length) return "not attached to a page-level search (see Search coverage)";
  return coverage
    .map((item) => {
      const args = item.args ?? {};
      const status = args.active_status ?? "active";
      const country = args.country ?? "unknown";
      const returned = renderCount(item.returned);
      const total = item.total_available === null || item.total_available === undefined ? "unknown" : renderCount(item.total_available);
      const more = item.has_more === true ? ", has_more=true" : item.has_more === false ? ", has_more=false" : "";
      return `${status}/${country}: ${returned} returned, total_available=${total}${more}`;
    })
    .join("; ");
}

function renderHook(hook) {
  const lines = [];
  const active = hook.active === true ? "active" : hook.active === false ? "inactive" : "status unknown";
  const format = hook.format ? ` | Format: ${escapeMarkdown(inlineText(hook.format, 24))}` : "";
  const headline = hook.headline ?? hook.title ?? "";
  const heading = headline
    ? `Headline: "${escapeMarkdown(inlineText(headline, 180))}"`
    : "(no headline returned)";
  lines.push(`- **${Number(hook.days) || 0}d** | ${active}${format} | ${heading}`);
  const body = inlineText(hook.body, 320);
  if (body) lines.push(`  - Body: "${escapeMarkdown(body)}"`);
  if (hook.cta) lines.push(`  - CTA: ${escapeMarkdown(inlineText(hook.cta, 60))}`);
  const links = Array.isArray(hook.destination_links) && hook.destination_links.length
    ? hook.destination_links
    : hook.link_url || hook.landing_url
      ? [hook.link_url || hook.landing_url]
      : [];
  for (const link of links.slice(0, 3)) {
    const safe = safeHttpUrl(link);
    if (safe) lines.push(`  - LP: ${safe}`);
  }
  const images = Array.isArray(hook.image_urls) ? hook.image_urls : [];
  for (const image of images.slice(0, 2)) {
    const safe = safeHttpUrl(image);
    if (safe) lines.push(`  - Image: ${safe}`);
  }
  if (hook.creative_notes) {
    lines.push(`  - Creative observation: ${escapeMarkdown(inlineText(hook.creative_notes, 300))}`);
  }
  const libraryId = hook.library_id ?? hook.archive_id;
  if (libraryId) {
    lines.push(`  - Ad: https://www.facebook.com/ads/library/?id=${encodeURIComponent(libraryId)}`);
  }
  return lines.join("\n");
}

function renderAdvertiser(advertiser) {
  const score = Number(advertiser.threat_score) || 0;
  const lines = [];
  lines.push(
    `### ${escapeMarkdown(inlineText(advertiser.page_name || `Page ${advertiser.page_id}`, 160))} — Score: ${score} (${threatLabel(score)})`,
  );
  lines.push(`- **Advertiser Page ID**: ${escapeMarkdown(inlineText(advertiser.page_id, 80))}`);
  const accountIds = Array.isArray(advertiser.ad_account_ids) && advertiser.ad_account_ids.length
    ? advertiser.ad_account_ids
    : advertiser.ad_account_id
      ? [advertiser.ad_account_id]
      : [];
  lines.push(
    `- **Ad account ID**: ${accountIds.length ? escapeMarkdown(inlineText(accountIds.join(", "), 120)) : "not returned by Ad Library MCP"}`,
  );
  const total = Number(advertiser.ad_count) || 0;
  const hasStatusCounts =
    advertiser.active_ad_count !== undefined || advertiser.inactive_ad_count !== undefined;
  lines.push(`- **Active ads observed**: ${hasStatusCounts ? renderCount(advertiser.active_ad_count ?? 0) : total}`);
  if (hasStatusCounts) {
    lines.push(`- **Inactive / previously ran observed**: ${renderCount(advertiser.inactive_ad_count ?? 0)}`);
    if (Number(advertiser.unknown_status_ad_count) > 0) {
      lines.push(`- **Status unknown ads observed**: ${renderCount(advertiser.unknown_status_ad_count)}`);
    }
  }
  lines.push(`- **Total ads observed**: ${total}`);
  lines.push(`- **Meta-reported search totals**: ${escapeMarkdown(renderSearchCoverageSummary(advertiser))}`);
  lines.push(
    `- **Age range**: ${Number(advertiser.min_days_active) || 0}-${Number(advertiser.max_days_active) || 0} days`,
  );
  const countries = Array.isArray(advertiser.countries) ? advertiser.countries : [];
  lines.push(
    `- **Countries searched / returned**: ${countries.length ? escapeMarkdown(inlineText(countries.slice(0, 8).join(", "), 200)) : "unknown"}`,
  );
  const domains = Array.isArray(advertiser.link_domains) ? advertiser.link_domains : [];
  lines.push(`- **Domains**: ${domains.length ? escapeMarkdown(domains.slice(0, 8).join(", ")) : "none returned"}`);
  if (advertiser.advertiser_directory && advertiser.advertiser_directory.ads_seen !== undefined) {
    lines.push(`- **Directory ads_seen**: ${escapeMarkdown(renderCount(advertiser.advertiser_directory.ads_seen))}`);
  }
  lines.push(
    `- **Ad Library**: https://www.facebook.com/ads/library/?active_status=${advertiser.active_ad_count > 0 || !hasStatusCounts ? "active" : "all"}&search_type=page&view_all_page_id=${encodeURIComponent(advertiser.page_id)}`,
  );
  if (advertiser.founder) lines.push(`- **Founder**: ${escapeMarkdown(inlineText(advertiser.founder, 120))}`);
  if (advertiser.offer_type) lines.push(`- **Offer type**: ${escapeMarkdown(inlineText(advertiser.offer_type, 160))}`);
  if (advertiser.icp) lines.push(`- **ICP**: ${escapeMarkdown(inlineText(advertiser.icp, 200))}`);
  if (advertiser.seed_notes) lines.push(`- **Seed notes**: ${escapeMarkdown(inlineText(advertiser.seed_notes, 240))}`);

  const hooks = Array.isArray(advertiser.unique_hooks) ? advertiser.unique_hooks : [];
  if (hooks.length) {
    lines.push("");
    lines.push(`**Top hooks (${hooks.length} unique, longest running first):**`);
    for (const hook of hooks.slice(0, 5)) {
      lines.push("");
      lines.push(renderHook(hook));
    }
  }
  return lines.join("\n");
}

function renderCoverageTable(coverage) {
  const rows = Array.isArray(coverage) ? coverage : [];
  if (!rows.length) return [];
  const lines = [
    "## Search Coverage",
    "",
    "| Tool | Scope | Country | Ad status | Returned | count | total_available | has_more |",
    "|---|---|---|---|---|---|---|---|",
  ];
  for (const item of rows) {
    const args = item.args ?? {};
    const scope = args.page_id ? `page_id ${args.page_id}` : args.query ? `query "${args.query}"` : "unknown";
    lines.push(
      `| ${escapeMarkdown(item.tool ?? "search_ads")} | ${escapeMarkdown(inlineText(scope, 100))} | ${escapeMarkdown(formatCoverageValue(args.country))} | ${escapeMarkdown(formatCoverageValue(args.active_status ?? "default"))} | ${renderCount(item.returned)} | ${formatCoverageValue(item.reported_count)} | ${formatCoverageValue(item.total_available)} | ${formatCoverageValue(item.has_more)} |`,
    );
  }
  lines.push("");
  return lines;
}

export function renderReport({
  label = "scan",
  mode = "keywords",
  countries = DEFAULT_COUNTRIES,
  timestamp = new Date(),
  keywords = [],
  pageIds = [],
  segment = null,
  advertisers = [],
  coverage = [],
  activeStatus = "all",
  backend = null,
  limitations = DEFAULT_LIMITATIONS,
} = {}) {
  const ranked = rankAdvertisers(advertisers).filter(
    (advertiser) => (Number(advertiser.ad_count) || 0) > 0,
  );
  const topThreats = ranked.filter((advertiser) => advertiser.threat_score >= 50);
  const watchList = ranked.filter(
    (advertiser) => advertiser.threat_score >= 25 && advertiser.threat_score < 50,
  );
  const noise = ranked.filter((advertiser) => advertiser.threat_score < 25);
  const countryList = (Array.isArray(countries) ? countries : expandCountries(countries)).join(", ");
  const keywordList = Array.isArray(keywords) ? keywords.filter(Boolean) : [];
  const pageIdList = Array.isArray(pageIds) ? pageIds.filter(Boolean).map(String) : [];
  const limitList = Array.isArray(limitations) && limitations.length ? limitations : DEFAULT_LIMITATIONS;
  const backendInfo = normalizeBackend(backend);
  const backendLabel = backendInfo?.backend ? ` (backend: ${backendInfo.backend})` : "";

  const parts = [];
  parts.push(`# Competitor Intelligence: ${escapeMarkdown(inlineText(label, 120))}`);
  parts.push("");
  parts.push(`**Generated:** ${normalizeTimestamp(timestamp)}`);
  parts.push(`**Mode:** ${escapeMarkdown(inlineText(mode, 40))}`);
  parts.push(`**Countries:** ${escapeMarkdown(inlineText(countryList || "unknown", 200))}`);
  parts.push(`**Provider:** ${MCP_PROVIDER} (${MCP_SERVER})${escapeMarkdown(backendLabel)}`);
  parts.push(`**Ad status collected:** ${escapeMarkdown(inlineText(activeStatus || "all", 40))}`);
  if (segment) parts.push(`**Segment:** ${escapeMarkdown(inlineText(segment, 120))}`);
  if (keywordList.length) parts.push(`**Keywords:** ${escapeMarkdown(inlineText(keywordList.join(", "), 500))}`);
  if (pageIdList.length) parts.push(`**Pages:** ${escapeMarkdown(inlineText(pageIdList.join(", "), 500))}`);
  parts.push("");
  parts.push(
    "> **Signal, not proof:** Ad longevity and ad volume are research signals from public Meta Ad Library data. They are not proof of profitability, revenue, or conversion performance.",
  );
  parts.push("");
  parts.push(`**Total advertisers:** ${ranked.length}`);
  parts.push(`**Total ads observed:** ${ranked.reduce((sum, a) => sum + (Number(a.ad_count) || 0), 0)}`);
  parts.push(
    `**Hero candidates (60+ days active):** ${ranked.filter((a) => (Number(a.max_days_active) || 0) >= 60).length}`,
  );
  parts.push(
    `**Scaled (30+ days active):** ${ranked.filter((a) => (Number(a.max_days_active) || 0) >= 30).length}`,
  );
  parts.push("");

  const sections = [
    ["## Top Threats (score 50+)", topThreats],
    ["## Watch List (score 25-49)", watchList],
    ["## Noise (score under 25)", noise],
  ];
  for (const [heading, list] of sections) {
    parts.push(heading);
    parts.push("");
    parts.push(list.length ? list.map(renderAdvertiser).join("\n\n") : "_None identified._");
    parts.push("");
  }

  const coverageLines = renderCoverageTable(coverage);
  if (coverageLines.length) {
    parts.push(...coverageLines);
  }

  parts.push("## Limitations");
  parts.push("");
  for (const limitation of limitList) parts.push(`- ${escapeMarkdown(limitation)}`);
  parts.push("");

  return parts.join("\n");
}

const ALLOWED_CALL_ARGS = new Set([
  "query",
  "page_id",
  "country",
  "active_status",
  "media_type",
  "ad_type",
  "limit",
  "library_id",
]);

function sanitizeCallArgs(args) {
  const output = {};
  if (!isPlainObject(args)) return output;
  for (const [key, value] of Object.entries(args)) {
    if (!ALLOWED_CALL_ARGS.has(key)) continue;
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      output[key] = value;
    }
  }
  return output;
}

function normalizeObservation(observation) {
  if (!isPlainObject(observation)) return null;
  const libraryId = firstValue(observation.library_id, observation.libraryId);
  if (libraryId === undefined) return null;
  const summary = textValue(firstValue(observation.summary, observation.notes, observation.description));
  const imageUrls = [];
  for (const name of ["image_urls", "images", "image_url"]) {
    collectHttpUrls(observation[name], imageUrls);
  }
  const imageCount = numberOrNull(observation.image_count);
  return {
    library_id: String(libraryId),
    tool: textValue(observation.tool) || "view_ad_creative",
    summary: summary || null,
    image_urls: [...new Set(imageUrls)],
    image_count: imageCount,
  };
}

function summarizeLookupAdvertiser(advertiser) {
  return {
    page_id: String(advertiser.page_id),
    name: textValue(advertiser.name) || null,
    url: safeHttpUrl(advertiser.url),
    likes: numberOrNull(advertiser.likes),
    verified: booleanOrNull(advertiser.verified),
    category: textValue(advertiser.category) || null,
    ads_seen: numberOrNull(advertiser.ads_seen),
  };
}

export function collectEvidence(input, { now = new Date() } = {}) {
  if (!isPlainObject(input)) throw new CliError("MCP evidence input must be a JSON object.");
  if (!Array.isArray(input.calls)) {
    throw new CliError('MCP evidence input must include a "calls" array of { tool, args, result } entries.');
  }
  const nowDate = parseDateValue(now) ?? new Date();

  const observationsByLibraryId = new Map();
  for (const rawObservation of Array.isArray(input.observations) ? input.observations : []) {
    const observation = normalizeObservation(rawObservation);
    if (!observation) continue;
    const list = observationsByLibraryId.get(observation.library_id) ?? [];
    list.push(observation);
    observationsByLibraryId.set(observation.library_id, list);
  }

  const rawEntries = new Map();
  const order = [];
  const viewCreativeKeys = new Set();
  const upsertRaw = (key, rawAd, source) => {
    if (!key) return;
    let entry = rawEntries.get(key);
    if (!entry) {
      entry = { raw: {}, sources: { search: false, get_ad: false, view_ad_creative: false } };
      rawEntries.set(key, entry);
      order.push(key);
    }
    entry.raw = mergeRaw(entry.raw, rawAd);
    entry.sources[source] = true;
  };

  const coverage = [];
  const callSummaries = [];
  const advertiserLookups = new Map();
  let fallbackBackend = null;

  input.calls.forEach((call, callIndex) => {
    if (!isPlainObject(call)) return;
    const tool = textValue(call.tool);
    if (!tool) return;
    const args = sanitizeCallArgs(call.args);
    const result = isPlainObject(call.result) ? call.result : {};

    if (tool === "backend_status") {
      fallbackBackend = fallbackBackend ?? normalizeBackend(result);
      callSummaries.push({ tool, args, result_summary: normalizeBackend(result) });
      return;
    }

    if (tool === "list_advertisers") {
      const advertisers = Array.isArray(result.advertisers) ? result.advertisers : [];
      const summarized = advertisers.filter(isPlainObject).map(summarizeLookupAdvertiser);
      for (const advertiser of summarized) {
        if (!advertiser.page_id) continue;
        const existing = advertiserLookups.get(advertiser.page_id);
        advertiserLookups.set(advertiser.page_id, existing ? mergeRaw(existing, advertiser) : advertiser);
      }
      callSummaries.push({
        tool,
        args,
        count: numberOrNull(result.count) ?? summarized.length,
        returned: summarized.length,
        note: typeof result.note === "string" ? result.note.slice(0, 240) : null,
      });
      return;
    }

    if (tool === "search_ads") {
      const ads = Array.isArray(result.ads) ? result.ads.filter(isPlainObject) : [];
      const backend = normalizeBackend(result.backend);
      if (backend) fallbackBackend = fallbackBackend ?? backend;
      const returned = ads.length;
      const reportedCount = numberOrNull(result.count);
      const totalAvailable = numberOrNull(result.total_available);
      const hasMore = typeof result.has_more === "boolean" ? result.has_more : null;
      const effectiveCount = reportedCount ?? returned;
      let complete = null;
      if (hasMore === true) complete = false;
      else if (totalAvailable !== null) complete = effectiveCount >= totalAvailable;
      else if (hasMore === false) complete = true;
      const summary = {
        tool,
        args,
        returned,
        reported_count: reportedCount,
        total_available: totalAvailable,
        has_more: hasMore,
        complete,
        backend,
        cursor: typeof result.cursor === "string" ? result.cursor : null,
        url: safeHttpUrl(result.url),
        note: typeof result.note === "string" ? result.note.slice(0, 240) : null,
      };
      coverage.push(summary);
      callSummaries.push(summary);

      ads.forEach((ad, adIndex) => {
        const id = extractLibraryId(ad);
        const key = id ?? `search:${callIndex}:${adIndex}`;
        const existing = rawEntries.get(key);
        const copy = mergeRaw({}, ad);
        const explicitActive = pickField(copy, ["active", "is_active", "isActive"]);
        const existingActive = existing ? pickField(existing.raw, ["active", "is_active", "isActive"]) : undefined;
        if (explicitActive === undefined && existingActive === undefined) {
          if (args.active_status === "active") copy.active = true;
          else if (args.active_status === "inactive") copy.active = false;
        }
        const existingCountries = normalizeCountries(copy.countries);
        if (!existingCountries.length && args.country) copy.countries = [String(args.country).toUpperCase()];
        upsertRaw(key, copy, "search");
      });
      return;
    }

    if (tool === "get_ad") {
      const detail = isPlainObject(result.ad) ? result.ad : null;
      const libraryId = firstValue(extractLibraryId(detail ?? {}), args.library_id);
      const found = result.found === false ? false : Boolean(detail);
      callSummaries.push({
        tool,
        args,
        library_id: libraryId ? String(libraryId) : null,
        found,
        note: typeof result.note === "string" ? result.note.slice(0, 240) : null,
      });
      if (!detail || !libraryId) return;
      const copy = mergeRaw({ library_id: String(libraryId) }, detail);
      upsertRaw(String(libraryId), copy, "get_ad");
      return;
    }

    if (tool === "view_ad_creative") {
      const libraryId = firstValue(args.library_id, result.library_id);
      callSummaries.push({
        tool,
        args,
        library_id: libraryId ? String(libraryId) : null,
        note: "Visual inspection is recorded in observations; binary payloads are not persisted.",
      });
      if (libraryId) {
        const key = String(libraryId);
        viewCreativeKeys.add(key);
        if (rawEntries.has(key)) rawEntries.get(key).sources.view_ad_creative = true;
      }
      return;
    }

    callSummaries.push({ tool, args });
  });

  const ads = [];
  for (const key of order) {
    const entry = rawEntries.get(key);
    if (!entry) continue;
    const libraryId = firstValue(extractLibraryId(entry.raw), key.startsWith("search:") ? null : key);
    const observations = libraryId ? observationsByLibraryId.get(String(libraryId)) ?? [] : [];
    const sources = {
      ...entry.sources,
      view_ad_creative: entry.sources.view_ad_creative || viewCreativeKeys.has(String(libraryId)),
    };
    ads.push(
      normalizeAd(entry.raw, {
        now: nowDate,
        observations,
        sources,
      }),
    );
  }

  return {
    ads,
    coverage,
    callSummaries,
    advertiserLookups,
    observationsByLibraryId,
    backend: normalizeBackend(input.backend) ?? fallbackBackend,
  };
}

function resolveMode(input, terms, pageIds) {
  const raw = textValue(input.mode).toLowerCase();
  if (raw) {
    if (!["seed", "keywords", "pages", "scan"].includes(raw)) {
      throw new CliError(`Invalid input mode "${raw}". Use seed, keywords, pages, or scan.`);
    }
    return raw;
  }
  if (pageIds.length) return "pages";
  if (terms.length) return "keywords";
  return "scan";
}

function resolveActiveStatus(input, calls) {
  const raw = textValue(input.active_status).toLowerCase();
  if (raw) {
    if (!["active", "inactive", "all", "mixed"].includes(raw)) {
      throw new CliError("input.active_status must be active, inactive, all, or mixed.");
    }
    return raw;
  }
  const statuses = new Set();
  for (const call of calls) {
    if (!isPlainObject(call) || call.tool !== "search_ads") continue;
    const status = textValue(call.args?.active_status);
    if (status) statuses.add(status);
  }
  if (!statuses.size) return "all";
  if (statuses.size === 1) return [...statuses][0];
  return "mixed";
}

export function compileEvidence(input, { now = new Date() } = {}) {
  if (!isPlainObject(input)) throw new CliError("MCP evidence input must be a JSON object.");
  if (!Array.isArray(input.calls)) {
    throw new CliError('MCP evidence input must include a "calls" array of { tool, args, result } entries.');
  }
  const nowDate = parseDateValue(now) ?? new Date();
  const collected = collectEvidence(input, { now: nowDate });

  const derivedTerms = [];
  const derivedPageIds = [];
  for (const call of input.calls) {
    if (!isPlainObject(call) || call.tool !== "search_ads" || !isPlainObject(call.args)) continue;
    if (typeof call.args.query === "string" && call.args.query.trim()) derivedTerms.push(call.args.query.trim());
    if (call.args.page_id !== undefined && call.args.page_id !== null) derivedPageIds.push(String(call.args.page_id));
  }
  const terms = Array.isArray(input.terms)
    ? input.terms.map(String).filter((term) => term.trim())
    : [...new Set(derivedTerms)];
  const pageIds = Array.isArray(input.page_ids)
    ? input.page_ids.map(String).filter(Boolean)
    : [...new Set(derivedPageIds)];
  const mode = resolveMode(input, terms, pageIds);
  const providedCountries = expandCountries(Array.isArray(input.countries) ? input.countries.join(",") : input.countries);
  const countries = providedCountries.length ? providedCountries : [...DEFAULT_COUNTRIES];
  const defaultLabel = mode === "seed" ? input.segment || "seed" : mode === "keywords" ? "keyword-scan" : mode === "pages" ? "pages-scan" : "scan";
  const rawLabel = textValue(input.label) || String(defaultLabel);
  const activeStatus = resolveActiveStatus(input, input.calls);
  const segment = input.segment ? String(input.segment) : null;

  const advertisers = aggregateByAdvertiser(collected.ads, {
    now: nowDate,
    coverage: collected.coverage,
    advertiserLookups: collected.advertiserLookups,
  });

  const incompleteSearches = collected.coverage.filter((item) => item.complete === false);
  const limitations = [...DEFAULT_LIMITATIONS];
  if (incompleteSearches.length) {
    limitations.push(
      `${incompleteSearches.length} search response(s) reported incomplete coverage (has_more=true or fewer returned than total_available). Narrow filters or run additional searches for fuller coverage.`,
    );
  }
  if (collected.observationsByLibraryId.size) {
    limitations.push(
      "Creative observations summarize what the agent saw through view_ad_creative; they are visual notes, not performance evidence. Images and videos may be unavailable for some ads.",
    );
  }

  const handoff = buildTop10Handoff(advertisers);
  const manifest = buildRunManifest({
    mode,
    label: rawLabel,
    countries,
    timestamp: nowDate,
    terms,
    pageIds,
    segment,
    activeStatus,
    backend: collected.backend,
    ads: collected.ads,
    advertisers,
    calls: collected.callSummaries,
    coverage: collected.coverage,
    limitations,
  });
  const report = renderReport({
    label: rawLabel,
    mode,
    countries,
    timestamp: nowDate,
    keywords: terms,
    pageIds,
    segment,
    advertisers,
    coverage: collected.coverage,
    activeStatus,
    backend: collected.backend,
    limitations,
  });

  return {
    mode,
    label: rawLabel,
    countries,
    activeStatus,
    segment,
    terms,
    pageIds,
    ads: collected.ads,
    advertisers,
    coverage: collected.coverage,
    handoff,
    manifest,
    report,
  };
}

async function writeOutputs({ outputPaths, manifest, ads, advertisers, report, handoff }) {
  await fs.mkdir(outputPaths.outputDir, { recursive: true });
  await Promise.all([
    fs.writeFile(outputPaths.files.rawAds, `${JSON.stringify(ads, null, 2)}\n`, "utf8"),
    fs.writeFile(
      outputPaths.files.competitors,
      `${JSON.stringify(advertisers, null, 2)}\n`,
      "utf8",
    ),
    fs.writeFile(
      outputPaths.files.report,
      report.endsWith("\n") ? report : `${report}\n`,
      "utf8",
    ),
    fs.writeFile(
      outputPaths.files.top10Handoff,
      `${JSON.stringify(handoff, null, 2)}\n`,
      "utf8",
    ),
    fs.writeFile(
      outputPaths.files.runManifest,
      `${JSON.stringify(manifest, null, 2)}\n`,
      "utf8",
    ),
  ]);
}

export async function runCli(
  argv = process.argv.slice(2),
  {
    workspaceRoot = WORKSPACE_ROOT,
    log = (message) => process.stderr.write(`${message}\n`),
    now = new Date(),
  } = {},
) {
  try {
    const opts = parseArgs(argv);
    if (opts.help) {
      return { exitCode: 0, help: helpText() };
    }

    const nowDate = parseDateValue(now) ?? new Date();
    let rawInput;
    try {
      rawInput = await fs.readFile(path.resolve(opts.input), "utf8");
    } catch (error) {
      throw new CliError(`Could not read --input file "${opts.input}": ${error?.code ?? error?.message ?? error}`);
    }
    let input;
    try {
      input = JSON.parse(rawInput);
    } catch (error) {
      throw new CliError(`--input file "${opts.input}" is not valid JSON: ${error.message}`);
    }
    if (!isPlainObject(input)) throw new CliError("--input JSON must be an object.");

    const effectiveInput = { ...input };
    if (opts.label) effectiveInput.label = opts.label;
    if (opts.mode) effectiveInput.mode = opts.mode;
    if (opts.country) effectiveInput.countries = expandCountries(opts.country);

    const compiled = compileEvidence(effectiveInput, { now: nowDate });
    const outputPaths = buildOutputPaths({
      workspaceRoot,
      label: compiled.label,
      mode: compiled.mode,
      date: nowDate,
      outputDir: opts.outputDir,
    });

    await writeOutputs({
      outputPaths,
      manifest: compiled.manifest,
      ads: compiled.ads,
      advertisers: compiled.advertisers,
      report: compiled.report,
      handoff: compiled.handoff,
    });

    log(
      `DONE: ${compiled.advertisers.length} advertisers from ${compiled.ads.length} normalized MCP ads. Output: ${outputPaths.outputDir}`,
    );
    for (const entry of compiled.handoff.slice(0, 5)) {
      log(
        `  [${entry.threat_score}] ${entry.page_name} — active ${entry.active_ad_count}, inactive ${entry.inactive_ad_count}, total ${entry.ad_count}, up to ${entry.max_days_active}d`,
      );
    }
    return {
      exitCode: 0,
      outputPaths,
      manifest: compiled.manifest,
      advertisers: compiled.advertisers,
      handoff: compiled.handoff,
    };
  } catch (error) {
    const exitCode = error instanceof CliError ? (error.exitCode ?? 2) : 1;
    return { exitCode, error: error?.message ?? String(error) };
  }
}

async function main(argv = process.argv.slice(2), deps = {}) {
  const result = await runCli(argv, deps);
  if (result.help) {
    process.stdout.write(`${result.help}\n`);
    return 0;
  }
  if (result.error) {
    process.stderr.write(`ERROR: ${result.error}\n`);
    return result.exitCode || 1;
  }
  return 0;
}

function isDirectRun() {
  if (!process.argv[1]) return false;
  try {
    const entry = path.resolve(process.argv[1]);
    const current = fileURLToPath(import.meta.url);
    return process.platform === "win32"
      ? entry.toLowerCase() === current.toLowerCase()
      : entry === current;
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  main()
    .then((code) => {
      if (code) process.exitCode = code;
    })
    .catch((error) => {
      process.stderr.write(`ERROR: ${error?.message ?? error}\n`);
      process.exitCode = 1;
    });
}
