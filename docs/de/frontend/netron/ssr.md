---
sidebar_position: 11
id: "de/frontend/netron/ssr"
slug: "/de/docs/frontend/netron/ssr"
title: "Serverseitiges Rendering (SSR)"
description: "Serverseitiges Rendering – Dehydration / Hydration, Hydration-Sicherheit."
locale: "de"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Serverseitiges Rendering (SSR) {#ssr}

netron-react unterstützt serverseitiges Rendering, indem der
QueryCache auf dem Server serialisiert und auf dem Client rehydriert wird.

## Muster – Next.js-/Remix-Stil {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

`dehydrate()` auf dem Server gibt einen Plain-Object-Snapshot des
Cache zurück (synchron – ohne `await`). Der Aufruf von `client.hydrate(dehydratedState)`
befüllt den Cache vor dem initialen Render, während die Übergabe von `dehydratedState` an
`<NetronProvider>` `useHydration().isHydrating` steuert und die Hydration vor
Query-Scope-Resets schützt (ohne dieses Prop bleibt `useHydration().isHydrating`
`false`).

## Hydration-Semantik {#hydration-semantics}

Nach der Hydration:
- Gecachte Queries vom Server werden beim Mount **nicht** erneut abgerufen
  (bis sie gemäß `staleTime` veralten). `DehydratedState` lässt `QueryRead` weg
  und `hydrate()` initialisiert jeden Eintrag mit `lastReadRevision: 0` sowie
  `isReadConfirmed: false` – hydrierte SSR-Snapshots behaupten niemals eine clientseitige
  Lesebestätigung.
- Subscriptions werden nicht übernommen – sie werden auf der
  Client-Seite neu abonniert.
- Der Mutationsstatus wird nicht dehydriert (er ist Request-lokal).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` gibt `{ isHydrating, markHydrated }` (`HydrationContextValue`) zurück,
keinen Boolean. Wenn das clientseitige Rendering abhängig davon **verzweigen** muss, ob die
Hydration abgeschlossen ist, destrukturieren Sie `isHydrating`:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Nützlich für jede UI, die von rein browserseitigem Zustand abhängt (localStorage,
`window.matchMedia` usw.) – rendern Sie `null`, bis die Hydration abgeschlossen ist, um
Abweichungen zwischen SSR und Client zu vermeiden.

## Streaming-SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Für Streaming sollten Sie `<Suspense>`-Boundaries um datengebundene
Bereiche bevorzugen; übergeben Sie `{ suspense: true }` an `useQuery`, und es
integriert sich nahtlos.

## Benutzerbezogene Dehydration {#per-user-dehydration}

Verwenden Sie einen Request-gebundenen Cache für authentifizierte Daten. Bei einem Upstream-Service,
der Bearer-Credentials akzeptiert, hinterlegen Sie das Token im HTTP-Client, der den
Aufruf ausführt. Bewahren Sie die Upstream-Basis-URL in der vertrauenswürdigen Serverkonfiguration auf.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

Nehmen Sie nur Daten in die Seite auf, die der anfragende Benutzer erhalten darf.

## Queries von der Dehydration ausschließen {#excluding-queries-from-dehydration}

`dehydrate()` akzeptiert keine Argumente – es dehydriert automatisch
nur **erfolgreiche** reguläre Queries. Fehlerhafte / laufende Queries sowie alle
[`useSensitiveQuery`](./react.md#usesensitivequery)-Einträge (die während SSR
idle zurückgeben und in privaten Cache-Namespaces liegen) werden automatisch ausgeschlossen,
und der Mutationsstatus ist Request-lokal. Um weitere gewöhnliche Cache-Einträge
aus dem Snapshot herauszuhalten, entfernen Sie diese vor der Dehydration:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Hinweise zur Bundle-Größe {#bundle-size-considerations}

Browser und SSR verwenden denselben Package-Einstiegspunkt. Die Auswahl von
`transport: 'http'` führt den HTTP-Pfad aus und vermeidet das Öffnen eines Sockets auf dem Server.
Die Bundle-Größe hängt von den Imports und der Ausgabe des Bundlers ab.

## Einschränkungen {#caveats}

- **Subscriptions bleiben nicht bestehen.** Serverseitig werden sie nicht
  initiiert; der Client übernimmt.
- **Optimistische Mutationen**, die zum Zeitpunkt der Dehydration noch laufen, gehen
  verloren – lassen Sie sie zuerst abschließen.
- **Zeitkritische Daten** (Uhren, „vor X Minuten“) benötigen
  `suppressHydrationWarning` auf dem Wrapper-Element oder ein durch
  `useHydration` gesteuertes Rendering.

## Best Practices {#best-practices}

- **Daten „above the fold“ vorab laden (Prefetch).** Dehydrieren Sie nicht die gesamte
  App – wählen Sie die Queries aus, die den initialen Render befüllen.
- **Clients pro Benutzer.** Verwenden Sie einen serverseitigen Client nicht
  über mehrere Requests hinweg wieder.
- **`staleTime > 0` für dehydrierte Queries.** Andernfalls ruft der
  Client sofort erneut ab und macht SSR zunichte.
- **`useHydration` für rein browserseitige UI.** Theme-Umschalter, Geolocation,
  Feature-Flags – steuern Sie sie darüber.

## Anti-Patterns {#anti-patterns}

- **Einen dehydrierten Cache über Benutzer hinweg teilen.** Führt zu Datenlecks.
- **WebSocket-Streaming auf dem Server.** WS funktioniert vor der Hydration
  nicht; der Cache wird rehydriert, aber Live-Subscriptions
  starten auf dem Client.
- **`client.hydrate()` ohne passenden Server-Prefetch.** Der
  Cache ist leer; Sie haben unnötige Komplexität hinzugefügt.

## Siehe auch {#see-also}

- [Caching](./caching.md) – `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) – SSR-Semantik von `useQuery`
- [Transporte](./transports.md) – HTTP für Edge-Runtimes
