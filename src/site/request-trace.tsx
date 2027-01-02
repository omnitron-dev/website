import { useState } from 'react';
import manifest from '../../package.json' with { type: 'json' };
import { useIsClient } from '@omnitron-dev/prism/core';
import { Button, CardActionArea } from '@omnitron-dev/prism/ui';
import { versionLiterals } from './version-literals.tsx';
import { localizeRoute, resolveLocale, type SiteLocale } from './i18n.ts';
import { ISLAND_STRINGS } from './island-locales.ts';

const sdkVersion = manifest.dependencies['@omnitron-dev/lumen'];

// Sampled from the published 0.4.49 quickstart, changing just the client
// service name for the second call. Keep the request IDs so readers can
// correlate envelopes. Nothing in this component invokes a service.
const calls = [
  {
    request: { id: 'pdngx0r28854uswp', service: 'signals@1.0.0', method: 'read', input: [], hints: { timeout: 30000 } },
    status: 200,
    reply: { id: 'pdngx0r28854uswp', success: true, data: { status: 'online' }, hints: { metrics: { serverTime: 1 } } },
  },
  {
    request: { id: 'fucqi6uqxluomsqv', service: 'signals@2.0.0', method: 'read', input: [], hints: { timeout: 30000 } },
    status: 404,
    reply: { id: 'fucqi6uqxluomsqv', success: false, error: { code: '404', message: 'Service signals@2.0.0 not found', details: {} } },
  },
] as const;

function NetworkPath({ success }: { success: boolean }) {
  return <svg className="request-path" viewBox="0 0 480 122" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <g className="request-terminal">
      <rect x="29" y="24" width="94" height="72" rx="7" />
      <path d="M29 42h94M44 59l9 8-9 8m17 0h17M76 96v10m-17 0h34" />
      <path d="M40 33h1m6 0h1m6 0h1" strokeWidth="3" />
    </g>
    <path className="request-outbound" d="M123 51h60c16 0 15-24 32-24h43c18 0 18 24 36 24h62m-8-7 8 7-8 7"/>
    <path className="request-inbound" d="M356 78h-53c-16 0-15 21-32 21h-59c-17 0-19-21-37-21h-52m8-7-8 7 8 7"/>
    <g className="request-packet">
      <rect x="213" y="12" width="54" height="30" rx="6"/>
      <path d="M231 22l-6 5 6 5m18-10 6 5-6 5m-7-12-4 14"/>
    </g>
    <g className="request-result-icon">
      <circle cx="240" cy="99" r="14" />
      <path d={success ? 'M234 99l4 4 8-9' : 'M235 94l10 10m-10 0 10-10'} strokeWidth="2.5" />
    </g>
    {[26,54,82].map((y, row) => <g key={y} transform={`translate(356 ${y})`}>
      <rect width="94" height="24" rx="5" />
      <path d="M14 12h34" opacity="0.55"/>
      <circle className={row === 1 ? 'request-result-icon' : ''} cx="78" cy="12" r="3.5"/>
    </g>)}
  </svg>;
}

const overviewRoutes = ['/docs/frontend/prism', '/docs/titan/netron', '/docs/titan/overview'] as const;
const guideAnchors = ['#4-make-a-typed-call', '#3-register-the-module-and-transport', '#2-declare-the-service'] as const;

export function RequestTrace({ overview = false, locale: rawLocale = 'en' }: { overview?: boolean; locale?: SiteLocale }) {
  const locale = resolveLocale(rawLocale);
  const t = ISLAND_STRINGS[locale].requestTrace;
  const enabled = useIsClient();
  const [selected, setSelected] = useState(0);
  const { request, status, reply } = calls[selected]!;
  const success = reply.success;
  const steps = overview
    ? t.overviewSteps.map(([title, caption], i) => [title, caption, localizeRoute(overviewRoutes[i]!, locale)] as const)
    : t.guideSteps.map(([title, caption], i) => [title, caption, guideAnchors[i]!] as const);
  return <section className="request-trace" aria-label={t.regionAria} data-result={success ? 'ok' : 'missing'}>
    <div className="trace-meta">
      <span>{t.recordedCallsPrefix} {sdkVersion}</span>
      {overview && <span>POST /netron/invoke</span>}
    </div>
    <NetworkPath success={success} />
    <div className="trace-steps">
      {steps.map(([title, caption, href]) =>
        <CardActionArea className="topology-node" component="a" key={href} href={href}>
          <strong>{title}</strong><span>{caption}</span>
        </CardActionArea>)}
    </div>
    <div role="group" aria-label={t.requestedVersionAria} className="trace-controls">
      <span>{t.requestedVersionLabel}</span>
      {calls.map(({request: {service}}, index) =>
        <Button type="button" key={service} disabled={!enabled}
          aria-pressed={index === selected} onClick={() => setSelected(index)}
          variant={index === selected ? 'contained' : 'outlined'} size="small">
          {service.split('@')[1]}
        </Button>)}
    </div>
    <div className="trace-result" role="status" aria-atomic="true">
      <div><code>{versionLiterals(request.service)}.read()</code><strong>HTTP {status}</strong></div>
      <p>{success
        ? <>{t.successBefore}<code>{JSON.stringify(reply.data)}</code>{t.successAfter}</>
        : <>{t.missingBefore}<code>1.0.0</code>{t.missingAfter}</>}
      </p>
    </div>
    {!overview && <details className="trace-payload">
      <summary>{t.inspectSummary}</summary>
      <p>{t.inspectNoteBefore}<code>id</code>{t.inspectNoteAfter}</p>
      <div>
        {[['POST /netron/invoke', request], [`HTTP ${status}`, reply]].map(([label, value]) =>
          <div key={String(label)}>
            <strong>{String(label)}</strong>
            <pre tabIndex={0} role="region" aria-label={String(label)}><code>{versionLiterals(JSON.stringify(value, null, 2))}</code></pre>
          </div>)}
      </div>
    </details>}
  </section>;
}
