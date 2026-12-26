import { useState } from 'react';
import { useIsClient, usePrismContext } from '@omnitron-dev/prism/core';
import { Tabs } from '@omnitron-dev/prism/components/tabs';
import { Link } from '@omnitron-dev/prism/ui';

const views = [
  {
    id: 'overview', title: 'Stack overview',
    alt: 'Sample, staging. Seven applications are online. The search row shows a health warning.',
    caption: 'All seven applications are online. Read across the search row. The process is up, but one check needs attention.',
  },
  {
    id: 'readiness', title: 'Search readiness',
    alt: 'Search is online with four of five checks passing. Index queue warns that 42 documents are waiting.',
    caption: 'Open search. The Index queue check reports 42 waiting documents, the oldest queued 35 seconds ago. Look for the same interval in the logs.',
  },
  {
    id: 'metrics', title: 'Metrics',
    alt: 'Search metrics. Three HTTP 5xx errors since the process started. The 95th percentile latency is 106 ms across 157 requests in the last minute.',
    caption: 'Three errors accumulated since startup. The five-minute history covers only part of that time. Check timestamps in Logs before attributing those errors to the queue.',
  },
] as const;

function Screenshot({ view }: { view: typeof views[number] }) {
  const { theme } = usePrismContext();
  const path = '/img/console/' + view.id;
  const fullSize = path + '-' + theme.palette.mode + '.png';
  return <figure className="console-screen">
    <a href={fullSize} target="_blank" rel="noopener noreferrer" aria-label={`Open ${view.title} at full size in a new tab`}>
      <picture>
        <source media="(max-width: 540px)" srcSet={path + '-mobile.png'} width={320} height={850} />
        <img src={fullSize} alt={view.alt} width={1440} height={900} loading="lazy" decoding="async" />
      </picture>
    </a>
    <figcaption>{view.caption}</figcaption>
  </figure>;
}

export function ConsoleGuide({ preview = false }: { preview?: boolean }) {
  const interactive = useIsClient();
  const [selected, setSelected] = useState<string>(views[0].id);
  if (preview) return <Screenshot view={views[0]} />;
  return <section aria-label="Console walkthrough" className="console-guide">
    <Tabs value={selected} onChange={setSelected} aria-label="Console view" variant="scrollable" scrollButtons="auto"
      tabs={views.map(view => ({
        label: view.title, value: view.id, disabled: !interactive,
        content: <Screenshot view={view} />,
      }))} />
    <noscript>
      {views.slice(1).map(view => <p key={view.id}><Link href={`/img/console/${view.id}-dark.png`}>{view.title}</Link> · {view.caption}</p>)}
    </noscript>
  </section>;
}
