import type {
	IAuthenticate,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export const ULTRATHINK_AUTH_CHECK_PATH = '/v1/auth-check?strict=1';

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
			const rawUrlUntrimmed = typeof request.url === 'string' ? request.url : '';
			const rawUriUntrimmed = typeof (request as { uri?: string }).uri === 'string'
				? String((request as { uri?: string }).uri)
				: '';
			rawUrl = rawUrlUntrimmed.trim();
			const rawUri = rawUriUntrimmed.trim();
			const path = rawUrl || rawUri;
			if (
				!path ||
				/[\u0000-\u001f\u007f\\]/.test(rawBase) ||
				/[\u0000-\u001f\u007f\\]/.test(rawUrlUntrimmed) ||
				/[\u0000-\u001f\u007f\\]/.test(rawUriUntrimmed) ||
				(request.baseURL && /[\u0000-\u001f\u007f\\]/.test(request.baseURL))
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
				const alreadyMountedV1 = path === '/v1/v1' || path.startsWith('/v1/v1/') || path.startsWith('/v1/v1?');
				const isDuplicateV1Mount = gatewayPrefix === '/v1' && (path === '/v1' || path.startsWith('/v1/') || path.startsWith('/v1?')) && !alreadyMountedV1;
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
		const relOutUrl = `${destination.pathname}${destination.search}`;
		let effectiveOrigin = '';
		try {
			effectiveOrigin = new URL(relOutUrl, gateway.origin).origin;
		} catch {
			effectiveOrigin = '';
		}
		if (
			gateway.protocol !== 'https:' || gateway.username || gateway.password ||
			gateway.search || gateway.hash || base.search || base.hash || destination.origin !== gateway.origin ||
			destination.protocol !== 'https:' || destination.username || destination.password ||
			destination.pathname.startsWith('//') || effectiveOrigin !== gateway.origin ||
			(gatewayPrefix && destination.pathname !== gatewayPrefix && !destination.pathname.startsWith(`${gatewayPrefix}/`))
		) {
			throw new Error('Use the configured HTTPS gateway origin for every request.');
		}
		const {
			url: _dropUrl,
			uri: _dropUri,
			followRedirect: _dropFollowRedirect,
			followAllRedirects: _dropFollowAllRedirects,
			maxRedirects: _dropMaxRedirects,
			auth: _dropAuth,
			proxy: _dropProxy,
			rejectUnauthorized: _dropRejectUnauthorized,
			...safeRequest
		} = request as typeof request & {
			uri?: string;
			followRedirect?: unknown;
			followAllRedirects?: unknown;
			maxRedirects?: unknown;
			auth?: unknown;
			proxy?: unknown;
			rejectUnauthorized?: unknown;
		};
		const cleanHeaders: Record<string, unknown> = {};
		for (const [hk, hv] of Object.entries((request.headers || {}) as Record<string, unknown>)) {
			const lower = hk.toLowerCase();
			if (
				lower === 'x-api-key' ||
				lower === 'x-polar-license-key' ||
				lower === 'x-client' ||
				lower === 'authorization' ||
				lower === 'proxy-authorization'
			) continue;
			cleanHeaders[hk] = hv;
		}
		return {
			...safeRequest,
			baseURL: gateway.origin,
			...(rawUrl
				? { url: relOutUrl }
				: { uri: `${destination.origin}${relOutUrl}` }),
			disableFollowRedirect: true,
			sendCredentialsOnCrossOriginRedirect: false,
			skipSslCertificateValidation: false,
			headers: { ...cleanHeaders, 'X-API-Key': apiKey, 'X-Client': 'n8n-nodes-ultrathink-data' },
		} as typeof request;
	};

	// Intentionally omit a declarative `test` object: in n8n's CredentialsTester,
	// `type.test` short-circuits node `testedBy` functions, and `responseSuccessBody`
	// rules only support exact-equality deny checks (allowing `{"valid":"true"}`,
	// `{"valid":1}`, or `[]` to bypass or crash). Credential testing is handled by
	// `UltrathinkData.methods.credentialTest.ultrathinkApiTest` via `testedBy`.
}
