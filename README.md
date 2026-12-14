# Ultrathink Data for n8n

Run store checks, look up public notices and compare web results in a workflow. Version 2.1 adds public tenders, EU website signals and the UCP benchmark. Existing operation IDs and the gateway response shape are preserved.

## Install on self-hosted n8n

**[n8n-nodes-ultrathink-data](https://www.npmjs.com/package/n8n-nodes-ultrathink-data)** is available on npm. For the tested version, use `n8n-nodes-ultrathink-data@2.1.1`.

1. As an instance owner or admin, open **Instance settings → Community nodes → Install**.
2. Enter `n8n-nodes-ultrathink-data@2.1.1`. Review the [community node permissions and risks](https://docs.n8n.io/integrations/community-nodes/risks/) before installing.
3. Search for **Ultrathink Data Intelligence** in the node picker. Add an **Ultrathink Labs Data API** credential, then try the [store comparison](#try-a-store-comparison).

For a [manual installation](https://docs.n8n.io/integrations/community-nodes/installation/manual-install/) with the default user folder, run these commands as the account that runs n8n. Restart n8n and its workers after installing the same version on every host.

```sh
mkdir -p ~/.n8n/nodes
cd ~/.n8n/nodes && npm install --prefix "$PWD" --ignore-scripts --legacy-peer-deps --save-exact n8n-nodes-ultrathink-data@2.1.1
```

### Install from a verified archive

If you use pre-downloaded packages, get the compiled archive from [GitHub Releases](https://github.com/ijgc1020/n8n-nodes-ultrathink-data/releases/tag/v2.1.1). Choose one installation method per host.

1. Download **n8n-nodes-ultrathink-data-2.1.1.tgz** and **SHA256SUMS.txt** from the release assets. Verify the archive digest before installation. The automatic source archives lack the compiled node.
2. As the account that runs n8n, place the file in the persistent nodes directory. For the [default installation](https://docs.n8n.io/integrations/community-nodes/installation/manual-install/), use the commands below. Adjust the download path and user folder for your host.
3. Restart n8n and any workers with the same package installed. Search the node picker for **Ultrathink Data Intelligence**.

```sh
(
  set -e
  cd ~/Downloads
  sha256sum -c SHA256SUMS.txt
  mkdir -p ~/.n8n/nodes/releases
  cp n8n-nodes-ultrathink-data-2.1.1.tgz ~/.n8n/nodes/releases/
  cd ~/.n8n/nodes
  npm install --prefix "$PWD" --ignore-scripts --legacy-peer-deps ./releases/n8n-nodes-ultrathink-data-2.1.1.tgz
)
```

Keep the archive at that path for reinstalls. The host supplies `n8n-workflow`. This package has no runtime dependencies of its own. Manual installs use `--legacy-peer-deps` to avoid pulling in a second workflow engine. Use the Node.js version supported by your n8n host.

## Try a store comparison

1. Connect a **Manual Trigger** to **Ultrathink Data Intelligence**. Select **Compare Two Brands Head-to-Head on Google UCP & GEO**.
2. Select your gateway credential. Enter the two public domains without URL paths. Run the node.
3. Check `data[0]` before branching. Route missing rows, `error`, `partial: true` or a missing `winner` to review or retry. An incomplete response can have a null score margin.
4. For a complete response, inspect `summary`, `domain_a`, `domain_b` and `score_margin`. The `winner` field names the higher-scoring domain or returns `tie`.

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
| Review filings | `secForm4Buys` | Purchase threshold and filing limit. [Code P](https://www.sec.gov/edgar/searchedgar/ownershipformcodes.html) can include private purchases |
| Search trial records | `biotechCatalysts` | Condition and result limit |

All 18 operations use GET. Query parameters can appear in service logs. Use public inputs only. The service may return an empty `data` array or an item with `error`. For lists, use **Split Out** on `data` after checking the response. Treat drafts, estimates and recall matches as review aids.

[Gateway API schema](https://api.eurocompliancestudio.com/openapi.json) · [Example workflows](https://github.com/ijgc1020/ultrathink-labs-hub/tree/main/n8n_templates) · [Studio](https://eurocompliancestudio.com/)

## Development

Use Node.js 22 or later for release checks. From a clean checkout, run

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm pack
```

The lockfile pins the compiler and development types. The tests check all 18 routes, credential handling and the exact archive contents. They also install the tarball into a temporary offline project and load both the node and its credential without a gateway key. `npm pack` builds the distribution before packaging.
