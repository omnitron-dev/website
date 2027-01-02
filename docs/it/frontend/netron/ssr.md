---
sidebar_position: 11
id: "it/frontend/netron/ssr"
slug: "/it/docs/frontend/netron/ssr"
title: "Rendering lato server (SSR)"
description: "Rendering lato server — dehydrate / hydrate e sicurezza dell'idratazione."
locale: "it"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Rendering lato server (SSR) {#ssr}

netron-react supporta il rendering lato server serializzando la
QueryCache sul server e reidratandola sul client.

## Pattern — Stile Next.js / Remix {#pattern--nextjs--remix-style}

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

La chiamata `dehydrate()` sul server restituisce uno snapshot della
cache sotto forma di oggetto semplice (in modo sincrono — senza `await`). Chiamare `client.hydrate(dehydratedState)`
popola la cache prima del rendering iniziale, mentre passare `dehydratedState` a
`<NetronProvider>` controlla `useHydration().isHydrating` e protegge l'idratazione
dai reset dello scope delle query (senza la prop, `useHydration().isHydrating`
rimane `false`).

## Semantica dell'idratazione {#hydration-semantics}

Dopo l'idratazione:
- Le query memorizzate nella cache dal server **non** eseguono un nuovo fetch al mount
  (finché non diventano stale in base a `staleTime`). `DehydratedState` omette `QueryRead`
  e `hydrate()` inizializza ogni voce con `lastReadRevision: 0` e
  `isReadConfirmed: false` — gli snapshot SSR idratati non asseriscono mai la conferma
  di lettura lato client.
- Le sottoscrizioni non vengono trasferite — vengono sottoscritte nuovamente
  lato client.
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
non un booleano. Quando il rendering lato client deve **ramificarsi** in base al
completamento dell'idratazione, destruttura `isHydrating`:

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

Utile per qualsiasi UI che dipende da uno stato disponibile solo nel browser (localStorage,
`window.matchMedia`, ecc.) — effettua il rendering di `null` fino al completamento dell'idratazione per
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
associate ai dati; passa `{ suspense: true }` a `useQuery` per
un'integrazione pulita.

## Deidratazione per utente {#per-user-dehydration}

Usa una cache con scope legato alla richiesta per i dati autenticati. Per un servizio upstream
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
solo le query regolari **andate a buon fine**. Le query in errore o in corso e tutte le
voci [`useSensitiveQuery`](./react.md#usesensitivequery) (che restituiscono lo stato idle
durante l'SSR e risiedono in namespace privati della cache) vengono escluse automaticamente,
mentre lo stato delle mutation è locale alla richiesta. Per escludere ulteriori voci ordinarie della cache
dallo snapshot, rimuovile prima di eseguire la deidratazione:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considerazioni sulla dimensione del bundle {#bundle-size-considerations}

Il browser e l'SSR utilizzano lo stesso entry point del pacchetto. Selezionare
`transport: 'http'` esegue il percorso HTTP ed evita di aprire un socket sul server.
La dimensione del bundle dipende dagli import e dall'output del bundler.

## Avvertenze {#caveats}

- **Le sottoscrizioni non persistono.** Lato server non vengono
  avviate; il client subentra al loro posto.
- **Le mutation ottimistiche** in corso al momento della deidratazione vanno
  perse — attendi prima il loro completamento.
- **I dati sensibili al tempo** (orologi, "X minuti fa") richiedono
  `suppressHydrationWarning` sull'elemento wrapper oppure un
  rendering condizionato tramite `useHydration`.

## Best practice {#best-practices}

- **Esegui il prefetch dei dati above-the-fold.** Non deidratare l'intera
  applicazione — seleziona le query necessarie al rendering iniziale.
- **Client per singolo utente.** Non riutilizzare un client lato server
  tra richieste diverse.
- **`staleTime > 0` per le query deidratate.** Altrimenti il
  client esegue subito un nuovo fetch, vanificando l'SSR.
- **`useHydration` per la UI disponibile solo nel browser.** Selettore del tema, geolocalizzazione,
  feature flag — proteggili con questo controllo.

## Anti-pattern {#anti-patterns}

- **Condividere una cache deidratata tra utenti diversi.** Causa fuga di dati.
- **Streaming WebSocket sul server.** WS non funziona
  prima dell'idratazione; la cache viene reidratata, ma le sottoscrizioni live
  partono sul client.
- **`client.hydrate()` senza un prefetch corrispondente sul server.** La
  cache è vuota; hai aggiunto complessità inutilmente.

## Vedi anche {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantica SSR di `useQuery`
- [Trasporti](./transports.md) — HTTP per runtime edge
