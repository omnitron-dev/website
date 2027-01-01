---
sidebar_position: 11
id: "de/frontend/netron/ssr"
slug: "/de/docs/frontend/netron/ssr"
title: "Serverseitiges Rendering (SSR)"
description: "Serverseitiges Rendering — dehydrate / hydrate und Hydration-Sicherheit."
locale: "de"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Serverseitiges Rendering (SSR) {#ssr}

netron-react unterstützt serverseitiges Rendering durch Serialisierung des
QueryCache auf dem Server und Rehydrierung auf dem Client.

## Muster — Next.js- / Remix-Stil {#pattern--nextjs--remix-style}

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
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Die Methode `dehydrate()` auf dem Server gibt einen Snapshot des Caches als Plain-Object zurück
(synchron — ohne `await`). Die Methode `hydrate()` auf dem Client
befüllt den Cache des neuen Clients aus diesem Snapshot.

## Hydration-Semantik {#hydration-semantics}

Nach der Hydration:
- Zwischengespeicherte Queries vom Server werden beim Mount **nicht** erneut abgerufen
  (bis sie gemäß `staleTime` veraltet sind). `DehydratedState` lässt `QueryRead` aus
  und `hydrate()` initialisiert jeden Eintrag mit `lastReadRevision: 0` sowie
  `isReadConfirmed: false` — hydrierte SSR-Snapshots behaupten niemals eine clientseitige
  Lesebestätigung.
- Subscriptions werden nicht übernommen — sie werden auf der
  Client-Seite neu abonniert.
- Mutationsstatus wird nicht dehydriert (er ist Request-lokal).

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
keinen Boolean. Wenn das clientseitige Rendering danach **verzweigen** muss, ob die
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
`window.matchMedia` usw.) — rendern Sie `null`, bis die Hydration abgeschlossen ist, um
Abweichungen zwischen SSR und Client zu vermeiden.

## Streaming-SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Bevorzugen Sie beim Streaming `<Suspense>`-Grenzen um datengebundene
Bereiche; übergeben Sie `{ suspense: true }` an `useQuery`, sodass es sich
sauber integriert.

## Benutzerbezogene Dehydrierung {#per-user-dehydration}

Verwenden Sie für authentifizierte Daten einen Request-spezifischen Cache. Für einen Upstream-Service,
der Bearer-Credentials akzeptiert, hinterlegen Sie das Token auf dem HTTP-Client, der den
Aufruf durchführt. Bewahren Sie die Upstream-Basis-URL in einer vertrauenswürdigen Serverkonfiguration auf.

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

## Queries von der Dehydrierung ausschließen {#excluding-queries-from-dehydration}

`dehydrate()` akzeptiert keine Argumente — es dehydriert automatisch
nur **erfolgreiche** reguläre Queries. Fehlerhafte oder laufende Queries sowie alle
[`useSensitiveQuery`](./react.md#usesensitivequery)-Einträge (die während SSR idle zurückgeben
und in privaten Cache-Namespaces liegen) werden automatisch ausgeschlossen,
und der Mutationsstatus ist Request-lokal. Um weitere reguläre Cache-Einträge
aus dem Snapshot herauszuhalten, entfernen Sie sie vor dem Dehydrieren:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Hinweise zur Bundle-Größe {#bundle-size-considerations}

Browser und SSR verwenden denselben Paket-Einstiegspunkt. Die Wahl von
`transport: 'http'` nutzt den HTTP-Pfad und vermeidet das Öffnen eines Sockets auf dem Server.
Die Bundle-Größe hängt von den Importen und der Ausgabe des Bundlers ab.

## Einschränkungen {#caveats}

- **Subscriptions bleiben nicht bestehen.** Serverseitig werden sie nicht
  gestartet; der Client übernimmt.
- **Optimistische Mutationen**, die zum Zeitpunkt der Dehydrierung noch laufen, gehen
  verloren — lassen Sie sie zuerst abschließen.
- **Zeitkritische Daten** (Uhren, „vor X Minuten“) benötigen
  `suppressHydrationWarning` auf dem Wrapper-Element oder ein durch
  `useHydration` gesteuertes Rendering.

## Best Practices {#best-practices}

- **Above-the-Fold-Daten vorab abrufen (Prefetch).** Dehydrieren Sie nicht die gesamte
  Anwendung — wählen Sie die Queries aus, die das initiale Rendering füllen.
- **Benutzerbezogene Clients.** Verwenden Sie keinen serverseitigen Client
  über mehrere Requests hinweg wieder.
- **`staleTime > 0` für dehydrierte Queries.** Andernfalls ruft der
  Client sofort erneut ab, was SSR zunichtemacht.
- **`useHydration` für rein browserseitige UI.** Theme-Umschalter, Geolocation,
  Feature-Flags — steuern Sie diese darüber.

## Anti-Patterns {#anti-patterns}

- **Einen dehydrierten Cache zwischen Benutzern teilen.** Dadurch werden Daten offengelegt.
- **WebSocket-Streaming auf dem Server.** WS funktioniert
  vor der Hydration nicht; der Cache wird rehydriert, aber Live-Subscriptions
  starten auf dem Client.
- **`client.hydrate()` ohne passenden Server-Prefetch.** Der
  Cache ist leer; Sie haben ohne Nutzen Komplexität hinzugefügt.

## Siehe auch {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery`-SSR-Semantik
- [Transporte](./transports.md) — HTTP für Edge-Runtimes
