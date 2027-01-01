---
sidebar_position: 11
id: "it/frontend/netron/ssr"
slug: "/it/docs/frontend/netron/ssr"
title: "Rendering lato server (SSR)"
description: "Rendering lato server — dehydrate / hydrate e sicurezza dell'idratazione."
locale: "it"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# Rendering lato server (SSR) {#ssr}

`netron-react` supporta il rendering lato server serializzando la
`QueryCache` sul server e reidratandola sul client. (Nota: `netron-react` supporta il rendering lato server serializzando la QueryCache sul server e reidratandola sul client.)

## Pattern — stile Next.js / Remix {#pattern--nextjs--remix-style}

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

Il metodo `dehydrate()` sul server restituisce uno snapshot della cache come plain object
(in modo sincrono — senza `await`). Il metodo `hydrate()` del client
popola la cache del nuovo client a partire da tale snapshot.

## Semantica dell'idratazione {#hydration-semantics}

Dopo l'idratazione:
- Le query in cache provenienti dal server **non** eseguono un nuovo fetch al mount
  (finché non diventano stale secondo `staleTime`). `DehydratedState` omette `QueryRead`
  e `hydrate()` inizializza ogni voce con `lastReadRevision: 0` e
  `isReadConfirmed: false` — gli snapshot SSR idratati non asseriscono mai una conferma
  di lettura lato client.
- Le sottoscrizioni non vengono trasferite — si risottoscrivono lato
  client.
- Lo stato delle mutation non viene deidratato (è locale alla richiesta).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` restituisce `{ isHydrating, markHydrated }` (`HydrationContextValue`),
non un booleano. Quando il rendering lato client deve **ramificarsi** in base al completamento
dell'idratazione, destruttura `isHydrating`:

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

Utile per qualsiasi UI che dipenda da uno stato disponibile solo nel browser (`localStorage`,
`window.matchMedia`, ecc.) — restituisci `null` fino al completamento dell'idratazione per
evitare divergenze tra SSR e client.

## SSR in streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Per lo streaming, preferisci i boundary `<Suspense>` attorno alle sezioni
associate ai dati; passa `{ suspense: true }` a `useQuery` e l'integrazione
avverrà in modo pulito.

## Deidratazione per utente {#per-user-dehydration}

Usa una cache con scope per richiesta per i dati autenticati. Per un servizio upstream
che accetta credenziali bearer, imposta il token sul client HTTP che effettua
la chiamata. Mantieni l'URL di base upstream nella configurazione server attendibile.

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

Includi nella pagina solo i dati che l'utente richiedente è autorizzato a ricevere.

## Esclusione delle query dalla deidratazione {#excluding-queries-from-dehydration}

`dehydrate()` non accetta argomenti — deidrata automaticamente
solo le query regolari **eseguite con successo**. Le query in errore o in corso e tutte le
voci di [`useSensitiveQuery`](./react.md#usesensitivequery) (che restituiscono stato idle
durante l'SSR e risiedono in namespace di cache privati) vengono escluse automaticamente,
e lo stato delle mutation è locale alla richiesta. Per mantenere ulteriori voci di cache ordinarie
fuori dallo snapshot, rimuovile prima di eseguire la deidratazione:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considerazioni sulla dimensione del bundle {#bundle-size-considerations}

Il browser e l'SSR usano lo stesso entry point del pacchetto. Selezionando
`transport: 'http'` viene eseguito il percorso HTTP ed si evita di aprire un socket sul server.
La dimensione del bundle dipende dagli import e dall'output del bundler.

## Avvertenze {#caveats}

- **Le sottoscrizioni non persistono.** Lato server non vengono
  avviate; il client subentra al mount.
- **Le mutation ottimistiche** in corso al momento della deidratazione vanno
  perse — lasciale completare prima.
- **I dati sensibili al tempo** (orologi, "X minuti fa") richiedono
  `suppressHydrationWarning` sull'elemento wrapper oppure un rendering
  controllato da `useHydration`.

## Best practice {#best-practices}

- **Esegui il prefetch dei dati above-the-fold.** Non deidratare l'intera
  app — scegli le query che popolano il rendering iniziale.
- **Client per utente.** Non riutilizzare un client lato server
  tra richieste diverse.
- **`staleTime > 0` per le query deidratate.** Altrimenti il
  client riesegue immediatamente il fetch, vanificando l'SSR.
- **`useHydration` per la UI disponibile solo nel browser.** Selettore del tema, geolocalizzazione,
  feature flag — proteggili dietro questo controllo.

## Anti-pattern {#anti-patterns}

- **Condividere una cache deidratata tra utenti diversi.** Espone dati privati.
- **Streaming WebSocket sul server.** WebSocket non funziona
  prima dell'idratazione; la cache viene reidratata, ma le sottoscrizioni live
  partono sul client.
- **`client.hydrate()` senza un prefetch corrispondente sul server.** La
  cache risulta vuota; hai aggiunto complessità inutilmente.

## Vedi anche {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantica SSR di `useQuery`
- [Trasporti](./transports.md) — HTTP per runtime edge
