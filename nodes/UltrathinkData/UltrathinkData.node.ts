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
			'Sub-second pure-HTTP intelligence APIs: Direct ATS Jobs, SEO + llms.txt GEO Audits, B2B Enrichment, News, App Store Reviews, Podcasts, Shopify, Substack, SEC Form 4 & Biotech Catalysts.',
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
								qs: { domains: '={{$parameter["domains"]}}', max_pages: '={{$parameter["maxPages"]}}' },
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
						name: 'Find Podcast Host Booking Emails & Transcripts',
						value: 'podcastLeads',
						action: 'Find niche podcasts with verified host emails',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/podcast-leads',
								qs: { keywords: '={{$parameter["query"]}}', limit: '={{$parameter["limit"]}}' },
							},
						},
					},
					{
						name: 'Extract Shopify Catalog & Installed App Stack',
						value: 'shopifyCatalog',
						action: 'Extract Shopify products, discounts and apps',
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
						name: 'Fetch SEC Form 4 Executive Cash Purchases',
						value: 'secForm4Buys',
						action: 'Fetch SEC Form 4 Code-P open-market cash buys',
						routing: {
							request: {
								method: 'GET',
								url: '/v1/sec-form4-buys',
								qs: { filings: '={{$parameter["limit"]}}', min_usd: '={{$parameter["minUsd"]}}' },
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
				],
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
				displayName: 'Max Pages per Domain',
				name: 'maxPages',
				type: 'number',
				default: 3,
				typeOptions: { minValue: 1, maxValue: 6 },
				displayOptions: { show: { operation: ['enrichDomain'] } },
			},
			{
				displayName: 'Query / Keyword / Condition',
				name: 'query',
				type: 'string',
				default: 'AI agents',
				displayOptions: { show: { operation: ['googleNews', 'podcastLeads', 'biotechCatalysts'] } },
			},
			{
				displayName: 'Time Window',
				name: 'timeWindow',
				type: 'string',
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
				displayName: 'Minimum Cash Purchase (USD)',
				name: 'minUsd',
				type: 'number',
				default: 25000,
				displayOptions: { show: { operation: ['secForm4Buys'] } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 20,
				typeOptions: { minValue: 1, maxValue: 100 },
				displayOptions: {
					show: {
						operation: [
							'atsJobs',
							'googleNews',
							'podcastLeads',
							'shopifyCatalog',
							'substackPosts',
							'secForm4Buys',
							'biotechCatalysts',
						],
					},
				},
			},
		],
	};
}
