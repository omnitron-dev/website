import { useState } from 'react';
import { useIsClient, usePrismContext } from '@omnitron-dev/prism/core';
import { Tabs } from '@omnitron-dev/prism/components/tabs';
import { Box, Link } from '@omnitron-dev/prism/ui';
import { resolveLocale, type SiteLocale } from './i18n.ts';
import { ISLAND_STRINGS, type ConsoleViewCopy } from './island-locales.ts';

function Screenshot({ view, openFullSize }: { view: ConsoleViewCopy; openFullSize: (title: string) => string }) {
  const { theme } = usePrismContext();
  const path = '/img/console/' + view.id;
  const fullSize = path + '-' + theme.palette.mode + '.png';
  return <figure className="console-screen">
    <a href={fullSize} target="_blank" rel="noopener noreferrer" aria-label={openFullSize(view.title)}>
      <picture>
        <source media="(max-width: 540px)" srcSet={path + '-mobile.png'} width={320} height={850} />
        <img src={fullSize} alt={view.alt} width={1440} height={900} loading="lazy" decoding="async" />
      </picture>
    </a>
    <figcaption>{view.caption}</figcaption>
  </figure>;
}

function ThemeSwitchedPreview({ view, openFullSize }: { view: ConsoleViewCopy; openFullSize: (title: string) => string }) {
  const path = '/img/console/' + view.id;
  return <figure className="console-screen console-screen-themed">
    <a className="console-preview-dark" href={path + '-dark.png'} target="_blank" rel="noopener noreferrer" aria-label={openFullSize(view.title)}>
      <picture>
        <source media="(max-width: 540px)" srcSet={path + '-mobile.png'} width={320} height={850} />
        <img src={path + '-dark.png'} alt={view.alt} width={1440} height={900} loading="lazy" decoding="async" />
      </picture>
    </a>
    <a className="console-preview-light" href={path + '-light.png'} target="_blank" rel="noopener noreferrer" aria-label={openFullSize(view.title)}>
      <picture>
        <source media="(max-width: 540px)" srcSet={path + '-mobile.png'} width={320} height={850} />
        <img src={path + '-light.png'} alt={view.alt} width={1440} height={900} loading="lazy" decoding="async" />
      </picture>
    </a>
    <figcaption>{view.caption}</figcaption>
  </figure>;
}

export function ConsoleGuide({ preview = false, locale: rawLocale = 'en' }: { preview?: boolean; locale?: SiteLocale }) {
  const locale = resolveLocale(rawLocale);
  const t = ISLAND_STRINGS[locale].console;
  const interactive = useIsClient();
  const [selected, setSelected] = useState<string>(t.views[0].id);
  if (preview) return <ThemeSwitchedPreview view={t.views[0]} openFullSize={t.openFullSize} />;
  return <section aria-label={t.walkthroughAria} className="console-guide">
    <Tabs value={selected} onChange={setSelected} aria-label={t.viewAria} variant="scrollable" scrollButtons="auto"
      tabs={t.views.map(view => ({
        label: view.title, value: view.id, disabled: !interactive,
        content: interactive ? <Screenshot view={view} openFullSize={t.openFullSize} /> : undefined,
      }))} />
    {!interactive && <Box sx={{ pt: 2 }}><Screenshot view={t.views[0]!} openFullSize={t.openFullSize} /></Box>}
    <noscript>
      {t.views.slice(1).map(view => <p key={view.id}><Link href={`/img/console/${view.id}-dark.png`}>{view.title}</Link> · {view.caption}</p>)}
    </noscript>
  </section>;
}
