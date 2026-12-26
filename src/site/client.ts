import '@omnitron-dev/prism/components/research/styles.css';
import './site.css';
import './request-trace.css';
import React, { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DocSectionNav, MermaidDiagram, NetronPlayground } from '@omnitron-dev/lumen-ui';
import { LumenShell } from '@omnitron-dev/lumen-ui/runtime';
import { LumenSearchDialog } from '@omnitron-dev/lumen-ui/search';
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { OmnitronBrand, omnitronTheme } from '@omnitron-dev/prism/identity';
import { documentIslands } from './islands.ts';
import { OpenSearch, SearchTrigger } from './search-trigger.tsx';
import { ThemeSelector } from './theme-selector.tsx';
import { DocSidebar } from '@omnitron-dev/prism/components/doc-layout';
import { MainNavigation, MobileNavigation, SectionNavigation } from './navigation.tsx';
import { Home } from './home.tsx';
const ApiExplorer = lazy(() => import('./api-explorer.tsx'));
function ApiExplorerIsland() {
  return React.createElement(Suspense, { fallback: React.createElement('p', { role: 'status' }, 'Loading public API inventory…') }, React.createElement(ApiExplorer));
}

function SearchPage() { return React.createElement(SearchTrigger, { full: true }); }
const islands = { ...documentIslands, Home, MainNavigation, DocSidebar, MobileNavigation, SectionNavigation, DocSectionNav, MermaidDiagram, SiteBrand: OmnitronBrand, ThemeSelector, SearchTrigger, ApiExplorer: ApiExplorerIsland, SearchPage, Playground: NetronPlayground };
function Client() {
  return React.createElement(PrismProvider, { children: null, modeStorageKey: 'omnitron-theme', themeOverrides: omnitronTheme },
    React.createElement(SiteClient));
}
function SiteClient() {
  const { theme: prismTheme } = usePrismContext();
  const theme = prismTheme.palette.mode;
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const open = () => setSearchOpen(true);
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey ||
          target?.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role="textbox"],[role="dialog"],[role="menu"]')) return;
      const modified = event.metaKey || event.ctrlKey;
      if ((!modified && event.key === '/') || (modified && event.key.toLowerCase() === 'k')) {
        event.preventDefault(); open();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  return React.createElement(OpenSearch.Provider, { value: () => setSearchOpen(true) },
    React.createElement(LumenShell, { theme, currentPath: location.pathname, islands, disablePrismProvider: true },
      React.createElement(LumenSearchDialog, { open: searchOpen, onClose: () => setSearchOpen(false), maxResults: 12, pagefindUrl: '/pagefind/pagefind.js' })));
}
const host = document.getElementById('lumen-interactive-root');
if (host) createRoot(host).render(React.createElement(Client));
