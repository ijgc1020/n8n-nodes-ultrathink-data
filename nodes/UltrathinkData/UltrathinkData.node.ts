import type { INodeType, INodeTypeDescription } from 'n8n-workflow';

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
								qs: { urls: '={{$parameter["urls"]}}' },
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
									hts: '={{$parameter["htsCode"]}}',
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
				displayOptions: { show: { operation: ['importDutyCalc'] } },
			},
			{
				displayName: 'Declared Goods Value (USD)',
				name: 'valueUsd',
				type: 'number',
				default: 3500,
				typeOptions: { minValue: 0.01, numberPrecision: 2 },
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
				typeOptions: { minValue: 0, numberPrecision: 2 },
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
				description: 'The gateway caps newsletters at 30, jobs at 100 and other lists at 50.',
				displayOptions: {
					show: {
						operation: [
							'atsJobs',
							'googleNews',
							'shopifyCatalog',
							'substackPosts',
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
				default: 6,
				typeOptions: { minValue: 1, maxValue: 15, numberPrecision: 0 },
				description: 'Maximum podcast leads per keyword (1–15).',
				displayOptions: { show: { operation: ['podcastLeads'] } },
			},
		],
	};
}
