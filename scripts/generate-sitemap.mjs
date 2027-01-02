#!/usr/bin/env node
/**
 * Generate static/sitemap.xml from source frontmatter slugs across all 16
 * locales before `lumen build` runs, so Lumen copies and seals it natively in
 * `.lumen-generation.json` without mutating the published generation.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { LOCALE_INFO, SUPPORTED_LOCALES, TRANSLATED_LOCALES, TRAILING_SLASH } from '../src/site/i18n.ts';
import { isDocument } from './document-files.js';

const root = resolve(import.meta.dirname, '..');
const origin = (process.env.SITE_URL || 'https://omnitron.dev').replace(/\/$/, '');
const translated = new Set(TRANSLATED_LOCALES);
const excludedBases = new Set(['/404', '/search']);

function publicUrl(route) {
  if (!TRAILING_SLASH || route === '/') return origin + route;
  return origin + route + '/';
}

function escapeXml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function extractSlug(filePath) {
  const raw = readFileSync(filePath, 'utf8');
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!match) return null;
  const slugLine = match[1].match(/^slug:\s*(.+)$/m);
  if (!slugLine) return null;
  const val = slugLine[1].trim();
  const route = val.startsWith('"') || val.startsWith("'") ? JSON.parse(val.replace(/^'|'$/g, '"')) : val;
  return route.length > 1 ? route.replace(/\/+$/, '') : route;
}

const byBase = new Map();

function scanSource(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) {
      scanSource(file);
      continue;
    }
    if (!entry.isFile() || !isDocument(file)) continue;
    const route = extractSlug(file);
    if (!route) continue;
    const first = route.split('/', 2)[1];
    const locale = translated.has(first) ? first : 'en';
    const base = locale === 'en' ? route : route.slice(locale.length + 1) || '/';
    if (excludedBases.has(base)) continue;
    if (!byBase.has(base)) byBase.set(base, new Map());
    byBase.get(base).set(locale, route);
  }
}

scanSource(join(root, 'docs'));
scanSource(join(root, 'pages'));

const bases = [...byBase.keys()].sort();
const lines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
];

let urlCount = 0;
for (const base of bases) {
  const routes = byBase.get(base);
  const alternates = SUPPORTED_LOCALES.filter((loc) => routes.has(loc)).map((loc) => ({
    hreflang: LOCALE_INFO[loc].hrefLang,
    href: publicUrl(routes.get(loc)),
  }));
  const defaultHref = routes.has('en') ? publicUrl(routes.get('en')) : alternates[0]?.href;
  for (const loc of SUPPORTED_LOCALES) {
    if (!routes.has(loc)) continue;
    urlCount++;
    lines.push(
      `  <url><loc>${escapeXml(publicUrl(routes.get(loc)))}</loc>` +
        alternates.map((a) => `<xhtml:link rel="alternate" hreflang="${escapeXml(a.hreflang)}" href="${escapeXml(a.href)}"/>`).join('') +
        (defaultHref ? `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(defaultHref)}"/>` : '') +
        '</url>',
    );
  }
}

lines.push('</urlset>');
writeFileSync(join(root, 'static', 'sitemap.xml'), lines.join('\n') + '\n', 'utf8');
console.log(`static/sitemap.xml generated: ${urlCount} URLs across ${bases.length} canonical routes (${SUPPORTED_LOCALES.length} locales)`);
