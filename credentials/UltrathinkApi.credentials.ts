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
		let base: URL;
		let destination: URL;
		let gatewayPrefix = '';
		let rawUrl = '';
		try {
			const rawBase = String(credentials.baseUrl);
			rawUrl = typeof request.url === 'string' ? request.url.trim() : '';
			const rawUri = typeof (request as { uri?: string }).uri === 'string'
				? String((request as { uri?: string }).uri).trim()
				: '';
			const path = rawUrl || rawUri;
			if (
				!path ||
				/[\u0000-\u001f\u007f]/.test(rawBase) ||
				/[\u0000-\u001f\u007f]/.test(path) ||
				(request.baseURL && /[\u0000-\u001f\u007f]/.test(request.baseURL))
			) {
				throw new Error();
			}
			gateway = new URL(rawBase);
			base = request.baseURL ? new URL(request.baseURL) : gateway;
			gatewayPrefix = gateway.pathname.replace(/\/+$/, '');
			const basePrefix = base.pathname.replace(/\/+$/, '');
			if (base.origin !== gateway.origin || basePrefix !== gatewayPrefix || base.username || base.password) {
				throw new Error();
			}
			if (path.startsWith('/') && !path.startsWith('//')) {
				const isDuplicateV1Mount = gatewayPrefix === '/v1' && (path === '/v1' || path.startsWith('/v1/') || path.startsWith('/v1?')) && !path.startsWith('/v1/v1/');
				const hasPrefix = Boolean(gatewayPrefix) && !isDuplicateV1Mount && (
					path === gatewayPrefix || path.startsWith(`${gatewayPrefix}/`) || path.startsWith(`${gatewayPrefix}?`)
				);
				const resolvedPath = gatewayPrefix && !hasPrefix ? `${gatewayPrefix}${path}` : path;
				destination = new URL(resolvedPath, gateway.origin);
			} else {
				destination = new URL(path, base);
			}
		} catch {
			throw new Error('Check the gateway URL. Use the final HTTPS address.');
		}
		if (
			gateway.protocol !== 'https:' || gateway.username || gateway.password ||
			gateway.search || gateway.hash || base.search || base.hash || destination.origin !== gateway.origin ||
			destination.protocol !== 'https:' || destination.username || destination.password ||
			(gatewayPrefix && destination.pathname !== gatewayPrefix && !destination.pathname.startsWith(`${gatewayPrefix}/`))
		) {
			throw new Error('Use the configured HTTPS gateway origin for every request.');
		}
		const { url: _dropUrl, uri: _dropUri, ...safeRequest } = request as typeof request & { uri?: string };
		const cleanHeaders: Record<string, unknown> = {};
		for (const [hk, hv] of Object.entries((request.headers || {}) as Record<string, unknown>)) {
			if (hk.toLowerCase() === 'x-api-key' || hk.toLowerCase() === 'x-client') continue;
			cleanHeaders[hk] = hv;
		}
		return {
			...safeRequest,
			baseURL: gateway.origin,
			...(rawUrl
				? { url: `${destination.pathname}${destination.search}` }
				: { uri: `${destination.origin}${destination.pathname}${destination.search}` }),
			disableFollowRedirect: true,
			sendCredentialsOnCrossOriginRedirect: false,
			skipSslCertificateValidation: false,
			headers: { ...cleanHeaders, 'X-API-Key': apiKey, 'X-Client': 'n8n-nodes-ultrathink-data' },
		} as typeof request;
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/auth-check?strict=1',
			method: 'GET',
			timeout: 10000,
			disableFollowRedirect: true,
			json: true,
			headers: {
				Accept: 'application/json',
			},
		},
		// Strict mode returns HTTP 401 on invalid keys, HTTP 503 on auth outages, and
		// HTTP 200 { valid: true } on valid keys. Because n8n's declarative responseSuccessBody
		// rules only support exact-equality error checks (no negation operator), these rules
		// additionally reject legacy 200 { valid: false } and common falsy/missing valid fields.
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'valid',
					value: false,
					message: 'The gateway rejected this key. Use a direct Ultrathink key for this host.',
				},
			},
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'valid',
					value: undefined,
					message: 'Unexpected response from gateway base URL (missing valid flag). Confirm the Ultrathink gateway address.',
				},
			},
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'valid',
					value: null,
					message: 'Unexpected response from gateway base URL (valid is null). Confirm the Ultrathink gateway address.',
				},
			},
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'valid',
					value: '',
					message: 'Unexpected response from gateway base URL (empty valid flag). Confirm the Ultrathink gateway address.',
				},
			},
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'valid',
					value: 0,
					message: 'Unexpected response from gateway base URL (valid is 0). Confirm the Ultrathink gateway address.',
				},
			},
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'valid',
					value: 'false',
					message: 'The gateway rejected this key. Use a direct Ultrathink key for this host.',
				},
			},
		],
	};
}
