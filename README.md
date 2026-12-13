# Ultrathink Data for n8n

Run store checks, look up public notices and compare web results in a workflow. Version 2.1 adds public tenders, EU website signals and the UCP benchmark. Existing operation IDs and the gateway response shape are preserved.

## Try a store comparison

1. Install `n8n-nodes-ultrathink-data` in an n8n environment that permits community nodes. For development, build the source below and load the package in a local test instance.
2. Connect a **Manual Trigger** to **Ultrathink Data Intelligence**. Select **Compare Two Brands Head-to-Head on Google UCP & GEO**.
3. Select your gateway credential. Enter the two public domains without URL paths. Run the node.
4. Inspect `data[0].summary` and `data[0].domain_a`. To branch on a result, first check that the row exists and has no error. A missing response is not a zero score.

## Authentication

The **Ultrathink Labs Data API** credential sends a direct key as `X-API-Key` to `https://api.eurocompliancestudio.com`. Change the base URL only for a gateway you control. The credential test calls `GET /v1/auth-check` and rejects an explicit `valid: false` response. Use the final HTTPS address. The credential checks the configured origin and the effective destination before attaching the header. Cross-origin targets, plaintext HTTP and redirects are blocked.

Subscriptions through [RapidAPI](https://rapidapi.com/IanG-0DoZ8MW2-/api/ultrathink-edge-data-seo-geo-api/pricing) use the RapidAPI proxy. Use a separate HTTP Request node configured for that proxy and its own credential. Keep keys out of workflow JSON.

## Operation guide

| Task | Operation ID | Inputs and result |
| --- | --- | --- |
| Check a site | `euSiteCompliance` | Public URL, observed accessibility and privacy signals |
| Draft a statement | `bfsgStatement` | URL, company, language, public contact address. Replace placeholders and review the draft |
| Search tenders | `euTedTenders` | Optional keyword and three-letter buyer country codes (DEU,FRA), 1–90 days, up to 50 notices |
| Review a benchmark | `ucpLeaderboard` | Stored sample in `data[0].rows` with metadata |
| Audit a store | `ucpAudit` | UCP, A2A, llms.txt and related signals |
| Compare stores | `ucpCompare` | Two domains and a side-by-side result |
| Inspect a catalog | `shopifyCatalog` | Public products, prices and availability |
| Review recall notices | `globalRecalls` | Search by keyword or use FR for GTIN. Check each candidate against its official source |
| Estimate duties | `importDutyCalc` | Commodity code, value, origin and destination. Verify estimates independently |
| Review search metadata | `seoGeoAudit` | Public page URLs |
| Find open roles | `atsJobs` | ATS company slugs and keywords |
| Inspect a domain | `enrichDomain` | Published contact and technology fields |
| Follow a topic | `googleNews` | Query and time window |
| Read app reviews | `appStoreReviews` | App IDs and country codes |
| Find podcast feeds | `podcastLeads` | Topic keywords |
| Retrieve publication posts | `substackPosts` | Public newsletter URLs |
| Review filings | `secForm4Buys` | Purchase threshold and filing limit |
| Search trial records | `biotechCatalysts` | Condition and result limit |

All 18 operations use GET. Query parameters can appear in service logs. Use public inputs only. The service may return an empty `data` array or an item with `error`. For lists, use **Split Out** on `data` after checking the response. Treat drafts, estimates and recall matches as review aids.

[Gateway API schema](https://api.eurocompliancestudio.com/openapi.json) · [Example workflows](https://github.com/ijgc1020/ultrathink-labs-hub/tree/main/n8n_templates) · [Studio](https://eurocompliancestudio.com/)

## Development

Use Node.js 20.15 or later. Run `npm install`, `npm test`, then `npm pack`. Tests compile the node, load the distribution, and check routing, credential rules and operation inputs offline. There are no bundled runtime dependencies. Publication and store review are separate steps.
