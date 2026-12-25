import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  MCP_PROVIDER,
  MCP_SERVER,
  OUTPUT_FILES,
  aggregateByAdvertiser,
  buildOutputPaths,
  buildRunManifest,
  buildTop10Handoff,
  compileEvidence,
  normalizeAd,
  renderReport,
  runCli,
  sanitizeLabel,
  scoreThreat,
  threatLabel,
} from "../scripts/competitor-discovery.mjs";

const SCRIPT_PATH = fileURLToPath(
  new URL("../scripts/competitor-discovery.mjs", import.meta.url),
);

function runCliProcess(args) {
  return spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    encoding: "utf8",
    timeout: 15000,
  });
}

function sampleInput() {
  return {
    mode: "pages",
    label: "noom",
    countries: ["US"],
    active_status: "all",
    terms: [],
    page_ids: ["123"],
    segment: null,
    backend: { backend: "browser", costs_money_per_request: false },
    calls: [
      {
        tool: "backend_status",
        args: {},
        result: { backend: "browser", costs_money_per_request: false },
      },
      {
        tool: "list_advertisers",
        args: { query: "Noom", country: "US" },
        result: {
          count: 1,
          advertisers: [
            { page_id: "123", name: "Noom", likes: 1000, verified: true, category: "App", ads_seen: 55 },
          ],
        },
      },
      {
        tool: "search_ads",
        args: { page_id: "123", country: "US", active_status: "active", limit: 200 },
        result: {
          backend: "browser",
          count: 1,
          total_available: 5,
          has_more: true,
          ads: [
            {
              library_id: "a1",
              advertiser: "Noom",
              page_id: "123",
              active: true,
              started: "2026-10-24T00:00:00Z",
              days_active: 62,
              platforms: ["facebook", "instagram"],
              format: "IMAGE",
              cta: "SHOP_NOW",
              landing_domain: "noom.com",
              body: "Lose 30 pounds without willpower",
            },
          ],
        },
      },
      {
        tool: "search_ads",
        args: { page_id: "123", country: "US", active_status: "inactive", limit: 200 },
        result: {
          backend: "browser",
          count: 1,
          total_available: 1,
          has_more: false,
          ads: [
            {
              library_id: "a2",
              advertiser: "Noom",
              page_id: "123",
              active: false,
              started: "2026-01-01T00:00:00Z",
              stopped: "2026-06-01T00:00:00Z",
              days_active: 151,
              format: "VIDEO",
              cta: "LEARN_MORE",
              landing_domain: "go.noom.com",
              body: "A previously running ad",
            },
          ],
        },
      },
      {
        tool: "get_ad",
        args: { library_id: "a1", country: "US" },
        result: {
          found: true,
          ad: {
            library_id: "a1",
            snapshot: {
              title: "Noom headline",
              link_url: "https://www.noom.com/weight-loss",
              original_image_url: "https://cdn.example.com/creative.jpg",
              cards: [
                {
                  title: "Card one",
                  body: "Card body",
                  cta: "SIGN_UP",
                  link_url: "https://go.noom.com/offer",
                  image_url: "https://cdn.example.com/card.jpg",
                },
              ],
            },
          },
        },
      },
      {
        tool: "view_ad_creative",
        args: { library_id: "a1", country: "US", limit: 3 },
        result: { note: "image payload omitted from evidence file" },
      },
    ],
    observations: [
      {
        library_id: "a1",
        tool: "view_ad_creative",
        summary: "Bright before/after photo with bold top caption",
        image_urls: ["https://cdn.example.com/observed.jpg"],
        image_count: 2,
      },
    ],
  };
}

test("sanitizeLabel produces safe path segments and strips traversal", () => {
  assert.equal(sanitizeLabel("Weight Loss / US!"), "weight-loss-us");
  assert.equal(sanitizeLabel("ai_coaching-v2"), "ai_coaching-v2");
  assert.equal(sanitizeLabel("../../etc/passwd"), "etc-passwd");
  assert.equal(sanitizeLabel("..\\..\\Windows\\System32"), "windows-system32");
  assert.equal(sanitizeLabel("   "), "scan");
  assert.equal(sanitizeLabel(null), "scan");
  assert.equal(sanitizeLabel("CON"), "con-scan");

  for (const raw of ["../../etc/passwd", "..\\..\\Windows", "<script>", "."]) {
    const safe = sanitizeLabel(raw);
    assert.ok(!safe.includes("/"), `no slash in ${safe}`);
    assert.ok(!safe.includes("\\"), `no backslash in ${safe}`);
    assert.ok(!safe.includes(".."), `no dot-dot in ${safe}`);
    assert.match(safe, /^[a-z0-9_-]+$/);
  }
});

test("buildOutputPaths uses default label/path layout and rejects escapes", () => {
  const root = path.join(os.tmpdir(), "meta-ads-workspace-test");
  const date = new Date("2026-12-24T12:00:00Z");

  const defaults = buildOutputPaths({
    workspaceRoot: root,
    label: "AI Coaching / US",
    mode: "keywords",
    date,
  });
  assert.equal(
    defaults.outputDir,
    path.join(root, "research", "competitors", "ai-coaching-us", "2026-12-24-keywords"),
  );
  assert.equal(defaults.files.rawAds, path.join(defaults.outputDir, "raw-ads.json"));
  assert.equal(defaults.files.competitors, path.join(defaults.outputDir, "competitors.json"));
  assert.equal(defaults.files.report, path.join(defaults.outputDir, "report.md"));
  assert.equal(defaults.files.top10Handoff, path.join(defaults.outputDir, "top-10-handoff.json"));
  assert.equal(defaults.files.runManifest, path.join(defaults.outputDir, "run-manifest.json"));

  const override = buildOutputPaths({
    workspaceRoot: root,
    outputDir: "research/competitors/custom/run",
  });
  assert.equal(override.outputDir, path.join(root, "research", "competitors", "custom", "run"));

  for (const bad of [
    "../outside",
    "research/competitors/../../secret",
    path.join(root, "..", "sibling"),
    path.join(os.tmpdir(), "elsewhere", "run"),
  ]) {
    assert.throws(
      () => buildOutputPaths({ workspaceRoot: root, outputDir: bad }),
      /research\/competitors/,
      `expected rejection for ${bad}`,
    );
  }
});

test("normalizeAd extracts advertiser, creative, copy, links, images and account fields only when returned", () => {
  const ad = normalizeAd(
    {
      library_id: "111",
      advertiser: "Noom",
      page_id: "102201386497398",
      active: true,
      started: "2026-10-24T00:00:00Z",
      days_active: 61,
      platforms: ["facebook"],
      format: "image",
      cta: "SHOP_NOW",
      landing_domain: "noom.com",
      body: "Lose 30 pounds without willpower",
      snapshot: {
        title: "Noom headline",
        link_url: "https://www.noom.com/weight-loss",
        original_image_url: "https://cdn.example.com/creative.jpg",
        cards: [
          {
            title: "Card headline",
            body: "Card body",
            cta: "LEARN_MORE",
            link_url: "https://go.noom.com/offer",
            image_url: "https://cdn.example.com/card.jpg",
          },
        ],
      },
    },
    {
      now: new Date("2026-12-24T00:00:00Z"),
      sources: { search: true, get_ad: true, view_ad_creative: false },
      observations: [
        {
          library_id: "111",
          summary: "Bold before/after image",
          image_urls: ["https://cdn.example.com/observed.jpg"],
        },
      ],
    },
  );

  assert.equal(ad.library_id, "111");
  assert.equal(ad.advertiser, "Noom");
  assert.equal(ad.advertiser_id, "102201386497398");
  assert.equal(ad.page_id, "102201386497398");
  assert.equal(ad.ad_account_id, null, "public Page ID is not an ad account ID");
  assert.equal(ad.active, true);
  assert.equal(ad.status, "active");
  assert.equal(ad.days_active, 61);
  assert.equal(ad.format, "IMAGE");
  assert.equal(ad.cta, "SHOP_NOW");
  assert.equal(ad.landing_domain, "noom.com");
  assert.deepEqual(ad.headlines, ["Noom headline", "Card headline"]);
  assert.equal(ad.headline, "Noom headline");
  assert.deepEqual(ad.destination_links, [
    "https://www.noom.com/weight-loss",
    "https://go.noom.com/offer",
  ]);
  assert.deepEqual(ad.image_urls, [
    "https://cdn.example.com/creative.jpg",
    "https://cdn.example.com/card.jpg",
    "https://cdn.example.com/observed.jpg",
  ]);
  assert.equal(ad.cards[0].cta, "LEARN_MORE");
  assert.match(ad.creative_notes, /Bold before\/after image/);
  assert.equal(ad.ad_library_url, "https://www.facebook.com/ads/library/?id=111");
  assert.deepEqual(ad.evidence, { search: true, get_ad: true, view_ad_creative: true });

  const withAccount = normalizeAd({
    library_id: "222",
    page_id: "9",
    ad_account_id: "act_123",
    active: false,
    headline: "H",
    body: "B",
  });
  assert.equal(withAccount.ad_account_id, "act_123");
  assert.equal(withAccount.status, "inactive");
});

test("aggregateByAdvertiser aggregates active/history counts, longevity, domains, account IDs and hooks", () => {
  const now = new Date("2026-12-24T00:00:00Z");
  const ads = [
    {
      library_id: "111",
      page_id: "102201386497398",
      page_name: "Noom",
      active: true,
      start_date: "2026-10-24T00:00:00Z",
      days_active: 61,
      targeted_or_reached_countries: ["US", "CA"],
      link_url: "https://www.noom.com/weight-loss",
      snapshot: {
        title: "Noom hook",
        body: "Lose 30 pounds without willpower",
      },
    },
    {
      library_id: "114",
      pageId: "102201386497398",
      pageName: "Noom",
      active: true,
      days_active: 14,
      targetedOrReachedCountries: ["US"],
      snapshot: {
        title: "Noom hook",
        body: "Lose 30 pounds without willpower",
      },
    },
    {
      library_id: "113",
      page_id: "102201386497398",
      page_name: "Noom",
      active: false,
      days_active: 200,
      targeted_or_reached_countries: ["US"],
      snapshot: {
        title: "Old Noom hook",
        body: "A previously running hook",
        link_url: "https://go.noom.com/offer?x=1",
      },
    },
    {
      library_id: "115",
      page_id: "102201386497398",
      page_name: "Noom",
      active: true,
      days_active: 4,
      targeted_or_reached_countries: ["US"],
      snapshot: { title: "Dynamic", body: "Lose weight with Noom {{first_name}}" },
    },
    {
      library_id: "999",
      page_id: "999",
      active: true,
      days_active: 23,
      targeted_or_reached_countries: ["GB"],
      snapshot: {
        body: "Second advertiser hook",
        link_url: "https://www.example.com/lp",
      },
    },
    { page_name: "No Page", days_active: 1 },
  ];

  const coverage = [
    { tool: "search_ads", args: { page_id: "102201386497398", active_status: "active" }, returned: 3, total_available: 5, has_more: true },
    { tool: "search_ads", args: { page_id: "999", active_status: "active" }, returned: 1 },
  ];
  const lookups = new Map([["102201386497398", { page_id: "102201386497398", ads_seen: 55 }]]);
  const advertisers = aggregateByAdvertiser(ads, { now, coverage, advertiserLookups: lookups });
  assert.equal(advertisers.length, 2);

  const noom = advertisers.find((item) => item.page_id === "102201386497398");
  assert.ok(noom);
  assert.equal(noom.page_name, "Noom");
  assert.equal(noom.page_url, "https://www.facebook.com/102201386497398");
  assert.equal(noom.ad_count, 4);
  assert.equal(noom.active_ad_count, 3);
  assert.equal(noom.inactive_ad_count, 1);
  assert.equal(noom.unknown_status_ad_count, 0);
  assert.equal(noom.ad_account_id, null);
  assert.equal(noom.max_days_active, 200);
  assert.equal(noom.min_days_active, 4);
  assert.deepEqual(noom.countries, ["CA", "US"]);
  assert.deepEqual(noom.link_domains, ["go.noom.com", "noom.com"]);
  assert.equal(noom.unique_hooks.length, 2);
  assert.equal(noom.unique_hooks[0].days, 200);
  assert.equal(noom.unique_hooks[0].active, false);
  assert.equal(noom.unique_hooks[0].headline, "Old Noom hook");
  assert.equal(noom.unique_hooks[1].days, 61);
  assert.equal(noom.unique_hooks[1].body, "Lose 30 pounds without willpower");
  assert.equal(noom.search_coverage.length, 1);
  assert.equal(noom.advertiser_directory.ads_seen, 55);
  assert.equal(noom.threat_score, scoreThreat(noom));
  // Longevity 40 (200d) + active volume 5 (3 active) + countries 10 (2) = 55.
  assert.equal(noom.threat_score, 55);
  assert.equal(noom.threat_label, "Top Threat");
  assert.ok(!noom.unique_hooks.some((hook) => hook.body.includes("{{")));

  const second = advertisers.find((item) => item.page_id === "999");
  assert.ok(second);
  assert.equal(second.page_name, "Page 999");
  assert.equal(second.ad_count, 1);
  assert.equal(second.active_ad_count, 1);
  assert.equal(second.max_days_active, 23);
  assert.deepEqual(second.countries, ["GB"]);
  assert.deepEqual(second.link_domains, ["example.com"]);
  assert.equal(second.unique_hooks[0].body, "Second advertiser hook");
  assert.equal(second.threat_score, 15);
  assert.equal(second.threat_label, "Noise");

  assert.deepEqual(aggregateByAdvertiser([]), []);
});

test("scoreThreat applies longevity, active ad-count and country bands", () => {
  assert.equal(
    scoreThreat({
      max_days_active: 200,
      active_ad_count: 120,
      countries: ["US", "CA", "AU", "GB", "DE"],
    }),
    95,
  );
  assert.equal(
    scoreThreat({
      max_days_active: 60,
      ad_count: 20,
      countries: ["US", "CA"],
    }),
    65,
  );
  assert.equal(scoreThreat({ max_days_active: 30, ad_count: 5, countries: ["US"] }), 40);
  assert.equal(scoreThreat({ max_days_active: 14, ad_count: 2, countries: [] }), 15);
  assert.equal(scoreThreat({ max_days_active: 0, ad_count: 1, countries: [] }), 0);
  assert.equal(scoreThreat({ max_days_active: 0, active_ad_count: 0, inactive_ad_count: 500, countries: ["US"] }), 5);
  assert.equal(scoreThreat({}), 0);

  assert.equal(threatLabel(50), "Top Threat");
  assert.equal(threatLabel(49), "Watch List");
  assert.equal(threatLabel(25), "Watch List");
  assert.equal(threatLabel(24), "Noise");
});

test("compileEvidence merges MCP search, detail and visual evidence with coverage metadata", () => {
  const compiled = compileEvidence(sampleInput(), { now: new Date("2026-12-24T12:00:00Z") });

  assert.equal(compiled.mode, "pages");
  assert.equal(compiled.label, "noom");
  assert.equal(compiled.activeStatus, "all");
  assert.equal(compiled.ads.length, 2);

  const activeAd = compiled.ads.find((ad) => ad.library_id === "a1");
  assert.ok(activeAd);
  assert.equal(activeAd.advertiser, "Noom");
  assert.equal(activeAd.active, true);
  assert.equal(activeAd.headline, "Noom headline");
  assert.equal(activeAd.cta, "SHOP_NOW");
  assert.deepEqual(activeAd.headlines, ["Noom headline", "Card one"]);
  assert.ok(activeAd.destination_links.includes("https://www.noom.com/weight-loss"));
  assert.ok(activeAd.destination_links.includes("https://go.noom.com/offer"));
  assert.ok(activeAd.image_urls.includes("https://cdn.example.com/creative.jpg"));
  assert.ok(activeAd.image_urls.includes("https://cdn.example.com/observed.jpg"));
  assert.match(activeAd.creative_notes, /Bright before\/after/);
  assert.deepEqual(activeAd.evidence, { search: true, get_ad: true, view_ad_creative: true });

  const inactiveAd = compiled.ads.find((ad) => ad.library_id === "a2");
  assert.ok(inactiveAd);
  assert.equal(inactiveAd.active, false);
  assert.equal(inactiveAd.days_active, 151);
  assert.equal(inactiveAd.format, "VIDEO");

  const advertiser = compiled.advertisers[0];
  assert.equal(advertiser.page_id, "123");
  assert.equal(advertiser.page_name, "Noom");
  assert.equal(advertiser.ad_count, 2);
  assert.equal(advertiser.active_ad_count, 1);
  assert.equal(advertiser.inactive_ad_count, 1);
  assert.equal(advertiser.ad_account_id, null);
  assert.equal(advertiser.advertiser_directory.ads_seen, 55);
  assert.equal(advertiser.search_coverage.length, 2);
  assert.equal(advertiser.unique_hooks.length, 2);
  assert.ok(advertiser.unique_hooks.some((hook) => hook.headline === "Noom headline"));
  assert.ok(advertiser.unique_hooks.some((hook) => hook.body === "A previously running ad"));

  assert.equal(compiled.coverage.length, 2);
  const activeCoverage = compiled.coverage.find((item) => item.args.active_status === "active");
  assert.equal(activeCoverage.returned, 1);
  assert.equal(activeCoverage.total_available, 5);
  assert.equal(activeCoverage.has_more, true);
  assert.equal(activeCoverage.complete, false);
  const inactiveCoverage = compiled.coverage.find((item) => item.args.active_status === "inactive");
  assert.equal(inactiveCoverage.complete, true);

  assert.equal(compiled.manifest.provider, MCP_PROVIDER);
  assert.equal(compiled.manifest.mcp_server, MCP_SERVER);
  assert.equal(compiled.manifest.backend.backend, "browser");
  assert.equal(compiled.manifest.active_status, "all");
  assert.ok(compiled.manifest.tools_used.includes("search_ads"));
  assert.ok(compiled.manifest.tools_used.includes("get_ad"));
  assert.ok(compiled.manifest.tools_used.includes("view_ad_creative"));
  assert.ok(compiled.manifest.limitations.some((line) => /incomplete coverage/.test(line)));
  assert.ok(compiled.manifest.limitations.some((line) => /view_ad_creative/.test(line)));
  assert.equal(compiled.manifest.counts.raw_ads, 2);
  assert.deepEqual(compiled.manifest.page_ids, ["123"]);

  assert.equal(compiled.handoff.length, 1);
  assert.equal(compiled.handoff[0].ad_account_id, null);
  assert.equal(compiled.handoff[0].active_ad_count, 1);
  assert.equal(compiled.handoff[0].inactive_ad_count, 1);
  const hook = compiled.handoff[0].top_hooks.find((item) => item.library_id === "a1");
  assert.ok(hook);
  assert.equal(hook.headline, "Noom headline");
  assert.equal(hook.cta, "SHOP_NOW");
  assert.ok(hook.image_urls.includes("https://cdn.example.com/observed.jpg"));
  assert.match(hook.creative_notes, /Bright before\/after/);
});

test("renderReport includes MCP provider, status counts, rich hooks, coverage and disclaimer", () => {
  const compiled = compileEvidence(sampleInput(), { now: new Date("2026-12-24T12:00:00Z") });
  const report = compiled.report;

  assert.match(report, /^# Competitor Intelligence: noom/);
  assert.match(report, /\*\*Provider:\*\* meta-ads-library MCP \(meta-ads-library\) \(backend: browser\)/);
  assert.match(report, /\*\*Ad status collected:\*\* all/);
  assert.match(report, /Ad longevity and ad volume are research signals/);
  assert.doesNotMatch(report, /almost certainly profitable/i);
  assert.match(report, /\*\*Advertiser Page ID\*\*: 123/);
  assert.match(report, /\*\*Ad account ID\*\*: not returned by Ad Library MCP/);
  assert.match(report, /\*\*Active ads observed\*\*: 1/);
  assert.match(report, /\*\*Inactive \/ previously ran observed\*\*: 1/);
  assert.match(report, /\*\*Total ads observed\*\*: 2/);
  assert.match(report, /\*\*Meta-reported search totals\*\*: active\/US: 1 returned, total\\_available=5, has\\_more=true/);
  assert.match(report, /Noom headline/);
  assert.match(report, /CTA: SHOP\\_NOW/);
  assert.match(report, /Image: https:\/\/cdn\.example\.com\/creative\.jpg/);
  assert.match(report, /Creative observation: Bright before\/after photo/);
  assert.match(report, /https:\/\/www\.facebook\.com\/ads\/library\/\?id=a1/);
  assert.match(report, /## Search Coverage/);
  assert.match(report, /\| search\\_ads \| page\\_id 123 \| US \| active \| 1 \| 1 \| 5 \| true \|/);
  assert.match(report, /## Limitations/);

  const empty = compileEvidence(
    {
      mode: "pages",
      label: "empty",
      calls: [
        {
          tool: "search_ads",
          args: { page_id: "1", country: "US", active_status: "active" },
          result: { count: 0, total_available: 0, has_more: false, ads: [] },
        },
      ],
    },
    { now: new Date("2026-12-24T12:00:00Z") },
  );
  assert.match(empty.report, /\*\*Total advertisers:\*\* 0/);
  assert.match(empty.report, /_None identified\._/);
  assert.equal(empty.manifest.counts.raw_ads, 0);
  assert.equal(empty.coverage[0].complete, true);
});

test("compileEvidence infers keyword/pages metadata and active status from MCP call args", () => {
  const compiled = compileEvidence({
    label: "weight-loss",
    calls: [
      {
        tool: "search_ads",
        args: { query: "lose weight", country: "GB", active_status: "active" },
        result: { ads: [] },
      },
      {
        tool: "search_ads",
        args: { query: "GLP-1", country: "US", active_status: "inactive" },
        result: { ads: [] },
      },
    ],
  });
  assert.equal(compiled.mode, "keywords");
  assert.equal(compiled.activeStatus, "mixed");
  assert.deepEqual(compiled.terms, ["lose weight", "GLP-1"]);
  assert.deepEqual(compiled.countries, ["US"]);
  assert.equal(compiled.manifest.backend, null);
});

test("buildTop10Handoff returns ranked rich summaries with required fields", () => {
  const advertisers = Array.from({ length: 12 }, (_, i) => ({
    page_id: String(1000 + i),
    page_name: `Advertiser ${String(i + 1).padStart(2, "0")}`,
    ad_count: 2 + i,
    active_ad_count: 1 + i,
    inactive_ad_count: 1,
    unknown_status_ad_count: 0,
    max_days_active: 15 + i * 20,
    min_days_active: 5,
    countries: i % 3 === 0 ? ["US", "CA", "GB", "AU", "DE"] : ["US"],
    link_domains: [`adv${i}.com`],
    unique_hooks: Array.from({ length: 7 }, (_, h) => ({
      days: 100 - h,
      active: h % 2 === 0,
      format: "IMAGE",
      headline: `Headline ${h}`,
      title: `Headline ${h}`,
      body: `Body ${h}`,
      cta: "SHOP_NOW",
      link_url: `https://adv${i}.com/${h}`,
      landing_url: `https://adv${i}.com/${h}`,
      destination_links: [`https://adv${i}.com/${h}`],
      image_urls: [`https://cdn.adv${i}.com/${h}.jpg`],
      creative_notes: null,
      library_id: `${i}${h}`,
      archive_id: `${i}${h}`,
    })),
  }));
  advertisers.push({
    page_id: "zero",
    page_name: "Zero Ads",
    ad_count: 0,
    active_ad_count: 0,
    inactive_ad_count: 0,
    max_days_active: 999,
    countries: ["US"],
    link_domains: [],
    unique_hooks: [],
  });

  const handoff = buildTop10Handoff(advertisers);
  assert.equal(handoff.length, 10);
  assert.ok(handoff.every((entry) => entry.page_id !== "zero"));
  assert.deepEqual(
    handoff.map((entry) => entry.rank),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
  for (let i = 0; i < handoff.length - 1; i += 1) {
    assert.ok(handoff[i].threat_score >= handoff[i + 1].threat_score);
  }
  for (const field of [
    "advertiser_id",
    "page_id",
    "page_name",
    "ad_account_id",
    "active_ad_count",
    "inactive_ad_count",
    "ad_count",
    "max_days_active",
    "countries",
    "link_domains",
    "top_hooks",
  ]) {
    assert.ok(field in handoff[0], `missing handoff field ${field}`);
  }
  assert.equal(handoff[0].top_hooks.length, 5);
  assert.equal(handoff[0].top_hooks[0].headline, "Headline 0");
  assert.equal(handoff[0].top_hooks[0].cta, "SHOP_NOW");
  assert.equal(handoff[0].top_hooks[0].image_urls[0], "https://cdn.adv9.com/0.jpg");
  assert.match(handoff[0].top_hooks[0].ad_library_url, /facebook\.com\/ads\/library\/\?id=/);
});

test("buildRunManifest records MCP metadata, calls, coverage, outputs and limitations", () => {
  const manifest = buildRunManifest({
    mode: "keywords",
    label: "AI Coaching / US",
    countries: ["US"],
    timestamp: new Date("2026-12-24T12:00:00Z"),
    terms: ["AI bootcamp", "AI cohort"],
    pageIds: [],
    activeStatus: "all",
    backend: { backend: "browser", costs_money_per_request: false },
    calls: [
      { tool: "backend_status", args: {} },
      { tool: "search_ads", args: { query: "AI bootcamp", country: "US" }, returned: 2 },
    ],
    coverage: [{ tool: "search_ads", returned: 2, has_more: false }],
    ads: [{ id: 1 }, { id: 2 }],
    advertisers: [{ page_id: "1" }],
  });

  assert.equal(manifest.mode, "keywords");
  assert.equal(manifest.label, "ai-coaching-us");
  assert.deepEqual(manifest.countries, ["US"]);
  assert.equal(manifest.timestamp, "2026-12-24T12:00:00.000Z");
  assert.equal(manifest.provider, MCP_PROVIDER);
  assert.equal(manifest.mcp_server, MCP_SERVER);
  assert.equal(manifest.backend.backend, "browser");
  assert.equal(manifest.active_status, "all");
  assert.equal(manifest.actor, undefined);
  assert.equal(manifest.apify_runs, undefined);
  assert.deepEqual(manifest.tools_used, ["backend_status", "search_ads"]);
  assert.equal(manifest.calls.length, 2);
  assert.equal(manifest.coverage.length, 1);
  assert.equal(manifest.segment, null);
  assert.deepEqual(manifest.terms, ["AI bootcamp", "AI cohort"]);
  assert.deepEqual(manifest.page_ids, []);
  assert.deepEqual(manifest.outputs, OUTPUT_FILES);
  assert.deepEqual(manifest.counts, { raw_ads: 2, advertisers: 1 });
  assert.ok(Array.isArray(manifest.limitations));
  assert.ok(manifest.limitations.some((line) => /not proof of profitability/i.test(line)));
  assert.ok(manifest.limitations.some((line) => /ad account ID/i.test(line)));

  const pageManifest = buildRunManifest({
    mode: "pages",
    label: "noom",
    countries: ["ALL"],
    pageIds: ["102201386497398"],
  });
  assert.deepEqual(pageManifest.page_ids, ["102201386497398"]);
  assert.deepEqual(pageManifest.terms, []);
});

test("--help describes the MCP workflow without requiring input or credentials", () => {
  const result = runCliProcess(["--help"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Usage:/);
  assert.match(result.stdout, /--input/);
  assert.match(result.stdout, /meta-ads-library/);
  assert.match(result.stdout, /search_ads/);
  assert.match(result.stdout, /get_ad/);
  assert.doesNotMatch(result.stdout, /APIFY_TOKEN|Apify actor/);
});

test("CLI requires an input file and rejects invalid input before writing", () => {
  const missing = runCliProcess(["--label", "test"]);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Missing --input/);

  const absent = runCliProcess(["--input", path.join(os.tmpdir(), "no-such-mcp-evidence-file.json")]);
  assert.notEqual(absent.status, 0);
  assert.match(absent.stderr, /Could not read --input/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "meta-mcp-bad-"));
  const badJson = path.join(dir, "bad.json");
  fs.writeFileSync(badJson, "{not-json", "utf8");
  const invalid = runCliProcess(["--input", badJson]);
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /not valid JSON/);
});

test("CLI rejects --output-dir traversal before writing", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "meta-mcp-traversal-"));
  const inputPath = path.join(dir, "input.json");
  fs.writeFileSync(inputPath, JSON.stringify(sampleInput()), "utf8");
  const result = runCliProcess(["--input", inputPath, "--output-dir", "../outside"]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /research\/competitors/);
  assert.equal(fs.existsSync(path.join(dir, "..", "outside")), false);
});

test("runCli writes all five outputs from MCP evidence inside the workspace", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "meta-mcp-workspace-"));
  const inputDir = fs.mkdtempSync(path.join(os.tmpdir(), "meta-mcp-input-"));
  const inputPath = path.join(inputDir, "mcp-collected.json");
  fs.writeFileSync(inputPath, JSON.stringify(sampleInput()), "utf8");
  const outputDir = path.join("research", "competitors", "noom", "2026-12-24-pages");
  const logs = [];

  const result = await runCli(
    ["--input", inputPath, "--output-dir", outputDir],
    {
      workspaceRoot: root,
      now: new Date("2026-12-24T12:00:00Z"),
      log: (message) => logs.push(message),
    },
  );

  assert.equal(result.exitCode, 0, result.error);
  const out = path.join(root, outputDir);
  for (const file of Object.values(OUTPUT_FILES)) {
    assert.ok(fs.existsSync(path.join(out, file)), `expected ${file}`);
  }
  const rawAds = JSON.parse(fs.readFileSync(path.join(out, "raw-ads.json"), "utf8"));
  const advertisers = JSON.parse(fs.readFileSync(path.join(out, "competitors.json"), "utf8"));
  const handoff = JSON.parse(fs.readFileSync(path.join(out, "top-10-handoff.json"), "utf8"));
  const manifest = JSON.parse(fs.readFileSync(path.join(out, "run-manifest.json"), "utf8"));
  const report = fs.readFileSync(path.join(out, "report.md"), "utf8");

  assert.equal(rawAds.length, 2);
  assert.equal(advertisers[0].page_name, "Noom");
  assert.equal(handoff[0].active_ad_count, 1);
  assert.equal(manifest.provider, MCP_PROVIDER);
  assert.equal(manifest.backend.backend, "browser");
  assert.match(report, /meta-ads-library MCP/);
  assert.ok(logs.some((line) => /DONE: 1 advertisers from 2 normalized MCP ads/.test(line)));
});

test("renderReport escapes markdown and unsafe link schemes", () => {
  const report = renderReport({
    label: "Bad\n# Heading",
    mode: "keywords",
    advertisers: [
      {
        page_id: "123\n## injected",
        page_name: "Evil\n## injected *name*",
        ad_count: 2,
        active_ad_count: 2,
        inactive_ad_count: 0,
        max_days_active: 30,
        min_days_active: 1,
        countries: ["US", "evil\n## injected"],
        threat_score: 30,
        threat_label: "Watch List",
        search_coverage: [
          {
            args: { page_id: "123", active_status: "active", country: "US" },
            returned: 2,
            total_available: 10,
            has_more: true,
          },
        ],
        unique_hooks: [
          {
            days: 30,
            active: true,
            headline: "hook [x] *bold*",
            body: "body\n## injected",
            link_url: "javascript:alert(1)",
            destination_links: ["javascript:alert(1)", "https://example.com/safe"],
            image_urls: ["javascript:alert(1)", "https://cdn.example.com/img.jpg"],
            library_id: "abc",
          },
          {
            days: 10,
            active: false,
            headline: "safe",
            body: "safe body",
            link_url: "https://example.com/landing",
            library_id: "def",
          },
        ],
      },
    ],
  });
  assert.ok(!report.includes("\n## injected"));
  assert.ok(!report.includes("javascript:alert(1)"));
  assert.ok(!report.includes("(javascript:"));
  assert.match(report, /\\#\\# injected/);
  assert.match(report, /Evil/);
  assert.match(report, /https:\/\/example\.com\/safe/);
  assert.match(report, /https:\/\/cdn\.example\.com\/img\.jpg/);
});

test("buildOutputPaths rejects output path escaping through a linked directory", (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "meta-link-"));
  const root = path.join(base, "workspace");
  const outside = path.join(base, "outside");
  fs.mkdirSync(path.join(root, "research", "competitors"), { recursive: true });
  fs.mkdirSync(outside, { recursive: true });
  const link = path.join(root, "research", "competitors", "link");
  try {
    fs.symlinkSync(outside, link, process.platform === "win32" ? "junction" : "dir");
  } catch {
    t.skip("directory links are not supported in this environment");
    return;
  }
  assert.throws(
    () => buildOutputPaths({ workspaceRoot: root, outputDir: "research/competitors/link/run" }),
    /research\/competitors/,
  );
});
