import React from 'react';
import { PortalIslandHost } from '@omnitron-dev/lumen-ui/runtime';
import { RequestTrace } from './request-trace.tsx';
import { ConsoleGuide } from './console-guide.tsx';
import { Button, CardActionArea, Link } from '@omnitron-dev/prism/ui';
import { ArrowRightIcon, ArrowUpRightIcon } from '@omnitron-dev/prism/icons';
import { HOME_COPY } from './home-locales.ts';
import { localizeRoute, resolveLocale, type SiteLocale } from './i18n.ts';

export const serviceExample = `import { Service, Public } from\n  '@omnitron-dev/titan/decorators';\n\n@Service('signals@1.0.0')\nexport class SignalsService {\n  @Public()\n  async read(): Promise<{ status: string }> {\n    return { status: 'online' };\n  }\n}`;
export const clientExample = `import { createClient } from
  '@omnitron-dev/netron-browser';
import type { SignalsService }
  from './signals.service.js';

const client = createClient({
  url: 'http://127.0.0.1:3000',
  transport: 'http'
});
try {
  await client.connect();
  const signals = client.service<SignalsService>(
    'signals@1.0.0'
  );
  console.log(await signals.read());
} finally {
  await client.disconnect();
}`;

export function Home({
  sdkVersion,
  serverCode,
  clientCode,
  locale: rawLocale = 'en',
}: {
  sdkVersion: string;
  serverCode: string;
  clientCode: string;
  locale?: SiteLocale;
}) {
  const locale = resolveLocale(rawLocale);
  const copy = HOME_COPY[locale];
  const l = (route: string) => localizeRoute(route, locale);

  return <main id="main-content" className="home" tabIndex={-1}>
    <span id="content-start" hidden />
    <header className="home-hero">
      <div className="hero-grid">
        <div>
          <div className="release-rail">
            <Link className="release" href={`https://github.com/omnitron-dev/omni/releases/tag/v${sdkVersion}`}
              target="_blank" rel="noopener noreferrer" title={copy.releaseTitle}>
              {`Omnitron ${sdkVersion}`}<ArrowUpRightIcon aria-hidden="true" />
            </Link>
            <Link href={l('/docs/community/changelog')}>{copy.whatsNew} <ArrowRightIcon aria-hidden="true" /></Link>
          </div>
          <h1>{copy.h1Line1}<br />{copy.h1Line2Prefix}<em>{copy.h1Em}</em></h1>
          <p className="hero-lead">{copy.heroLead}</p>
          <p className="hero-description">{copy.heroDescription}</p>
          <div className="hero-actions">
            <Button variant="contained" size="large" href={l('/docs/getting-started/quickstart')} endIcon={<ArrowRightIcon />}>{copy.ctaPrimary}</Button>
            <Button variant="text" href={l('/docs/foundations/privacy')} endIcon={<ArrowRightIcon />}>{copy.ctaSecondary}</Button>
          </div>
          <p className="hero-install"><Link href={l('/docs/getting-started/package-registry')}>{copy.installLink}</Link>{copy.installSuffix}</p>
        </div>
        <aside className="system-diagram" aria-labelledby="system-topology-title">
          <h2 id="system-topology-title">{copy.topologyTitle}</h2>
          <PortalIslandHost islandId="home-trace" component="RequestTrace" hydrate="load" props={{ overview: true, locale }}>
            <RequestTrace overview locale={locale} />
          </PortalIslandHost>
          <div className="system-tools">
            <CardActionArea component="a" href={l('/docs/lumen/overview')}>
              <strong>Lumen</strong><span>{copy.toolLumenDesc}</span>
            </CardActionArea>
            <CardActionArea component="a" href={l('/docs/omnitron/overview')}>
              <strong>Omnitron</strong><span>{copy.toolOmnitronDesc}</span>
            </CardActionArea>
          </div>
        </aside>
      </div>
      <nav className="home-tasks" aria-label={copy.shortcutsAria}>
        {copy.shortcuts.map(([label, task, href]) => (
          <CardActionArea key={href} component="a" href={l(href)} className="home-task">
            <small>{label}</small>
            <strong>{task}</strong>
            <ArrowRightIcon aria-hidden="true" />
          </CardActionArea>
        ))}
      </nav>
    </header>
    <section className="home-section" aria-labelledby="contract-title">
      <div className="section-heading">
        <p className="eyebrow">{copy.contractEyebrow}</p>
        <h2 id="contract-title">{copy.contractTitle}</h2>
        <p>{copy.contractDescBefore}<code>@Service</code>{copy.contractDescAfter}</p>
      </div>
      <div className="contract-grid">
        <div className="contract-panel" role="region" aria-labelledby="contract-server">
          <div className="file-label" id="contract-server">{copy.contractServerLabel}</div>
          <div className="contract-code" dangerouslySetInnerHTML={{ __html: serverCode }} />
        </div>
        <div className="contract-panel" role="region" aria-labelledby="contract-client">
          <div className="file-label" id="contract-client">{copy.contractClientLabel}</div>
          <div className="contract-code" dangerouslySetInnerHTML={{ __html: clientCode }} />
        </div>
      </div>
      <p className="section-note">{copy.contractNoteBefore}<Link href={l('/docs/getting-started/quickstart')}>{copy.contractNoteRun}</Link>{copy.contractNoteOr}<Link href={l('/docs/getting-started/quickstart#inside-the-call')}>{copy.contractNoteInspect}</Link>{copy.contractNoteAfter}</p>
    </section>
    <section className="home-section console-feature" aria-labelledby="console-title">
      <div className="section-heading">
        <p className="eyebrow">{copy.consoleEyebrow}</p>
        <h2 id="console-title">{copy.consoleTitle}</h2>
        <p>{copy.consoleDesc}</p>
        <Button href={l('/docs/omnitron/console#read-a-warning')} variant="outlined" endIcon={<ArrowRightIcon />}>{copy.consoleCta}</Button>
        <Link href={l('/docs/omnitron/cli#inspect-one-stack')}>{copy.consoleSecondary}</Link>
        <p className="console-source">{copy.consoleSource}</p>
      </div>
      <ConsoleGuide preview locale={locale} />
    </section>
    <section className="home-section" aria-labelledby="layers-title"><div className="section-heading"><p className="eyebrow">{copy.layersEyebrow}</p><h2 id="layers-title">{copy.layersTitle}</h2><p>{copy.layersLead}</p></div>
      <div className="layer-list">{copy.layers.map(([number, name, role, description, href]) => <CardActionArea component="a" href={l(href)} key={name}><span className="layer-number" aria-hidden="true">{number}</span><h3>{name}<small>{role}</small></h3><p>{description}</p><ArrowUpRightIcon className="layer-arrow" aria-hidden="true" /></CardActionArea>)}</div>
    </section>
    <section className="home-section" aria-labelledby="ownership-title"><div className="section-heading"><p className="eyebrow">{copy.ownershipEyebrow}</p><h2 id="ownership-title">{copy.ownershipTitle}</h2><p>{copy.ownershipLead}</p></div>
      <div className="start-paths">{copy.ownershipCards.map(([tag, title, desc, href]) => <CardActionArea key={href} component="a" href={l(href)}><small>{tag}</small><h3>{title}</h3><p>{desc}</p><ArrowRightIcon className="start-path-arrow" aria-hidden="true" /></CardActionArea>)}</div>
    </section>
    <section className="home-section" aria-labelledby="start-title">
      <div className="section-heading"><h2 id="start-title">{copy.startTitle}</h2></div>
      <div className="start-paths">
        {copy.startCards.map(([title, desc, href]) => (
          <CardActionArea key={href} component="a" href={l(href)}><h3>{title}</h3><p>{desc}</p><ArrowRightIcon className="start-path-arrow" aria-hidden="true" /></CardActionArea>
        ))}
      </div>
      <div className="lumen-note"><span>{copy.lumenTag}</span><p>{copy.lumenText}</p><Link href={l('/docs/lumen/this-site')}>{copy.lumenLink}</Link></div>
    </section>
  </main>;
}
