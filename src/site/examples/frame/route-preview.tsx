import React, { useEffect, useState, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { PrismProvider, useIsClient } from '@omnitron-dev/prism/core';
import { omnitronTheme } from '@omnitron-dev/prism/identity';
import { useSettingsStore } from '@omnitron-dev/prism/state';

type PreviewMode = 'navigation-progress' | 'scroll-to-top' | 'settings' | 'doc-layout';

function readParentMode(): 'light' | 'dark' {
  try {
    const scheme = window.parent?.document?.documentElement?.dataset?.prismColorScheme;
    if (scheme === 'dark' || scheme === 'light') return scheme;
  } catch { /* ignore cross-origin */ }
  return 'light';
}

function SyncedPreview({ Screen }: { Screen: ComponentType }) {
  const [mode, setMode] = useState<'light' | 'dark'>(readParentMode);
  useEffect(() => {
    document.documentElement.dataset.prismColorScheme = mode;
    document.body.style.backgroundColor = mode === 'dark' ? '#13191D' : '#FFFFFF';
    document.body.style.color = mode === 'dark' ? '#E6EDF0' : '#162026';
  }, [mode]);
  useEffect(() => {
    try {
      const target = window.parent?.document?.documentElement;
      if (!target) return;
      const sync = () => setMode(readParentMode());
      const observer = new MutationObserver(sync);
      observer.observe(target, { attributes: true, attributeFilter: ['data-prism-color-scheme'] });
      return () => observer.disconnect();
    } catch { return undefined; }
  }, []);
  return <PrismProvider mode={mode} themeOverrides={omnitronTheme}><Screen /></PrismProvider>;
}

/** The same example module is loaded by the site and, separately, by its private preview document. */
export function mountDocument(mode: PreviewMode, Screen: ComponentType) {
  if (typeof document === 'undefined' || window.parent === window || document.body?.dataset.preview !== mode) return;
  const root = document.getElementById('preview-root');
  if (!root) return;
  // These settings belong only to this frame. No preference changes are written to the site's browser storage.
  useSettingsStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
  useSettingsStore.getState().reset();
  createRoot(root).render(<SyncedPreview Screen={Screen} />);
}

export function RoutePreview({ entry, mode, title }: { entry: string; mode: PreviewMode; title: string }) {
  const client = useIsClient();
  const height = mode === 'settings' ? 300 : mode === 'doc-layout' ? 220 : 190;
  if (!client || entry.startsWith('file:')) {
    return (
      <div role="region" aria-label={title}
        style={{ width: '100%', height, display: 'grid', placeItems: 'center', color: 'var(--omni-text-muted)', fontSize: '.875rem' }}>
        <span>{title}</span>
      </div>
    );
  }
  const lang = (document.documentElement.lang || 'en').replace(/[^A-Za-z0-9-]/g, '');
  const src = entry.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const content = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:12px;font-family:system-ui,-apple-system,sans-serif;}</style></head><body data-preview="${mode}"><div id="preview-root"></div><script type="module" src="${src}"></script></body></html>`;
  return <iframe title={title} srcDoc={content}
    style={{ width: '100%', height, border: 0, display: 'block' }} />;
}
