---
sidebar_position: 11
id: "it/frontend/netron/ssr"
slug: "/it/docs/frontend/netron/ssr"
title: "Rendering lato server (SSR)"
description: "Rendering lato server — dehydrate / hydrate, sicurezza dell'idratazione."
locale: "it"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# Rendering lato server (SSR) {#ssr}

netron-react supporta il rendering lato server serializzando la
QueryCache sul server e reidratandola sul client.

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

Il metodo `dehydrate()` sul server restituisce uno snapshot della cache
come oggetto semplice (in modo sincrono — senza `await`). Il metodo `hydrate()`
sul client popola la nuova cache del client a partire da tale snapshot.

## Semantica dell'idratazione {#hydration-semantics}

Dopo l'idratazione:
- Le query memorizzate nella cache dal server **non** eseguono un nuovo fetch al montaggio
  (finché non diventano obsolete secondo `staleTime`).
- Le sottoscrizioni non vengono trasferite — si sottoscrivono nuovamente
  lato client.
- Lo stato delle mutation non viene deidratato (è locale alla singola richiesta).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Quando il rendering lato client deve **diramarsi** in base al
completamento dell'idratazione:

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

Utile per qualsiasi UI che dipenda da uno stato disponibile solo nel browser (localStorage,
`window.matchMedia`, ecc.) — esegui il rendering di `null` fino al completamento
dell'idratazione per evitare divergenze tra SSR e client.

## SSR in streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Per lo streaming, preferisci i boundary `<Suspense>` attorno alle sezioni
legate ai dati; passa `{ suspense: true }` a `useQuery` per un'integrazione
pulita.

## Deidratazione per singolo utente {#per-user-dehydration}

Usa una cache con ambito limitato alla richiesta per i dati autenticati. Per un servizio
upstream che accetta credenziali bearer, imposta il token sul client HTTP che effettua
la chiamata. Mantieni l'URL di base upstream nella configurazione attendibile del server.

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

## Esclusione di query dalla deidratazione {#excluding-queries-from-dehydration}

`dehydrate()` non accetta argomenti — deidrata automaticamente
solo le query **andate a buon fine**. Le query con errori o ancora in corso vengono
ignorate in modo che il client riprovi da zero, mentre lo stato delle mutation è
locale alla richiesta. Per escludere voci sensibili dallo snapshot,
rimuovile dalla cache prima della deidratazione:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Considerazioni sulle dimensioni del bundle {#bundle-size-considerations}

Il browser e l'SSR utilizzano lo stesso entry point del pacchetto. Selezionando
`transport: 'http'` viene eseguito il percorso HTTP e si evita di aprire un socket sul server.
La dimensione del bundle dipende dagli import e dall'output del bundler.

## Avvertenze {#caveats}

- **Le sottoscrizioni non persistono.** Lato server non vengono
  avviate; il client subentra al montaggio.
- **Le mutation ottimistiche** in corso al momento della deidratazione
  vanno perse — attendi prima il loro completamento.
- **I dati sensibili al tempo** (orologi, "X minuti fa") richiedono
  `suppressHydrationWarning` sull'elemento wrapper oppure un
  rendering vincolato a `useHydration`.

## Buone pratiche {#best-practices}

- **Esegui il prefetch dei dati above-the-fold.** Non deidratare l'intera
  applicazione — seleziona le query necessarie per il rendering iniziale.
- **Client per singolo utente.** Non riutilizzare un client lato server
  tra richieste diverse.
- **`staleTime > 0` per le query deidratate.** Altrimenti il
  client esegue subito un nuovo fetch, vanificando l'SSR.
- **`useHydration` per le UI esclusive del browser.** Selettore del tema, geolocalizzazione,
  feature flag — proteggili con questo controllo.

## Anti-pattern {#anti-patterns}

- **Condividere una cache deidratata tra utenti diversi.** Provoca fughe di dati.
- **Streaming WebSocket sul server.** I WebSocket non funzionano
  prima dell'idratazione; la cache viene reidratata, ma le sottoscrizioni live
  partono sul client.
- **`client.hydrate()` senza un corrispondente prefetch sul server.** La
  cache è vuota; hai aggiunto complessità inutilmente.

## Vedi anche {#see-also}

- [Caching](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantica SSR di `useQuery`
- [Trasporti](./transports.md) — HTTP per runtime edge
