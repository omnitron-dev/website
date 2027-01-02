---
sidebar_position: 8
id: "it/frontend/netron/multi-backend"
slug: "/it/docs/frontend/netron/multi-backend"
title: "Backend multipli"
description: "Un frontend, molti server Netron — routing, hook, componenti."
locale: "it"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Backend multipli {#multi-backend}

Quando l'app comunica con diversi backend Netron — tipico in
un'architettura fan-out — crea un client per tutti e passalo
a `MultiBackendProvider`.

Dalla struttura di questo client derivano due aspetti importanti
da conoscere prima degli esempi. I backend si trovano dietro **un unico
`baseUrl`, separati dal percorso** — un gateway con `/auth`,
`/media`, `/streams` al di sotto, non un client per ogni hostname. Inoltre, il
provider non costruisce il client: riceve quello che hai creato tu, ed è
per questo che lo stesso client può essere usato fuori da React (un worker, una
fase SSR, un test) senza una seconda configurazione.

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

Un pattern di tipo stringa corrisponde per **prefisso**, non come glob — vedi
[Pattern di routing](#routing-patterns). Una chiamata che non corrisponde
a nulla viene instradata verso `defaultBackend`; non solleva un'eccezione.

## Backend predefinito {#default-backend}

`defaultBackend` è la destinazione di tutto ciò che non viene instradato esplicitamente ed è
praticamente obbligatorio — senza di esso viene usato il primo backend nella
configurazione, facendo dipendere il fallback dall'ordine delle chiavi.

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

Tutto ciò che non trova corrispondenza viene instradato verso `defaultBackend`. Utile quando
la maggior parte dei servizi risiede su un unico backend e solo alcuni sono estratti.

## Hook di servizio per backend {#per-backend-service-hooks}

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

`useBackendService(backend, service)` si rivolge esplicitamente a un
backend; il pattern matching del router viene bypassato. Quando si passa `autoConnect: true`
a `useBackend` o `useBackendService`, la riconnessione automatica si arresta se quel
backend ha già registrato un errore di connessione rifiutata (`backendState?.error`),
evitando cicli di riconnessione infiniti; chiama esplicitamente `connect()` per riprovare dopo un
rifiuto.

## `useService` con routing {#routed-useservice}

`useService` è destinato ai contesti `<NetronProvider>` a singolo backend — chiamarlo
all'interno di `<MultiBackendProvider>` fallisce perché `MultiBackendQueryEngine` non
espone `invoke()`. All'interno di `<MultiBackendProvider>`, usa
`useBackendService(backend, service)` (oppure `useBackendQuery` /
`useBackendMutation`) quando ti rivolgi a un backend specifico, oppure ottieni un
proxy di servizio risolto dal router tramite `useMultiBackend().client.service<T>(name)`
e passa la sua chiamata a `useQuery` / `useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

L'instradamento tramite `client.service<T>()` mantiene i componenti disaccoppiati dai nomi
dei backend — la configurazione di routing rimane il contratto.

## Hook per backend {#per-backend-hooks}

| Hook | Scopo |
| ---- | ----- |
| `useBackend(name)` | Ottiene il client tipizzato del backend per nome |
| `useBackendConnectionState(name)` | Stato della connessione per singolo backend |
| `useBackendService(backend, service)` | Servizio tipizzato da un backend specifico |
| `useBackendQuery(backend, query)` | Query verso un backend specifico |
| `useBackendMutation(backend, mutation)` | Mutation verso un backend specifico |
| `useAllBackendsConnected()` | True se e solo se tutti i backend sono connessi |
| `useAnyBackendConnected()` | True se e solo se almeno uno è connesso |
| `useMultiBackendContext()` / `useMultiBackend()` | Valore completo del context (avanzato; `useMultiBackend` è un alias; sono esportate anche le varianti sicure nullable `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` e i context grezzi `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Stati di connessione di tutti i backend |

(`@omnitron-dev/netron-react/hooks` esporta anche gli alias degli hook per il context predefinito
`useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`,
`useMutationDefault`, `useSubscriptionDefault` e `useServiceDefault`.)

## Rendering consapevole della connessione {#connection-aware-rendering}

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

Usa `RequireAllBackends` o `RequireAnyBackend` per verificare ogni backend nel provider. Per un sottoinsieme nominato, passa `backends` e `requireAll` a `MultiBackendConnectionAware`. Quando fornisci un fallback per lo stato disconnesso, i suoi figli vengono renderizzati non appena la condizione selezionata è soddisfatta.

## Autenticazione per backend {#per-backend-auth}

La proprietà `auth` di un backend accetta un'istanza `AuthenticationClient` già
creata oppure `AuthOptions` affinché il client ne crei una:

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

Omettere `auth` è il modo per rendere un backend non autenticato; non esiste
`auth: false`.

Condividi un `AuthenticationClient` tra backend solo quando accettano le stesse credenziali. Assegna client separati a identità separate. L'esempio mantiene il token in memoria. Usa un adapter `LocalTokenStorage` esplicito quando l'applicazione richiede persistenza nel browser.

## Controlli di stato (health check) {#health-checks}

`BackendPool` — il livello sottostante al client — può eseguire il polling dei propri
backend: `enableHealthChecks` (disattivato per impostazione predefinita) e
`healthCheckInterval` (30s). Ciò che offre è **osservabilità,
non switching**.

Nulla all'interno della libreria legge il flag risultante:
`invoke(backend, service, method)` riceve il nome del backend dal
chiamante, quindi non c'è alcuna decisione di routing che un esito di stato
possa modificare. Gli unici consumatori sono i metodi pubblici
`getHealthyBackends()` / `getUnhealthyBackends()` — utili per un
indicatore di stato e come punto di partenza per implementare autonomamente il failover.

Non esistono quindi una mappa `failover`, una policy `onUnhealthy` né una
coda di richieste. Una chiamata verso un backend non disponibile fallisce come qualsiasi
altra chiamata.

### Draining di un backend specifico {#draining-a-named-backend}

Per mettere in pausa le nuove RPC verso un backend specifico durante la manutenzione o la dismissione,
consentendo al contempo alle chiamate in corso di completarsi, avvialo con `draining: true` oppure chiama
`client.setBackendDraining('core', true)` e controlla
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Le nuove chiamate (incluse quelle tramite proxy di servizio ottenuti in precedenza) vengono rifiutate
  immediatamente con `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`,
  `details: { draining: true }`), i tentativi HTTP di autenticazione/rete si arrestano e il
  backend viene escluso da `getHealthyBackends()` e
  `ServiceRouter.isBackendAvailable()`.
- I servizi nominati non vengono **mai** reindirizzati verso un altro backend.
- `BackendPool.removeBackend` e `BackendPool.updateBackend` ritirano immediatamente la voce precedente del pool
  prima di attendere `destroy()`, in modo che i proxy mantenuti in memoria non possano riaprirsi su un
  backend sostitutivo con lo stesso nome (`updateBackend` preserva `draining`
  a meno che non venga fornito `config.draining`).

### Sottoscrizioni WebSocket con `MultiBackendProvider` {#multi-backend-subscriptions}

Quando usi [`useSubscription`](./react.md#usesubscription--live-data) all'interno di
`MultiBackendProvider`, passa `backend: '<ws-backend-name>'` puntando a un
backend abilitato per WebSocket (obbligatorio sotto `MultiBackendProvider`, vietato
sotto `NetronProvider` a singolo backend). Se quel backend viene inizializzato in modo lazy, la
sottoscrizione si aggancia automaticamente al suo primo `connect`.

:::note{title="La stessa opzione ha un significato diverso sul server"}
Il multi-backend di `@omnitron-dev/titan` esegue effettivamente il routing in base allo stato —
salta i backend contrassegnati come non integri e dispone di un circuit breaker. Un unico
nome di opzione, due pacchetti nello stesso monorepo, e quello per il browser
è quello in cui non decide nulla.
:::

## Cache condivisa {#shared-cache}

Il query engine del provider possiede un'unica `QueryCache` condivisa
tra tutti i backend, limitata da `cacheOptions`
(`MultiBackendQueryEngineConfig`, che estende `QueryLimits` con `maxConcurrent`
predefinito a `16` e `maxQueued` predefinito a `256`). Le chiavi di cache distinguono le voci —
codifica il backend nella chiave (ad es. `['auth', 'users', 'getUser', 'u_42']`)
quando lo stesso nome di servizio risiede su più di un backend.

`MultiBackendProvider` si sottoscrive a `client.onQueryScopeChange` (osservando
le istanze `AuthenticationClient` configurate e le modifiche alla configurazione dei backend) e accetta
anche una prop esplicita `cacheScope?: string | number` per i confini a livello di applicazione
(come un tenant, un'organizzazione o una revisione dei permessi — non passare mai
i token). Quando cambia lo scope di autenticazione o `cacheScope`, il provider crea
un nuovo `MultiBackendQueryEngine` senza disconnettere o riaprire le connessioni di
trasporto (`pendingConnections` e la titolarità del trasporto restano strettamente vincolati a
`client`).

Invalidazione cross-backend — il client collegato invalida sulla
cache condivisa:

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

Per vanilla JS / web worker / SSR:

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

Per raggiungere un backend per nome anziché tramite routing, `client.backend('media')`
restituisce il relativo `BackendClient`. L'importazione di `createMultiBackendClient` /
`MultiBackendClient` da `@omnitron-dev/netron-browser/client/multi-backend`
(oppure di `BackendClient` da `@omnitron-dev/netron-browser/client/backend`) posticipa
il caricamento del trasporto in modo che solo il modulo client HTTP o WebSocket configurato venga
importato dinamicamente al primo `connect()` / `invoke()`, condividendo l'inizializzazione
concorrente e ritirando le importazioni in sospeso (`DOMException('Backend disconnected', 'AbortError')`)
se `disconnect()` o `destroy()` viene eseguito prima. L'identità del costruttore è preservata
tra root, `/client`, `/client/backend` e `/client/multi-backend`.
`BackendPool` — il livello sottostante — è solo il registro: `get(name)`,
`connect(name)`, `connectAll()`, senza alcun routing proprio.

`MultiBackendProvider` riceve questo stesso client — il routing
risiede nel client, mentre il provider aggiunge il collante per le sottoscrizioni React.
Questa separazione è il motivo per cui il client sopra funziona invariato in
un worker o in una fase SSR.

## Pattern di routing {#routing-patterns}

Non è un glob. Un pattern di tipo stringa corrisponde per **prefisso** (o in modo esatto);
per qualsiasi espressione più articolata si usa una `RegExp`. I pattern vengono provati
nell'ordine dell'array e vince la prima corrispondenza — la lunghezza non influisce.

| Pattern | Corrisponde a | Non corrisponde a |
| ------- | ------------- | ----------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | quel nome esatto e qualsiasi stringa che inizi con esso | — |

`'users.*'`, `'*.public'` e `'**'` qui sono semplici stringhe ordinarie:
`*` non ha alcun significato speciale, quindi `'users.*'` corrisponde solo a un servizio
chiamato letteralmente `users.*…`. Per «tutto il resto», imposta
`defaultBackend` — è il fallback predefinito e viene applicato ogni volta che
nessuna mappatura esplicita e nessun pattern hanno trovato corrispondenza.

Ordine di risoluzione: `routing.services` (esatto, vince sempre) →
`routing.patterns` (in ordine) → `defaultBackend`.

Non esiste una forma a funzione: `routing` accetta `services` e
`patterns`, e un pattern `RegExp` è la scappatoia per
tutto ciò che un prefisso non può esprimere.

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

`@omnitron-dev/prism/netron` riesporta `MultiBackendProvider` direttamente da
`@omnitron-dev/netron-react` (insieme a `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` e agli hook di Netron) come un'unica superficie di importazione accanto
ai componenti UI e alle auth-guard di Prism:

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

Si tratta di una riesportazione pass-through con comportamento identico al
`MultiBackendProvider` di `@omnitron-dev/netron-react` — monta `<PrismProvider>`
separatamente per i temi e le impostazioni di Prism.

## Buone pratiche {#best-practices}

- **Un solo `MultiBackendProvider` per app**, montato alla radice.
- **La configurazione di routing è il contratto.** I componenti non dovrebbero
  sapere quale backend stanno interrogando.
- **Allinea i confini dei backend alle responsabilità logiche.** Non suddividere
  arbitrariamente; suddividi quando scalabilità, ownership o ciclo di vita
  differiscono realmente.
- **`AuthenticationClient` condiviso** tra i backend nelle architetture
  fan-out.
- **`RequireBackendConnection`** per le route che richiedono che un backend specifico
  sia attivo — una UX fail-fast è meglio di uno stato di caricamento misterioso.
- **Gestisci l'indisponibilità di un backend dove puoi intervenire.** Il
  client non reindirizza le chiamate lontano da un backend non integro, quindi un
  componente che deve resistere alla caduta di un backend necessita di un proprio
  fallback.

## Anti-pattern {#anti-patterns}

- **`MultiBackendProvider` per singola route.** Fa perdere la condivisione
  della connessione e della cache; si riconnette a ogni cambio di route.
- **`AuthenticationClient` per singolo backend** in un'architettura fan-out.
  Istanze multiple, token disallineati, il logout non si
  propaga.
- **Un pattern catch-all.** Non esiste un glob con cui scriverlo
  e `defaultBackend` funge già da fallback.
- **Chiamare `useService` dentro `MultiBackendProvider` o codificare in modo fisso i nomi dei backend nei componenti.** `useService` è riservato solo a `<NetronProvider>` a singolo backend; dentro `<MultiBackendProvider>`, esegui il routing tramite `useMultiBackend().client.service<T>(name)` oppure centralizza i nomi dei backend in hook di dominio che incapsulano `useBackendService`.

## Vedi anche {#see-also}

- [netron-react](./react.md) — equivalenti per singolo backend
- [Gestore di autenticazione](./auth.md) — autenticazione condivisa tra i backend
- [Gestione della cache](./caching.md) — cache condivisa tra i backend
- [Trasporti](./transports.md) — trasporto per ciascun backend
