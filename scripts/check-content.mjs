#!/usr/bin/env node
import {readFileSync, readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join, relative} from 'node:path';
import { isDocument } from './document-files.js';

const root = join(import.meta.dirname, '..');
const sdk = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies['@omnitron-dev/lumen'];
assert.match(sdk, /^\d+\.\d+\.\d+$/);
// Code points avoid publishing the private identifiers in the guard itself.
const excluded = [
  [100, 97, 111, 115], [112, 114, 105, 99, 101, 118, 101, 114, 115, 101],
  [112, 97, 121, 115, 121, 115], [104, 111, 108, 111, 110], [118, 101, 114, 117, 109],
  [1076, 1072, 1086, 1089], [111, 122, 97, 114], [115, 121, 110, 97, 114, 99],
].map(chars => new RegExp(chars.map(c => String.fromCodePoint(c)).join('[\\s._/\\\\-]*'), 'iu'));
const lookalikes = new Map([[1076,100],[1281,100],[1072,97],[1086,111],[1109,115],[1089,115]].map(([from,to]) => [String.fromCodePoint(from), String.fromCodePoint(to)]));
const normalize = value => [...value.normalize('NFKC').toLowerCase()].map(c => lookalikes.get(c) ?? c).join('').replace(/[\u200b-\u200d\ufeff]/g, '');
const privatePath = /(?:^|[\s`"'(])(?:\.{0,2}\/)?internal\/|\/Users\/|file:\/\//m;
// Lumen container titles are attributes. Bare Docusaurus-style titles become
// ordinary text; code examples remain free to demonstrate any source syntax.
function checkMarkdown(source) {
  const actions = [], titles = [], outdated = [];
  let fence, shell;
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence) {
        fence = marker[1];
        shell = /^(?:sh|bash|console|shell|zsh)?$/i.test(marker[2].trim());
      }
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      continue;
    }
    if (fence) {
      // Installation snippets embed the exact SDK version in commands or JSON.
      // Historical release notes and recorded examples outside code stay intact.
      for (const [, version] of line.matchAll(/@omnitron-dev\/[\w-]+(?:@|"\s*:\s*")(\d+\.\d+\.\d+)\b/g)) {
        if (version !== sdk) { outdated.push(index + 1); break; }
      }
      // Retired commands still parse. Catch them only in executable examples.
      if (shell && /^\s*(?:\$\s+)?(?:pnpm\s+(?:exec\s+)?)?omnitron\s+(?:rollback|deploy\s+app)(?:\s|$)/.test(line)) actions.push(index + 1);
      continue;
    }
    const header = /^ {0,3}:{3,}(note|tip|warning|danger|info|caution|important)(.*)$/.exec(line);
    if (!header || /^[a-z-]/i.test(header[2])) continue;
    if (header[1] === 'important' || (header[2].trim() && !/^\{.*\}\s*$/.test(header[2]))) titles.push(index + 1);
  }
  return {actions, titles, outdated};
}
const other = sdk === '1.0.0' ? '2.0.0' : '1.0.0';
assert.deepEqual(checkMarkdown([
  'Historical @omnitron-dev/titan@' + other, '~~~bash', 'pnpm add @omnitron-dev/titan@' + sdk,
  'npm install @omnitron-dev/prism@' + other, '~~~', '~~~json', '"@omnitron-dev/titan": "' + other + '"', '~~~',
].join('\n')).outdated, [4, 7]);
assert.deepEqual(checkMarkdown(':::tip Bare title\n:::important{title="Boundary"}').titles, [1, 2]);
assert.deepEqual(checkMarkdown(':::note\n:::tip{title="Supported"}\n```markdown\n:::tip Example source\n```').titles, []);
assert.deepEqual(checkMarkdown('~~~sh\nomnitron rollback api\npnpm exec omnitron deploy app web\n~~~').actions, [2, 3]);
assert.deepEqual(checkMarkdown('See `omnitron rollback`.\n~~~bash\nomnitron deploy build web\n~~~').actions, []);
assert.deepEqual(['a.md', 'b.mdx', 'c.pdx', 'd.md.bak', 'e.txt'].filter(isDocument), ['a.md', 'b.mdx', 'c.pdx']);
const failures = [];
let count = 0;
function walk(dir) {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    if (entry.isSymbolicLink()) continue;
    const file = join(dir, entry.name);
    if (entry.isDirectory()) { walk(file); continue; }
    if (!entry.isFile()) continue;
    const document = isDocument(file);
    if (!document && !/\.([cm]?js|tsx?|css|ya?ml|json|svg)$/.test(file)) continue;
    count++;
    const original = readFileSync(file, 'utf8');
    const source = normalize(original);
    if (document) {
      if (/\bregistry\.npmjs\.org\b|\bnpm publish --access public\b/i.test(original))
        failures.push(relative(root, file) + ': use the Omnitron registry and release process');
      const {actions, titles, outdated} = checkMarkdown(original);
      for (const line of outdated) failures.push(`${relative(root, file)}:${line}: pin the example to the site SDK ${sdk}`);
      for (const line of actions) failures.push(`${relative(root, file)}:${line}: replace the retired action with a reviewed stack release`);
      for (const line of titles) failures.push(`${relative(root, file)}:${line}: unsupported admonition header; use a Lumen kind and {title="..."}`);
      const relFile = relative(root, file);
      if (!/(?:^|\/)changelog\.md$/.test(relFile)) {
        for (const [idx, line] of original.split(/\r?\n/).entries()) {
          for (const [, tagVer] of line.matchAll(/github\.com\/omnitron-dev\/omni\/(?:blob|tree)\/v(\d+\.\d+\.\d+)\//g)) {
            if (tagVer !== sdk) failures.push(`${relFile}:${idx + 1}: update GitHub source link tag v${tagVer} to v${sdk}`);
          }
        }
      }
    }
    if (excluded.some(pattern => pattern.test(normalize(relative(root, file))))) failures.push(`${relative(root, file)}: private project path`);
    if (excluded.some(pattern => pattern.test(source))) failures.push(`${relative(root, file)}: private project identifier`);
    if ((document || /\.tsx?$/.test(file)) && privatePath.test(original)) failures.push(`${relative(root, file)}: local-only path in public content`);
  }
}
for (const dir of ['docs', 'pages', 'src', 'scripts', 'static']) walk(join(root, dir));
if (!count) throw new Error('No public content was scanned');
for (const failure of failures) console.error(failure);
console.log(`${count} public files scanned; ${failures.length} content violations`);
process.exitCode = failures.length ? 1 : 0;
