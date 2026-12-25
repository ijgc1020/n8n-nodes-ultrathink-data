const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pkg = require('../package.json');
const { UltrathinkData } = require('../' + pkg.n8n.nodes[0]);
const { UltrathinkApi, ULTRATHINK_AUTH_CHECK_PATH } = require('../' + pkg.n8n.credentials[0]);
const nodeInstance = new UltrathinkData();
const node = nodeInstance.description;
const credential = new UltrathinkApi();
const [operation, ...fields] = node.properties;
const requests = new Map(operation.options.map(({ value, routing }) => [value, routing.request]));

test('package exposes the node and a matching credential without runtime dependencies', () => {
  assert.deepEqual(pkg.dependencies, {});
  assert.equal(node.credentials[0].name, credential.name);
  assert.equal(node.credentials[0].required, true);
  assert.equal(node.requestDefaults.baseURL, '={{$credentials.baseUrl}}');
  assert.equal(node.requestDefaults.disableFollowRedirect, true);
  assert.equal(node.requestDefaults.timeout, 30000);
  assert.ok(node.usableAsTool);
  for (const suffix of ['UltrathinkData.node.json', 'ultrathink.svg']) {
    assert.ok(fs.statSync('dist/nodes/UltrathinkData/' + suffix).size > 0);
  }
});

test('credential check uses strict ultrathinkApiTest and fails closed on non-boolean valid, arrays, HTML, and HTTP errors', async () => {
  const key = credential.properties.find(f => f.name === 'apiKey');
  assert.equal(key.default, '');
  assert.equal(key.typeOptions.password, true);
  assert.equal(credential.properties[0].default, 'https://api.eurocompliancestudio.com');
  assert.equal(typeof credential.authenticate, 'function');
  assert.equal(ULTRATHINK_AUTH_CHECK_PATH, '/v1/auth-check?strict=1');
  // Declarative credential.test must be absent so n8n CredentialsTester invokes testedBy: ultrathinkApiTest
  assert.equal(credential.test, undefined);
  assert.equal(node.credentials[0].testedBy, 'ultrathinkApiTest');
  const testFn = nodeInstance.methods?.credentialTest?.ultrathinkApiTest;
  assert.equal(typeof testFn, 'function');

  const validCred = { data: { baseUrl: 'https://api.eurocompliancestudio.com', apiKey: 'fixture-value' } };
  const runWithMock = async (handler, cred = validCred) => {
    let seenOpts = null;
    const result = await testFn.call({
      helpers: {
        request: async (opts) => {
          seenOpts = opts;
          return handler(opts);
        },
      },
    }, cred);
    return { result, seenOpts };
  };

  // Strict boolean valid === true -> OK (full response & direct body)
  const okFull = await runWithMock(() => ({ statusCode: 200, body: { valid: true, pricing_url: 'https://eurocompliancestudio.com' } }));
  assert.equal(okFull.result.status, 'OK');
  assert.equal(okFull.seenOpts.uri, 'https://api.eurocompliancestudio.com/v1/auth-check?strict=1');
  assert.equal(okFull.seenOpts.followRedirect, false);
  assert.equal(okFull.seenOpts.followAllRedirects, false);
  assert.equal(okFull.seenOpts.rejectUnauthorized, true);
  assert.equal(okFull.seenOpts.sendCredentialsOnCrossOriginRedirect, false);
  assert.equal(okFull.seenOpts.headers['X-API-Key'], 'fixture-value');
  assert.equal(okFull.seenOpts.headers['X-Client'], 'n8n-nodes-ultrathink-data');

  const okDirect = await runWithMock(() => ({ valid: true }));
  assert.equal(okDirect.result.status, 'OK');

  // Reverse-proxy mounted gateway preserves mount prefix during credential test
  const okProxy = await runWithMock(
    () => ({ statusCode: 200, body: { valid: true } }),
    { data: { baseUrl: 'https://proxy.example:8443/v1', apiKey: 'fixture-value' } },
  );
  assert.equal(okProxy.result.status, 'OK');
  assert.equal(okProxy.seenOpts.uri, 'https://proxy.example:8443/v1/v1/auth-check?strict=1');

  // Non-boolean truthy strings/numbers, arrays, HTML, empty/false bodies MUST all fail closed
  for (const [label, body] of [
    ['string "true"', { valid: 'true' }],
    ['number 1', { valid: 1 }],
    ['empty array', []],
    ['HTML string', '<html>ok</html>'],
    ['double-encoded JSON string', '{"valid":true}'],
    ['empty object', {}],
    ['valid false', { valid: false }],
    ['valid null', { valid: null }],
    ['spoofed wrapper', { status: 'ok', body: { valid: true } }],
  ]) {
    const res = await runWithMock(() => ({ statusCode: 200, body }));
    assert.equal(res.result.status, 'Error', `HTTP 200 ${label} must fail closed`);
    const directRes = await runWithMock(() => body);
    assert.equal(directRes.result.status, 'Error', `Direct ${label} must fail closed`);
  }

  // HTTP 401, 503, 302 (both full-response and thrown error shapes) MUST fail closed
  for (const statusCode of [401, 403, 503, 302]) {
    const fullErr = await runWithMock(() => ({ statusCode, body: { valid: true } }));
    assert.equal(fullErr.result.status, 'Error', `HTTP ${statusCode} full response must fail`);
    const thrownErr = await runWithMock(() => Promise.reject(Object.assign(new Error(`HTTP ${statusCode}`), { statusCode })));
    assert.equal(thrownErr.result.status, 'Error', `HTTP ${statusCode} rejection must fail`);
  }

  // Plaintext URL or invalid key fails inside authenticate() BEFORE helpers.request is ever invoked
  let called = 0;
  const badUrlRes = await testFn.call(
    { helpers: { request: async () => { called++; return { statusCode: 200, body: { valid: true } }; } } },
    { data: { baseUrl: 'http://insecure.example', apiKey: 'fixture-value' } },
  );
  assert.equal(badUrlRes.status, 'Error');
  assert.equal(called, 0, 'Plaintext gateway URL must fail before sending HTTP request');
});

test('operation IDs, defaults and conditional fields are internally consistent', () => {
  assert.equal(requests.size, 23);
  assert.equal(operation.options.length, requests.size);
  assert.ok(requests.has(operation.default));
  for (const field of fields) {
    for (const id of field.displayOptions.show.operation) assert.ok(requests.has(id), id);
    if (field.options) assert.ok(field.options.some(opt => opt.value === field.default));
  }
});

const OPTIONAL_BLANK_EXPR = /^=\{\{String\(\$parameter\["(\w+)"\] \?\? ""\)\.trim\(\) === "" \? undefined : String\(\$parameter\["(\w+)"\]\)\.trim\(\)\}\}$/;

for (const [id, request] of requests) test(id + ' sends only displayed fields to one GET path', () => {
  assert.equal(request.method, 'GET');
  assert.match(request.url, /^\/v1\/(?:demo\/)?[a-z0-9-]+$/);
  const visible = fields.filter(field => field.displayOptions.show.operation.includes(id));
  const params = Object.entries(request.qs || {}).map(([key, value]) => {
    if (id === 'secForm4Buys' && key === 'filings') {
      assert.equal(value, '={{Number.isFinite(Number($parameter["limit"])) && Number($parameter["limit"]) >= 1 ? Math.min(40, Math.floor(Number($parameter["limit"]))) : 20}}');
      return 'limit';
    }
    const optionalMatch = value.match(OPTIONAL_BLANK_EXPR);
    if (optionalMatch) {
      assert.equal(optionalMatch[1], optionalMatch[2], value);
      return optionalMatch[1];
    }
    const match = value.match(/^=\{\{\$parameter\["(\w+)"\]\}\}$/);
    assert.ok(match, value);
    return match[1];
  });
  assert.deepEqual(params.sort(), visible.map(p => p.name).sort());
});

test('public request parameters match the expected gateway names', () => {
  const expected = {
    euTedTenders: ['eu-ted-tenders', 'countries', 'days', 'keyword', 'limit'],
    euSiteCompliance: ['eu-site-compliance', 'url'],
    ucpLeaderboard: ['ucp-leaderboard'],
    ucpCompare: ['ucp-compare', 'a', 'b'],
    shopifyCatalog: ['shopify-catalog', 'limit', 'stores'],
    globalRecalls: ['global-recalls', 'gtin', 'limit', 'q', 'source'],
    bfsgStatement: ['bfsg-statement', 'company', 'email', 'lang', 'url'],
    seoGeoAudit: ['seo-geo-audit', 'check_aux', 'urls'],
    atsJobs: ['ats-jobs', 'companies', 'keywords', 'limit', 'remote_only'],
    enrichDomain: ['enrich-domain', 'domains'],
    googleNews: ['google-news', 'country', 'lang', 'limit', 'q', 'when'],
    appStoreReviews: ['appstore-reviews', 'app_ids', 'countries'],
    podcastLeads: ['podcast-leads', 'keywords', 'limit'],
    substackPosts: ['substack-posts', 'limit', 'publications'],
    secForm4Buys: ['sec-form4-buys', 'filings', 'min_usd'],
    biotechCatalysts: ['biotech-catalysts', 'condition', 'limit'],
    ucpAudit: ['ucp-audit', 'url'],
    importDutyCalc: ['import-duty-calc', 'base_rate_pct', 'dest', 'freight_usd', 'hts', 'keyword', 'origin', 'qty', 'value_usd'],
    equityDd: ['demo/equity-dd', 'form_type', 'limit', 'ticker', 'transaction_type'],
    predictionEdge: ['demo/prediction-edge', 'query'],
    tokenVerdict: ['demo/token-verdict', 'address', 'chain'],
    companyComplianceDd: ['demo/company-compliance-dd', 'country', 'q', 'url', 'vat_country', 'vat_number'],
    safeWebExtract: ['demo/web-extract', 'max_chars', 'url'],
  };
  assert.equal(Object.keys(expected).length, requests.size);
  for (const [op, [endpoint, ...keys]] of Object.entries(expected)) {
    assert.equal(requests.get(op).url, '/v1/' + endpoint, op);
    assert.deepEqual(Object.keys(requests.get(op).qs || {}).sort(), keys, op);
  }
});

test('Decision Desk free-sandbox operations expose bounded defaults and valid option sets', () => {
  const fieldsFor = op => new Map(
    fields.filter(field => field.displayOptions.show.operation.includes(op)).map(field => [field.name, field]),
  );
  const eq = fieldsFor('equityDd');
  assert.equal(eq.get('ticker').default, 'NVDA');
  assert.deepEqual(eq.get('limit').typeOptions, { minValue: 1, maxValue: 8, numberPrecision: 0 });
  assert.equal(eq.get('limit').default, 5);
  assert.equal(eq.get('transactionType').type, 'string');
  assert.equal(eq.get('transactionType').default, '');
  assert.equal(eq.get('formType').type, 'string');
  assert.equal(eq.get('formType').default, '');

  const pred = fieldsFor('predictionEdge');
  assert.equal(pred.get('predictionQuery').default, 'bitcoin');

  const tok = fieldsFor('tokenVerdict');
  assert.equal(tok.get('tokenAddress').default, 'So11111111111111111111111111111111111111112');
  assert.equal(tok.get('tokenChain').default, 'solana');
  assert.deepEqual(tok.get('tokenChain').options.map(opt => opt.value), ['solana', 'base', 'ethereum', 'arbitrum', 'polygon', 'bsc']);

  const comp = fieldsFor('companyComplianceDd');
  assert.equal(comp.get('companyQuery').default, 'mistral');
  assert.equal(comp.get('registryCountry').default, 'FR');
  assert.deepEqual(comp.get('registryCountry').options.map(opt => opt.value), ['FR', 'PL', 'CZ', 'NO', 'BR', 'GLOBAL']);
  assert.equal(comp.get('companyUrl').type, 'string');
  assert.equal(comp.get('companyUrl').default, '');
  assert.equal(comp.get('vatCountry').type, 'string');
  assert.equal(comp.get('vatCountry').default, '');
  assert.equal(comp.get('vatNumber').type, 'string');
  assert.equal(comp.get('vatNumber').default, '');

  const web = fieldsFor('safeWebExtract');
  assert.equal(web.get('extractUrl').default, 'https://eurocompliancestudio.com');
  assert.equal(web.get('maxChars').default, 6000);
  assert.deepEqual(web.get('maxChars').typeOptions, { minValue: 500, maxValue: 12000, numberPrecision: 0 });

  assert.equal(fieldsFor('seoGeoAudit').get('checkAux').type, 'boolean');
  assert.equal(fieldsFor('seoGeoAudit').get('checkAux').default, true);
  assert.equal(fieldsFor('atsJobs').get('remoteOnly').type, 'boolean');
  assert.equal(fieldsFor('atsJobs').get('remoteOnly').default, false);
  assert.equal(fieldsFor('googleNews').get('newsCountry').default, '');
  assert.equal(fieldsFor('googleNews').get('newsLang').default, '');
  assert.equal(fieldsFor('importDutyCalc').get('dutyKeyword').default, '');
});

test('importDutyCalc enforces positive valueUsd, US/UK options and optional scenario fields', () => {
  const dutyFields = new Map(
    fields.filter(field => field.displayOptions.show.operation.includes('importDutyCalc')).map(field => [field.name, field]),
  );
  assert.equal(dutyFields.get('valueUsd').typeOptions.minValue, 0.01);
  assert.equal(dutyFields.get('valueUsd').typeOptions.numberPrecision, 2);
  assert.equal(dutyFields.get('destCountry').type, 'options');
  assert.equal(dutyFields.get('destCountry').default, 'US');
  assert.deepEqual(dutyFields.get('destCountry').options.map(opt => opt.value), ['US', 'UK']);
  assert.equal(dutyFields.get('baseRatePct').type, 'string');
  assert.equal(dutyFields.get('baseRatePct').default, '');
  assert.equal(dutyFields.get('freightUsd').type, 'number');
  assert.equal(dutyFields.get('freightUsd').default, 0);
  assert.equal(dutyFields.get('freightUsd').typeOptions.minValue, 0);
  assert.equal(dutyFields.get('qty').type, 'number');
  assert.equal(dutyFields.get('qty').default, 10);
  assert.equal(dutyFields.get('qty').typeOptions.minValue, 1);
  assert.equal(dutyFields.get('qty').typeOptions.maxValue, 1000000);
});

test('each numeric field has a valid range and representable default', () => {
  for (const field of fields.filter(field => field.type === 'number')) {
    const { minValue, maxValue = Infinity, numberPrecision } = field.typeOptions;
    assert.ok(minValue >= 0 && minValue <= field.default && field.default <= maxValue, field.name);
    assert.equal(Number(field.default.toFixed(numberPrecision)), field.default, field.name);
  }
});

test('missing or malformed credentials fail before sending a request', async () => {
  for (const apiKey of [undefined, null, 1234, '', ' ', 'bad key', 'bad\r\nkey', 'bad\x00key', 'bad\n']) {
    const auth = { baseUrl: 'https://gateway.example', apiKey };
    const request = { url: '/v1/auth-check', headers: {} };
    await assert.rejects(credential.authenticate(auth, request), {
      message: 'Enter a direct gateway API key without spaces or line breaks.',
    });
    assert.deepEqual(request.headers, {});
  }
});

test('the authentication hook checks the effective target before attaching a key', async () => {
  const auth = { baseUrl: 'https://gateway.example:8443/proxy', apiKey: 'fixture-value' };
  for (const url of [ULTRATHINK_AUTH_CHECK_PATH, ...[...requests.values()].map(r => r.url)]) {
    for (const target of [url, auth.baseUrl + url]) {
      const source = { url:target, baseURL:auth.baseUrl, headers:{ Accept:'application/json' } };
      const result = await credential.authenticate(auth,source);
      assert.equal(result.baseURL, new URL(auth.baseUrl).origin);
      assert.equal(result.url, '/proxy' + url);
      assert.equal(result.headers['X-API-Key'],auth.apiKey);
      assert.equal(result.headers['X-Client'],'n8n-nodes-ultrathink-data');
      assert.equal(result.headers.Accept,'application/json');
      assert.equal(result.disableFollowRedirect,true);
      assert.equal(result.sendCredentialsOnCrossOriginRedirect,false);
      assert.equal(result.skipSslCertificateValidation,false);
      assert.ok(!('X-API-Key' in source.headers));
    }
  }
  const normalized = await credential.authenticate(
    { baseUrl: 'https://gateway.example', apiKey: 'fixture-value' },
    { url: '/v1/auth-check', baseURL: 'https://GATEWAY.EXAMPLE:443', headers: {} },
  );
  assert.equal(normalized.baseURL, 'https://gateway.example');
  assert.equal(normalized.url, '/v1/auth-check');
  assert.equal(normalized.headers['X-Client'], 'n8n-nodes-ultrathink-data');

  // Reverse-proxy mounted at /v1 preserves mount prefix for /v1/* operations without double-prefixing already-prefixed paths
  const v1Auth = { baseUrl: 'https://proxy.example/v1', apiKey: 'fixture-value' };
  for (const target of ['/v1/auth-check', '/v1/v1/auth-check', 'https://proxy.example/v1/v1/auth-check']) {
    const res = await credential.authenticate(v1Auth, { url: target, baseURL: v1Auth.baseUrl, headers: {} });
    assert.equal(res.baseURL, 'https://proxy.example');
    assert.equal(res.url, '/v1/v1/auth-check', target);
    assert.equal(res.headers['X-Client'], 'n8n-nodes-ultrathink-data');
  }
  await assert.rejects(
    credential.authenticate(v1Auth, { url: '/v1/../../escape', baseURL: v1Auth.baseUrl, headers: {} }),
    /HTTPS/,
  );
});

test('plaintext or mismatched hosts are rejected for both auth-check and data', async () => {
  const good='https://gateway.example';
  for (const path of ['/v1/auth-check','/v1/ucp-audit']) {
    for (const [configured,baseURL,url] of [
      ['http://gateway.example','http://gateway.example',path],
      [good,'http://gateway.example',path],
      [good,good,'http://gateway.example'+path],
      [good,good,'//foreign.example'+path],
      [good,good,'https://gateway.example:8443'+path],
      [good,'https://foreign.example',path],
      ['https://user@gateway.example',good,path],
      ['https://gateway.example?token=1',good,path],
      ['https://gateway.example#frag',good,path],
      [good,'https://gateway.example?token=1',path],
      [good,'https://gateway.example#frag',path],
      ['garbage',good,path],
      ['http://gateway.example',good,good+path],
    ]) {
      const request={url,baseURL,headers:{}};
      await assert.rejects(credential.authenticate({baseUrl:configured,apiKey:'fixture-value'},request),/HTTPS/);
      assert.deepEqual(request.headers,{});
    }
  }
});
