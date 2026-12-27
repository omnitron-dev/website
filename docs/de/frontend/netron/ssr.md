---
sidebar_position: 11
id: "de/frontend/netron/ssr"
slug: "/de/docs/frontend/netron/ssr"
title: "Serverseitiges Rendering (SSR)"
description: "Serverseitiges Rendering — Dehydrierung / Hydrierung, Hydration-Sicherheit."
locale: "de"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# Serverseitiges Rendering (SSR) {#ssr}

netron-react unterstützt serverseitiges Rendering (SSR), indem der
QueryCache auf dem Server serialisiert und auf dem Client rehydriert wird.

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

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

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

Die Methode `dehydrate()` des Servers gibt einen Plain-Object-Snapshot des
Caches zurück (synchron — ohne `await`). Die Methode `hydrate()` des Clients
befüllt den Cache des frisch gestarteten Clients aus diesem Snapshot.

## Hydration-Semantik {#hydration-semantics}

Nach der Hydration:
- Zwischengespeicherte Queries vom Server werden beim Mount **nicht** erneut
  abgerufen (bis sie gemäß `staleTime` veralten).
- Subscriptions werden nicht übernommen — sie abonnieren auf der
  Client-Seite neu.
- Der Mutationszustand wird nicht dehydriert (er ist Request-lokal).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Wenn das clientseitige Rendering abhängig davon **verzweigen** muss, ob die
Hydration abgeschlossen ist:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

Nützlich für jede UI, die von rein browserseitigem Zustand abhängt (localStorage,
`window.matchMedia` usw.) — rendern Sie bis zur abgeschlossenen Hydration `null`,
um Abweichungen zwischen SSR und Client zu vermeiden.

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
nahtlos integriert.

## Benutzerspezifische Dehydrierung {#per-user-dehydration}

Verwenden Sie einen Request-bezogenen Cache für authentifizierte Daten. Bei einem
Upstream-Dienst, der Bearer-Credentials akzeptiert, hinterlegen Sie das Token am
HTTP-Client, der den Aufruf ausführt. Bewahren Sie die Upstream-Basis-URL in
einer vertrauenswürdigen Serverkonfiguration auf.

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

`dehydrate()` akzeptiert keine Argumente — es dehydriert automatisch nur
**erfolgreiche** Queries. Fehlerhafte oder laufende Queries werden
übersprungen, sodass der Client sie frisch neu versucht, und der
Mutationszustand ist Request-lokal. Um sensible Einträge aus dem Snapshot
herauszuhalten, entfernen Sie diese vor dem Dehydrieren aus dem Cache:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Überlegungen zur Bundle-Größe {#bundle-size-considerations}

Browser und SSR verwenden denselben Paket-Einstiegspunkt. Die Auswahl von
`transport: 'http'` nutzt den HTTP-Pfad und vermeidet das Öffnen eines Sockets
auf dem Server. Die Bundle-Größe hängt von den Importen und der Bundler-Ausgabe ab.

## Wichtige Hinweise {#caveats}

- **Subscriptions bleiben nicht bestehen.** Serverseitig werden sie nicht
  initiiert; der Client übernimmt.
- **Optimistische Mutationen**, die zum Zeitpunkt der Dehydrierung noch laufen,
  gehen verloren — lassen Sie sie zuerst abschließen.
- **Zeitkritische Daten** (Uhren, „vor X Minuten“) benötigen
  `suppressHydrationWarning` am Wrapper-Element oder ein durch
  `useHydration` gesteuertes Rendering.

## Best Practices {#best-practices}

- **Above-the-fold-Daten vorab laden (Prefetch).** Dehydrieren Sie nicht die
  gesamte Anwendung — wählen Sie gezielt die Queries aus, die den initialen
  Render füllen.
- **Benutzerspezifische Clients.** Verwenden Sie einen serverseitigen Client
  nicht über mehrere Requests hinweg wieder.
- **`staleTime > 0` für dehydrierte Queries.** Andernfalls ruft der Client die
  Daten sofort erneut ab, was den Nutzen von SSR zunichtemacht.
- **`useHydration` für rein browserseitige UI.** Theme-Umschalter, Geolocation,
  Feature-Flags — kapseln Sie diese entsprechend.

## Anti-Patterns {#anti-patterns}

- **Einen dehydrierten Cache benutzerübergreifend teilen.** Dies führt zu
  Datenlecks.
- **WebSocket-Streaming auf dem Server.** WebSockets funktionieren vor der
  Hydration nicht; der Cache wird zwar rehydriert, aber Live-Subscriptions
  starten erst auf dem Client.
- **`client.hydrate()` ohne passenden Server-Prefetch.** Der Cache ist leer;
  Sie haben ohne Nutzen zusätzliche Komplexität hinzugefügt.

## Siehe auch {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery`-SSR-Semantik
- [Transporte](./transports.md) — HTTP für Edge-Runtimes
