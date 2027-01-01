---
sidebar_position: 8
id: "it/frontend/netron/multi-backend"
slug: "/it/docs/frontend/netron/multi-backend"
title: "Supporto multi-backend"
description: "Un unico frontend, più server Netron: routing, hook e componenti."
locale: "it"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Supporto multi-backend {#multi-backend}

Quando l'applicazione comunica con più backend Netron — uno scenario tipico
in un'architettura fan-out — crea un client per tutti e passalo a
`MultiBackendProvider`.

Dalla struttura di questo client derivano due aspetti che è utile conoscere
prima di passare agli esempi. I backend risiedono dietro **un unico
`baseUrl`, separati dal percorso** — ad esempio un gateway con `/auth`,
`/media`, `/streams` al di sotto, non un client per ogni hostname. Inoltre il
provider non costruisce il client: riceve quello che hai creato tu, ed è il
motivo per cui lo stesso client può essere usato anche fuori da React (in un
worker, durante un passaggio SSR, in un test) senza una seconda configurazione.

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

Un pattern sotto forma di stringa effettua il matching per **prefisso**, non
come glob — vedi [Pattern di routing](#routing-patterns). Una chiamata che non
corrisponde a nulla viene indirizzata a `defaultBackend`; non solleva eccezioni.

## Backend predefinito {#default-backend}

`defaultBackend` è la destinazione di tutto ciò che non viene instradato
esplicitamente, ed è di fatto necessario: senza di esso viene usato il primo
backend presente nella configurazione, facendo dipendere il fallback
dall'ordine delle chiavi.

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

Tutto ciò che non trova corrispondenza viene instradato verso
`defaultBackend`. È utile quando la maggior parte dei servizi risiede su un
unico backend e solo alcuni sono stati estratti altrove.

## Hook per servizi su un backend specifico {#per-backend-service-hooks}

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

`useBackendService(backend, service)` indirizza esplicitamente un backend;
il pattern matching del router viene ignorato. Quando si passa
`autoConnect: true` a `useBackend` o `useBackendService`, la connessione
automatica si arresta se quel backend ha già registrato un errore di rifiuto
della connessione (`backendState?.error`), evitando loop infiniti di
riconnessione; chiama esplicitamente `connect()` per riprovare dopo un rifiuto.

## `useService` con routing {#routed-useservice}

Quando usi la forma con routing, il router risolve il backend a partire dal
nome del servizio:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

La forma basata sul router è consigliata: i componenti non hanno bisogno di
sapere su quale backend risiede un servizio; la configurazione di routing funge
da contratto.

## Hook per singolo backend {#per-backend-hooks}

| Hook | Scopo |
| ---- | ----- |
| `useBackend(name)` | Ottiene il client tipizzato del backend per nome |
| `useBackendConnectionState(name)` | Stato della connessione del singolo backend |
| `useBackendService(backend, service)` | Servizio tipizzato da un backend specifico |
| `useBackendQuery(backend, query)` | Query verso un backend specifico |
| `useBackendMutation(backend, mutation)` | Mutation verso un backend specifico |
| `useAllBackendsConnected()` | Vero se e solo se tutti i backend sono connessi |
| `useAnyBackendConnected()` | Vero se e solo se almeno uno è connesso |
| `useMultiBackendContext()` / `useMultiBackend()` | Valore completo del contesto (avanzato; `useMultiBackend` è un alias; sono esportate anche le varianti sicure nullable `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` e i contesti grezzi `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Stati di connessione di tutti i backend |

(`@omnitron-dev/netron-react/hooks` esporta inoltre gli alias degli hook sul
contesto predefinito `useQueryDefault`, `useQueriesDefault`,
`useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` e
`useServiceDefault`.)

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

Usa `RequireAllBackends` o `RequireAnyBackend` per verificare ogni backend nel
provider. Per un sottoinsieme specificato per nome, passa `backends` e
`requireAll` a `MultiBackendConnectionAware`. Quando fornisci un fallback per
lo stato disconnesso, i suoi figli vengono renderizzati non appena la
condizione selezionata è soddisfatta.

## Autenticazione per singolo backend {#per-backend-auth}

La proprietà `auth` di un backend accetta un'`AuthenticationClient` già
costruita oppure delle `AuthOptions` affinché il client ne costruisca una:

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

Condividi un'`AuthenticationClient` tra più backend solo quando accettano le
stesse credenziali. Assegna client separati a identità separate. L'esempio
mantiene il token in memoria. Usa un adapter `LocalTokenStorage` esplicito
quando l'applicazione richiede la persistenza nel browser.

## Controlli di integrità {#health-checks}

`BackendPool` — il livello sottostante al client — può eseguire il polling dei
propri backend: `enableHealthChecks` (disattivato per impostazione
predefinita) e `healthCheckInterval` (30s). Ciò che offre è **osservabilità,
non commutazione**.

Nulla all'interno della libreria legge il flag risultante:
`invoke(backend, service, method)` riceve il nome del backend dal chiamante,
quindi non c'è alcuna decisione di routing che l'esito del controllo possa
modificare. Gli unici consumatori sono i metodi pubblici
`getHealthyBackends()` / `getUnhealthyBackends()`, utili per un indicatore di
stato e come punto di partenza per implementare autonomamente il failover.

Non esistono quindi una mappa `failover`, una policy `onUnhealthy` né una coda
di richieste. Una chiamata verso un backend non raggiungibile fallisce come
qualsiasi altra chiamata.

### Svuotamento di un backend specifico {#draining-a-named-backend}

Per mettere in pausa le nuove RPC verso un backend specifico durante una
manutenzione o una dismissione consentendo alle chiamate in corso di
completarsi, avvialo con `draining: true` oppure chiama
`client.setBackendDraining('core', true)` e controlla
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Le nuove chiamate (incluse quelle effettuate tramite proxy di servizio
  ottenuti in precedenza) vengono rifiutate immediatamente con `TitanError`
  (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), i tentativi
  di retry HTTP per autenticazione/rete si arrestano e il backend viene escluso
  da `getHealthyBackends()` e `ServiceRouter.isBackendAvailable()`.
- I servizi con nome specifico non vengono **mai** reindirizzati verso un
  altro backend.
- `removeBackend` e `updateBackend` ritirano immediatamente la voce precedente
  nel pool prima di attendere `destroy()`, in modo che eventuali proxy ancora
  trattenuti non possano riaprirsi su un backend sostitutivo con lo stesso nome
  (`updateBackend` preserva `draining` a meno che non venga fornito
  `config.draining`).

### Sottoscrizioni WebSocket con `MultiBackendProvider` {#multi-backend-subscriptions}

Quando usi [`useSubscription`](./react.md#usesubscription--live-data)
all'interno di `MultiBackendProvider`, passa `backend: '<ws-backend-name>'`
puntando a un backend con WebSocket abilitato (obbligatorio con
`MultiBackendProvider`, vietato con `NetronProvider` a backend singolo). Se
quel backend si inizializza in modo lazy, la sottoscrizione si collega
automaticamente alla sua prima `connect`.

:::note{title="La stessa opzione ha un significato diverso sul server"}
Il multi-backend di `@omnitron-dev/titan` effettua effettivamente il routing
sullo stato di integrità: salta i backend contrassegnati come non integri e
dispone di un circuit breaker. Stesso nome di opzione, due pacchetti nello
stesso monorepo, e quello lato browser è quello in cui non prende alcuna
decisione.
:::

## Cache condivisa {#shared-cache}

Il query engine del provider gestisce un'unica `QueryCache` condivisa tra tutti
i backend, delimitata da `cacheOptions` (`MultiBackendQueryEngineConfig`, che
estende `QueryLimits` con `maxConcurrent` predefinito a `16` e `maxQueued`
predefinito a `256`). Le chiavi di cache distinguono le voci: codifica il
backend nella chiave (es. `['auth', 'users', 'getUser', 'u_42']`) quando lo
stesso nome di servizio è presente su più backend.

`MultiBackendProvider` si sottoscrive a `client.onQueryScopeChange`
(osservando le istanze di `AuthenticationClient` configurate e le modifiche
alla configurazione dei backend) e accetta anche una prop esplicita
`cacheScope?: string | number` per i confini a livello applicativo (come un
tenant, un'organizzazione o una revisione dei permessi — non passare mai token).
Quando cambia l'ambito di autenticazione oppure `cacheScope`, il provider
costruisce un nuovo `MultiBackendQueryEngine` senza disconnettere o riaprire
le connessioni di trasporto (`pendingConnections` e la titolarità del trasporto
restano strettamente legati a `client`).

Invalidazione cross-backend — il client collegato invalida sulla cache
condivisa:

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

Per JavaScript vanilla / web worker / SSR:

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

Per raggiungere un backend per nome anziché tramite routing,
`client.backend('media')` restituisce il relativo `BackendClient`. L'import di
`createMultiBackendClient` / `MultiBackendClient` da
`@omnitron-dev/netron-browser/client/multi-backend` (oppure `BackendClient` da
`@omnitron-dev/netron-browser/client/backend`) differisce il caricamento del
trasporto in modo che venga importato dinamicamente solo il modulo client HTTP
o WebSocket configurato alla prima chiamata `connect()` / `invoke()`,
condividendo le inizializzazioni concorrenti e annullando gli import in sospeso
(`DOMException('Backend disconnected', 'AbortError')`) se `disconnect()` o
`destroy()` viene eseguito prima. L'identità del costruttore è preservata tra
root, `/client`, `/client/backend` e `/client/multi-backend`. `BackendPool` —
il livello sottostante — è esclusivamente il registro: `get(name)`,
`connect(name)`, `connectAll()`, senza alcun routing proprio.

`MultiBackendProvider` riceve questo stesso client: il routing risiede nel
client, mentre il provider aggiunge il collante per le sottoscrizioni React.
Questa separazione è il motivo per cui il client mostrato sopra funziona senza
modifiche in un worker o in un passaggio SSR.

## Pattern di routing {#routing-patterns}

Non è un glob. Un pattern stringa effettua il matching per **prefisso** (o in
modo esatto); per qualsiasi cosa più espressiva si usa una `RegExp`. I pattern
vengono valutati nell'ordine dell'array e vince la prima corrispondenza — la
lunghezza non ha alcun peso.

| Pattern | Corrisponde a | Non corrisponde a |
| ------- | ------------- | ----------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | esattamente quel nome e qualsiasi stringa che inizi con esso | — |

`'users.*'`, `'*.public'` e `'**'` qui sono stringhe ordinarie: `*` non ha
alcun significato speciale, quindi `'users.*'` corrisponde solo a un servizio
chiamato letteralmente `users.*…`. Per indicare "tutto il resto", imposta
`defaultBackend`: è il fallback e si applica ogniqualvolta nessuna mappatura
esplicita e nessun pattern hanno prodotto corrispondenza.

Ordine di risoluzione: `routing.services` (esatto, vince direttamente) →
`routing.patterns` (in ordine) → `defaultBackend`.

Non esiste una forma basata su funzioni: `routing` accetta `services` e
`patterns`, e un pattern `RegExp` è la via d'uscita per tutto ciò che un
prefisso non riesce a esprimere.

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
`QueryLimits` e agli hook di Netron) come unica superficie di importazione
accanto ai componenti UI e alle auth guard di Prism:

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

È una riesportazione pass-through con comportamento identico a
`MultiBackendProvider` di `@omnitron-dev/netron-react` — monta `<PrismProvider>`
separatamente per la gestione dei temi e delle impostazioni di Prism.

## Buone pratiche {#best-practices}

- **Un unico `MultiBackendProvider` per applicazione**, montato alla radice.
- **La configurazione di routing è il contratto.** I componenti non dovrebbero
  sapere quale backend stanno contattando.
- **Allinea i confini dei backend alle responsabilità logiche.** Non suddividere
  arbitrariamente; separa quando scalabilità, titolarità o ciclo di vita
  differiscono realmente.
- **`AuthenticationClient` condiviso** tra i backend nelle architetture
  fan-out.
- **`RequireBackendConnection`** per le rotte che richiedono un backend
  specifico attivo: una UX fail-fast è preferibile a uno stato di caricamento
  ambiguo.
- **Gestisci l'indisponibilità di un backend dove puoi intervenire.** Il client
  non reindirizza via da un backend non integro, quindi un componente che deve
  sopravvivere alla sua caduta necessita di un proprio fallback.

## Anti-pattern {#anti-patterns}

- **`MultiBackendProvider` per singola rotta.** Fa perdere la condivisione
  delle connessioni e della cache; riconnette a ogni cambio di rotta.
- **Un `AuthenticationClient` per ogni backend** in un'architettura fan-out.
  Comporta istanze multiple, token disallineati e mancata propagazione del
  sign-out.
- **Un pattern catch-all.** Non esiste alcuna sintassi glob per scriverne uno,
  e `defaultBackend` svolge già la funzione di fallback.
- **Hard-coding dei nomi dei backend nei componenti.** Usa `useService` (con
  routing) affinché i componenti restino indipendenti dal trasporto.

## Vedi anche {#see-also}

- [netron-react](./react.md) — equivalenti per backend singolo
- [Gestore dell'autenticazione](./auth.md) — autenticazione condivisa tra i backend
- [Gestione della cache](./caching.md) — cache condivisa tra i backend
- [Trasporti](./transports.md) — trasporto per singolo backend
