import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class UltrathinkApi implements ICredentialType {
	name = 'ultrathinkApi';
	displayName = 'Ultrathink Labs Data API';
	documentationUrl = 'https://github.com/ijgc1020/n8n-nodes-ultrathink-data#authentication';

	properties: INodeProperties[] = [
		{
			displayName: 'Gateway Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://ultrathink-api-gateway.ijgc1020pr.workers.dev',
			placeholder: 'https://your-gateway-host.onrender.com',
			description: 'Base URL of your Ultrathink Labs API Gateway (self-hosted or managed).',
			required: true,
		},
		{
			displayName: 'API Key / Polar.sh License Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description: 'Polar.sh Pro license key or Gateway X-API-Key token.',
			required: true,
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-API-Key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/health',
			method: 'GET',
		},
	};
}
