// Lumen emits client styles for every route. Keep the example styles in
// one entry so that the SSR pass doesn't emit a second set of stylesheets.
import '@omnitron-dev/prism/components/research/styles.css';
import '@omnitron-dev/prism/components/research-editor/styles.css';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';
import '@omnitron-dev/prism/components/map/styles.css';
import './site.css';
import './request-trace.css';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DocSectionNav } from '@omnitron-dev/lumen-ui/layout';
import { LumenShell } from '@omnitron-dev/lumen-ui/runtime';
import { LumenSearchDialog } from '@omnitron-dev/lumen-ui/search';
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { omnitronTheme } from '@omnitron-dev/prism/identity';
import type { documentIslands } from './islands.ts';
import { OpenSearch, SearchTrigger } from './search-trigger.tsx';
import { ThemeSelector } from './theme-selector.tsx';
import { LocaleSelector } from './locale-selector.tsx';
import { useDocSidebarScroll } from '@omnitron-dev/prism/components/doc-layout';
import { MobileNavigation, SectionNavigation } from './navigation.tsx';
import { resolveLocale, SITE_STRINGS, type SiteLocale } from './i18n.ts';
import { SEARCH_MESSAGE_OVERRIDES } from './search-locales.ts';

const ApiExplorer = lazy(() => import('./api-explorer.tsx'));
function ApiExplorerIsland({ locale: rawLocale = 'en' }: { locale?: SiteLocale }) {
  const locale = resolveLocale(rawLocale);
  return React.createElement(
    Suspense,
    { fallback: React.createElement('p', { role: 'status' }, SITE_STRINGS[locale].loadingApiInventory) },
    React.createElement(ApiExplorer, { locale }),
  );
}

function SearchPage({ locale = 'en' }: { locale?: SiteLocale }) {
  return React.createElement(SearchTrigger, { full: true, locale });
}

// Keep the initial route independent of the gallery, examples and home page.
// Lumen retains their rendered HTML until the requested module is ready.
const documents = {
  PrismExample: lazy(() => import('./prism-example.tsx').then(m => ({ default: m.PrismExample }))),
  RuntimeArchitecture: lazy(() => import('./runtime-architecture.tsx').then(m => ({ default: m.RuntimeArchitecture }))),
  DiskFlowTrace: lazy(() => import('./disk-flow-trace.tsx').then(m => ({ default: m.DiskFlowTrace }))),
  RequestTrace: lazy(() => import('./request-trace.tsx').then(m => ({ default: m.RequestTrace }))),
  StackInspection: lazy(() => import('./stack-inspection.tsx').then(m => ({ default: m.StackInspection }))),
  ConsoleGuide: lazy(() => import('./console-guide.tsx').then(m => ({ default: m.ConsoleGuide }))),
} satisfies { [K in keyof typeof documentIslands]: React.LazyExoticComponent<(typeof documentIslands)[K]> };

const islands = {
  ...documents,
  Home: lazy(() => import('./home.tsx').then(m => ({ default: m.Home }))),
  MobileNavigation,
  SectionNavigation,
  DocSectionNav,
  MermaidDiagram: lazy(() => import('@omnitron-dev/lumen-ui').then(m => ({ default: m.MermaidDiagram }))),
  ThemeSelector,
  LocaleSelector,
  SearchTrigger,
  ApiExplorer: ApiExplorerIsland,
  SearchPage,
  Playground: lazy(() => import('@omnitron-dev/lumen-ui').then(m => ({ default: m.NetronPlayground }))),
};

function Client() {
  return React.createElement(
    PrismProvider,
    { children: null, modeStorageKey: 'omnitron-theme', themeOverrides: omnitronTheme },
    React.createElement(SiteClient),
  );
}

function SiteClient() {
  const { theme: prismTheme } = usePrismContext();
  const theme = prismTheme.palette.mode;
  const locale = resolveLocale(document.documentElement.lang);
  const index = useRef(document.getElementById('section-index'));
  useDocSidebarScroll(index, {
    title: index.current?.dataset.prismTitle,
    firstItem: index.current?.dataset.prismFirst,
    activeId: location.pathname,
    enabled: !!index.current,
  });
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const open = () => setSearchOpen(true);
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey ||
          target?.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role="textbox"],[role="dialog"],[role="menu"]')) return;
      const modified = event.metaKey || event.ctrlKey;
      if ((!modified && event.key === '/') || (modified && event.key.toLowerCase() === 'k')) {
        event.preventDefault();
        open();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  return React.createElement(
    OpenSearch.Provider,
    { value: () => setSearchOpen(true) },
    React.createElement(
      LumenShell,
      { theme, locale, currentPath: location.pathname, islands, disablePrismProvider: true },
      React.createElement(LumenSearchDialog, {
        open: searchOpen,
        onClose: () => setSearchOpen(false),
        locale,
        messages: SEARCH_MESSAGE_OVERRIDES[locale],
        pagefindLanguage: locale,
        maxResults: 12,
        pagefindUrl: '/pagefind/pagefind.js',
      }),
    ),
  );
}

const host = document.getElementById('lumen-interactive-root');
if (host) createRoot(host).render(React.createElement(Client));
