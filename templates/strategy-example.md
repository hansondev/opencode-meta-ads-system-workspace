# Example Strategy Handoff

This is a sample strategy document used by validators and templates. Replace
the example values with approved business facts before any live use.

# READY FOR /meta-ads HANDOFF

```yaml
strategy_id: 2026-12-24-example
currency: USD
campaigns:
  - name: LEADS_EXAMPLE-US_2026-12-24
    objective: OUTCOME_LEADS
    daily_budget_minor: 5000
    duration_days: 14
    optimization_goal: OFFSITE_CONVERSIONS
    promoted_object:
      custom_conversion_id: "123456789"
    ad_sets:
      - name: LEADS-EXAMPLE_US_25-55_TEST
        targeting:
          geo_locations: {countries: [US]}
          age_min: 25
          age_max: 55
        creatives:
          - name: EXAMPLE_STAT_V01
            format: static
            asset_path: ./assets/creatives/2026-12-24-example/example.png
            primary_text: "Plan your next move with a clear, example-led offer."
            headline: "Example Offer for US Leads"
            cta: LEARN_MORE
            link_url: "https://example.com/?utm_source=meta&utm_campaign=example&utm_content=example_stat_v01"
kill_thresholds:
  - metric: CPL
    ceiling_major: 25
    after_spend_major: 200
scale_thresholds:
  - metric: ROAS
    floor: 2.5
    after_spend_major: 500
    action: review_and_scale
tracking:
  pixel_id: "1234567890"
  custom_conversion_id: "123456789"
  attribution_window: "7d_click"
  required_utms: [source, campaign, content]
```
