import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

const advisoryId = 'GHSA-fc5q-39xc-vjpf';


// SHA-256 of the reviewed distribution, including every entry point and package metadata.
const files = {
  LICENSE: 'd0cd141b0c322fded5dfad1d4645bb2fedfc05b7321fe1009469638190d59ef9',
  'README.md': 'a69b87120fe2b9cb8f9057eaef6b9f9887f803e02185ca2f431e8162f6312220',
  'index.js': '02ae26406508e28f9ba0865be16cf77f0b33de6c4d4d49c212c4176df1d5625a',
  'lib/constants.js': 'c28f952d2758261fe5428a121add485cc25b03e0193633f649de903dc0e5e222',
  'lib/parse.js': '5c59ac7e1f7d43917b7f6419d79dfc7d62a9a53ecd2c67183180497455de0fd5',
  'lib/picomatch.js': 'fdd249d7ffff853f3bb1c77eafc8baa1a437bea85a94c35877b83c6a40d9ca94',
  'lib/scan.js': '6457a1764e5c2e543cc3a0c00ce12ebb3764097628868198370b64d4e642aaae',
  'lib/utils.js': 'f04604f70cd1a3f6ace80b84766468674ff38b4bb83818d2ef1d81fc6355f935',
  'package.json': '479b70b87aa7b44344d62c8a459ae7e53dd2bca6c61f1396bd55e63e9de73fc6',
  'posix.js': '5695ff5dfcd5a338a40630bd506056f2950bcb08fe1cc068519cbbfe60add480',
};

// Both the package manager and the renderer graph are locked in pnpm 12.
export function inventory(lock) {
  const { parseAllDocuments } = createRequire(createRequire(import.meta.url).resolve('@omnitron-dev/lumen-ast'))('yaml');
  const docs = parseAllDocuments(lock);
  assert.equal(docs.length, 2, 'Expected pnpm manager and workspace inventories');
  const packages = new Map();
  for (const doc of docs) {
    if (doc.errors.length) throw doc.errors[0];
    const { packages: entries } = doc.toJS();
    assert.ok(entries && typeof entries === 'object' && !Array.isArray(entries) && Object.keys(entries).length,
      'Missing package inventory');
    for (const [id, entry] of Object.entries(entries)) {
      const match = /^((?:@[\w.-]+\/)?[\w.-]+)@(\d+\.\d+\.\d+(?:[-+][\w.+-]+)?)$/.exec(id);
      assert.ok(match, 'Expected exact package version ' + id);
      assert.deepEqual(Object.keys(entry.resolution), ['integrity'], 'Unexpected archive source for ' + id);
      assert.match(entry.resolution.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
      const [, name, version] = match;
      if (name === 'picomatch') assert.equal(version, '4.0.7', 'Recheck the installed backport');
      packages.set(id, { package: { ecosystem: 'npm', name }, version });
    }
  }
  return [...packages.values()];
}

// Verdaccio has no audit endpoint. Only public package coordinates go to OSV.
export async function checkAdvisories(packages, request = fetch) {
  assert.ok(packages.length, 'Empty inventory');
  for (let first = 0; first < packages.length; first += 200) {
    const queries = packages.slice(first, first + 200);
    const response = await request('https://api.osv.dev/v1/querybatch', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45_000),
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ queries }),
    });
    if (!response.ok) throw Error('OSV request failed with HTTP ' + response.status);
    const { results } = await response.json();
    assert.ok(Array.isArray(results) && results.length === queries.length, 'Incomplete OSV response');
    for (const [index, result] of results.entries()) {
      assert.ok(result && typeof result === 'object' && !Array.isArray(result) &&
        Object.keys(result).every(key => key === 'vulns') &&
        (!Object.hasOwn(result, 'vulns') || Array.isArray(result.vulns)), 'Invalid or paginated OSV response');
      const { package: { name }, version } = queries[index];
      for (const issue of result.vulns ?? []) {
        // checkInstalled independently verifies every file of both deployed copies.
        assert.ok(name === 'picomatch' && version === '4.0.7' && issue?.id === advisoryId,
          'Unreviewed advisory for ' + name + '@' + version + ' ' + issue?.id);
      }
    }
  }
}

function from(parent, name) {
  return createRequire(parent.resolve(name));
}
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const matcherRoot = loader => dirname(realpathSync(loader.resolve('picomatch/package.json')));
const inside = (path, root) => path === root || path.startsWith(root + sep);

// pnpm's physical virtual store can live outside the checkout. Bundled dependencies
// live inside published packages and need not have their own lockfile entries.
function installedMatchers(modules) {
  const layout = readJson(join(modules, '.modules.yaml'));
  assert.equal(layout.nodeLinker, 'isolated');
  const roots = [modules, realpathSync(resolve(modules, layout.virtualStoreDir))];
  const visited = new Set(), matches = new Set();
  function scan(directory) {
    if (visited.has(directory)) return;
    visited.add(directory);
    const inModules = basename(directory) === 'node_modules';
    const inScope = basename(directory).startsWith('@') && basename(dirname(directory)) === 'node_modules';
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      const packageSlot = inScope || (inModules && !entry.name.startsWith('.') && !entry.name.startsWith('@'));
      const linked = entry.isSymbolicLink() && (packageSlot || entry.name === 'node_modules' || (inModules && entry.name.startsWith('@')));
      if (!entry.isDirectory() && !linked) continue;
      const real = linked ? realpathSync(path) : path;
      assert.ok(roots.some(root => inside(real, root)), 'Uninventoried dependency link: ' + path);
      if (packageSlot && (entry.name === 'picomatch' || existsSync(join(real, 'package.json')))) {
        const name = readJson(join(real, 'package.json')).name;
        if (entry.name === 'picomatch') assert.equal(name, 'picomatch', path);
        if (name === 'picomatch') matches.add(real);
      }
      scan(real);
    }
  }
  for (const root of roots) scan(root);
  return matches;
}

export function checkInstalled(root) {
  const loader = createRequire(resolve(root, 'package.json'));
  const vite = matcherRoot(from(loader, 'vite'));
  const bundled = matcherRoot(from(from(loader, '@omnitron-dev/lumen'), 'vite'));
  const expected = new Set([vite, bundled]);
  assert.equal(expected.size, 2, 'Expected separate site Vite and bundled Lumen copies');
  const installed = installedMatchers(realpathSync(join(root, 'node_modules')));
  for (const directory of installed) {
    assert.ok(expected.has(directory), 'Unexpected picomatch installation: ' + directory);
  }
  for (const directory of expected) {
    assert.ok(installed.has(directory), 'Missing picomatch installation: ' + directory);
  }
  for (const directory of expected) {
    const actual = {};
    for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
      if (entry.isDirectory()) continue;
      const path = join(entry.parentPath, entry.name);
      assert.ok(entry.isFile(), 'Unexpected non-file in picomatch: ' + path);
      actual[relative(directory, path).split(sep).join('/')] = createHash('sha256').update(readFileSync(path)).digest('hex');
    }
    assert.deepEqual(actual, files, 'Unreviewed picomatch files in ' + directory);
  }
  return [...expected];
}

if (import.meta.main) {
  const packages = inventory(readFileSync('pnpm-lock.yaml', 'utf8'));
  for (const path of checkInstalled(process.cwd())) console.log('Verified picomatch backport at ' + path);
  await checkAdvisories(packages);
  console.log('Checked ' + packages.length + ' locked package versions against OSV');
}
