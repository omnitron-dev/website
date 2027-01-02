import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import { useIsClient } from '@omnitron-dev/prism/core';
import { ErrorBoundary } from '@omnitron-dev/prism/components/error-boundary';
import { Alert, Box, Button } from '@omnitron-dev/prism/ui';
import { resolveLocale, type SiteLocale } from './i18n.ts';
import { ISLAND_STRINGS } from './island-locales.ts';
import { COMPONENT_EXAMPLE_LABELS, type ComponentExampleLabels } from './island-ui-labels.ts';

// The same checked-in module supplies the runnable component and its displayed source.
const modules = import.meta.glob<{ default: ComponentType }>('./examples/*.tsx');
const sources = import.meta.glob<string>('./examples/*.tsx', { query: '?raw', import: 'default' });

function loadExample(key: string) {
  return lazy(async () => {
    const [{ default: Preview }, code] = await Promise.all([modules[key](), sources[key]()]);
    function PreviewAndSource({ title, labels }: { title: string; labels: ComponentExampleLabels }) {
      return <ComponentExample title={title} code={code} language="tsx" resettable labels={labels}>
        <Preview />
      </ComponentExample>;
    }
    return { default: PreviewAndSource };
  });
}

const previews = new Map(Object.keys(modules).map(key => [key, loadExample(key)]));

export function PrismExample({ example, deferred = false, locale: rawLocale = 'en' }: { example: string; deferred?: boolean | string; locale?: SiteLocale }) {
  const locale = resolveLocale(rawLocale);
  const t = ISLAND_STRINGS[locale].prismExample;
  const labels = COMPONENT_EXAMPLE_LABELS[locale];
  const interactive = useIsClient();
  const optIn = deferred === true || deferred === 'true';
  const [active, setActive] = useState(!optIn);
  const shouldFocus = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (active && shouldFocus.current) {
      shouldFocus.current = false;
      sectionRef.current?.focus({ preventScroll: true });
    }
  }, [active]);
  const Preview = previews.get(`./examples/${example}.tsx`);
  if (!Preview) return <Alert role="alert" severity="error">{t.unknownExample(example)}</Alert>;
  return <Box component="section" ref={sectionRef} tabIndex={optIn ? -1 : undefined} data-example={example} aria-label={t.sectionAria(example)}
    sx={{ my: 2, minWidth: 0 }}>
    <Box component="fieldset" disabled={!interactive} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      {active ? <ErrorBoundary fallback={({ error }) => <Alert severity="error">{error.message}</Alert>}>
        {optIn ? <Suspense fallback={<span role="status">{t.loading}</span>}><Preview title={t.title} labels={labels} /></Suspense> : <Preview title={t.title} labels={labels} />}
      </ErrorBoundary> : <Button onClick={() => { shouldFocus.current = true; setActive(true); }}>{t.loadExample}</Button>}
    </Box>
  </Box>;
}
