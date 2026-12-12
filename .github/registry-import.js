import { createHash } from 'node:crypto';

// Imported archives inherited their import dates. Only these two audited,
// byte-identical lockfiles qualify during the initial 24-hour age window.
const imports = new Map([
  ['19175f1751c648d5093d2b6a2adfa5a06d38330eb414f057e21adfb6db32bb4a', 659],
  ['e00a722cf81f8fa2cfcf8adde8850e449f6f5d505d0deb6456b756a5a8c4f10f', 1526],
]);

export function workspaceForInstall(workspace, lock, now = Date.now()) {
  const count = imports.get(createHash('sha256').update(lock).digest('hex'));
  if (!count || now >= Date.parse('2026-12-13T15:40:00Z')) return workspace;
  const exact = /^  '?((?:@[\w.-]+\/)?[\w.-]+@\d+\.\d+\.\d+(?:[-+][\w.+-]+)?)'?:\n    resolution: \{integrity: (sha512-[A-Za-z0-9+/]{86}==)\}$/gm;
  const entries = Array.from(lock.matchAll(exact), ([, id, hash]) => '  - "' + id + '" # ' + hash);
  if (entries.length !== count || !/^minimumReleaseAgeExclude:$/m.test(workspace))
    throw new Error('Incomplete archive inventory');
  return workspace.replace(/^minimumReleaseAgeExclude:$/m, '$&\n' + entries.join('\n'));
}
