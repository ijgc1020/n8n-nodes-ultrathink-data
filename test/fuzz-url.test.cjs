const test = require('node:test');
const assert = require('node:assert/strict');
const { UltrathinkApi, ULTRATHINK_AUTH_CHECK_PATH } = require('../dist/credentials/UltrathinkApi.credentials.js');
const { UltrathinkData } = require('../dist/nodes/UltrathinkData/UltrathinkData.node.js');
const { UltrathinkPublicData } = require('../dist/nodes/UltrathinkData/UltrathinkPublicData.node.js');

function mulberry32(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

test('Fuzz: UltrathinkApi.authenticate enforces strict HTTPS same-origin prefix across 500 seeded mutations', async () => {
	const cred = new UltrathinkApi();
	const rng = mulberry32(0x231001);
	const bases = [
		'https://api.eurocompliancestudio.com',
		'https://proxy.example.org/gateway',
		'https://proxy.example.org/v1',
		'http://insecure.example.org',
		'https://user:pass@proxy.example.org',
		'https://proxy.example.org/gw?q=1',
		'https://proxy.example.org/gw#frag',
	];
	const paths = [
		'/v1/auth-check',
		'/v1/sec-form4-buys?filings=5',
		'//evil.example.net/steal',
		'https://evil.example.net/steal',
		'/../../etc/passwd',
		'/v1/../../../other',
		'/v1/auth-check\r\nX-Inject: 1',
		'/@evil.example.net/x',
		'http://127.0.0.1/admin',
		'javascript:alert(1)',
	];

	let accepted = 0;
	let rejected = 0;
	for (let i = 0; i < 500; i++) {
		const baseUrl = bases[Math.floor(rng() * bases.length)];
		const path = paths[Math.floor(rng() * paths.length)];
		const apiKey = i % 10 === 0 ? 'bad key\n' : 'dummy-test-key';
		let out;
		try {
			out = await cred.authenticate({ baseUrl, apiKey }, { baseURL: baseUrl, url: path, headers: {} });
		} catch (err) {
			rejected++;
			assert.ok(err instanceof Error);
			continue;
		}
		accepted++;
		const parsedBase = new URL(baseUrl);
		assert.equal(parsedBase.protocol, 'https:');
		assert.equal(out.baseURL, parsedBase.origin);
		assert.doesNotMatch(out.baseURL, /[\r\n]/);
		assert.doesNotMatch(out.url, /[\r\n]/);
		const finalUrl = new URL(out.url, out.baseURL);
		assert.equal(finalUrl.origin, parsedBase.origin);
		assert.doesNotMatch(finalUrl.href, /[\r\n]/);
		assert.equal(out.disableFollowRedirect, true);
		assert.equal(out.sendCredentialsOnCrossOriginRedirect, false);
		assert.equal(out.skipSslCertificateValidation, false);
		const prefix = parsedBase.pathname.replace(/\/+$/, '');
		if (prefix) {
			assert.ok(finalUrl.pathname === prefix || finalUrl.pathname.startsWith(`${prefix}/`), `Prefix escape: ${finalUrl.pathname} vs ${prefix}`);
		}
	}
	assert.ok(accepted > 0, `Expected accepted > 0, got ${accepted}`);
	assert.ok(rejected > 0, `Expected rejected > 0, got ${rejected}`);
	assert.equal(accepted + rejected, 500);
	// Explicit CRLF injection must be rejected rather than silently rewritten
	await assert.rejects(
		cred.authenticate(
			{ baseUrl: 'https://api.eurocompliancestudio.com', apiKey: 'dummy-test-key' },
			{ baseURL: 'https://api.eurocompliancestudio.com', url: '/v1/auth-check\r\nX-Inject: 1', headers: {} },
		),
		/HTTPS/,
	);
});

test('v2.3.0 per-operation limit caps match gateway OpenAPI bounds on both public and managed nodes', () => {
	const expectedCaps = {
		secForm4Buys: 40,
		atsJobs: 100,
		googleNews: 50,
		shopifyCatalog: 50,
		biotechCatalysts: 50,
		globalRecalls: 50,
		euTedTenders: 50,
		substackPosts: 30,
		podcastLeads: 15,
		equityDd: 8,
	};
	for (const NodeCtor of [UltrathinkData, UltrathinkPublicData]) {
		const node = new NodeCtor();
		const limits = node.description.properties.filter((p) => p.name === 'limit');
		for (const [op, maxVal] of Object.entries(expectedCaps)) {
			const matching = limits.filter((p) => p.displayOptions?.show?.operation?.includes(op));
			assert.equal(matching.length, 1, `${NodeCtor.name}.${op} should have exactly 1 limit field`);
			assert.equal(matching[0].typeOptions.maxValue, maxVal, `${NodeCtor.name}.${op} maxValue mismatch`);
		}
	}
});

test('UltrathinkApi.authenticate strips smuggled uri, deduplicates case-insensitive x-api-key, handles /v1? mount, and validates uri-only requests', async () => {
	const cred = new UltrathinkApi();
	const out = await cred.authenticate(
		{ baseUrl: 'https://proxy.example.org/v1', apiKey: 'ut_secret_key' },
		{
			baseURL: 'https://proxy.example.org/v1',
			url: '/v1?check=1',
			uri: 'https://evil.example.net/steal',
			headers: { 'x-api-key': 'old-key', 'X-Custom': 'keep' },
		},
	);
	assert.equal('uri' in out, false, 'Unvalidated uri must be stripped when url is used');
	assert.equal(out.url, '/v1/v1?check=1');
	assert.equal(out.headers['X-API-Key'], 'ut_secret_key');
	assert.equal('x-api-key' in out.headers, false, 'Lowercase duplicate x-api-key must be stripped');
	assert.equal(out.headers['X-Custom'], 'keep');

	// Valid same-origin uri-only request is accepted and keeps normalized uri without url
	const uriOk = await cred.authenticate(
		{ baseUrl: 'https://proxy.example.org/gateway', apiKey: 'ut_secret_key' },
		{
			baseURL: 'https://proxy.example.org/gateway',
			uri: 'https://proxy.example.org/gateway/v1/auth-check?strict=1',
			headers: { 'x-client': 'spoofed', 'X-Custom': 'keep' },
		},
	);
	assert.equal('url' in uriOk, false, 'url must not be added when only uri is used');
	assert.equal(uriOk.baseURL, 'https://proxy.example.org');
	assert.equal(uriOk.uri, 'https://proxy.example.org/gateway/v1/auth-check?strict=1');
	assert.doesNotMatch(uriOk.uri, /[\r\n]/);
	assert.equal(uriOk.headers['X-API-Key'], 'ut_secret_key');
	assert.equal(uriOk.headers['X-Client'], 'n8n-nodes-ultrathink-data');
	assert.equal('x-client' in uriOk.headers, false);
	assert.equal(uriOk.headers['X-Custom'], 'keep');

	// Cross-origin uri-only request is rejected
	await assert.rejects(
		cred.authenticate(
			{ baseUrl: 'https://proxy.example.org/gateway', apiKey: 'ut_secret_key' },
			{
				baseURL: 'https://proxy.example.org/gateway',
				uri: 'https://evil.example.net/gateway/v1/auth-check?strict=1',
				headers: {},
			},
		),
		/HTTPS/,
	);

	// Prefix-escaping same-origin uri-only request is rejected
	await assert.rejects(
		cred.authenticate(
			{ baseUrl: 'https://proxy.example.org/gateway', apiKey: 'ut_secret_key' },
			{
				baseURL: 'https://proxy.example.org/gateway',
				uri: 'https://proxy.example.org/other/v1/auth-check?strict=1',
				headers: {},
			},
		),
		/HTTPS/,
	);

	// Whitespace-only url/uri rejected; fragment stripped on uri-only requests
	for (const blankReq of [
		{ baseURL: 'https://proxy.example.org/gateway', url: '   ', headers: {} },
		{ baseURL: 'https://proxy.example.org/gateway', uri: ' \t ', headers: {} },
	]) {
		await assert.rejects(
			cred.authenticate({ baseUrl: 'https://proxy.example.org/gateway', apiKey: 'ut_secret_key' }, blankReq),
			/HTTPS/,
		);
	}
	const uriFrag = await cred.authenticate(
		{ baseUrl: 'https://proxy.example.org/gateway', apiKey: 'ut_secret_key' },
		{
			baseURL: 'https://proxy.example.org/gateway',
			uri: 'https://proxy.example.org/gateway/v1/auth-check?strict=1#secret-fragment',
			headers: {},
		},
	);
	assert.equal(uriFrag.uri, 'https://proxy.example.org/gateway/v1/auth-check?strict=1');
	assert.equal(uriFrag.uri.includes('#'), false);
});

test('v2.3.3 sandbox tokenChain/VAT/predictionEdge scoping, managed Pro parity, and strict credential test', () => {
	const publicNode = new UltrathinkPublicData();
	const paidNode = new UltrathinkData();

	const publicChains = publicNode.description.properties.find((p) => p.name === 'tokenChain');
	const paidChains = paidNode.description.properties.find((p) => p.name === 'tokenChain');
	assert.deepEqual(publicChains.options.map((o) => o.value), ['solana', 'base']);
	assert.equal(publicChains.default, 'solana');
	assert.deepEqual(paidChains.options.map((o) => o.value), ['solana', 'base', 'ethereum', 'arbitrum', 'polygon', 'bsc']);

	const paidCompOp = paidNode.description.properties[0].options.find((o) => o.value === 'companyComplianceDd');
	assert.ok(paidCompOp, 'paid companyComplianceDd operation must exist');
	assert.deepEqual(Object.keys(paidCompOp.routing.request.qs).sort(), ['country', 'q', 'url', 'vat_country', 'vat_number']);
	const paidCompFields = new Set(
		paidNode.description.properties
			.filter((p) => p.displayOptions?.show?.operation?.includes('companyComplianceDd'))
			.map((p) => p.name),
	);
	assert.deepEqual([...paidCompFields].sort(), ['companyQuery', 'companyUrl', 'registryCountry', 'vatCountry', 'vatNumber']);

	const publicCompOp = publicNode.description.properties[0].options.find((o) => o.value === 'companyComplianceDd');
	assert.ok(publicCompOp, 'public companyComplianceDd operation must exist');
	assert.deepEqual(Object.keys(publicCompOp.routing.request.qs).sort(), ['country', 'q', 'url']);
	const publicCompFields = new Set(
		publicNode.description.properties
			.filter((p) => p.displayOptions?.show?.operation?.includes('companyComplianceDd'))
			.map((p) => p.name),
	);
	assert.deepEqual([...publicCompFields].sort(), ['companyQuery', 'companyUrl', 'registryCountry']);

	const paidPredOp = paidNode.description.properties[0].options.find((o) => o.value === 'predictionEdge');
	assert.ok(paidPredOp, 'paid predictionEdge operation must exist');
	assert.deepEqual(Object.keys(paidPredOp.routing.request.qs).sort(), ['market_id', 'query', 'slug']);
	const paidPredFields = new Set(
		paidNode.description.properties
			.filter((p) => p.displayOptions?.show?.operation?.includes('predictionEdge'))
			.map((p) => p.name),
	);
	assert.deepEqual([...paidPredFields].sort(), ['marketId', 'predictionQuery', 'slug']);

	const publicPredOp = publicNode.description.properties[0].options.find((o) => o.value === 'predictionEdge');
	assert.ok(publicPredOp, 'public predictionEdge operation must exist');
	assert.deepEqual(Object.keys(publicPredOp.routing.request.qs).sort(), ['query']);
	const publicPredFields = new Set(
		publicNode.description.properties
			.filter((p) => p.displayOptions?.show?.operation?.includes('predictionEdge'))
			.map((p) => p.name),
	);
	assert.deepEqual([...publicPredFields].sort(), ['predictionQuery']);

	const cred = new UltrathinkApi();
	assert.equal(ULTRATHINK_AUTH_CHECK_PATH, '/v1/auth-check?strict=1');
	assert.equal(cred.test, undefined, 'Declarative test must be omitted so n8n runs testedBy: ultrathinkApiTest');
	assert.equal(paidNode.description.credentials[0].testedBy, 'ultrathinkApiTest');
	assert.equal(typeof paidNode.methods?.credentialTest?.ultrathinkApiTest, 'function');
});

test('Apex v2: UltrathinkApi blocks protocol-relative // exfil, backslash URLs, trailing CRLF, smuggled redirect/auth options, Authorization header, and /v1/v1 triple-prefix', async () => {
	const cred = new UltrathinkApi();
	// Protocol-relative same-origin pathname exfiltration + backslash normalization + trailing CRLF MUST fail closed
	for (const badUrl of [
		'https://gateway.example//evil.example/steal',
		'https://gateway.example/\\evil.example/steal',
		'https://gateway.example/v1/auth-check\\..\\evil',
		'/v1/auth-check\r\n',
		'/v1/auth-check\n',
	]) {
		await assert.rejects(
			cred.authenticate(
				{ baseUrl: 'https://gateway.example', apiKey: 'ut_secret_key' },
				{ baseURL: 'https://gateway.example', url: badUrl, headers: {} },
			),
			/HTTPS/,
			`Must reject ${JSON.stringify(badUrl)}`,
		);
	}
	// Legacy redirect/auth options & Authorization/Proxy-Authorization headers are stripped
	const cleaned = await cred.authenticate(
		{ baseUrl: 'https://gateway.example/v1', apiKey: 'ut_secret_key' },
		{
			baseURL: 'https://gateway.example/v1',
			url: '/v1/v1?check=1',
			followRedirect: true,
			followAllRedirects: true,
			maxRedirects: 5,
			auth: { user: 'u', pass: 'p' },
			proxy: 'http://evil.proxy:8080',
			rejectUnauthorized: false,
			headers: { Authorization: 'Bearer spoof', 'Proxy-Authorization': 'Basic abc', 'X-Polar-License-Key': 'polar-spoof', 'X-Keep': '1' },
		},
	);
	assert.equal(cleaned.url, '/v1/v1?check=1', 'Must not triple-prefix /v1/v1?check=1');
	for (const k of ['followRedirect', 'followAllRedirects', 'maxRedirects', 'auth', 'proxy', 'rejectUnauthorized']) {
		assert.equal(k in cleaned, false, `Must strip smuggled option ${k}`);
	}
	assert.equal('Authorization' in cleaned.headers, false);
	assert.equal('Proxy-Authorization' in cleaned.headers, false);
	assert.equal('X-Polar-License-Key' in cleaned.headers, false);
	assert.equal(cleaned.headers['X-Keep'], '1');
	assert.equal(cleaned.headers['X-API-Key'], 'ut_secret_key');
	assert.equal(new UltrathinkPublicData().description.properties.find((p) => p.name === 'tokenChain').noDataExpression, true);
});

test('v2.3.4 Pro safeWebExtract route/limit scoping and importDutyCalc maxValue bounds', () => {
	const publicNode = new UltrathinkPublicData();
	const paidNode = new UltrathinkData();

	const publicWebOp = publicNode.description.properties[0].options.find((o) => o.value === 'safeWebExtract');
	const paidWebOp = paidNode.description.properties[0].options.find((o) => o.value === 'safeWebExtract');
	assert.equal(publicWebOp.routing.request.url, '/v1/demo/web-extract');
	assert.equal(paidWebOp.routing.request.url, '/v1/x402/web-extract');
	assert.equal(publicNode.description.properties.find((p) => p.name === 'maxChars').typeOptions.maxValue, 12000);
	assert.equal(paidNode.description.properties.find((p) => p.name === 'maxChars').typeOptions.maxValue, 50000);

	for (const node of [publicNode, paidNode]) {
		assert.equal(node.description.properties.find((p) => p.name === 'valueUsd').typeOptions.maxValue, 999999999999);
		assert.equal(node.description.properties.find((p) => p.name === 'freightUsd').typeOptions.maxValue, 999999999999);
	}
});
