---
sidebar_position: 11
id: "de/frontend/netron/ssr"
slug: "/de/docs/frontend/netron/ssr"
title: "Serverseitiges Rendering (SSR)"
description: "Serverseitiges Rendering – Dehydrierung / Hydrierung, Hydration-Sicherheit."
locale: "de"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# Serverseitiges Rendering (SSR) {#ssr}

netron-react unterstützt serverseitiges Rendering, indem der
QueryCache auf dem Server serialisiert und auf dem Client rehydriert wird.

## Muster – Next.js- / Remix-Stil {#pattern--nextjs--remix-style}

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

Das serverseitige `dehydrate()` gibt einen Plain-Object-Snapshot
des Caches zurück (synchron – ohne `await`). Die `hydrate()`-Methode
des Clients befüllt den Cache des neuen Clients aus diesem Snapshot.

## Hydration-Semantik {#hydration-semantics}

Nach der Hydration:
- Zwischengespeicherte Queries vom Server werden beim Mounten **nicht** erneut abgerufen
  (bis sie gemäß `staleTime` veralten).
- Subscriptions werden nicht übernommen – sie abonnieren sich auf der
  Client-Seite erneut.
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
keinen Boolean. Wenn das clientseitige Rendering danach **verzweigen** muss, ob
die Hydration abgeschlossen ist, destrukturieren Sie `isHydrating`:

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
`window.matchMedia` usw.) – rendern Sie `null`, bis die Hydration abgeschlossen ist,
um Abweichungen zwischen SSR und Client zu vermeiden.

## Streaming-SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Verwenden Sie beim Streaming bevorzugt `<Suspense>`-Boundaries um datengebundene
Bereiche; übergeben Sie `{ suspense: true }` an `useQuery`, sodass sich
dies nahtlos integriert.

## Benutzerspezifische Dehydrierung {#per-user-dehydration}

Verwenden Sie für authentifizierte Daten einen Request-gebundenen Cache. Bei einem Upstream-Dienst,
der Bearer-Anmeldeinformationen akzeptiert, hinterlegen Sie das Token auf dem HTTP-Client, der den
Aufruf ausführt. Bewahren Sie die Upstream-Basis-URL in einer vertrauenswürdigen Serverkonfiguration auf.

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

Nehmen Sie nur Daten in die Seite auf, die der anfragende Benutzer auch empfangen darf.

## Queries von der Dehydrierung ausschließen {#excluding-queries-from-dehydration}

`dehydrate()` akzeptiert keine Argumente – es dehydriert automatisch
nur **erfolgreiche** reguläre Queries. Fehlerhafte oder noch laufende Queries sowie alle
[`useSensitiveQuery`](./react.md#usesensitivequery)-Einträge (die während SSR den Status „idle“
zurückgeben und in privaten Cache-Namespaces liegen) werden automatisch ausgeschlossen,
und der Mutationsstatus ist Request-lokal. Um weitere reguläre Cache-Einträge
aus dem Snapshot herauszuhalten, entfernen Sie diese vor dem Dehydrieren:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Überlegungen zur Bundle-Größe {#bundle-size-considerations}

Browser und SSR verwenden denselben Paket-Einstiegspunkt. Die Auswahl von
`transport: 'http'` nutzt den HTTP-Pfad und vermeidet das Öffnen eines Sockets auf dem Server.
Die Bundle-Größe hängt von den Importen und der Ausgabe des Bundlers ab.

## Hinweise und Einschränkungen {#caveats}

- **Subscriptions bleiben nicht bestehen.** Serverseitig werden sie nicht
  initiiert; der Client übernimmt.
- **Optimistische Mutationen**, die zum Zeitpunkt der Dehydrierung noch laufen, gehen
  verloren – lassen Sie diese zuerst abschließen.
- **Zeitkritische Daten** (Uhren, „vor X Minuten“) benötigen
  `suppressHydrationWarning` auf dem Wrapper-Element oder
  ein durch `useHydration` gesteuertes Rendering.

## Bewährte Vorgehensweisen {#best-practices}

- **Above-the-Fold-Daten vorab laden (Prefetch).** Dehydrieren Sie nicht die gesamte
  Anwendung – wählen Sie gezielt die Queries aus, die das initiale Rendering füllen.
- **Benutzerspezifische Clients.** Verwenden Sie einen serverseitigen Client nicht
  über mehrere Requests hinweg wieder.
- **`staleTime > 0` für dehydrierte Queries.** Andernfalls ruft der
  Client die Daten sofort erneut ab, was den Nutzen von SSR zunichtemacht.
- **`useHydration` für rein browserseitige UI.** Theme-Umschalter, Geolocation,
  Feature-Flags – steuern Sie diese darüber.

## Anti-Patterns {#anti-patterns}

- **Einen dehydrierten Cache benutzerübergreifend teilen.** Führt zu Datenlecks.
- **WebSocket-Streaming auf dem Server.** WebSockets funktionieren
  vor der Hydration nicht; der Cache wird rehydriert, aber Live-Subscriptions
  starten erst auf dem Client.
- **`client.hydrate()` ohne passenden serverseitigen Prefetch.** Der
  Cache ist leer; Sie haben unnötige Komplexität hinzugefügt.

## Siehe auch {#see-also}

- [Caching](./caching.md) – `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) – `useQuery`-SSR-Semantik
- [Transporte](./transports.md) – HTTP für Edge-Runtimes
