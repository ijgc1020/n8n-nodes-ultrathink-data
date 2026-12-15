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
function request(type, parameters = {}, input = {}, additionalKeys = {}) {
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
  return workflow.expression.getParameterValue(options, null, 0, 0, node.name, [{ json: input }], 'manual', additionalKeys);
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
  assert.deepEqual(node.credentials, [{ name: 'ultrathinkApi', required: true }]);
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

const operations = publicNode.description.properties[0].options;
assert.deepEqual(operations, managedNode.description.properties[0].options);
assert.equal(operations.length, 18);
for (const { value: operation } of operations) {
  test(operation + ' resolves the same public and managed request on separate hosts', () => {
    const managed = request(managedNode, { operation }, {}, { $credentials: { baseUrl: custom } });
    const anonymous = request(publicNode, { operation });
    assert.equal(managed.baseURL, custom);
    assert.equal(anonymous.method, 'GET');
    assert.match(anonymous.url, /^\/v1\/[a-z0-9-]+$/);
    assert.deepEqual(anonymous, { ...managed, baseURL: hosted });
    assert.equal(anonymous.disableFollowRedirect, true);
    assert.deepEqual(anonymous.headers, { Accept: 'application/json' });
    for (const value of Object.values(anonymous.qs || {})) {
      assert.notEqual(value, undefined);
      assert.doesNotMatch(String(value), /\{\{|\$parameter/);
    }
  });
}
