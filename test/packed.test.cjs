const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createRequire } = require('node:module');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const pkg = require('../package.json');

const root = path.resolve(__dirname, '..');
const nodeBase = 'dist/nodes/UltrathinkData/UltrathinkData.node';
const publicBase = 'dist/nodes/UltrathinkData/UltrathinkPublicData.node';
const credentialBase = 'dist/credentials/UltrathinkApi.credentials';
const expected = [
  'LICENSE', 'README.md', 'index.js', 'package.json',
  credentialBase + '.js', credentialBase + '.d.ts',
  nodeBase + '.js', nodeBase + '.d.ts', nodeBase + '.json',
  publicBase + '.js', publicBase + '.d.ts', publicBase + '.json',
  'dist/nodes/UltrathinkData/ultrathink.svg',
].sort();

function npm(cwd, ...args) {
  const cli = process.env.npm_execpath || (process.platform === 'win32' &&
    path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'));
  const flags = ['--offline', '--ignore-scripts', '--no-audit', '--no-fund'];
  return execFileSync(cli ? process.execPath : 'npm', [...(cli ? [cli] : []), ...args, ...flags], {
    cwd, encoding: 'utf8',
  });
}

test('installation instructions identify the published package, pinned version and matching release', () => {
  const text = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const id = pkg.name + '@' + pkg.version;
  assert.ok(text.includes('https://www.npmjs.com/package/' + pkg.name));
  assert.ok(text.includes('https://github.com/ijgc1020/' + pkg.name + '/releases/tag/v' + pkg.version));
  assert.ok(text.includes(pkg.homepage + '/blob/v' + pkg.version + '/examples/public-benchmark.json'));
  assert.ok(text.includes('npm install') && text.includes('--save-exact ' + id));
  assert.ok(text.includes('Community nodes') && text.includes(pkg.name + '-' + pkg.version + '.tgz'));
  assert.doesNotMatch(text, /publication is pending/i);
  for (const hit of text.matchAll(/n8n-nodes-ultrathink-data[@-](\d+\.\d+\.\d+)/g)) {
    assert.equal(hit[1], pkg.version, 'installation guide points to a different package version');
  }
});

test('lockfile pins public registry tarballs with integrity hashes', () => {
  const lock = require('../package-lock.json');
  assert.equal(lock.lockfileVersion, 3);
  const project = lock.packages[''];
  for (const key of ['name', 'version', 'devDependencies', 'peerDependencies', 'engines']) {
    assert.deepEqual(project[key], pkg[key], key);
  }
  for (const dep of Object.keys(pkg.devDependencies)) {
    assert.ok(lock.packages['node_modules/' + dep], dep);
  }
  for (const [name, dep] of Object.entries(lock.packages)) {
    if (!name) continue;
    assert.match(dep.resolved, /^https:\/\/registry\.npmjs\.org\/[^?#]+\.tgz$/, name);
    assert.match(dep.integrity, /^sha512-[A-Za-z0-9+/]+=*$/, name);
  }
});

test('the packed tarball installs offline and registers both nodes and one credential', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ultrathink-consumer-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 }));

  // npm test already built dist. Bypass prepack here so this checks that exact build.
  const releases = fs.mkdirSync(path.join(temp, 'releases'), { recursive: true });
  const [info] = JSON.parse(npm(root, 'pack', '--json', '--pack-destination', releases));
  assert.equal(info.filename, pkg.name + '-' + pkg.version + '.tgz');
  assert.deepEqual(info.files.map(file => file.path).sort(), expected);
  const manifest = path.join(temp, 'package.json');
  npm(temp, 'install', '--prefix', temp, '--legacy-peer-deps', './releases/' + info.filename);
  const saved = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  assert.equal(saved.dependencies[pkg.name], 'file:releases/' + info.filename);

  const fromConsumer = createRequire(manifest);
  const installed = path.join(temp, 'node_modules', pkg.name);
  assert.equal(fs.realpathSync(fromConsumer.resolve(pkg.name)), fs.realpathSync(path.join(installed, 'index.js')));
  const main = fromConsumer(pkg.name);
  const metadata = fromConsumer(pkg.name + '/package.json');
  assert.deepEqual(metadata.n8n.nodes, [nodeBase + '.js', publicBase + '.js']);
  assert.deepEqual(metadata.n8n.credentials, [credentialBase + '.js']);
  assert.equal(main.UltrathinkData, fromConsumer(pkg.name + '/' + metadata.n8n.nodes[0]).UltrathinkData);
  assert.equal(main.UltrathinkPublicData, fromConsumer(pkg.name + '/' + metadata.n8n.nodes[1]).UltrathinkPublicData);
  assert.equal(main.UltrathinkApi, fromConsumer(pkg.name + '/' + metadata.n8n.credentials[0]).UltrathinkApi);
  const node = new main.UltrathinkData().description;
  const credential = new main.UltrathinkApi();
  const codex = fromConsumer(pkg.name + '/' + nodeBase + '.json');
  assert.equal(node.properties[0].options.length, 23);
  assert.equal(credential.name, node.credentials[0].name);
  assert.equal(codex.node, pkg.name + '.' + node.name);
  assert.equal(node.icon, 'file:ultrathink.svg');
  const publicNode = new main.UltrathinkPublicData().description;
  assert.equal(publicNode.credentials, undefined);
  assert.equal(publicNode.properties[0].default, 'ucpLeaderboard');
  assert.equal(publicNode.icon, 'file:ultrathink.svg');
  const publicCodex = fromConsumer(pkg.name + '/' + publicBase + '.json');
  assert.equal(publicCodex.node, pkg.name + '.' + publicNode.name);
  assert.ok(fs.readFileSync(path.join(installed, 'README.md'), 'utf8').includes(publicNode.displayName));
  for (const name of expected) {
    const contents = fs.readFileSync(path.join(installed, name));
    assert.ok(contents.length > 0, name);
    assert.ok(contents.equals(fs.readFileSync(path.join(root, name))), name);
  }
});
