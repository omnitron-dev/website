---
sidebar_position: 8
id: "it/frontend/netron/multi-backend"
slug: "/it/docs/frontend/netron/multi-backend"
title: "Gestione multi-backend"
description: "Un frontend, più server Netron — routing, hook e componenti."
locale: "it"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Gestione multi-backend {#multi-backend}

Quando l'applicazione comunica con più backend Netron — scenario tipico di un'architettura fan-out — crea un client per tutti e passalo a `MultiBackendProvider`.

Due conseguenze derivano dalla struttura di questo client ed è utile conoscerle prima di passare agli esempi. I backend risiedono dietro **un unico `baseUrl`, separati dal percorso** — un gateway con `/auth`, `/media`, `/streams` al suo interno, non un client per ogni hostname. Inoltre, il provider non costruisce il client: ne riceve uno già creato da te, motivo per cui lo stesso client può essere utilizzato anche al di fuori di React (in un worker, durante un passaggio SSR o in un test) senza una seconda configurazione.

## Configurazione {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Un pattern di tipo stringa effettua la corrispondenza per **prefisso**, non come glob — vedi [Pattern di routing](#routing-patterns). Una chiamata che non corrisponde a nessun pattern viene instradata verso `defaultBackend`; non solleva eccezioni.

## Backend predefinito {#default-backend}

`defaultBackend` è la destinazione di tutto ciò che non viene instradato esplicitamente ed è di fatto obbligatorio: in sua assenza viene utilizzato il primo backend nella configurazione, facendo dipendere il fallback dall'ordine delle chiavi.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Tutto ciò che non trova corrispondenza viene instradato verso `defaultBackend`. È utile quando la maggior parte dei servizi risiede su un unico backend e solo alcuni sono stati estratti.

## Hook dei servizi per singolo backend {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` indirizza esplicitamente un backend; il pattern matching del router viene ignorato. Quando si passa `autoConnect: true` a `useBackend` o `useBackendService`, la connessione automatica si arresta se quel backend ha già registrato un errore di connessione rifiutata (`backendState?.error`), evitando cicli infiniti di riconnessione; chiama esplicitamente `connect()` per riprovare dopo un rifiuto.

## `useService` con routing {#routed-useservice}

Quando utilizzi la forma con routing, il router risolve il backend a partire dal nome del servizio:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

La forma basata sul router è quella consigliata: i componenti non hanno bisogno di sapere su quale backend risiede un servizio; la configurazione di routing funge da contratto.

## Hook per singolo backend {#per-backend-hooks}

| Hook | Scopo |
| ---- | ----- |
| `useBackend(name)` | Ottiene il client tipizzato del backend per nome |
| `useBackendConnectionState(name)` | Stato della connessione del singolo backend |
| `useBackendService(backend, service)` | Servizio tipizzato da un backend specifico |
| `useBackendQuery(backend, query)` | Query su un backend specifico |
| `useBackendMutation(backend, mutation)` | Mutation su un backend specifico |
| `useAllBackendsConnected()` | Restituisce true se e solo se tutti i backend sono connessi |
| `useAnyBackendConnected()` | Restituisce true se e solo se almeno un backend è connesso |
| `useMultiBackendContext()` / `useMultiBackend()` | Valore completo del contesto (avanzato; `useMultiBackend` è un alias; sono esportate anche le varianti sicure nullable `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` e i contesti grezzi `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Stati di connessione di tutti i backend |

(`@omnitron-dev/netron-react/hooks` esporta anche gli alias degli hook per il contesto predefinito `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` e `useServiceDefault`.)

## Rendering sensibile alla connessione {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Usa `RequireAllBackends` o `RequireAnyBackend` per verificare ogni backend nel provider. Per un sottoinsieme specifico, passa `backends` e `requireAll` a `MultiBackendConnectionAware`. I suoi children vengono renderizzati non appena la condizione selezionata è soddisfatta, quando fornisci un fallback per lo stato disconnesso.

## Autenticazione per singolo backend {#per-backend-auth}

La proprietà `auth` di un backend accetta un `AuthenticationClient` già costruito oppure un oggetto `AuthOptions` affinché il client ne crei uno:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Omettere `auth` è il modo per lasciare un backend non autenticato; non esiste `auth: false`.

Condividi un `AuthenticationClient` tra più backend solo quando accettano le stesse credenziali. Assegna client separati a identità distinte. L'esempio mantiene il token in memoria. Usa un adapter `LocalTokenStorage` esplicito quando l'applicazione richiede persistenza nel browser.

## Health check {#health-checks}

`BackendPool` — il livello sottostante al client — può eseguire il polling dei propri backend: `enableHealthChecks` (disabilitato per impostazione predefinita) e `healthCheckInterval` (30s). Ciò che si ottiene in questo modo è **osservabilità, non instradamento dinamico**.

Nulla all'interno della libreria legge il flag risultante: `invoke(backend, service, method)` riceve il nome del backend dal chiamante, quindi non c'è alcuna decisione di routing che un risultato di health check possa modificare. Gli unici consumatori sono i metodi pubblici `getHealthyBackends()` / `getUnhealthyBackends()` — utili per un indicatore di stato e come punto di partenza per implementare autonomamente un failover.

Pertanto non esiste alcuna mappa `failover`, alcuna policy `onUnhealthy` e alcuna coda di richieste. Una chiamata a un backend non raggiungibile fallisce come qualsiasi altra chiamata.

:::note{title="La stessa opzione ha un significato diverso lato server"}
Il supporto multi-backend di `@omnitron-dev/titan` effettua invece il routing in base allo stato di salute: esclude i backend contrassegnati come non sani e dispone di un circuit breaker. Lo stesso nome di opzione, due pacchetti nello stesso monorepo, e la versione per browser è quella in cui non prende alcuna decisione.
:::

## Cache condivisa {#shared-cache}

Il query engine del provider gestisce un'unica `QueryCache` condivisa tra tutti i backend, limitata da `cacheOptions` (`MultiBackendQueryEngineConfig`, che estende `QueryLimits` con `maxConcurrent` predefinito a `16` e `maxQueued` predefinito a `256`). Le chiavi di cache distinguono le voci: includi il backend nella chiave (ad esempio `['auth', 'users', 'getUser', 'u_42']`) quando lo stesso nome di servizio è presente su più di un backend.

`MultiBackendProvider` si sottoscrive a `client.onQueryScopeChange` (monitorando le istanze `AuthenticationClient` configurate e le modifiche alla configurazione dei backend) e accetta anche una prop esplicita `cacheScope?: string | number` per i confini a livello applicativo (come un tenant, un'organizzazione o una revisione dei permessi — non passare mai token). Quando cambia lo scope di autenticazione oppure `cacheScope`, il provider costruisce un nuovo `MultiBackendQueryEngine` senza disconnettere o riaprire le connessioni di trasporto (`pendingConnections` e la proprietà del trasporto restano strettamente vincolate a `client`).

Invalidazione cross-backend — il client collegato effettua l'invalidazione sulla cache condivisa:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Pool di backend (senza React) {#backend-pool-no-react}

Per JavaScript vanilla / Web Worker / SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Per raggiungere un backend per nome anziché tramite routing, `client.backend('media')` restituisce il relativo `BackendClient`. L'importazione di `createMultiBackendClient` / `MultiBackendClient` da `@omnitron-dev/netron-browser/client/multi-backend` (oppure di `BackendClient` da `@omnitron-dev/netron-browser/client/backend`) posticipa il caricamento del trasporto in modo che solo il modulo client HTTP o WebSocket configurato venga importato dinamicamente alla prima chiamata di `connect()` / `invoke()`, condividendo l'inizializzazione concorrente e ritirando gli import in sospeso (`DOMException('Backend disconnected', 'AbortError')`) se `disconnect()` o `destroy()` vengono eseguiti prima. L'identità del costruttore è preservata tra root, `/client`, `/client/backend` e `/client/multi-backend`. `BackendPool` — il livello sottostante — funge esclusivamente da registro: `get(name)`, `connect(name)`, `connectAll()`, senza alcun routing proprio.

`MultiBackendProvider` utilizza questo stesso client: il routing risiede nel client, mentre il provider aggiunge il collante di sottoscrizione per React. Questa separazione è il motivo per cui il client sopra mostrato funziona invariato in un worker o in un passaggio SSR.

## Pattern di routing {#routing-patterns}

Non è un glob. Un pattern di tipo stringa effettua la corrispondenza per **prefisso** (o esatta); qualsiasi cosa più espressiva richiede una `RegExp`. I pattern vengono provati nell'ordine dell'array e vince la prima corrispondenza — la lunghezza non ha alcun ruolo.

| Pattern | Corrisponde a | Non corrisponde a |
| ------- | ------------- | ----------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | quel nome esatto e qualsiasi stringa che inizi con esso | — |

`'users.*'`, `'*.public'` e `'**'` qui sono stringhe ordinarie: `*` non ha alcun significato speciale, quindi `'users.*'` corrisponde solo a un servizio chiamato letteralmente `users.*…`. Per "tutto il resto", imposta `defaultBackend`: è quello il fallback, e si applica ogni volta che nessuna mappatura esplicita e nessun pattern hanno prodotto una corrispondenza.

Ordine di risoluzione: `routing.services` (corrispondenza esatta, vince sempre) → `routing.patterns` (in ordine) → `defaultBackend`.

Non esiste una forma a funzione: `routing` accetta `services` e `patterns`, e un pattern `RegExp` è la scappatoia per tutto ciò che un prefisso non riesce a esprimere.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Integrazione con Prism {#prism-integration}

`@omnitron-dev/prism/netron` riesporta `MultiBackendProvider` direttamente da `@omnitron-dev/netron-react` (insieme a `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` e gli hook Netron) come unica superficie di importazione accanto ai componenti UI e auth-guard di Prism:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Si tratta di una riesportazione pass-through con comportamento identico a `MultiBackendProvider` di `@omnitron-dev/netron-react` — monta `<PrismProvider>` separatamente per i temi e le impostazioni di Prism.

## Best practice {#best-practices}

- **Un solo `MultiBackendProvider` per app**, montato alla radice.
- **La configurazione di routing è il contratto.** I componenti non dovrebbero sapere quale backend stanno interrogando.
- **Allinea i confini dei backend alle responsabilità logiche.** Non suddividere arbitrariamente; suddividi quando scalabilità, proprietà o ciclo di vita differiscono realmente.
- **`AuthenticationClient` condiviso** tra i backend nelle architetture fan-out.
- **`RequireBackendConnection`** per le route che richiedono un backend specifico attivo — una UX fail-fast è preferibile a uno stato di caricamento misterioso.
- **Gestisci l'indisponibilità di un backend dove puoi intervenire.** Il client non reindirizza automaticamente lontano da un backend non sano, quindi un componente che deve sopravvivere alla caduta di un backend necessita di un proprio fallback.

## Anti-pattern {#anti-patterns}

- **Un `MultiBackendProvider` per ogni route.** Fa perdere la condivisione delle connessioni e della cache; riconnette a ogni cambio di route.
- **Un `AuthenticationClient` per ogni backend** in un'architettura fan-out. Comporta istanze multiple, token disallineati e il mancato propagarsi del logout.
- **Un pattern catch-all.** Non esiste alcun glob con cui scriverne uno, e `defaultBackend` funge già da fallback.
- **Codificare i nomi dei backend nei componenti.** Usa `useService` (con routing) affinché i componenti restino indipendenti dal trasporto.

## Vedi anche {#see-also}

- [netron-react](./react.md) — equivalenti per singolo backend
- [Gestore dell'autenticazione](./auth.md) — autenticazione condivisa tra backend
- [Caching](./caching.md) — cache condivisa tra backend
- [Trasporti](./transports.md) — trasporto per singolo backend
