---
sidebar_position: 8
id: "it/frontend/netron/multi-backend"
slug: "/it/docs/frontend/netron/multi-backend"
title: "Gestione multi-backend"
description: "Un unico frontend, molti server Netron — routing, hook e componenti."
locale: "it"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Gestione multi-backend {#multi-backend}

Quando l'applicazione comunica con più backend Netron — scenario tipico in un'architettura fan-out — crea un client unico per tutti e passalo a `MultiBackendProvider`.

Dalla struttura di questo client derivano due aspetti importanti da conoscere prima di vedere gli esempi. I backend risiedono dietro **un unico `baseUrl`, separati per percorso** — ad esempio un gateway con sotto `/auth`, `/media`, `/streams`, non un client per ciascun hostname. Inoltre, il provider non costruisce il client: riceve un'istanza già creata da te, motivo per cui lo stesso client può essere utilizzato anche al di fuori di React (in un worker, in fase di SSR, in un test) senza bisogno di una seconda configurazione.

## Configurazione iniziale {#setup}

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

Un pattern stringa effettua la corrispondenza per **prefisso**, non come glob — vedi [Pattern di routing](#routing-patterns). Una chiamata che non corrisponde ad alcun pattern viene instradata verso `defaultBackend`; non solleva eccezioni.

## Backend predefinito {#default-backend}

`defaultBackend` è la destinazione di tutto ciò che non viene instradato esplicitamente ed è di fatto indispensabile: senza di esso viene utilizzato il primo backend nella configurazione, facendo dipendere il fallback dall'ordine delle chiavi.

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

Tutto ciò che non trova corrispondenza viene instradato verso `defaultBackend`. È utile quando la maggior parte dei servizi risiede su un unico backend e solo alcuni vengono separati.

## Hook di servizio per singolo backend {#per-backend-service-hooks}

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

`useBackendService(backend, service)` si rivolge esplicitamente a un backend specifico, bypassando il pattern matching del router. Quando si passa `autoConnect: true` a `useBackend` o `useBackendService`, la connessione automatica si interrompe se quel backend ha già registrato un errore di connessione rifiutata (`backendState?.error`), evitando loop infiniti di riconnessione; dopo un rifiuto, chiama esplicitamente `connect()` per riprovare.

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

La forma basata sul router è quella consigliata: i componenti non hanno bisogno di sapere su quale backend risieda un servizio; la configurazione di routing funge da contratto.

## Hook per singolo backend {#per-backend-hooks}

| Hook | Scopo |
| ---- | ----- |
| `useBackend(name)` | Ottiene il client tipizzato del backend per nome |
| `useBackendConnectionState(name)` | Stato della connessione per il singolo backend |
| `useBackendService(backend, service)` | Servizio tipizzato da un backend specifico |
| `useBackendQuery(backend, query)` | Query verso un backend specifico |
| `useBackendMutation(backend, mutation)` | Mutation verso un backend specifico |
| `useAllBackendsConnected()` | Vero se e solo se tutti i backend sono connessi |
| `useAnyBackendConnected()` | Vero se e solo se almeno un backend è connesso |
| `useMultiBackendContext()` | Valore completo del contesto (avanzato) |
| `useMultiBackendConnectionState()` | Stati di connessione di tutti i backend |

## Rendering sensibile allo stato della connessione {#connection-aware-rendering}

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

Usa `RequireAllBackends` o `RequireAnyBackend` per verificare tutti i backend presenti nel provider. Per un sottoinsieme specifico, passa `backends` e `requireAll` a `MultiBackendConnectionAware`. Quando fornisci un fallback per lo stato disconnesso, i suoi figli vengono renderizzati non appena la condizione selezionata è soddisfatta.

## Autenticazione per singolo backend {#per-backend-auth}

La proprietà `auth` di un backend accetta un `AuthenticationClient` già istanziato oppure delle `AuthOptions` con cui il client ne creerà uno:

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

Omettere `auth` è il modo per lasciare un backend senza autenticazione; non esiste l'opzione `auth: false`.

Condividi un `AuthenticationClient` tra più backend solo quando accettano le stesse credenziali. Assegna client distinti a identità separate. L'esempio mantiene il token in memoria; utilizza esplicitamente un adapter `LocalTokenStorage` quando l'applicazione richiede la persistenza nel browser.

## Controlli di integrità (health check) {#health-checks}

`BackendPool` — il livello sottostante al client — può eseguire il polling dei propri backend tramite `enableHealthChecks` (disattivato per impostazione predefinita) e `healthCheckInterval` (30s). Ciò che si ottiene è **osservabilità, non commutazione automatica**.

Nulla all'interno della libreria legge il flag risultante: `invoke(backend, service, method)` riceve il nome del backend dal chiamante, quindi non c'è alcuna decisione di routing che un esito di health check possa modificare. Gli unici consumatori sono i metodi pubblici `getHealthyBackends()` / `getUnhealthyBackends()` — utili per un indicatore di stato e come punto di partenza per implementare autonomamente un meccanismo di failover.

Non esistono quindi mappe `failover`, policy `onUnhealthy` né code di richieste. Una chiamata verso un backend non raggiungibile fallisce come qualsiasi altra chiamata.

:::note{title="La stessa opzione ha un significato diverso lato server"}
Il multi-backend di `@omnitron-dev/titan` effettua effettivamente il routing in base allo stato di salute: salta i backend contrassegnati come non integri (unhealthy) e dispone di un circuit breaker. Stesso nome di opzione, due pacchetti nello stesso monorepo, ma nella versione browser non prende alcuna decisione.
:::

## Cache condivisa {#shared-cache}

Il query engine del provider gestisce un'unica `QueryCache` condivisa tra tutti i backend, delimitata da `cacheOptions` (`MultiBackendQueryEngineConfig`, che estende `QueryLimits` con `maxConcurrent` predefinito a `16` e `maxQueued` predefinito a `256`). Le chiavi di cache distinguono le voci: includi il backend nella chiave (ad es. `['auth', 'users', 'getUser', 'u_42']`) quando lo stesso nome di servizio è presente su più backend.

`MultiBackendProvider` si sottoscrive a `client.onQueryScopeChange` (monitorando le istanze configurate di `AuthenticationClient` e le modifiche alla configurazione dei backend) e accetta inoltre una prop esplicita `cacheScope?: string | number` per i confini a livello applicativo (come un tenant, un'organizzazione o una revisione dei permessi — non passare mai token). Quando cambia lo scope di autenticazione oppure `cacheScope`, il provider crea un nuovo `MultiBackendQueryEngine` senza disconnettere né riaprire le connessioni di trasporto (`pendingConnections` e la proprietà del trasporto restano strettamente vincolate a `client`).

Invalidazione cross-backend — il client collegato (bridged) invalida sulla cache condivisa:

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

Per JavaScript vanilla, web worker o SSR:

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

Per raggiungere un backend per nome anziché tramite routing, `client.backend('media')` restituisce il relativo `BackendClient`. L'importazione di `createMultiBackendClient` / `MultiBackendClient` da `@omnitron-dev/netron-browser/client/multi-backend` (oppure di `BackendClient` da `@omnitron-dev/netron-browser/client/backend`) posticipa il caricamento del trasporto in modo che solo il modulo client HTTP o WebSocket configurato venga importato dinamicamente alla prima chiamata a `connect()` / `invoke()`, condividendo l'inizializzazione concorrente e annullando le importazioni in sospeso (`DOMException('Backend disconnected', 'AbortError')`) se `disconnect()` o `destroy()` viene eseguito prima. L'identità del costruttore è preservata tra root, `/client`, `/client/backend` e `/client/multi-backend`. `BackendPool` — il livello sottostante — funge unicamente da registro: `get(name)`, `connect(name)`, `connectAll()`, senza alcun meccanismo di routing proprio.

`MultiBackendProvider` riceve esattamente questo stesso client: il routing risiede nel client, mentre il provider aggiunge il collante per le sottoscrizioni React. Questa separazione è il motivo per cui il client mostrato sopra funziona invariato in un worker o in una fase di SSR.

## Pattern di routing {#routing-patterns}

Non sono glob. Un pattern stringa effettua la corrispondenza per **prefisso** (o in modo esatto); per qualsiasi espressione più articolata si usa una `RegExp`. I pattern vengono valutati nell'ordine dell'array e vince la prima corrispondenza: la lunghezza non influisce.

| Pattern | Corrisponde a | Non corrisponde a |
| ------- | ------------- | ----------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | esattamente quel nome e qualsiasi stringa che inizi con esso | — |

`'users.*'`, `'*.public'` e `'**'` qui sono normali stringhe: `*` non ha alcun significato speciale, quindi `'users.*'` corrisponde solo a un servizio chiamato letteralmente `users.*…`. Per «tutto il resto», imposta `defaultBackend`: funge da fallback e si applica ogniqualvolta nessuna mappatura esplicita e nessun pattern abbiano prodotto corrispondenza.

Ordine di risoluzione: `routing.services` (corrispondenza esatta, ha sempre la precedenza) → `routing.patterns` (in ordine) → `defaultBackend`.

Non esiste una forma basata su funzione: `routing` accetta `services` e `patterns`, e un pattern `RegExp` rappresenta la soluzione per tutto ciò che un prefisso non riesce a esprimere.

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

`@omnitron-dev/prism/netron` riesporta `MultiBackendProvider` direttamente da `@omnitron-dev/netron-react` (insieme a `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` e agli hook di Netron) come un'unica superficie di importazione accanto ai componenti UI e di protezione dell'autenticazione di Prism:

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

Si tratta di una riesportazione trasparente (pass-through) con comportamento identico a `MultiBackendProvider` di `@omnitron-dev/netron-react`: monta `<PrismProvider>` separatamente per i temi e le impostazioni di Prism.

## Best practice {#best-practices}

- **Un solo `MultiBackendProvider` per app**, montato alla radice.
- **La configurazione di routing è il contratto.** I componenti non devono sapere quale backend interpellano.
- **Fai corrispondere i confini dei backend alle responsabilità logiche.** Non suddividere in modo arbitrario; separa quando scalabilità, proprietà o ciclo di vita differiscono realmente.
- **`AuthenticationClient` condiviso** tra i backend nelle architetture fan-out.
- **`RequireBackendConnection`** per le route che richiedono che uno specifico backend sia attivo: una UX fail-fast è preferibile a uno stato di caricamento ambiguo.
- **Gestisci l'indisponibilità di un backend dove puoi intervenire.** Il client non reindirizza automaticamente lontano da un backend non integro, quindi un componente che deve continuare a funzionare in caso di caduta necessita di un proprio fallback.

## Anti-pattern {#anti-patterns}

- **`MultiBackendProvider` per singola route.** Fa perdere la condivisione delle connessioni e della cache; si riconnette a ogni cambio di route.
- **`AuthenticationClient` per singolo backend** in un'architettura fan-out. Genera istanze multiple, token disallineati e la disconnessione non si propaga.
- **Un pattern catch-all.** Non esistono glob con cui scriverne uno e `defaultBackend` funge già da fallback.
- **Nomi dei backend cablati nei componenti.** Usa `useService` (con routing) affinché i componenti restino indipendenti dal trasporto.

## Vedi anche {#see-also}

- [netron-react](./react.md) — equivalenti per singolo backend
- [Gestione dell'autenticazione](./auth.md) — autenticazione condivisa tra backend
- [Caching](./caching.md) — cache condivisa tra backend
- [Trasporti](./transports.md) — trasporto per singolo backend
