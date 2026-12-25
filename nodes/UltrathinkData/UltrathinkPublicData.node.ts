import type { INodeType, INodeTypeDescription } from 'n8n-workflow';
import { UltrathinkData } from './UltrathinkData.node';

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
		// or inherits a user-configured destination from the managed gateway node, and
		// narrows tokenChain to the chains supported in the free keyless sandbox.
		properties: new UltrathinkData().description.properties.map((field) => {
			if (field.name === 'operation') {
				return { ...field, default: 'ucpLeaderboard' };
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
