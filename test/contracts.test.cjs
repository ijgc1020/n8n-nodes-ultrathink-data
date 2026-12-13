const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pkg = require('../package.json');
const { UltrathinkData } = require('../' + pkg.n8n.nodes[0]);
const { UltrathinkApi } = require('../' + pkg.n8n.credentials[0]);
const node = new UltrathinkData().description;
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

test('credential check rejects valid=false even when the HTTP status is 200', () => {
  const key = credential.properties.find(f => f.name === 'apiKey');
  assert.equal(key.default, '');
  assert.equal(key.typeOptions.password, true);
  assert.equal(credential.properties[0].default, 'https://api.eurocompliancestudio.com');
  assert.equal(typeof credential.authenticate, 'function');
  assert.equal(credential.test.request.url, '/v1/auth-check');
  assert.equal(credential.test.request.disableFollowRedirect, true);
  const [rule] = credential.test.rules;
  assert.equal(rule.type, 'responseSuccessBody');
  assert.equal(rule.properties.key, 'valid');
  assert.equal(rule.properties.value, false);
});

test('operation IDs, defaults and conditional fields are internally consistent', () => {
  assert.equal(requests.size, 18);
  assert.equal(operation.options.length, requests.size);
  assert.ok(requests.has(operation.default));
  for (const field of fields) {
    for (const id of field.displayOptions.show.operation) assert.ok(requests.has(id), id);
    if (field.options) assert.ok(field.options.some(opt => opt.value === field.default));
  }
});

for (const [id, request] of requests) test(id + ' sends only displayed fields to one GET path', () => {
  assert.equal(request.method, 'GET');
  assert.match(request.url, /^\/v1\/[a-z0-9-]+$/);
  const visible = fields.filter(field => field.displayOptions.show.operation.includes(id));
  const params = Object.values(request.qs || {}).map(value => {
    const match = value.match(/^=\{\{\$parameter\["(\w+)"\]\}\}$/);
    assert.ok(match, value);
    return match[1];
  });
  assert.deepEqual(params.sort(), visible.map(p => p.name).sort());
});

test('public request parameters match the expected gateway names', () => {
  const expected = {
    euTedTenders: ['countries', 'days', 'keyword', 'limit'],
    euSiteCompliance: ['url'],
    ucpLeaderboard: [],
    ucpCompare: ['a', 'b'],
    shopifyCatalog: ['limit', 'stores'],
    globalRecalls: ['gtin', 'limit', 'q', 'source'],
    bfsgStatement: ['company', 'email', 'lang', 'url'],
  };
  for (const [op, keys] of Object.entries(expected)) {
    assert.deepEqual(Object.keys(requests.get(op).qs || {}).sort(), keys, op);
  }
});


test('the authentication hook checks the effective target before attaching a key', async () => {
  const auth = { baseUrl: 'https://gateway.example:8443/proxy', apiKey: 'fixture-value' };
  for (const url of [credential.test.request.url, ...[...requests.values()].map(r => r.url)]) {
    for (const target of [url, auth.baseUrl + url]) {
      const source = { url:target, baseURL:auth.baseUrl, headers:{ Accept:'application/json' } };
      const result = await credential.authenticate(auth,source);
      assert.equal(result.headers['X-API-Key'],auth.apiKey);
      assert.equal(result.headers.Accept,'application/json');
      assert.equal(result.disableFollowRedirect,true);
      assert.equal(result.sendCredentialsOnCrossOriginRedirect,false);
      assert.equal(result.skipSslCertificateValidation,false);
      assert.ok(!('X-API-Key' in source.headers));
    }
  }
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
      ['garbage',good,path],
      ['http://gateway.example',good,good+path],
    ]) {
      const request={url,baseURL,headers:{}};
      await assert.rejects(credential.authenticate({baseUrl:configured,apiKey:'fixture-value'},request),/HTTPS/);
      assert.deepEqual(request.headers,{});
    }
  }
});
