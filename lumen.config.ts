import { defineLumenConfig } from '@omnitron-dev/lumen';
import { SUPPORTED_LOCALES, TRAILING_SLASH } from './src/site/i18n.ts';
import { translationGate } from './src/site/translations.ts';
import { SiteLayout } from './src/site/layout.tsx';
import { documentIslands } from './src/site/islands.ts';
import sidebars from './src/data/sidebars.json' with { type: 'json' };

export default defineLumenConfig({
  title: 'Omnitron',
  titleTemplate: '{title} · {site}',
  tagline: 'A privacy-first, self-hosted full-stack platform. Build and operate systems on infrastructure you control.',
  url: process.env.SITE_URL || 'https://omnitron.dev',
  baseUrl: process.env.SITE_BASE_URL || '/',
  srcDir: 'docs',
  pagesDir: 'pages',
  publicDir: 'static',
  outDir: process.env.LUMEN_OUT_DIR || 'build',
  clientEntry: 'src/site/client.ts',
  locales: {
    defaultLocale: 'en',
    locales: [...SUPPORTED_LOCALES],
  },
  llmsFull: {
    mode: 'split',
    maxBytes: 1_048_576,
  },
  gates: [translationGate],
  // The shared Prism identity is immutable for this build. Reuse its
  // generated rules across pages and keep ordinary code lines compact.
  externalSsrStyles: true,
  singleClientStylesheet: true,
  cacheSsrThemes: true,
  compactCodeLines: true,
  islands: documentIslands,
  trailingSlash: TRAILING_SLASH,
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  sidebars,
  theme: { defaultMode: 'dark', layout: SiteLayout },
});
