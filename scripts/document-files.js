import { readdirSync } from 'node:fs';
import { join } from 'node:path';

// Keep the public documentation checks aligned with Lumen's file discovery.
const ignored = new Set(['node_modules', '.git', 'dist', '.turbo']);
export const isDocument = file => /\.(?:mdx?|pdx)$/.test(file);

export function* documentFiles(root) {
  const entries = readdirSync(root, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (ignored.has(entry.name)) continue;
    const file = join(root, entry.name);
    if (entry.isDirectory()) yield* documentFiles(file);
    else if (entry.isFile() && isDocument(entry.name)) yield file;
  }
}
