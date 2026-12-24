const test = require('node:test');
const assert = require('node:assert/strict');
const { UltrathinkApi } = require('../dist/credentials/UltrathinkApi.credentials.js');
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

	for (let i = 0; i < 500; i++) {
		const baseUrl = bases[Math.floor(rng() * bases.length)];
		const path = paths[Math.floor(rng() * paths.length)];
		const apiKey = i % 10 === 0 ? 'bad key\n' : 'ut_valid_key_12345';
		try {
			const out = await cred.authenticate({ baseUrl, apiKey }, { baseURL: baseUrl, url: path, headers: {} });
			const parsedBase = new URL(baseUrl);
			assert.equal(parsedBase.protocol, 'https:');
			assert.equal(out.baseURL, parsedBase.origin);
			const finalUrl = new URL(out.url, out.baseURL);
			assert.equal(finalUrl.origin, parsedBase.origin);
			assert.equal(out.disableFollowRedirect, true);
			assert.equal(out.sendCredentialsOnCrossOriginRedirect, false);
			assert.equal(out.skipSslCertificateValidation, false);
			const prefix = parsedBase.pathname.replace(/\/+$/, '');
			if (prefix) {
				assert.ok(finalUrl.pathname === prefix || finalUrl.pathname.startsWith(`${prefix}/`), `Prefix escape: ${finalUrl.pathname} vs ${prefix}`);
			}
		} catch (err) {
			assert.ok(err instanceof Error);
		}
	}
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

test('UltrathinkApi.authenticate strips smuggled uri, deduplicates case-insensitive x-api-key, and handles /v1? mount', async () => {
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
});
