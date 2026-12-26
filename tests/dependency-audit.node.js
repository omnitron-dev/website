import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { checkAdvisories, checkInstalled, inventory } from '../scripts/check-dependency-audit.js';

const lock = readFileSync('pnpm-lock.yaml', 'utf8');
test('the frozen inventory includes pnpm itself and the renderer, and rejects non-registry entries', () => {
  const names = inventory(lock).map(item => item.package.name);
  assert.ok(names.includes('@pnpm/exe.linux-x64'));
  assert.ok(names.includes('@omnitron-dev/lumen'));
  assert.throws(() => inventory(lock.replace('integrity: sha512-', 'integrity: sha256-')));
  assert.throws(() => inventory(lock.replace('integrity:', 'tarball: alternate, integrity:')));
  assert.throws(() => inventory(lock.split('\n---\n')[0]));
});

test('Pages installs the two locked graphs anonymously with the same pinned Xec action', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.doesNotMatch(ci, /secrets\.|_authToken|OMNITRON_REGISTRY_|registry\.ts/);
  const { parse } = createRequire(createRequire(import.meta.url).resolve('@omnitron-dev/lumen-ast'))('yaml');
  const { steps } = parse(ci).jobs.build;
  const managers = steps.filter(step => step.uses?.startsWith('xec-sh/xec/.github/actions/setup-pnpm@'));
  assert.equal(managers.length, 2);
  assert.match(managers[0].uses, /@[0-9a-f]{40}$/);
  assert.equal(managers[0].uses, managers[1].uses);
  for (const [i, action] of managers.entries()) {
    const install = steps[steps.indexOf(action) + 1];
    const dir = i ? '.source/omni' : undefined;
    assert.equal(action.with?.['working-directory'], dir);
    assert.equal(install['working-directory'], dir);
    assert.equal(install.run, 'pnpm install --frozen-lockfile' + (i ? ' --ignore-scripts --ignore-pnpmfile' : ''));
  }
  const examples = steps.findIndex(step => step.run?.includes('check-doc-examples.mjs'));
  assert.ok(examples > steps.indexOf(managers[1]) && examples <
    steps.findIndex(step => step.uses?.startsWith('actions/upload-pages-artifact@')));
});

test('the same Xec proof binds the platform, rendered link, deployment and live site', () => {
  const { parse } = createRequire(createRequire(import.meta.url).resolve('@omnitron-dev/lumen-ast'))('yaml');
  const { jobs, permissions } = parse(readFileSync('.github/workflows/ci.yml', 'utf8'));
  const { build, deploy, verify } = jobs;
  const gates = job => job.steps.filter(s => s.uses?.startsWith('xec-sh/xec/.github/actions/docs-release@'));
  const checks = [...gates(build), ...gates(deploy), ...gates(verify)];
  assert.deepEqual([build, deploy, verify].map(job => gates(job).length), [2, 1, 1]);
  assert.match(checks[0].uses, /@[a-f0-9]{40}$/);
  assert.ok(checks.every(s => s.uses === checks[0].uses && s.with['platform-repository'] === 'omnitron-dev/omni'));
  assert.ok(checks.every(s => s.with['platform-packages'] === '@omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui @omnitron-dev/prism'));
  const [release, preview, before, live] = checks;
  assert.equal(release.id, 'release');
  assert.equal(build.outputs.revision, '${{ steps.release.outputs.revision }}');
  assert.equal(build.outputs.proof, '${{ steps.release.outputs.proof }}');
  assert.equal(preview.with.expected, build.outputs.proof);
  assert.equal(preview.with['platform-revision'], build.outputs.revision);
  assert.equal(preview.with.artifact, 'build');
  assert.equal(build.steps.find(s => s.uses?.startsWith('actions/upload-pages-artifact@')).with.path,
    '${{ steps.rendered.outputs.artifact }}');
  for (const action of [before, live]) {
    assert.equal(action.with.expected, '${{ needs.build.outputs.proof }}');
    assert.equal(action.with['platform-revision'], '${{ needs.build.outputs.revision }}');
  }
  assert.ok(deploy.steps.indexOf(before) < deploy.steps.findIndex(s => s.uses?.startsWith('actions/deploy-pages@')));
  assert.equal(live.with.product, 'Omnitron');
  assert.equal(live.with.site, 'https://omnitron.dev/');
  assert.equal(preview.with.site, live.with.site);
  assert.equal(preview.with.product, live.with.product);
  assert.deepEqual(verify.needs, ['build', 'deploy']);
  assert.deepEqual(verify.permissions ?? permissions, { contents: 'read' });
  assert.equal(deploy.permissions.pages, 'write');
});

const known = { package: { name: 'picomatch', ecosystem: 'npm' }, version: '4.0.7' };
const advisory = { id: 'GHSA-fc5q-39xc-vjpf' };
const report = results => async () => Response.json({ results });
test('only the backported matcher advisory is allowed for its exact version', async () => {
  const hit = report([{ vulns: [advisory] }]);
  await checkAdvisories([known], hit);
  await assert.rejects(checkAdvisories([{ ...known, version: '4.0.6' }], hit));
  await assert.rejects(checkAdvisories([{ ...known, package: { name: 'other' } }], hit));
  await assert.rejects(checkAdvisories([known], report([{ vulns: [advisory, { id: 'GHSA-other' }] }])));
  for (const invalid of [[], [null], [[]], [{ next_page_token: 'more' }], [{ vulns: null }], [{ error: 'failed' }]]) {
    await assert.rejects(checkAdvisories([known], report(invalid)));
  }
  await assert.rejects(checkAdvisories([known], async () => new Response(null, { status: 503 })));
});

test('every locked version is checked without sending installation credentials', async () => {
  const queries = inventory(lock), received = [];
  await checkAdvisories(queries, async (url, options) => {
    assert.equal(url, 'https://api.osv.dev/v1/querybatch');
    assert.deepEqual(options.headers, { 'Content-Type': 'application/json' });
    const batch = JSON.parse(options.body).queries;
    assert.ok(batch.length > 0 && batch.length <= 200);
    received.push(...batch);
    return Response.json({ results: batch.map(() => ({})) });
  });
  assert.deepEqual(received, queries);
});

test('both installed distributions support the site glob syntax after verification', () => {
  const require = createRequire(import.meta.url);
  const installed = checkInstalled(process.cwd());
  assert.equal(installed.length, 2);
  for (const directory of installed) {
    const match = require(directory);
    assert.equal(match.isMatch('docs/intro/guide.mdx', 'docs/**/*.{md,mdx}'), true);
    assert.equal(match.isMatch('docs/intro/guide.ts', 'docs/**/*.{md,mdx}'), false);
    assert.equal(match.isMatch('ui/docsdocs.svg', 'ui/+(docs|art).svg'), true);
    assert.equal(match.isMatch('ui/art.svg', 'ui/@(docs|art).svg'), true);
    const unsupported = /Repeated extglobs require literal alternatives/;
    assert.throws(() => match.parse('+(release notes)'), unsupported);
    assert.throws(() => match.makeRe('+(docs|design)'), unsupported);
  }
});

function fixture(t) {
  const tmp = mkdtempSync(join(tmpdir(), 'website-picomatch-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const site = join(tmp, 'site'), modules = join(site, 'node_modules'), store = join(tmp, 'external-store');
  const project = createRequire(resolve('package.json'));
  const seed = dirname(createRequire(project.resolve('vite')).resolve('picomatch/package.json'));
  const pkg = (parent, name) => {
    const dir = join(parent, name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, main: 'index.js' }));
    writeFileSync(join(dir, 'index.js'), '');
    return dir;
  };
  const vite = pkg(join(store, 'vite@8.3.8', 'node_modules'), 'vite');
  const outer = join(store, 'picomatch@4.0.7', 'node_modules', 'picomatch');
  cpSync(seed, outer, { recursive: true });
  symlinkSync(outer, join(dirname(vite), 'picomatch'), 'dir');
  const lumen = pkg(modules, '@omnitron-dev/lumen');
  symlinkSync(vite, join(modules, 'vite'), 'dir');
  const deps = join(lumen, 'node_modules');
  pkg(deps, 'vite');
  const bundled = join(deps, 'picomatch');
  cpSync(seed, bundled, { recursive: true });
  writeFileSync(join(modules, '.modules.yaml'), JSON.stringify({ nodeLinker: 'isolated', virtualStoreDir: '../../external-store' }));
  return { site, bundled, outer, store };
}

test('custom virtual store, nested bundle and third unreferenced or aliased copies', t => {
  const { site, bundled, outer, store } = fixture(t);
  assert.equal(checkInstalled(site).length, 2);
  for (const destination of [
    join(store, 'unreferenced', 'node_modules', 'picomatch'),
    join(bundled, 'fixtures', 'node_modules', 'alternate-name'),
  ]) {
    cpSync(outer, destination, { recursive: true });
    assert.throws(() => checkInstalled(site), { message: 'Unexpected picomatch installation: ' + realpathSync(destination) });
    rmSync(destination, { recursive: true });
  }
});

test('changing either installed parser or another package entry fails verification', t => {
  const { site, outer, bundled } = fixture(t);
  for (const [path, clean] of [[outer, bundled], [bundled, outer]]) {
    for (const file of ['lib/parse.js', 'index.js']) {
      appendFileSync(join(path, file), '\n// Different bytes\n');
      assert.throws(() => checkInstalled(site), /Unreviewed picomatch files/);
      cpSync(join(clean, file), join(path, file));
    }
  }
});
