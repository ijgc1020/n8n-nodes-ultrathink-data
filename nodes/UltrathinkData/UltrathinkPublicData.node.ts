import type { INodeType, INodeTypeDescription } from 'n8n-workflow';
import { UltrathinkData } from './UltrathinkData.node';

const PAID_ONLY_FIELDS = new Set(['vatCountry', 'vatNumber', 'slug', 'marketId']);
const PAID_ONLY_QS: Record<string, ReadonlySet<string>> = {
	companyComplianceDd: new Set(['vat_country', 'vat_number']),
	predictionEdge: new Set(['slug', 'market_id']),
};

export class UltrathinkPublicData implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Ultrathink Public Data',
		name: 'ultrathinkPublicData',
		icon: 'file:ultrathink.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Check public records and storefronts on the hosted EuroCompliance Studio gateway without a key. Send public inputs only.',
		defaults: { name: 'Ultrathink Public Data' },
		inputs: ['main'],
		outputs: ['main'],
		usableAsTool: true,
		requestDefaults: {
			baseURL: 'https://api.eurocompliancestudio.com',
			timeout: 30000,
			disableFollowRedirect: true,
			headers: { Accept: 'application/json' },
		},
		// Share the operation definitions only. The public node never loads a credential
		// or inherits a user-configured destination from the managed gateway node, keeps
		// safeWebExtract on the keyless /v1/demo/web-extract sandbox (max 12,000 chars),
		// narrows tokenChain to the chains supported in the free keyless sandbox, and strips
		// Pro-only parameters (vatCountry/vatNumber, slug/marketId) that return HTTP 402
		// without a Pro key.
		properties: new UltrathinkData().description.properties
			.filter((field) => !PAID_ONLY_FIELDS.has(field.name))
			.map((field) => {
				if (field.name === 'operation' && Array.isArray(field.options)) {
					return {
						...field,
						default: 'ucpLeaderboard',
						options: field.options.map((option) => {
							if (!('value' in option) || typeof option.value !== 'string') {
								return option;
							}
							if (option.value === 'safeWebExtract' && option.routing?.request) {
								return {
									...option,
									name: 'Extract Clean Web Markdown (Free Sandbox)',
									routing: {
										...option.routing,
										request: {
											...option.routing.request,
											url: '/v1/demo/web-extract',
										},
									},
								};
							}
							if (!(option.value in PAID_ONLY_QS) || !option.routing?.request?.qs) {
								return option;
							}
							const blocked = PAID_ONLY_QS[option.value];
							const qs = Object.fromEntries(
								Object.entries(option.routing.request.qs).filter(([key]) => !blocked.has(key)),
							);
							return {
								...option,
								routing: {
									...option.routing,
									request: {
										...option.routing.request,
										qs,
									},
								},
							};
						}),
					};
				}
				if (field.name === 'predictionQuery') {
					return {
						...field,
						description:
							'Keyword to match an active Polymarket market. Free sandbox covers bitcoin, btc, ethereum, eth, fed and ai.',
					};
				}
				if (field.name === 'extractUrl') {
					return {
						...field,
						description:
							'Public HTTPS URL to extract as Markdown. Free sandbox covers eurocompliancestudio.com and example.com.',
					};
				}
				if (field.name === 'maxChars') {
					return {
						...field,
						typeOptions: {
							...field.typeOptions,
							minValue: 500,
							maxValue: 12000,
							numberPrecision: 0,
						},
						description:
							'Maximum Markdown length in characters (500–12,000; enforced by /v1/demo/web-extract).',
					};
				}
				if (field.name === 'tokenChain' && Array.isArray(field.options)) {
					return {
						...field,
						noDataExpression: true,
						description: 'Target chain for the free keyless token check (Solana or Base).',
						options: field.options.filter(
							(option) => 'value' in option && (option.value === 'solana' || option.value === 'base'),
						),
					};
				}
				return field;
			}),
	};
}
