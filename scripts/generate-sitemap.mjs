#!/usr/bin/env node
/**
 * Generate static/sitemap.xml from source frontmatter slugs across all 16
 * locales before `lumen build` runs, so Lumen copies and seals it natively in
 * `.lumen-generation.json` without mutating the published generation.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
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

// Also emit an RSS 2.0 feed for English Engineering Notes under static/blog/rss.xml
// so Lumen copies and seals it natively in `.lumen-generation.json`.
function extractFrontmatterField(raw, key) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!match) return '';
  const line = match[1].match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  if (!line) return '';
  const val = line[1].trim();
  return val.startsWith('"') || val.startsWith("'") ? JSON.parse(val.replace(/^'|'$/g, '"')) : val;
}

function extractPubDate(raw) {
  const m = /^Published\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})/m.exec(raw);
  if (!m) return new Date('2026-05-15T00:00:00Z').toUTCString();
  const parsed = Date.parse(`${m[1]} UTC`);
  return Number.isNaN(parsed) ? new Date('2026-05-15T00:00:00Z').toUTCString() : new Date(parsed).toUTCString();
}

const blogIndexSlugs = new Set(['/blog', '/blog/archive', '/blog/authors', '/blog/tags']);
const blogDir = join(root, 'pages', 'blog');
const rssItems = [];
for (const entry of readdirSync(blogDir, { withFileTypes: true })) {
  if (!entry.isFile() || !isDocument(entry.name)) continue;
  const full = join(blogDir, entry.name);
  const raw = readFileSync(full, 'utf8');
  const slug = extractSlug(full);
  if (!slug || !slug.startsWith('/blog/') || blogIndexSlugs.has(slug)) continue;
  const title = extractFrontmatterField(raw, 'title') || slug;
  const description = extractFrontmatterField(raw, 'description');
  const pubDate = extractPubDate(raw);
  const link = publicUrl(slug);
  rssItems.push({ title, description, pubDate, link, ts: Date.parse(pubDate) || 0 });
}
rssItems.sort((a, b) => b.ts - a.ts);

const rssLines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
  '  <channel>',
  '    <title>Omnitron Engineering Notes</title>',
  `    <link>${escapeXml(publicUrl('/blog'))}</link>`,
  '    <description>Release notes, architecture walkthroughs, and engineering announcements for Omnitron.</description>',
  '    <language>en</language>',
  `    <atom:link href="${escapeXml(origin + '/blog/rss.xml')}" rel="self" type="application/rss+xml"/>`,
  ...rssItems.map(
    (item) =>
      `    <item>\n      <title>${escapeXml(item.title)}</title>\n      <link>${escapeXml(item.link)}</link>\n      <guid isPermaLink="true">${escapeXml(item.link)}</guid>\n      <pubDate>${escapeXml(item.pubDate)}</pubDate>\n      <description>${escapeXml(item.description)}</description>\n    </item>`,
  ),
  '  </channel>',
  '</rss>',
];
mkdirSync(join(root, 'static', 'blog'), { recursive: true });
writeFileSync(join(root, 'static', 'blog', 'rss.xml'), rssLines.join('\n') + '\n', 'utf8');
console.log(`static/blog/rss.xml generated: ${rssItems.length} item(s)`);
