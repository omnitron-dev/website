---
sidebar_position: 8
id: "it/frontend/netron/multi-backend"
slug: "/it/docs/frontend/netron/multi-backend"
title: "Architettura multi-backend"
description: "Un unico frontend, più server Netron — routing, hook e componenti."
locale: "it"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# Architettura multi-backend {#multi-backend}

Quando l'applicazione comunica con più backend Netron — uno scenario
tipico in un'architettura fan-out — si costruisce un client per tutti
e lo si passa a `MultiBackendProvider`.

Dalla struttura di questo client derivano due aspetti che conviene
conoscere prima di vedere gli esempi. I backend risiedono dietro **un
unico `baseUrl`, separati dal percorso** — un gateway con `/auth`,
`/media`, `/streams` al di sotto, non un client per ogni hostname.
Inoltre, il provider non costruisce il client: riceve quello che hai
già creato, ed è per questo che lo stesso client può essere usato anche
fuori da React (in un worker, in un pass SSR o in un test) senza una
seconda configurazione.

## Configurazione {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Un pattern stringa esegue il matching per **prefisso**, non come glob —
vedi [Pattern di routing](#routing-patterns). Una chiamata che non
corrisponde a nessun pattern viene indirizzata a `defaultBackend`; non
solleva un'eccezione.

## Backend predefinito {#default-backend}

`defaultBackend` è la destinazione di tutto ciò che non viene instradato
esplicitamente ed è di fatto indispensabile: senza di esso viene usato
il primo backend nella configurazione, facendo dipendere il fallback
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
`defaultBackend`. È utile quando la maggior parte dei servizi risiede su
un unico backend e solo alcuni sono stati estratti.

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

`useBackendService(backend, service)` indirizza esplicitamente un
backend specifico; il pattern matching del router viene ignorato.

## `useService` con routing {#routed-useservice}

Quando usi la forma con routing, il router risolve il backend a partire
dal nome del servizio:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

La forma basata sul router è quella consigliata: i componenti non devono
sapere su quale backend risieda un servizio, perché è la configurazione
di routing a fungere da contratto.

## Hook per singolo backend {#per-backend-hooks}

| Hook | Scopo |
| ---- | ----- |
| `useBackend(name)` | Ottiene il client tipizzato del backend per nome |
| `useBackendConnectionState(name)` | Stato della connessione per singolo backend |
| `useBackendService(backend, service)` | Servizio tipizzato da un backend specifico |
| `useBackendQuery(backend, query)` | Query verso un backend specifico |
| `useBackendMutation(backend, mutation)` | Mutation verso un backend specifico |
| `useAllBackendsConnected()` | Vero se e solo se tutti i backend sono connessi |
| `useAnyBackendConnected()` | Vero se e solo se almeno uno è connesso |
| `useMultiBackendContext()` | Valore completo del context (avanzato) |
| `useMultiBackendConnectionState()` | Stati di connessione di tutti i backend |

## Rendering basato sullo stato della connessione {#connection-aware-rendering}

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

Usa `RequireAllBackends` o `RequireAnyBackend` per verificare ogni backend presente nel provider. Per un sottoinsieme specifico, passa `backends` e `requireAll` a `MultiBackendConnectionAware`. I suoi componenti figli vengono renderizzati non appena la condizione selezionata è soddisfatta, quando fornisci un fallback per lo stato disconnesso.

## Autenticazione per singolo backend {#per-backend-auth}

La proprietà `auth` di un backend accetta un'istanza di
`AuthenticationClient` già creata oppure `AuthOptions` affinché il
client ne costruisca una:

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

Omettere `auth` è il modo in cui un backend opera senza autenticazione;
non esiste `auth: false`.

Condividi un `AuthenticationClient` tra più backend solo quando accettano le stesse credenziali. Assegna client separati a identità separate. L'esempio mantiene il token in memoria. Usa un adattatore `LocalTokenStorage` esplicito quando l'applicazione richiede la persistenza nel browser.

## Controlli di stato (health check) {#health-checks}

`BackendPool` — il livello sottostante al client — può eseguire il
polling dei suoi backend tramite `enableHealthChecks` (disattivato per
impostazione predefinita) e `healthCheckInterval` (30s). Ciò che si
ottiene è **osservabilità, non commutazione automatica**.

Nulla all'interno della libreria legge il flag risultante:
`invoke(backend, service, method)` riceve il nome del backend dal
chiamante, quindi non c'è alcuna decisione di routing che l'esito di
un controllo di stato possa modificare. Gli unici consumatori sono i
metodi pubblici `getHealthyBackends()` / `getUnhealthyBackends()`, utili
per un indicatore di stato e come punto di partenza per implementare in
autonomia un meccanismo di failover.

Non esistono quindi una mappa `failover`, una policy `onUnhealthy` né
una coda di richieste. Una chiamata verso un backend non raggiungibile
fallisce come qualsiasi altra chiamata.

:::note{title="La stessa opzione ha un significato diverso sul server"}
Il supporto multi-backend di `@omnitron-dev/titan` effettua
effettivamente il routing in base allo stato di salute: salta i backend
contrassegnati come non sani e dispone di un circuit breaker. Stesso
nome dell'opzione, due pacchetti nello stesso monorepo, ma nella
versione browser non prende alcuna decisione.
:::

## Cache condivisa {#shared-cache}

Il query engine del provider gestisce un'unica QueryCache condivisa tra
tutti i backend. Le chiavi di cache distinguono le voci: includi il
backend nella chiave (ad esempio `['auth', 'users', 'getUser', 'u_42']`)
quando lo stesso nome di servizio esiste su più backend.

Invalidazione cross-backend — il client collegato invalida attraverso la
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
`client.backend('media')` restituisce il relativo `BackendClient`.
`BackendPool` — il livello sottostante — funge esclusivamente da
registro: `get(name)`, `connect(name)`, `connectAll()`, senza alcun
routing proprio.

`MultiBackendProvider` riceve questo stesso client: il routing risiede
nel client, mentre il provider aggiunge la logica di sottoscrizione per
React. Questa separazione è il motivo per cui il client mostrato sopra
funziona senza modifiche in un worker o in un pass SSR.

## Pattern di routing {#routing-patterns}

Non sono glob. Un pattern stringa esegue il matching per **prefisso** (o
in modo esatto); per qualsiasi espressione più articolata si usa una
`RegExp`. I pattern vengono provati nell'ordine dell'array e vince la
prima corrispondenza — la lunghezza non ha alcun ruolo.

| Pattern | Corrisponde a | Non corrisponde a |
| ------- | ------------- | ----------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | esattamente quel nome e qualsiasi nome che inizi con esso | — |

Qui `'users.*'`, `'*.public'` e `'**'` sono semplici stringhe: `*` non ha
alcun significato speciale, quindi `'users.*'` corrisponde soltanto a un
servizio chiamato letteralmente `users.*…`. Per "tutto il resto",
imposta `defaultBackend`: quello è il fallback e viene applicato ogni
volta che nessuna mappatura esplicita e nessun pattern hanno prodotto
corrispondenza.

Ordine di risoluzione: `routing.services` (corrispondenza esatta, vince
sempre) → `routing.patterns` (in ordine) → `defaultBackend`.

Non è prevista una forma basata su funzione: `routing` accetta
`services` e `patterns`, e un pattern `RegExp` è la via d'uscita per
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

Prism riesporta `MultiBackendProvider` con impostazioni predefinite
aggiuntive (temi, hook dello store delle impostazioni, host per gli
snackbar):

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

Preferisci la versione di Prism nelle applicazioni che già utilizzano
Prism, poiché si integra con il contesto di Prism.

## Buone pratiche {#best-practices}

- **Un solo `MultiBackendProvider` per applicazione**, montato alla radice.
- **La configurazione di routing è il contratto.** I componenti non
  dovrebbero sapere quale backend stanno contattando.
- **Allinea i confini dei backend alle responsabilità logiche.** Non
  suddividere in modo arbitrario; separa solo quando scalabilità,
  ownership o ciclo di vita differiscono realmente.
- **`AuthenticationClient` condiviso** tra i backend nelle architetture
  fan-out.
- **`RequireBackendConnection`** per le route che richiedono la
  disponibilità di uno specifico backend: una UX fail-fast è preferibile
  a uno stato di caricamento ambiguo.
- **Gestisci l'indisponibilità di un backend dove puoi intervenire.** Il
  client non reindirizza altrove rispetto a un backend non sano, quindi
  un componente che deve continuare a funzionare quando uno di essi cade
  necessita di un proprio fallback.

## Anti-pattern {#anti-patterns}

- **`MultiBackendProvider` per singola route.** Fa perdere la
  condivisione delle connessioni e della cache e riesegue la connessione
  a ogni cambio di route.
- **`AuthenticationClient` per singolo backend** in un'architettura
  fan-out. Genera istanze multiple, token disallineati e un sign-out
  che non si propaga.
- **Un pattern catch-all.** Non esiste alcuna sintassi glob per
  scriverlo e `defaultBackend` svolge già il ruolo di fallback.
- **Codificare i nomi dei backend nei componenti.** Usa `useService`
  (con routing) affinché i componenti restino indipendenti dal trasporto.

## Vedi anche {#see-also}

- [netron-react](./react.md) — equivalenti per singolo backend
- [Gestione dell'autenticazione](./auth.md) — autenticazione condivisa tra backend
- [Gestione della cache](./caching.md) — cache condivisa tra backend
- [Trasporti](./transports.md) — trasporto per singolo backend
