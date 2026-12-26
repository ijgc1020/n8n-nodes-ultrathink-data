# Ultrathink Data for n8n

Start with a commerce benchmark, run free-sandbox Decision Desk checks, compare two stores or look up public tenders. Both nodes offer the same 23 operations with zero runtime dependencies. Version 2.3.4 routes authenticated **Ultrathink Data Intelligence** `safeWebExtract` requests to `/v1/x402/web-extract` (supporting any public HTTPS site and `max_chars` up to 50,000 with a Pro/Polar key while keeping keyless **Ultrathink Public Data** on `/v1/demo/web-extract` capped at 12,000), enforces gateway-matched `< 1e12` bounds on `importDutyCalc` values, and unwraps `{ status: 200, body }` envelopes from `helpers.httpRequest` during strict fail-closed `/v1/auth-check?strict=1` credential verification.

| Choose this node | Where it sends requests | Setup |
| --- | --- | --- |
| **Ultrathink Public Data** | `https://api.eurocompliancestudio.com` | No gateway account or key. Starts with the stored UCP benchmark. |
| **Ultrathink Data Intelligence** | Your configured gateway | Requires a direct API key. Existing workflows keep their host, credentials, defaults and operation IDs. |

The public node sends GET requests to the hosted gateway. Enter public data only. Query parameters can appear in logs.

## Install on self-hosted n8n

Install **[n8n-nodes-ultrathink-data](https://www.npmjs.com/package/n8n-nodes-ultrathink-data)** from npm. If you run n8n in queue mode, use [manual installation](#manual-installation) on each host.

1. As an instance owner or admin, open **Instance settings → Community nodes → Install**.
2. Enter `n8n-nodes-ultrathink-data@2.3.4`. Review the [community node permissions and risks](https://docs.n8n.io/integrations/community-nodes/risks/) before installing.
3. Search for **Ultrathink Public Data** in the node picker and [run the benchmark](#first-run-without-a-key).

## First run without a key

1. Download and import the [manual benchmark workflow](https://github.com/ijgc1020/n8n-nodes-ultrathink-data/blob/v2.3.4/examples/public-benchmark.json), or connect **Manual Trigger** to **Ultrathink Public Data** in a new workflow.
2. Leave **Get the UCP Benchmark** selected and run the workflow manually. This reads a stored snapshot. It starts no schedule and runs no paid Actor.
3. Open the output and compare `data[0].measured_at_utc` with the date you need. Check `data[0].brands_audited` against `data[0].rows.length`. The outer `count` counts snapshots.

The benchmark is a dated sample of 100 selected brands, including EuroCompliance Studio. Check the top-level `partial` flag and `data[0].coverage` before comparing brands. Each `null` signal means that check was unavailable. See `row.unavailable` for details. A missing measurement is different from a negative result. Partial rows have a `null` score and no rank.

To keep only scored brands, add **Edit Fields**, create an array named `ranked` with this expression, then use **Split Out** on `ranked`.

```js
{{ $json.data[0].rows.filter(row => row.partial === false && Number.isFinite(row.score)) }}
```

## Manual installation

For a [manual installation](https://docs.n8n.io/integrations/community-nodes/installation/manual-install/) with the default user folder, run these commands as the account that runs n8n. Restart n8n and its workers after installing the same version on every host.

```sh
mkdir -p ~/.n8n/nodes
cd ~/.n8n/nodes && npm install --prefix "$PWD" --ignore-scripts --legacy-peer-deps --save-exact n8n-nodes-ultrathink-data@2.3.4
```

### Install from a verified archive

If you use pre-downloaded packages, get the compiled archive from [GitHub Releases](https://github.com/ijgc1020/n8n-nodes-ultrathink-data/releases/tag/v2.3.4). Choose one installation method per host.

1. Download **n8n-nodes-ultrathink-data-2.3.4.tgz** and **SHA256SUMS.txt** from the release assets. Verify the archive digest before installation. The automatic source archives lack the compiled nodes.
2. As the account that runs n8n, place the file in the persistent nodes directory. For the [default installation](https://docs.n8n.io/integrations/community-nodes/installation/manual-install/), use the commands below. Adjust the download path and user folder for your host.
3. Restart n8n and any workers with the same package installed. Search the node picker for **Ultrathink Public Data** to run the benchmark or **Ultrathink Data Intelligence** to use your own gateway.

```sh
(
  set -e
  cd ~/Downloads
  sha256sum -c SHA256SUMS.txt
  mkdir -p ~/.n8n/nodes/releases
  cp n8n-nodes-ultrathink-data-2.3.4.tgz ~/.n8n/nodes/releases/
  cd ~/.n8n/nodes
  npm install --prefix "$PWD" --ignore-scripts --legacy-peer-deps ./releases/n8n-nodes-ultrathink-data-2.3.4.tgz
)
```

Keep the archive at that path for reinstalls. The host supplies `n8n-workflow`. This package has no runtime dependencies of its own. Manual installs use `--legacy-peer-deps` to avoid pulling in a second workflow engine. Use the Node.js version supported by your n8n host.

## Try a store comparison

1. Connect **Manual Trigger** to **Ultrathink Public Data**. Select **Compare Two Brands Head-to-Head on Google UCP & GEO**.
2. Enter two public domains without URL paths, such as `paypal.com` and `stripe.com`. Run the node.
3. Check `data[0]` before branching. Route missing rows, `error`, `partial: true` or a missing `winner` to review or retry. An incomplete response can have a null score margin.
4. For a complete response, inspect `summary`, `domain_a`, `domain_b` and `score_margin`. The `winner` field names the higher-scoring domain or returns `tie`.

## Authentication

**Ultrathink Public Data** has a fixed destination and never reads your saved gateway credential. If your workflow uses a custom host or requires a direct key, keep **Ultrathink Data Intelligence** and select its **Ultrathink Labs Data API** credential. A rejected key does not switch the workflow to the public node.

The **Ultrathink Labs Data API** credential sends a direct key as `X-API-Key` to `https://api.eurocompliancestudio.com`. Change the base URL only for a gateway you control. The `ultrathinkApiTest` credential check calls `GET /v1/auth-check?strict=1`, enforces strict HTTP `200` (`statusCode`/`status` validated as an integer or exact 3-digit string, with `body` unwrapped only for valid `statusCode` envelopes—or `status` envelopes from the `helpers.httpRequest` fallback), requires strict boolean `valid === true`, and redacts raw HTTP client error messages (emitting only generic gateway errors plus allowlisted network error codes). Use the final HTTPS address. The credential checks the configured origin and the effective destination before attaching the header. Cross-origin targets, plaintext HTTP, control characters, and redirects are blocked.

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
| Estimate duties | `importDutyCalc` | Commodity code or optional `keyword`, value, origin and destination. Verify estimates independently |
| Review search metadata | `seoGeoAudit` | Public page URLs and optional `check_aux` (default `true`) |
| Find open roles | `atsJobs` | ATS company slugs, optional keywords and `remote_only` filter |
| Inspect a domain | `enrichDomain` | Published contact and technology fields |
| Follow a topic | `googleNews` | Query, time window, and optional `country` / `lang` edition |
| Read app reviews | `appStoreReviews` | App IDs and country codes |
| Find podcast feeds | `podcastLeads` | Topic keywords |
| Retrieve publication posts | `substackPosts` | Public newsletter URLs |
| Review filings | `secForm4Buys` | Minimum USD value and 1–40 filings to inspect, with 20 by default. Filtering may return fewer rows. [Code P](https://www.sec.gov/edgar/searchedgar/ownershipformcodes.html) can include private purchases |
| Search trial records | `biotechCatalysts` | Condition and result limit |
| SEC equity due diligence | `equityDd` | Ticker (`NVDA`, `AAPL`, `MSFT`, `GOOGL`, `TSLA` in free sandbox), 1–8 filings, and optional `transaction_type` / `form_type` (`GET /v1/demo/equity-dd`) |
| Prediction market edge | `predictionEdge` | Topic query (`bitcoin`, `btc`, `ethereum`, `eth`, `fed`, `ai` in free sandbox), plus optional `slug` or `market_id` on the managed node (`GET /v1/demo/prediction-edge`) |
| Token safety verdict | `tokenVerdict` | Token address and chain (`solana` / `base` on the keyless node; 6 chains on the managed node; `GET /v1/demo/token-verdict`) |
| Company compliance & KYB | `companyComplianceDd` | Company query (`mistral`, `sap`, `spotify`, `eurocompliancestudio` in free sandbox), registry country, optional `url`, and optional `vat_country` / `vat_number` on the managed node (`GET /v1/demo/company-compliance-dd`) |
| Safe web Markdown extract | `safeWebExtract` | Public HTTPS URL and `max_chars`: 500–12,000 on keyless **Ultrathink Public Data** (`GET /v1/demo/web-extract`; `eurocompliancestudio.com`, `example.com`) or 500–50,000 on authenticated **Ultrathink Data Intelligence** (`GET /v1/x402/web-extract`; any public HTTPS URL with a Pro/Polar key) |

Check the response before forwarding any result. Route HTTP failures, empty `data`, `partial: true` or a row with `error` to review. For a list of results, use **Split Out** on `data`. The benchmark stores its rows one level deeper. The five free-sandbox Decision Desk operations return a single JSON object with a SHA-256 receipt. Treat drafts, estimates, verdicts and recall matches as review aids.

[Gateway API schema](https://api.eurocompliancestudio.com/openapi.json) · [Studio](https://eurocompliancestudio.com/) · [Other workflow examples](https://github.com/ijgc1020/ultrathink-labs-hub/tree/main/n8n_templates)

The other examples use built-in HTTP and Code nodes. Some call paid Apify Actors and send results to webhooks. Review credentials, current pricing and recipients before enabling a workflow.

## Development

Use Node.js 22 or later for release checks. From a clean checkout, run

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm pack
```

The lockfile pins the compiler and development types. The tests use n8n's workflow expression engine to resolve all 23 operations on both nodes. They also check the sample workflow, credential handling and exact archive contents, then install the tarball in a temporary offline project and load both nodes and the credential. `npm pack` builds the distribution before packaging.
