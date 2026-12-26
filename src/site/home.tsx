import React from 'react';
import { RequestTrace } from './request-trace.tsx';
import { ConsoleGuide } from './console-guide.tsx';
import { Button, CardActionArea, Link } from '@omnitron-dev/prism/ui';
import { ArrowRightIcon, ArrowUpRightIcon } from '@omnitron-dev/prism/icons';

const layers = [
  ['01', 'Titan', 'Runtime', 'Compose services with explicit modules, dependency injection and a managed lifecycle.', '/docs/titan/overview'],
  ['02', 'Netron', 'Connection', 'Share TypeScript contracts across service boundaries and connect through typed RPC.', '/docs/titan/netron'],
  ['03', 'Prism', 'Interface', 'Build accessible React interfaces from shared components, layouts and a coherent theme.', '/docs/frontend/prism'],
  ['04', 'Lumen', 'Documentation', 'Compile a verified document corpus into static pages, search and machine-readable sources.', '/docs/lumen/overview'],
  ['05', 'Omnitron', 'Operations', 'Inspect and supervise applications through the daemon, CLI, Console and MCP.', '/docs/omnitron/overview'],
];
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

export function Home({ sdkVersion, serverCode, clientCode }: { sdkVersion: string; serverCode: string; clientCode: string }) {
  return <main id="main-content" className="home" tabIndex={-1}>
    <header className="home-hero">
      <div className="hero-grid">
        <div>
          <div className="release-rail">
            <Link className="release" href={`https://github.com/omnitron-dev/omni/releases/tag/v${sdkVersion}`}
              title="View this release on GitHub">
              {`Omnitron ${sdkVersion}`}<ArrowUpRightIcon aria-hidden="true" />
            </Link>
            <Link href="/docs/community/changelog">What’s new <ArrowRightIcon aria-hidden="true" /></Link>
          </div>
          <h1>From service<br />to <em>screen.</em></h1>
          <p className="hero-lead">TypeScript services on infrastructure you control.</p>
          <p className="hero-description">Call a Titan service over HTTP, then connect a React client. Your data and operational history stay in the stores you choose.</p>
          <div className="hero-actions">
            <Button variant="contained" size="large" href="/docs/getting-started/quickstart" endIcon={<ArrowRightIcon />}>Build your first service</Button>
            <Button variant="text" href="/docs/foundations/privacy" endIcon={<ArrowRightIcon />}>Privacy by architecture</Button>
          </div>
          <p className="hero-install"><Link href="/docs/getting-started/package-registry">Set up registry access</Link> · Public downloads, no login</p>
        </div>
        <aside className="system-diagram" aria-labelledby="system-topology-title">
          <h2 id="system-topology-title">How the pieces connect</h2>
          <RequestTrace overview />
          <div className="system-tools">
            <CardActionArea component="a" href="/docs/lumen/overview">
              <strong>Lumen</strong><span>Publishes your knowledge</span>
            </CardActionArea>
            <CardActionArea component="a" href="/docs/omnitron/overview">
              <strong>Omnitron</strong><span>Operates your infrastructure</span>
            </CardActionArea>
          </div>
        </aside>
      </div>
      <nav className="home-tasks" aria-label="Documentation shortcuts">
        {[
          ['Learn', 'Follow the tutorial', '/docs/tutorial'],
          ['Operate', 'Check a running node', '/docs/omnitron/cli#check-a-running-node'],
          ['Reference', 'Find an API', '/docs/reference/api-index'],
        ].map(([label, task, href]) => (
          <CardActionArea key={label} component="a" href={href} className="home-task">
            <small>{label}</small>
            <strong>{task}</strong>
            <ArrowRightIcon aria-hidden="true" />
          </CardActionArea>
        ))}
      </nav>
    </header>
    <section className="home-section" aria-labelledby="contract-title">
      <div className="section-heading">
        <p className="eyebrow">01 / THE CONTRACT</p>
        <h2 id="contract-title">Follow the call</h2>
        <p>Match the name in <code>@Service</code> with the name the client requests. The TypeScript import disappears when you compile. That name still travels over HTTP.</p>
      </div>
      <div className="contract-grid">
        <div className="contract-panel" role="region" aria-labelledby="contract-server">
          <div className="file-label" id="contract-server">SERVER / signals.service.ts</div>
          <div className="contract-code" dangerouslySetInnerHTML={{ __html: serverCode }} />
        </div>
        <div className="contract-panel" role="region" aria-labelledby="contract-client">
          <div className="file-label" id="contract-client">CLIENT / client.ts</div>
          <div className="contract-code" dangerouslySetInnerHTML={{ __html: clientCode }} />
        </div>
      </div>
      <p className="section-note">This pair needs a running server. <Link href="/docs/getting-started/quickstart">Run the full example</Link> or <Link href="/docs/getting-started/quickstart#inside-the-call">inspect the captured HTTP messages</Link>.</p>
    </section>
    <section className="home-section console-feature" aria-labelledby="console-title">
      <div className="section-heading">
        <p className="eyebrow">02 / CONSOLE</p>
        <h2 id="console-title">Seven online. One warning.</h2>
        <p>Search is running, but documents are waiting to be indexed. Follow the warning from the stack overview to the check that raised it.</p>
        <Button href="/docs/omnitron/console#read-a-warning" variant="outlined" endIcon={<ArrowRightIcon />}>Inspect the warning</Button>
        <Link href="/docs/omnitron/cli#inspect-one-stack">Build a status command</Link>
        <p className="console-source">Console preview · Sample data</p>
      </div>
      <ConsoleGuide preview />
    </section>
    <section className="home-section" aria-labelledby="layers-title"><div className="section-heading"><p className="eyebrow">03 / THE STACK</p><h2 id="layers-title">Choose a component</h2><p>Each guide covers setup, a working example and the package API.</p></div>
      <div className="layer-list">{layers.map(([number,name,role,description,href]) => <CardActionArea component="a" href={href} key={name}><span className="layer-number">{number}</span><h3>{name}<small>{role}</small></h3><p>{description}</p><ArrowUpRightIcon className="layer-arrow" /></CardActionArea>)}</div>
    </section>
    <section className="home-section" aria-labelledby="ownership-title"><div className="section-heading"><p className="eyebrow">04 / YOUR BOUNDARY</p><h2 id="ownership-title">Plan your deployment</h2><p>Choose where to store data and how to supervise each process.</p></div>
      <div className="start-paths"><CardActionArea component="a" href="/docs/foundations/privacy"><small>PRIVACY</small><h3>Follow your data</h3><p>Where logs, metrics, credentials and artifacts live. Which connections you configure.</p><ArrowRightIcon className="start-path-arrow" /></CardActionArea><CardActionArea component="a" href="/docs/omnitron/architecture"><small>RELIABILITY</small><h3>Look inside a node</h3><p>Meet the owner, guardian and backend. See what survives an update or a lost connection.</p><ArrowRightIcon className="start-path-arrow" /></CardActionArea><CardActionArea component="a" href="/docs/omnitron/architecture#cluster-subsystem"><small>TOPOLOGY</small><h3>Operate your fleet</h3><p>Manage private nodes from a workstation or a dedicated controller in your management network.</p><ArrowRightIcon className="start-path-arrow" /></CardActionArea></div>
    </section>
    <section className="home-section" aria-labelledby="start-title">
      <div className="section-heading"><h2 id="start-title">Automate a task</h2></div>
      <div className="start-paths">
        <CardActionArea component="a" href="/docs/omnitron/projects#choose-a-project"><h3>Create a project</h3><p>Choose a starter for a service, an automation task or a database-backed application.</p><ArrowRightIcon className="start-path-arrow" /></CardActionArea>
        <CardActionArea component="a" href="/docs/omnitron/studio#team-room"><h3>Work with agents</h3><p>Connect local adapters, choose a lead and share tasks and notes in a project room.</p><ArrowRightIcon className="start-path-arrow" /></CardActionArea>
        <CardActionArea component="a" href="/docs/omnitron/flows#disk-space"><h3>Automate a host</h3><p>Draw a disk-space monitor and preview what it will do when storage runs low.</p><ArrowRightIcon className="start-path-arrow" /></CardActionArea>
      </div>
      <div className="lumen-note"><span>THIS MANUAL IS A LUMEN REFERENCE PROJECT</span><p>Static HTML. Local search. Verified links. Markdown for tools.</p><Link href="/docs/lumen/this-site">Inspect how it is built →</Link></div>
    </section>
  </main>;
}
