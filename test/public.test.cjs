const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Workflow } = require('n8n-workflow');
const { UltrathinkPublicData, UltrathinkData } = require('..');
const pkg = require('../package.json');

const publicNode = new UltrathinkPublicData();
const managedNode = new UltrathinkData();
const hosted = 'https://api.eurocompliancestudio.com';
const custom = 'https://managed.example:8443/proxy';

// Resolve defaults, field visibility and expressions with the host workflow library.
// No HTTP calls or credential lookups are needed.
function request(type, parameters = {}, input = {}, additionalKeys = {}, expression) {
  const node = {
    id: 'test', name: 'Check', type: pkg.name + '.' + type.description.name,
    typeVersion: 1, position: [0, 0], parameters,
  };
  const workflow = new Workflow({
    nodes: [node], connections: {}, active: false,
    nodeTypes: { getByNameAndVersion: () => type },
  });
  const { properties, requestDefaults } = type.description;
  const operation = properties.find((field) => field.name === 'operation');
  const selected = operation.options.find((option) => option.value === node.parameters.operation);
  const options = { ...requestDefaults, ...selected.routing.request };
  return workflow.expression.getParameterValue(expression ?? options, null, 0, 0, node.name, [{ json: input }], 'manual', additionalKeys);
}

test('new public workflows start with a fixed benchmark and no credentials', () => {
  const node = publicNode.description;
  assert.equal(node.name, 'ultrathinkPublicData');
  assert.equal(node.credentials, undefined);
  assert.doesNotMatch(JSON.stringify(node), /\$credentials|api[-_]?key|authorization/i);
  assert.deepEqual(request(publicNode), {
    url: '/v1/ucp-leaderboard', method: 'GET', baseURL: hosted,
    timeout: 30000, disableFollowRedirect: true, headers: { Accept: 'application/json' },
  });
});

test('the first-run example is inactive, manual and uses the registered public node', () => {
  const sample = require('../examples/public-benchmark.json');
  const [trigger, step] = sample.nodes;
  assert.equal(sample.active, false);
  assert.equal(sample.nodes.length, 2);
  assert.equal(trigger.type, 'n8n-nodes-base.manualTrigger');
  assert.deepEqual(sample.connections[trigger.name].main, [[{ node: step.name, type: 'main', index: 0 }]]);
  assert.equal(step.type, pkg.name + '.' + publicNode.description.name);
  assert.equal(step.typeVersion, publicNode.description.version);
  assert.equal(step.credentials, undefined);
  assert.deepEqual(request(publicNode, step.parameters), request(publicNode));
});

test('saved gateway workflows keep their credential, node identity, host and default', () => {
  const node = managedNode.description;
  assert.equal(node.name, 'ultrathinkData');
  assert.equal(node.version, 1);
  assert.deepEqual(node.credentials, [{ name: 'ultrathinkApi', required: true, testedBy: 'ultrathinkApiTest' }]);
  const resolved = request(managedNode, {}, {}, { $credentials: { baseUrl: custom } });
  assert.equal(resolved.url, '/v1/seo-geo-audit');
  assert.equal(resolved.baseURL, custom);
});

test('input expressions supply domains without selecting a host or headers', () => {
  const result = request(publicNode, {
    operation: 'ucpCompare', domainA: '={{ $json.primary }}', domainB: '={{ $json.peer }}',
  }, { primary: 'one.example', peer: 'two.example', baseURL: custom, headers: { unexpected: 'value' } });
  assert.deepEqual(result.qs, { a: 'one.example', b: 'two.example' });
  assert.equal(result.baseURL, hosted);
  assert.deepEqual(result.headers, { Accept: 'application/json' });
});

test('the documented benchmark expression excludes unknowns but retains zero scores', () => {
  const readme = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'README.md'), 'utf8');
  const [filter] = readme.match(/\{\{ \$json\.data\[0\]\.rows\.filter[^\n]+/);
  const measured = [{ score: 100, partial: false }, { score: 0, partial: false }];
  const rows = [...measured, { score: null, partial: true }, { score: null, partial: false }, { score: 35, partial: true }];
  const input = { partial: true, data: [{ partial: true, rows }] };
  assert.deepEqual(request(publicNode, {}, input, {}, '=' + filter), measured);
});

test('the SEC limit is visible only for its operation and caps older saved workflows', () => {
  for (const type of [publicNode, managedNode]) {
    const limits = type.description.properties.filter(field => field.name === 'limit');
    const shown = operation => limits.filter(field => field.displayOptions.show.operation.includes(operation));
    const [field] = shown('secForm4Buys');
    assert.equal(shown('secForm4Buys').length, 1);
    assert.deepEqual(field.typeOptions, { minValue: 1, maxValue: 40, numberPrecision: 0 });
    assert.equal(field.default, 20);
    assert.match(field.hint, /1–40/);
    const options = type === publicNode ? {} : { $credentials: { baseUrl: custom } };
    const call = (params, input) => request(type, { operation: 'secForm4Buys', ...params }, input, options);
    assert.deepEqual(call({}).qs, { filings: 20, min_usd: 25000 });
    for (const limit of [1, 19, 40, 41, 100]) {
      const result = call({ limit, minUsd: 0 });
      assert.equal(result.url, '/v1/sec-form4-buys');
      assert.deepEqual(result.qs, { filings: Math.min(limit, 40), min_usd: 0 });
    }
    assert.equal(call({ limit: '={{ $json.count }}' }, { count: 88 }).qs.filings, 40);
    for (const [raw, expected] of [[0, 20], [-5, 20], ['abc', 20], [15.7, 15], [99, 40]]) {
      assert.equal(call({ limit: '={{ $json.count }}' }, { count: raw }).qs.filings, expected, String(raw));
    }
    for (const name of limits.find(item => item !== field).displayOptions.show.operation) {
      const fields = shown(name);
      assert.equal(fields.length, 1);
      assert.equal(fields[0].typeOptions.maxValue, 100);
      assert.equal(request(type, { operation: name, limit: 99 }, {}, options).qs.limit, 99, name);
    }
  }
});

test('importDutyCalc omits blank baseRatePct and keyword, supports zero rate and keyword lookup', () => {
  for (const type of [publicNode, managedNode]) {
    const options = type === publicNode ? {} : { $credentials: { baseUrl: custom } };
    const call = (params, input) => request(type, { operation: 'importDutyCalc', ...params }, input, options);
    assert.deepEqual(call({}).qs, {
      hts: '8471.30.0100', keyword: undefined, value_usd: 3500, origin: 'CN', dest: 'US',
      base_rate_pct: undefined, freight_usd: 0, qty: 10,
    });
    assert.equal(call({ baseRatePct: '   ' }).qs.base_rate_pct, undefined);
    assert.equal(call({ baseRatePct: '0' }).qs.base_rate_pct, '0');
    assert.equal(call({ baseRatePct: '={{ $json.rate }}' }, { rate: 0 }).qs.base_rate_pct, '0');
    assert.deepEqual(
      call({ htsCode: '', dutyKeyword: ' laptop ' }).qs,
      { hts: undefined, keyword: 'laptop', value_usd: 3500, origin: 'CN', dest: 'US', base_rate_pct: undefined, freight_usd: 0, qty: 10 },
    );
    assert.deepEqual(
      call({ destCountry: 'UK', valueUsd: 500, freightUsd: 75.5, qty: 25, baseRatePct: ' 4.5 ' }).qs,
      { hts: '8471.30.0100', keyword: undefined, value_usd: 500, origin: 'CN', dest: 'UK', base_rate_pct: '4.5', freight_usd: 75.5, qty: 25 },
    );
  }
});

test('podcastLeads exposes a dedicated 1-15 limit (default 6) and googleNews exposes all timeWindow options', () => {
  for (const type of [publicNode, managedNode]) {
    const options = type === publicNode ? {} : { $credentials: { baseUrl: custom } };
    const podcastLimits = type.description.properties.filter(
      field => field.name === 'limit' && field.displayOptions.show.operation.includes('podcastLeads'),
    );
    assert.equal(podcastLimits.length, 1);
    assert.equal(podcastLimits[0].default, 6);
    assert.deepEqual(podcastLimits[0].typeOptions, { minValue: 1, maxValue: 15, numberPrecision: 0 });
    assert.deepEqual(
      request(type, { operation: 'podcastLeads' }, {}, options).qs,
      { keywords: '', limit: 6 },
    );
    assert.deepEqual(
      request(type, { operation: 'podcastLeads', query: 'AI founders', limit: 12 }, {}, options).qs,
      { keywords: 'AI founders', limit: 12 },
    );

    const tw = type.description.properties.find(field => field.name === 'timeWindow');
    assert.deepEqual(tw.displayOptions.show.operation, ['googleNews']);
    assert.equal(tw.default, '7d');
    assert.deepEqual(tw.options.map(opt => opt.value), ['1h', '1d', '7d', '30d', '365d', 'any']);
    for (const when of ['1h', '1d', '7d', '30d', '365d', 'any']) {
      assert.deepEqual(
        request(type, { operation: 'googleNews', query: 'NVIDIA', timeWindow: when, limit: 10 }, {}, options).qs,
        { q: 'NVIDIA', when, country: undefined, lang: undefined, limit: 10 },
      );
    }
    assert.deepEqual(
      request(type, { operation: 'googleNews', query: 'NVIDIA', newsCountry: ' DE ', newsLang: ' de ', limit: 10 }, {}, options).qs,
      { q: 'NVIDIA', when: '7d', country: 'DE', lang: 'de', limit: 10 },
    );
    assert.deepEqual(
      request(type, { operation: 'seoGeoAudit', checkAux: false }, {}, options).qs,
      { urls: 'https://apify.com,https://stripe.com', check_aux: false },
    );
    assert.deepEqual(
      request(type, { operation: 'atsJobs', remoteOnly: true }, {}, options).qs,
      { companies: 'greenhouse:stripe,ashby:linear', keywords: '', remote_only: true, limit: 20 },
    );
  }
});

test('Decision Desk free-sandbox operations resolve keyless defaults and expressions on both nodes', () => {
  for (const type of [publicNode, managedNode]) {
    const options = type === publicNode ? {} : { $credentials: { baseUrl: custom } };
    const expectedBase = type === publicNode ? hosted : custom;

    const eq = request(type, { operation: 'equityDd', ticker: '={{ $json.sym }}', limit: 3 }, { sym: 'AAPL' }, options);
    assert.equal(eq.baseURL, expectedBase);
    assert.equal(eq.url, '/v1/demo/equity-dd');
    assert.deepEqual(eq.qs, { ticker: 'AAPL', limit: 3, transaction_type: undefined, form_type: undefined });

    const eqFiltered = request(type, { operation: 'equityDd', ticker: 'NVDA', limit: 5, transactionType: 'open_market_buy', formType: '4' }, {}, options);
    assert.deepEqual(eqFiltered.qs, { ticker: 'NVDA', limit: 5, transaction_type: 'open_market_buy', form_type: '4' });

    const pred = request(type, { operation: 'predictionEdge', predictionQuery: '={{ $json.topic }}' }, { topic: 'fed' }, options);
    assert.equal(pred.url, '/v1/demo/prediction-edge');
    assert.deepEqual(pred.qs, { query: 'fed' });

    const tok = request(type, {
      operation: 'tokenVerdict',
      tokenAddress: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
      tokenChain: 'base',
    }, {}, options);
    assert.equal(tok.url, '/v1/demo/token-verdict');
    assert.deepEqual(tok.qs, { address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', chain: 'base' });

    const comp = request(type, { operation: 'companyComplianceDd', companyQuery: 'sap', registryCountry: 'GLOBAL' }, {}, options);
    assert.equal(comp.url, '/v1/demo/company-compliance-dd');
    assert.deepEqual(comp.qs, { q: 'sap', country: 'GLOBAL', url: undefined, vat_country: undefined, vat_number: undefined });

    const compFull = request(type, {
      operation: 'companyComplianceDd',
      companyQuery: 'mistral',
      registryCountry: 'FR',
      companyUrl: 'https://mistral.ai',
      vatCountry: 'DE',
      vatNumber: 'DE123456789',
    }, {}, options);
    assert.deepEqual(compFull.qs, {
      q: 'mistral', country: 'FR', url: 'https://mistral.ai', vat_country: 'DE', vat_number: 'DE123456789',
    });

    const web = request(type, { operation: 'safeWebExtract', extractUrl: 'https://example.com', maxChars: 4000 }, {}, options);
    assert.equal(web.url, '/v1/demo/web-extract');
    assert.deepEqual(web.qs, { url: 'https://example.com', max_chars: 4000 });
  }
});

const operations = publicNode.description.properties[0].options;
assert.deepEqual(operations, managedNode.description.properties[0].options);
assert.equal(operations.length, 23);
for (const { value: operation } of operations) {
  test(operation + ' resolves the same public and managed request on separate hosts', () => {
    const managed = request(managedNode, { operation }, {}, { $credentials: { baseUrl: custom } });
    const anonymous = request(publicNode, { operation });
    assert.equal(managed.baseURL, custom);
    assert.equal(anonymous.method, 'GET');
    assert.match(anonymous.url, /^\/v1\/(?:demo\/)?[a-z0-9-]+$/);
    assert.deepEqual(anonymous, { ...managed, baseURL: hosted });
    assert.equal(anonymous.disableFollowRedirect, true);
    assert.deepEqual(anonymous.headers, { Accept: 'application/json' });
    const optionalUndefined = {
      googleNews: new Set(['country', 'lang']),
      importDutyCalc: new Set(['base_rate_pct', 'keyword']),
      equityDd: new Set(['transaction_type', 'form_type']),
      companyComplianceDd: new Set(['url', 'vat_country', 'vat_number']),
    };
    for (const [key, value] of Object.entries(anonymous.qs || {})) {
      if (optionalUndefined[operation]?.has(key)) {
        assert.equal(value, undefined);
        continue;
      }
      assert.notEqual(value, undefined);
      assert.doesNotMatch(String(value), /\{\{|\$parameter/);
    }
  });
}
