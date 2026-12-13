import type {
	IAuthenticate,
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
			default: 'https://api.eurocompliancestudio.com',
			placeholder: 'https://api.eurocompliancestudio.com',
			description: 'Use the final HTTPS URL of your managed or self-hosted gateway. HTTP and redirects are blocked.',
			required: true,
		},
		{
			displayName: 'Ultrathink Gateway API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Enter the direct gateway key only. For RapidAPI, use a separate HTTP Request node with RapidAPI credentials.',
			required: true,
		},
	];

	authenticate: IAuthenticate = async (credentials, request) => {
		const { apiKey } = credentials;
		if (typeof apiKey !== 'string' || !/^[!-~]+$/.test(apiKey)) {
			throw new Error('Enter a direct gateway API key without spaces or line breaks.');
		}
		// Resolve both the configured URL and the effective destination. This hook
		// runs for direct operations and for the credential check.
		let gateway: URL;
		let destination: URL;
		try {
			gateway = new URL(String(credentials.baseUrl));
			const base = request.baseURL ? new URL(request.baseURL) : gateway;
			const path = request.url || (request as { uri?: string }).uri;
			if (!path || base.origin !== gateway.origin || base.username || base.password) {
				throw new Error();
			}
			destination = new URL(path, base);
		} catch {
			throw new Error('Check the gateway URL. Use the final HTTPS address.');
		}
		if (
			gateway.protocol !== 'https:' || gateway.username || gateway.password ||
			gateway.search || gateway.hash || destination.origin !== gateway.origin ||
			destination.protocol !== 'https:' || destination.username || destination.password
		) {
			throw new Error('Use the configured HTTPS gateway origin for every request.');
		}
		return {
			...request,
			baseURL: request.baseURL || gateway.href,
			disableFollowRedirect: true,
			sendCredentialsOnCrossOriginRedirect: false,
			skipSslCertificateValidation: false,
			headers: { ...request.headers, 'X-API-Key': apiKey },
		};
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/auth-check',
			method: 'GET',
			timeout: 10000,
			disableFollowRedirect: true,
		},
		// The gateway can return 200 with valid=false for a rejected key.
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'valid',
					value: false,
					message: 'The gateway rejected this key. Use a direct Ultrathink key for this host.',
				},
			},
		],
	};
}
