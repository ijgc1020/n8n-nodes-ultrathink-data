import type {
	ICredentialsDecrypted,
	ICredentialTestFunctions,
	IHttpRequestOptions,
	INodeCredentialTestResult,
	INodeType,
	INodeTypeDescription,
	IRequestOptions,
} from 'n8n-workflow';
import { UltrathinkApi, ULTRATHINK_AUTH_CHECK_PATH } from '../../credentials/UltrathinkApi.credentials';

const SAFE_NETWORK_ERROR_CODES = new Set([
	'ECONNREFUSED',
	'ECONNRESET',
	'ECONNABORTED',
	'ETIMEDOUT',
	'ESOCKETTIMEDOUT',
	'ENOTFOUND',
	'EAI_AGAIN',
	'EHOSTUNREACH',
	'ENETUNREACH',
	'EPIPE',
	'ERR_TLS_CERT_ALTNAME_INVALID',
	'DEPTH_ZERO_SELF_SIGNED_CERT',
	'SELF_SIGNED_CERT_IN_CHAIN',
	'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
	'CERT_HAS_EXPIRED',
	'ERR_HTTP_REQUEST_TIMEOUT',
	'ABORT_ERR',
]);

function parseStrictHttpStatus(value: unknown): number | null {
	if (typeof value === 'number') {
		return Number.isInteger(value) && value >= 100 && value <= 599 ? value : null;
	}
	if (typeof value === 'string' && /^[1-5]\d{2}$/.test(value)) {
		return Number(value);
	}
	return null;
}

export class UltrathinkData implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Ultrathink Data Intelligence',
		name: 'ultrathinkData',
		icon: 'file:ultrathink.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Check storefronts, compare commerce signals and retrieve public records from EuroCompliance Studio.',
		defaults: {
			name: 'Ultrathink Data',
		},
		inputs: ['main'],
		outputs: ['main'],
		usableAsTool: true,
		credentials: [
			{
				name: 'ultrathinkApi',
				required: true,
				testedBy: 'ultrathinkApiTest',
			},
		],
		requestDefaults: {
			timeout: 30000,
			disableFollowRedirect: true,
			baseURL: '={{$credentials.baseUrl}}',
			headers: {
				Accept: 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				default: 'seoGeoAudit',
				options: [
					{
						name: 'Check EU Website Signals',
						value: 'euSiteCompliance',
						action: 'Inspect accessibility and privacy signals for manual review',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/eu-site-compliance',
								qs: { url: '={{$parameter["targetUrl"]}}' },
							},
						},
					},
					{
						name: 'Get the UCP Benchmark',
						value: 'ucpLeaderboard',
						action: 'Fetch the stored commerce readiness benchmark and its metadata',
						routing: { request: { method: 'GET', url: '/v1/ucp-leaderboard' } },
					},
					{
						name: 'Search Public Procurement Notices',
						value: 'euTedTenders',
						action: 'Find European procurement notices by keyword and country',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/eu-ted-tenders',
								qs: {
									keyword: '={{$parameter["tenderKeyword"]}}',
									countries: '={{$parameter["tenderCountries"]}}',
									days: '={{$parameter["daysBack"]}}',
									limit: '={{$parameter["limit"]}}',
								},
							},
						},
					},
					{
						name: 'Audit Technical SEO & AI-Search (llms.txt / GEO)',
						value: 'seoGeoAudit',
						action: 'Audit URLs for SEO and AI search readiness',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/seo-geo-audit',
								qs: {
									urls: '={{$parameter["urls"]}}',
									check_aux: '={{$parameter["checkAux"]}}',
								},
							},
						},
					},
					{
						name: 'Get Direct ATS Open Jobs (Greenhouse / Lever / Ashby)',
						value: 'atsJobs',
						action: 'Fetch live jobs from direct ATS APIs',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/ats-jobs',
								qs: {
									companies: '={{$parameter["companies"]}}',
									keywords: '={{$parameter["keywords"]}}',
									remote_only: '={{$parameter["remoteOnly"]}}',
									limit: '={{$parameter["limit"]}}',
								},
							},
						},
					},
					{
						name: 'Enrich B2B Domain Emails & Tech Stack',
						value: 'enrichDomain',
						action: 'Extract domain emails, phones, socials and tech stack',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/enrich-domain',
								qs: { domains: '={{$parameter["domains"]}}' },
							},
						},
					},
					{
						name: 'Fetch Google News Intelligence',
						value: 'googleNews',
						action: 'Fetch deduplicated Google News articles',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/google-news',
								qs: {
									q: '={{$parameter["query"]}}',
									when: '={{$parameter["timeWindow"]}}',
									country: '={{String($parameter["newsCountry"] ?? "").trim() === "" ? undefined : String($parameter["newsCountry"]).trim()}}',
									lang: '={{String($parameter["newsLang"] ?? "").trim() === "" ? undefined : String($parameter["newsLang"]).trim()}}',
									limit: '={{$parameter["limit"]}}',
								},
							},
						},
					},
					{
						name: 'Extract Apple App Store Reviews & Bug Signals',
						value: 'appStoreReviews',
						action: 'Extract live App Store customer reviews',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/appstore-reviews',
								qs: {
									app_ids: '={{$parameter["appIds"]}}',
									countries: '={{$parameter["countries"]}}',
								},
							},
						},
					},
					{
						name: 'Search Podcast Feeds',
						value: 'podcastLeads',
						action: 'Find podcast feeds by topic',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/podcast-leads',
								qs: { keywords: '={{$parameter["query"]}}', limit: '={{$parameter["limit"]}}' },
							},
						},
					},
					{
						name: 'Get Shopify Product Catalog',
						value: 'shopifyCatalog',
						action: 'Fetch public Shopify products, prices and availability',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/shopify-catalog',
								qs: { stores: '={{$parameter["stores"]}}', limit: '={{$parameter["limit"]}}' },
							},
						},
					},
					{
						name: 'Fetch Substack Newsletter Posts',
						value: 'substackPosts',
						action: 'Extract Substack archive posts and engagement',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/substack-posts',
								qs: { publications: '={{$parameter["publications"]}}', limit: '={{$parameter["limit"]}}' },
							},
						},
					},
					{
						name: 'Review SEC Form 4 Code P Purchases',
						value: 'secForm4Buys',
						action: 'Find reported purchases and review the original filing',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/sec-form4-buys',
								qs: { filings: '={{Number.isFinite(Number($parameter["limit"])) && Number($parameter["limit"]) >= 1 ? Math.min(40, Math.floor(Number($parameter["limit"]))) : 20}}', min_usd: '={{$parameter["minUsd"]}}' },
							},
						},
					},
					{
						name: 'Fetch Biotech Phase-3 Clinical Catalysts',
						value: 'biotechCatalysts',
						action: 'Fetch Phase-3 industry clinical trial catalysts',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/biotech-catalysts',
								qs: { condition: '={{$parameter["query"]}}', limit: '={{$parameter["limit"]}}' },
							},
						},
					},
					{
						name: 'Audit Google UCP (/.well-known/ucp), A2A & /llms.txt',
						value: 'ucpAudit',
						action: 'Audit any store for Google UCP, A2A agent card and AI bot access',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/ucp-audit',
								qs: { url: '={{$parameter["targetUrl"]}}' },
							},
						},
					},
					{
						name: 'Compare Two Brands Head-to-Head on Google UCP & GEO',
						value: 'ucpCompare',
						action: 'Compare two domains on Google UCP, A2A and AI-search readiness',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/ucp-compare',
								qs: { a: '={{$parameter["domainA"]}}', b: '={{$parameter["domainB"]}}' },
							},
						},
					},
					{
						name: 'Estimate US or UK Import Duty',
						value: 'importDutyCalc',
						action: 'Estimate duty for a commodity code and declared value',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/import-duty-calc',
								qs: {
									hts: '={{String($parameter["htsCode"] ?? "").trim() === "" ? undefined : String($parameter["htsCode"]).trim()}}',
									keyword: '={{String($parameter["dutyKeyword"] ?? "").trim() === "" ? undefined : String($parameter["dutyKeyword"]).trim()}}',
									value_usd: '={{$parameter["valueUsd"]}}',
									origin: '={{$parameter["originCountry"]}}',
									dest: '={{$parameter["destCountry"]}}',
									base_rate_pct: '={{String($parameter["baseRatePct"] ?? "").trim() === "" ? undefined : String($parameter["baseRatePct"]).trim()}}',
									freight_usd: '={{$parameter["freightUsd"]}}',
									qty: '={{$parameter["qty"]}}',
								},
							},
						},
					},
					{
						name: 'Draft an Accessibility Statement',
						value: 'bfsgStatement',
						action: 'Scan a URL and draft localized DE/EN/FR/ES BFSG accessibility statement',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/bfsg-statement',
								qs: {
									url: '={{$parameter["targetUrl"]}}',
									company: '={{$parameter["companyName"]}}',
									lang: '={{$parameter["lang"]}}',
									email: '={{$parameter["contactEmail"]}}',
								},
							},
						},
					},
					{
						name: 'Search Product Recall Notices',
						value: 'globalRecalls',
						action: 'Find candidate notices for manual review',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/global-recalls',
								qs: {
									q: '={{$parameter["query"]}}',
									gtin: '={{$parameter["gtin"]}}',
									source: '={{$parameter["source"]}}',
									limit: '={{$parameter["limit"]}}',
								},
							},
						},
					},
					{
						name: 'Get SEC Equity Due Diligence (Free Sandbox)',
						value: 'equityDd',
						action: 'Fetch SEC filings, annual facts and insider activity for a stock ticker',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/demo/equity-dd',
								qs: {
									ticker: '={{$parameter["ticker"]}}',
									limit: '={{$parameter["limit"]}}',
									transaction_type: '={{String($parameter["transactionType"] ?? "").trim() === "" ? undefined : String($parameter["transactionType"]).trim()}}',
									form_type: '={{String($parameter["formType"] ?? "").trim() === "" ? undefined : String($parameter["formType"]).trim()}}',
								},
							},
						},
					},
					{
						name: 'Analyze Prediction Market Edge (Free Sandbox)',
						value: 'predictionEdge',
						action: 'Inspect Polymarket order-book slippage and Kalshi comparison',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/demo/prediction-edge',
								qs: {
									query: '={{String($parameter["predictionQuery"] ?? "").trim() === "" ? undefined : String($parameter["predictionQuery"]).trim()}}',
									slug: '={{String($parameter["slug"] ?? "").trim() === "" ? undefined : String($parameter["slug"]).trim()}}',
									market_id: '={{String($parameter["marketId"] ?? "").trim() === "" ? undefined : String($parameter["marketId"]).trim()}}',
								},
							},
						},
					},
					{
						name: 'Check Token Safety Verdict (Free Sandbox)',
						value: 'tokenVerdict',
						action: 'Inspect Solana or Base token security and liquidity observations',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/demo/token-verdict',
								qs: {
									address: '={{$parameter["tokenAddress"]}}',
									chain: '={{$parameter["tokenChain"]}}',
								},
							},
						},
					},
					{
						name: 'Check Company Compliance & KYB (Free Sandbox)',
						value: 'companyComplianceDd',
						action: 'Look up public company registry and compliance records',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/demo/company-compliance-dd',
								qs: {
									q: '={{String($parameter["companyQuery"] ?? "").trim() === "" ? undefined : String($parameter["companyQuery"]).trim()}}',
									country: '={{$parameter["registryCountry"]}}',
									url: '={{String($parameter["companyUrl"] ?? "").trim() === "" ? undefined : String($parameter["companyUrl"]).trim()}}',
									vat_country: '={{String($parameter["vatCountry"] ?? "").trim() === "" ? undefined : String($parameter["vatCountry"]).trim()}}',
									vat_number: '={{String($parameter["vatNumber"] ?? "").trim() === "" ? undefined : String($parameter["vatNumber"]).trim()}}',
								},
							},
						},
					},
					{
						name: 'Extract Clean Web Markdown',
						value: 'safeWebExtract',
						action: 'Convert a public HTTPS URL to injection-screened Markdown',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/x402/web-extract',
								qs: {
									url: '={{$parameter["extractUrl"]}}',
									max_chars: '={{$parameter["maxChars"]}}',
								},
							},
						},
					},
				],
			},
			{
				displayName: 'Notice Keyword',
				name: 'tenderKeyword',
				type: 'string',
				default: '',
				placeholder: 'e.g. solar',
				displayOptions: { show: { operation: ['euTedTenders'] } },
			},
			{
				displayName: 'Country Codes',
				name: 'tenderCountries',
				type: 'string',
				default: '',
				placeholder: 'e.g. DEU,FRA',
				description: 'Use three-letter buyer country codes, separated by commas. Leave empty for all available countries.',
				displayOptions: { show: { operation: ['euTedTenders'] } },
			},
			{
				displayName: 'Days Back',
				name: 'daysBack',
				type: 'number',
				default: 14,
				typeOptions: { minValue: 1, maxValue: 90, numberPrecision: 0 },
				displayOptions: { show: { operation: ['euTedTenders'] } },
			},
			{
				displayName: 'URLs (Comma-Separated)',
				name: 'urls',
				type: 'string',
				default: 'https://apify.com,https://stripe.com',
				displayOptions: { show: { operation: ['seoGeoAudit'] } },
			},
			{
				displayName: 'Check Auxiliary Files',
				name: 'checkAux',
				type: 'boolean',
				default: true,
				description: 'Whether to inspect robots.txt, sitemap.xml, and /llms.txt alongside HTML metadata.',
				displayOptions: { show: { operation: ['seoGeoAudit'] } },
			},
			{
				displayName: 'ATS Company Slugs (Comma-Separated)',
				name: 'companies',
				type: 'string',
				default: 'greenhouse:stripe,ashby:linear',
				displayOptions: { show: { operation: ['atsJobs'] } },
			},
			{
				displayName: 'Role Keywords (Optional)',
				name: 'keywords',
				type: 'string',
				default: '',
				displayOptions: { show: { operation: ['atsJobs'] } },
			},
			{
				displayName: 'Remote Jobs Only',
				name: 'remoteOnly',
				type: 'boolean',
				default: false,
				description: 'Whether to filter ATS job listings to remote-eligible roles only.',
				displayOptions: { show: { operation: ['atsJobs'] } },
			},
			{
				displayName: 'Domains (Comma-Separated)',
				name: 'domains',
				type: 'string',
				default: 'apify.com',
				displayOptions: { show: { operation: ['enrichDomain'] } },
			},
			{
				displayName: 'Query / Keyword / Condition',
				name: 'query',
				type: 'string',
				default: '',
				placeholder: 'e.g. NVIDIA, SaaS founders, oncology, charger',
				description:
					'Enter a search term. Blank news and podcast searches use the gateway examples. For recalls, leave blank to request recent notices or search France by barcode.',
				displayOptions: {
					show: {
						operation: ['googleNews', 'podcastLeads', 'biotechCatalysts', 'globalRecalls'],
					},
				},
			},
			{
				displayName: 'GTIN / EAN Barcode (Optional)',
				name: 'gtin',
				type: 'string',
				default: '',
				placeholder: 'e.g. 3250390000000',
				description: 'Use text to preserve leading zeros. Select France for barcode lookups. Other registries cannot establish a GTIN match. A missing result does not establish product safety.',
				displayOptions: { show: { operation: ['globalRecalls'] } },
			},
			{
				displayName: 'Recall Registry Source',
				name: 'source',
				type: 'options',
				default: 'ALL',
				description: 'Product safety recall registry to query.',
				options: [
					{ name: 'All Registries (FR + US + EU)', value: 'ALL' },
					{ name: 'France RappelConso (FR)', value: 'FR' },
					{ name: 'US CPSC SaferProducts (US)', value: 'US' },
					{ name: 'EU RASFF (Keyword Only)', value: 'EU' },
				],
				displayOptions: { show: { operation: ['globalRecalls'] } },
			},
			{
				displayName: 'Time Window',
				name: 'timeWindow',
				type: 'options',
				options: [
					{ name: 'Past Hour (1h)', value: '1h' },
					{ name: 'Past Day (1d)', value: '1d' },
					{ name: 'Past 7 Days (7d)', value: '7d' },
					{ name: 'Past 30 Days (30d)', value: '30d' },
					{ name: 'Past Year (365d)', value: '365d' },
					{ name: 'Any Time (any)', value: 'any' },
				],
				default: '7d',
				displayOptions: { show: { operation: ['googleNews'] } },
			},
			{
				displayName: 'Edition Country (ISO-2, Optional)',
				name: 'newsCountry',
				type: 'string',
				default: '',
				placeholder: 'e.g. US, GB, DE, FR',
				description: 'Optional two-letter Google News edition country code. Leave blank to use the gateway default (US) or infer from language tag.',
				displayOptions: { show: { operation: ['googleNews'] } },
			},
			{
				displayName: 'Edition Language (Optional)',
				name: 'newsLang',
				type: 'string',
				default: '',
				placeholder: 'e.g. en, de, fr, fr-CA',
				description: 'Optional Google News language tag. Leave blank to use the gateway default (en).',
				displayOptions: { show: { operation: ['googleNews'] } },
			},
			{
				displayName: 'Apple App Store Numeric IDs',
				name: 'appIds',
				type: 'string',
				default: '1232780281',
				displayOptions: { show: { operation: ['appStoreReviews'] } },
			},
			{
				displayName: 'Country Storefronts (ISO-2)',
				name: 'countries',
				type: 'string',
				default: 'us',
				displayOptions: { show: { operation: ['appStoreReviews'] } },
			},
			{
				displayName: 'Shopify Store Domains',
				name: 'stores',
				type: 'string',
				default: 'colourpop.com',
				displayOptions: { show: { operation: ['shopifyCatalog'] } },
			},
			{
				displayName: 'Substack Publication URLs',
				name: 'publications',
				type: 'string',
				default: 'https://www.lennysnewsletter.com',
				displayOptions: { show: { operation: ['substackPosts'] } },
			},
			{
				displayName: 'Minimum Purchase Value (USD)',
				name: 'minUsd',
				type: 'number',
				default: 25000,
				typeOptions: { minValue: 0, maxValue: 100_000_000, numberPrecision: 0 },
				displayOptions: { show: { operation: ['secForm4Buys'] } },
			},
			{
				displayName: 'Target Website URL',
				name: 'targetUrl',
				type: 'string',
				default: 'https://allbirds.com',
				displayOptions: { show: { operation: ['ucpAudit', 'bfsgStatement', 'euSiteCompliance'] } },
			},
			{
				displayName: 'Domain A (Compare)',
				name: 'domainA',
				type: 'string',
				default: 'paypal.com',
				displayOptions: { show: { operation: ['ucpCompare'] } },
			},
			{
				displayName: 'Domain B (Compare)',
				name: 'domainB',
				type: 'string',
				default: 'stripe.com',
				displayOptions: { show: { operation: ['ucpCompare'] } },
			},
			{
				displayName: '10-Digit HTS Code',
				name: 'htsCode',
				type: 'string',
				default: '8471.30.0100',
				description: '10-digit commodity code. Leave blank only when searching by Product Keyword instead.',
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Product Keyword (Optional Alternative to HTS)',
				name: 'dutyKeyword',
				type: 'string',
				default: '',
				placeholder: 'e.g. laptop (clear HTS code when using keyword)',
				description: 'Optional tariff search keyword used as an alternative to an HTS code. Supply either HTS Code or Product Keyword, not both.',
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Declared Goods Value (USD)',
				name: 'valueUsd',
				type: 'number',
				default: 3500,
				typeOptions: { minValue: 0.01, maxValue: 999999999999, numberPrecision: 2 },
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Origin Country (ISO-2)',
				name: 'originCountry',
				type: 'string',
				default: 'CN',
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Destination Country',
				name: 'destCountry',
				type: 'options',
				options: [
					{ name: 'United States (US)', value: 'US' },
					{ name: 'United Kingdom (UK)', value: 'UK' },
				],
				default: 'US',
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Base Duty Rate % (Optional)',
				name: 'baseRatePct',
				type: 'string',
				default: '',
				placeholder: 'e.g. 4.5 (blank for US lookup)',
				description: 'Optional confirmed base duty percentage (0–1000). Leave empty for automatic US schedule lookup; required for UK duty scenarios.',
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Freight & Insurance (USD, Optional)',
				name: 'freightUsd',
				type: 'number',
				default: 0,
				typeOptions: { minValue: 0, maxValue: 999999999999, numberPrecision: 2 },
				description: 'Optional international freight and insurance in USD. Included in the UK customs basis.',
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Quantity (Optional)',
				name: 'qty',
				type: 'number',
				default: 10,
				typeOptions: { minValue: 1, maxValue: 1000000, numberPrecision: 0 },
				description: 'Number of whole units (1 to 1,000,000) for per-unit subtotal calculations.',
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Company Legal Name',
				name: 'companyName',
				type: 'string',
				default: 'MusterShop GmbH',
				displayOptions: { show: { operation: ['bfsgStatement'] } },
			},
			{
				displayName: 'Public Contact Email',
				name: 'contactEmail',
				type: 'string',
				default: '',
				placeholder: 'accessibility@example.com',
				description: 'Use a public address for the draft. An empty field leaves a placeholder to replace before publication.',
				displayOptions: { show: { operation: ['bfsgStatement'] } },
			},
			{
				displayName: 'Statement Language',
				name: 'lang',
				type: 'options',
				options: [
					{ name: 'English', value: 'en' },
					{ name: 'French', value: 'fr' },
					{ name: 'German', value: 'de' },
					{ name: 'Spanish', value: 'es' },
				],
				default: 'de',
				displayOptions: { show: { operation: ['bfsgStatement'] } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 20,
				typeOptions: { minValue: 1, maxValue: 40, numberPrecision: 0 },
				hint: 'Inspect 1–40 filings. Saved limits above 40 use 40.',
				description: 'Number of distinct Form 4 or 4/A filings to scan. The purchase filter can return fewer matches.',
				displayOptions: { show: { operation: ['secForm4Buys'] } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 20,
				typeOptions: { minValue: 1, maxValue: 100, numberPrecision: 0 },
				description: 'Maximum ATS job listings to return (1–100).',
				displayOptions: {
					show: {
						operation: ['atsJobs'],
					},
				},
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 20,
				typeOptions: { minValue: 1, maxValue: 50, numberPrecision: 0 },
				description: 'Maximum items to return (1–50).',
				displayOptions: {
					show: {
						operation: [
							'googleNews',
							'shopifyCatalog',
							'biotechCatalysts',
							'globalRecalls',
							'euTedTenders',
						],
					},
				},
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 10,
				typeOptions: { minValue: 1, maxValue: 30, numberPrecision: 0 },
				description: 'Maximum newsletter posts to return (1–30).',
				displayOptions: {
					show: {
						operation: ['substackPosts'],
					},
				},
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 6,
				typeOptions: { minValue: 1, maxValue: 15, numberPrecision: 0 },
				description: 'Maximum podcast leads per keyword (1–15).',
				displayOptions: { show: { operation: ['podcastLeads'] } },
			},
			{
				displayName: 'Ticker Symbol or SEC CIK',
				name: 'ticker',
				type: 'string',
				default: 'NVDA',
				placeholder: 'e.g. NVDA, AAPL, MSFT, GOOGL, TSLA',
				description: 'US stock ticker or 10-digit SEC CIK. Free sandbox covers NVDA, AAPL, MSFT, GOOGL and TSLA.',
				displayOptions: { show: { operation: ['equityDd'] } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 5,
				typeOptions: { minValue: 1, maxValue: 8, numberPrecision: 0 },
				description: 'Maximum recent SEC ownership filings to inspect (1–8).',
				displayOptions: { show: { operation: ['equityDd'] } },
			},
			{
				displayName: 'Transaction Type Filter (Optional)',
				name: 'transactionType',
				type: 'string',
				default: '',
				placeholder: 'e.g. open_market_buy, open_market_sale, S, P',
				description: 'Optional insider transaction filter (e.g. open_market_buy, open_market_sale, option_exercise, award, gift, or SEC code such as P/S/F).',
				displayOptions: { show: { operation: ['equityDd'] } },
			},
			{
				displayName: 'SEC Form Type Filter (Optional)',
				name: 'formType',
				type: 'string',
				default: '',
				placeholder: 'e.g. 4, 4/A, 5, 5/A',
				description: 'Optional SEC ownership form filter (4, 4/A, 5, or 5/A). Leave blank for all forms.',
				displayOptions: { show: { operation: ['equityDd'] } },
			},
			{
				displayName: 'Market Topic Query',
				name: 'predictionQuery',
				type: 'string',
				default: 'bitcoin',
				placeholder: 'e.g. bitcoin, ethereum, fed, ai',
				description: 'Keyword to match an active Polymarket market. Free sandbox covers bitcoin, btc, ethereum, eth, fed and ai. Overridden when Market Slug or Market ID is supplied.',
				displayOptions: { show: { operation: ['predictionEdge'] } },
			},
			{
				displayName: 'Polymarket Market Slug (Optional)',
				name: 'slug',
				type: 'string',
				default: '',
				placeholder: 'e.g. will-bitcoin-hit-100k',
				description: 'Optional exact Polymarket market slug (overrides topic query; requires Pro key; do not combine with Market ID).',
				displayOptions: { show: { operation: ['predictionEdge'] } },
			},
			{
				displayName: 'Polymarket Market ID (Optional)',
				name: 'marketId',
				type: 'string',
				default: '',
				placeholder: 'e.g. 559651',
				description: 'Optional exact numeric Polymarket Gamma market ID (overrides topic query; requires Pro key; do not combine with Market Slug).',
				displayOptions: { show: { operation: ['predictionEdge'] } },
			},
			{
				displayName: 'Token Contract Address',
				name: 'tokenAddress',
				type: 'string',
				default: 'So11111111111111111111111111111111111111112',
				placeholder: 'Solana mint or EVM 0x address',
				description: 'Token contract address. Free sandbox covers Wrapped SOL, Solana USDC, Base USDC and Base WETH.',
				displayOptions: { show: { operation: ['tokenVerdict'] } },
			},
			{
				displayName: 'Blockchain Network',
				name: 'tokenChain',
				type: 'options',
				default: 'solana',
				description: 'Target chain for the token check. Free sandbox covers Solana and Base.',
				options: [
					{ name: 'Solana', value: 'solana' },
					{ name: 'Base', value: 'base' },
					{ name: 'Ethereum', value: 'ethereum' },
					{ name: 'Arbitrum', value: 'arbitrum' },
					{ name: 'Polygon', value: 'polygon' },
					{ name: 'BNB Smart Chain (BSC)', value: 'bsc' },
				],
				displayOptions: { show: { operation: ['tokenVerdict'] } },
			},
			{
				displayName: 'Company Name or Identifier',
				name: 'companyQuery',
				type: 'string',
				default: 'mistral',
				placeholder: 'e.g. mistral, sap, spotify',
				description: 'Company name, SIREN, or registry identifier. Free sandbox covers mistral, sap, spotify and eurocompliancestudio.',
				displayOptions: { show: { operation: ['companyComplianceDd'] } },
			},
			{
				displayName: 'Registry Country',
				name: 'registryCountry',
				type: 'options',
				default: 'FR',
				description: 'Company registry jurisdiction to query.',
				options: [
					{ name: 'France (FR)', value: 'FR' },
					{ name: 'Poland (PL)', value: 'PL' },
					{ name: 'Czechia (CZ)', value: 'CZ' },
					{ name: 'Norway (NO)', value: 'NO' },
					{ name: 'Brazil (BR)', value: 'BR' },
					{ name: 'Global GLEIF LEI (GLOBAL)', value: 'GLOBAL' },
				],
				displayOptions: { show: { operation: ['companyComplianceDd'] } },
			},
			{
				displayName: 'Company Website URL (Optional)',
				name: 'companyUrl',
				type: 'string',
				default: '',
				placeholder: 'e.g. https://mistral.ai',
				description: 'Optional public HTTPS company website for live BFSG/DSGVO/UCP compliance checks. Free sandbox allows eurocompliancestudio.com, example.com, and mistral.ai.',
				displayOptions: { show: { operation: ['companyComplianceDd'] } },
			},
			{
				displayName: 'EU VAT Country (Optional)',
				name: 'vatCountry',
				type: 'string',
				default: '',
				placeholder: 'e.g. DE, FR, IE',
				description: 'Optional 2-letter EU country code for live EU VIES VAT validation (pair with EU VAT Number).',
				displayOptions: { show: { operation: ['companyComplianceDd'] } },
			},
			{
				displayName: 'EU VAT Number (Optional)',
				name: 'vatNumber',
				type: 'string',
				default: '',
				placeholder: 'e.g. DE123456789',
				description: 'Optional EU VAT number for live VIES validation (issuer-prefixed or paired with EU VAT Country).',
				displayOptions: { show: { operation: ['companyComplianceDd'] } },
			},
			{
				displayName: 'Target Website URL',
				name: 'extractUrl',
				type: 'string',
				default: 'https://eurocompliancestudio.com',
				placeholder: 'https://eurocompliancestudio.com',
				description: 'Public HTTPS URL to extract as Markdown via /v1/x402/web-extract (any public HTTPS site with a Pro key).',
				displayOptions: { show: { operation: ['safeWebExtract'] } },
			},
			{
				displayName: 'Maximum Markdown Characters',
				name: 'maxChars',
				type: 'number',
				default: 6000,
				typeOptions: { minValue: 500, maxValue: 50000, numberPrecision: 0 },
				description: 'Maximum Markdown length in characters (500–50,000 on /v1/x402/web-extract).',
				displayOptions: { show: { operation: ['safeWebExtract'] } },
			},
		],
	};

	methods = {
		credentialTest: {
			async ultrathinkApiTest(
				this: ICredentialTestFunctions,
				credential: ICredentialsDecrypted,
			): Promise<INodeCredentialTestResult> {
				const data = credential?.data ?? {};
				const auth = new UltrathinkApi();
				let signed: IHttpRequestOptions;
				try {
					if (typeof auth.authenticate !== 'function') {
						return { status: 'Error', message: 'Credential authenticator is unavailable.' };
					}
					signed = await auth.authenticate(data, {
						baseURL: String(data.baseUrl ?? ''),
						url: ULTRATHINK_AUTH_CHECK_PATH,
						method: 'GET',
						timeout: 10000,
						disableFollowRedirect: true,
						headers: { Accept: 'application/json' },
					});
				} catch (err) {
					const rawMessage = err instanceof Error ? err.message : '';
					const rawKey = typeof data.apiKey === 'string' ? data.apiKey : '';
					const safeMessage =
						rawMessage && (!rawKey || !rawMessage.includes(rawKey))
							? rawMessage
							: 'Invalid Ultrathink gateway credentials.';
					return {
						status: 'Error',
						message: safeMessage,
					};
				}

				const requestOptions: IRequestOptions & { maxContentLength?: number } = {
					method: 'GET',
					uri: `${signed.baseURL}${signed.url}`,
					headers: signed.headers,
					timeout: 10000,
					json: true,
					followRedirect: false,
					followAllRedirects: false,
					maxRedirects: 0,
					maxContentLength: 65536,
					rejectUnauthorized: true,
					sendCredentialsOnCrossOriginRedirect: false,
					resolveWithFullResponse: true,
					simple: false,
				};

				let response: unknown;
				let usedHttpRequest = false;
				try {
					const helpers = this.helpers as ICredentialTestFunctions['helpers'] & {
						httpRequest?: (opts: Record<string, unknown>) => Promise<unknown>;
					};
					if (typeof helpers.request === 'function') {
						response = await helpers.request(requestOptions);
					} else if (typeof helpers.httpRequest === 'function') {
						usedHttpRequest = true;
						response = await helpers.httpRequest({
							method: 'GET',
							url: `${signed.baseURL}${signed.url}`,
							headers: signed.headers,
							timeout: 10000,
							json: true,
							disableFollowRedirect: true,
							maxContentLength: 65536,
							sendCredentialsOnCrossOriginRedirect: false,
							returnFullResponse: true,
							ignoreHttpStatusErrors: true,
							skipSslCertificateValidation: false,
						});
					} else {
						return { status: 'Error', message: 'n8n HTTP test helper is unavailable.' };
					}
				} catch (err) {
					const e = err as {
						statusCode?: unknown;
						status?: unknown;
						code?: unknown;
						cause?: { code?: unknown };
						response?: { status?: unknown; statusCode?: unknown };
					};
					const httpCode =
						parseStrictHttpStatus(e?.statusCode) ??
						parseStrictHttpStatus(e?.status) ??
						parseStrictHttpStatus(e?.response?.statusCode) ??
						parseStrictHttpStatus(e?.response?.status);
					if (httpCode === 401 || httpCode === 403) {
						return {
							status: 'Error',
							message: 'The gateway rejected this key. Use a direct Ultrathink key for this host.',
						};
					}
					if (httpCode !== null) {
						return {
							status: 'Error',
							message: `Gateway auth-check failed with HTTP ${httpCode}.`,
						};
					}
					const rawErrCode =
						typeof e?.code === 'string'
							? e.code
							: typeof e?.cause?.code === 'string'
								? e.cause.code
								: undefined;
					const safeErrCode =
						rawErrCode && SAFE_NETWORK_ERROR_CODES.has(rawErrCode)
							? rawErrCode
							: undefined;
					return {
						status: 'Error',
						message: safeErrCode
							? `Could not reach the Ultrathink gateway (${safeErrCode}).`
							: 'Could not reach the Ultrathink gateway.',
					};
				}

				let statusCode: number | undefined;
				let body: unknown = response;
				if (response && typeof response === 'object' && !Array.isArray(response)) {
					const full = response as { statusCode?: unknown; status?: unknown; body?: unknown };
					const hasStatusCode = 'statusCode' in full;
					const hasStatus = 'status' in full;

					if (hasStatusCode) {
						const parsed = parseStrictHttpStatus(full.statusCode);
						if (parsed === null) {
							return {
								status: 'Error',
								message: 'Unexpected HTTP status from gateway auth-check.',
							};
						}
						statusCode = parsed;
					}

					if (hasStatus) {
						const parsedStatus = parseStrictHttpStatus(full.status);
						if (parsedStatus === null) {
							return {
								status: 'Error',
								message: 'Unexpected HTTP status from gateway auth-check.',
							};
						}
						if (statusCode === undefined) {
							statusCode = parsedStatus;
						} else if (statusCode !== parsedStatus) {
							return {
								status: 'Error',
								message: 'Unexpected HTTP status from gateway auth-check.',
							};
						}
					}

					if ((hasStatusCode || (usedHttpRequest && hasStatus)) && 'body' in full) {
						body = full.body;
					}
				}

				if (statusCode !== undefined && statusCode !== 200) {
					if (statusCode === 401 || statusCode === 403) {
						return {
							status: 'Error',
							message: 'The gateway rejected this key. Use a direct Ultrathink key for this host.',
						};
					}
					return {
						status: 'Error',
						message: `Gateway auth-check failed with HTTP ${statusCode}.`,
					};
				}

				if (
					body &&
					typeof body === 'object' &&
					!Array.isArray(body) &&
					Object.prototype.hasOwnProperty.call(body, 'valid') &&
					(body as { valid?: unknown }).valid === true
				) {
					return {
						status: 'OK',
						message: 'Connection tested successfully.',
					};
				}

				if (
					body &&
					typeof body === 'object' &&
					!Array.isArray(body) &&
					Object.prototype.hasOwnProperty.call(body, 'valid') &&
					(body as { valid?: unknown }).valid === false
				) {
					return {
						status: 'Error',
						message: 'The gateway rejected this key. Use a direct Ultrathink key for this host.',
					};
				}

				return {
					status: 'Error',
					message: 'Unexpected response from gateway base URL (expected JSON object with valid === true). Confirm the Ultrathink gateway address.',
				};
			},
		},
	};
}
