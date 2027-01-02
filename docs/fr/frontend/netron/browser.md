---
sidebar_position: 3
id: "fr/frontend/netron/browser"
slug: "/fr/docs/frontend/netron/browser"
title: "Client navigateur netron-browser"
description: "Client RPC Netron optimisé pour le navigateur — HTTP / WebSocket / multi-backend."
locale: "fr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# Client navigateur netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` est le **client RPC pour navigateur
indépendant de tout framework** destiné aux services Titan. Il propose un double
transport (HTTP + WebSocket), des proxys de services sûrs du point de vue des
types, un pipeline de middlewares (authentification / journalisation /
chronométrage / transformation d'erreurs / CSRF), une interface HTTP fluide
optionnelle pour la mise en cache / les nouvelles tentatives / le disjoncteur,
un `AuthenticationClient` avec synchronisation inter-onglets, ainsi qu'un pool
multi-backend lorsque vous communiquez avec plusieurs serveurs Netron.

> **Fonctionne avec n'importe quel frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, processus de rendu Electron — partout où
> vous pouvez importer un module ES avec `import`. Aucune dépendance à React.
> Pour les hooks, fournisseurs et l'intégration du cache spécifiques à React,
> consultez [netron-react](./react.md) — une couche **optionnelle** au-dessus
> de ce paquet.
>
> Le **côté serveur** réside dans Titan sous `@omnitron-dev/titan/netron` (avec
> l'ensemble des quatre transports). Associez ce client à ce serveur.

Vérifié par rapport à `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Architecture {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> La mise en cache, les stratégies avancées de nouvelle tentative et le
> disjoncteur ne font **pas** partie du pipeline d'invocation — ils résident
> dans l'[interface HTTP fluide](#fluent-http-interface--caching-retry-circuit-breaking)
> optionnelle, accessible via `peer.queryFluentInterface(...)`.

## Démarrage rapide {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## Options du client {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## Transports {#transports}

`createClient` sélectionne HTTP par défaut. Choisissez `'websocket'` pour un
écouteur Netron binaire. Dans les deux cas, fournissez une URL de base absolue.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Le client HTTP direct ne réessaie une défaillance réseau que lorsque le client
active les nouvelles tentatives et que l'appel déclare `idempotent: true`.
L'annulation et l'expiration de l'échéance mettent fin à l'invocation. Lorsque le
serveur répond avec un code HTTP `429` ou `503`, `HttpClient` accepte les
refus de passerelle non corrélés (`{ success: false, error: { code, message, details? } }`
sans `id`/`data`/`result`), analyse les en-têtes `Retry-After` numériques ou au
format date UTC RFC, et attache `retryAfterMs?: number` à l'erreur
`HttpRefusalError` levée (non défini lorsque `Retry-After` est absent ou mal
formé) ; les enveloppes RPC mixtes (par exemple le format plat Titan
`error: true` combiné à `id`, `success`, `data` ou `result`) sont rejetées avec
`InvalidResponseError`. `HttpClient` et `WebSocketClient` capturent tous deux la
révision de session courante de `AuthenticationClient` avant `PRE_REQUEST` et
interrompent l'appel avec `DOMException('Session changed', 'AbortError')` si la
session change avant la transmission. Une reconnexion WebSocket ouvre une
nouvelle connexion ; les appels encore en attente sur la socket fermée sont
rejetés.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consultez [Transports](./transports.md) pour le format filaire, le handshake,
les événements de reconnexion et les politiques de nouvelle tentative. Pour la
mise en cache et la déduplication par lecture, consultez l'[interface HTTP
fluide](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxys de services — RPC typé {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

Le proxy est un `Proxy` qui résout tout accès à une propriété en un appel RPC
`invoke(...)` renvoyant une `Promise` vers le service nommé (il ne renvoie pas
d'`AsyncIterable` — pour les abonnements poussés par le serveur sur WebSocket,
utilisez `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`, `WebSocketPeer` ou
`useSubscription` de `@omnitron-dev/netron-react`). Aucune génération de code
n'est nécessaire — votre fichier `.d.ts` partagé suffit.

Pour éviter de répéter les noms de services sous forme de chaînes et les types
génériques entre le serveur et le client, passez directement un
`ServiceDescriptor.of<T>(name, version?)` partagé depuis
`@omnitron-dev/netron-protocol` à `client.service(desc)` ou
`client.invoke(desc, method, args)` :

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### Descripteur de service {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Utile pour concevoir des interfaces utilisateur génériques qui inspectent un
service à l'exécution.

## Pipeline de middlewares {#middleware-pipeline}

Les middlewares s'exécutent autour de chaque invocation, en trois étapes :

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Chaque middleware possède une propriété `priority` — la valeur la plus faible
s'exécute en premier au sein de son étape.

### Middlewares intégrés {#built-in-middleware}

Tous les middlewares intégrés sont des **fonctions fabriques** (`create*`) :

| Middleware | Étape | Rôle |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Attache `Authorization: Bearer ...` depuis un fournisseur de jeton |
| `createLoggingMiddleware` | pre + post + error | Journalisation structurée des requêtes et réponses |
| `createTimingMiddleware` | pre + post | Métriques de durée par appel |
| `createErrorTransformMiddleware` | error | Normalise les erreurs de transport sous une forme cohérente |
| `createCsrfMiddleware` | pre | Attache l'en-tête de double soumission CSRF (mode cookie) |

> Il n'existe **aucun** middleware de nouvelle tentative, de cache ou de
> disjoncteur. La nouvelle tentative est une option de `HttpClient` ; la mise en
> cache et le disjoncteur résident dans l'[interface HTTP
> fluide](#fluent-http-interface--caching-retry-circuit-breaking). Voir
> [Middlewares → Ce qui n'est pas un middleware](./middleware.md#not-middleware).

> `createClient(...)` renvoie `NetronClient`, qui n'expose **pas** `.use()`.
> Enregistrez vos middlewares directement sur `HttpClient` ou `WebSocketClient`.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middlewares personnalisés {#custom-middleware}

Un middleware est une simple fonction `(ctx, next) => Promise<void>` ;
enregistrez-la avec `http.use(fn, config?, stage?)` (ou `ws.use(...)`) :

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Consultez [Middlewares](./middleware.md) pour la structure complète du contexte,
les étapes et les règles d'enregistrement.

## Interface HTTP fluide — mise en cache, nouvelle tentative, disjoncteur {#fluent-http-interface--caching-retry-circuit-breaking}

Pour les appels sur transport HTTP, vous pouvez opter pour une **interface
fluide** qui ajoute la mise en cache par appel, les nouvelles tentatives, la
déduplication, le délai d'expiration et bien plus encore — sans toucher au
pipeline de middlewares. Elle est accessible via `queryFluentInterface<T>(...)`
du pair HTTP (transport HTTP uniquement ; indisponible sur WebSocket) :

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

Chaque méthode chaînable (`.cache()`, `.retry()`, `.timeout()`, `.priority()`,
`.dedupe()`, `.transform()`, `.fallback()`, …) renvoie un `ConfigurableProxy` ;
appelez directement la méthode de service sur le proxy renvoyé pour exécuter
l'appel (n'ajoutez **pas** `.api` après le chaînage — `.api` n'existe que sur
`FluentInterface` pour les appels non configurés ; en TypeScript strict,
affinez le type du proxy configuré ou utilisez `QueryBuilder`). La configuration
s'applique uniquement à cet appel.

> Les primitives fluides (`FluentInterface`, `HttpCacheManager`, `RetryManager`,
> `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) sont
> réexportées depuis la racine du paquet et partagées avec
> `@omnitron-dev/netron-http-core`.

### Mise en cache {#caching}

La mise en cache est assurée par le `HttpCacheManager` de l'interface fluide,
et non par un middleware. Configurez-la par appel avec `.cache(...)` :

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Un `HttpCacheManager` partagé peut être attaché au pair afin que chaque
interface fluide qu'il crée utilise le même cache et les mêmes statistiques — et
pour que vous puissiez invalider par **étiquette** (la forme tableau de
`invalidate()` correspond aux étiquettes, et non aux clés) :

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Note :** `NetronClientOptions.http` (`createClient`) ne propose aucune
> option de mise en cache intégrée (`{ redirect?, retry?, maxRetries? }`
> uniquement) ; seul `HttpBackendOptions` en mode multi-backend conserve les
> champs historiques inertes `caching`/`cacheTTL`/`batching`. Utilisez
> l'interface fluide (`HttpCacheManager`) ou le cache de requêtes de
> `netron-react` (voir [Mise en cache](./caching.md)) pour mettre en cache les
> réponses.

`LRUCache` (issu de `@omnitron-dev/netron-browser/utils`) est un utilitaire de
cache borné à usage général — ce n'est pas un middleware de cache de requêtes.

### Nouvelle tentative et disjoncteur {#retry--circuit-breaking}

La méthode fluide `.retry(...)` accepte un `RetryOptions` (par défaut,
`shouldRetry` exige `idempotent: true` pour les codes HTTP `429` ainsi que
`408`, `5xx`, les réinitialisations et les dépassements de délai ; seules les
défaillances antérieures à la connexion telles que `ECONNREFUSED`/`ENOTFOUND`
sont réessayées sans `idempotent: true`, et `TitanError.responseStatus` prime
sur les codes décodés). `RetryManager` respecte les fenêtres serveur
`retryAfterMs` / `details.retryAfter` (échouant immédiatement si l'attente
requise dépasse `maxDelay` ou `2_147_483_647` ms), utilise une fenêtre
temporelle glissante avec une seule sonde en état semi-ouvert pour le
disjoncteur, et isole les exceptions des observateurs afin que les erreurs d'un
écouteur ne rejouent jamais un appel déjà validé :

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .findById('u_42');
```

Le disjoncteur se configure sur un `RetryManager` via `CircuitBreakerOptions`
et s'attache au pair :

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

Lorsque le disjoncteur est ouvert, les appels échouent rapidement avec une
`TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, message
`"Circuit breaker is open"`) jusqu'à ce que le délai de refroidissement soit
écoulé ; après ce délai, le disjoncteur passe à l'état `half-open` et se
referme après `successThreshold` sondes réussies consécutives (`3` par défaut).
Il n'existe pas de classe `CircuitOpenError` — vérifiez
`e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Authentification {#authentication}

La véritable classe est **`AuthenticationClient`** (depuis
`@omnitron-dev/netron-browser`) — il n'existe pas de `AuthManager`.
Instanciez-la, attachez-la au client de transport, puis pilotez-la avec
`setAuth()` / `clearAuth()` / `logout()` :

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

Fonctionnalités d'`AuthenticationClient` :

- **Stockage des jetons** — `LocalTokenStorage` / `SessionTokenStorage` /
  `MemoryTokenStorage` (par défaut) / `NoopTokenStorage` (mode cookie).
- **Rafraîchissement automatique et isolation de session** — planifie un
  rafraîchissement avant l'expiration via `refreshConfig` ; `refreshToken()`
  regroupe les appels par jeton de rafraîchissement et annule les
  rafraîchissements obsolètes lorsque la session change
  (`getSessionRevision()`).
- **Surveillance de portée** — `watchAuthScope(auth, onChange)` notifie les
  propriétaires de cache lorsque l'identité effective ou les droits changent,
  tout en ignorant les rafraîchissements de routine à portée identique.
- **Synchronisation inter-onglets** — une connexion ou une déconnexion dans un
  onglet se propage à tous les onglets ouverts (via l'événement `storage`).
- **Expiration par inactivité** — déclenche automatiquement `clearAuth()` après
  N ms sans activité (`inactivityConfig`).
- **Événements** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Lisez le jeton courant avec `auth.getToken()` (synchrone, `string | undefined`)
et vérifiez l'état avec `auth.isAuthenticated()`. Pour la référence complète —
moteurs de stockage, transports de jetons, mode cookie — consultez
[Authentification](./auth.md).

## Client multi-backend {#multi-backend-client}

Lorsque l'application communique avec plusieurs serveurs Netron — par exemple,
un pour l'identité, un pour les médias et un pour l'analytique — encapsulez
chacun dans un `BackendClient` et regroupez-les dans un pool :

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

Un motif sous forme de chaîne correspond par préfixe, et non comme un glob ; une
expression régulière `RegExp` couvre tout besoin plus avancé. Un appel ne
correspondant à aucune règle est dirigé vers `defaultBackend` plutôt que de
lever une erreur. `MultiBackendClient` et `BackendPool` exposent également
`getQueryScopeRevision()` et `onQueryScopeChange(listener)` — ils surveillent
automatiquement les instances `AuthenticationClient` configurées via
`watchAuthScope` et incrémentent la révision lorsque des backends sont mis à
jour ou supprimés. Pour suspendre les nouveaux appels vers un backend nommé tout
en laissant les appels en cours se terminer (sans jamais rediriger vers un autre
backend), définissez `draining: true` dans sa configuration ou appelez
`client.setBackendDraining(name, true)` et consultez
`client.getBackendStatus(name)` (`BackendAdmission` : `{ draining, inFlight }`) :
les nouveaux appels (y compris via les proxys de services conservés) échouent
immédiatement avec `503` `SERVICE_UNAVAILABLE` (`details: { draining: true }`) et
arrêtent les nouvelles tentatives HTTP d'authentification ou réseau.

### Contrôles de santé {#health-checks}

`enableHealthChecks` (désactivé par défaut) et `healthCheckInterval` (30s)
demandent au pool d'interroger périodiquement ses backends. Rien ne redirige
hors d'un backend défaillant — il n'y a ni table de basculement ni politique
`onUnhealthy` ; un appel vers un backend hors service échoue comme n'importe quel
autre appel.

→ [Multi-backend](./multi-backend.md) pour le routage, l'authentification par
backend et le fournisseur React.

## Erreurs {#errors}

La forme des erreurs dépend de la couche de transport que vous utilisez :

- **Par défaut, `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` et le `MultiBackendClient` HTTP) lève une simple `Error` typée selon l'interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, exportée uniquement en tant que type — pas une classe d'exécution) pour les rejets du serveur, ainsi qu'une simple `Error` avec `code: 'TIMEOUT'` ou `code: 'NETWORK_ERROR'` pour les délais d'attente dépassés côté client et les pannes réseau. En HTTP RPC, `code` correspond soit à un statut HTTP sous forme de chaîne (`'404'`, `'401'`), soit à un code métier `details.errorCode`.
- **Le client binaire `WebSocketClient`** ainsi que les API fluides de plus bas niveau **`HttpRemotePeer` / `HttpConnection`** reconstruisent des instances `TitanError` (avec un `ErrorCode` numérique) et lèvent `NetworkError` / `TimeoutError`.

Utilisez `errorStatus(e)` depuis `@omnitron-dev/netron-browser/middleware` (ou vérifiez `(e as HttpRefusalError).status` en parallèle de `e instanceof TitanError`) afin que votre code fonctionne aussi bien avec le transport HTTP qu'avec WebSocket :

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Consultez [Gestion des erreurs](./errors.md) et [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx)
pour la référence complète des codes.

## Sous-chemins {#subpaths}

| Sous-chemin | Contenu |
| ----------- | ------- |
| `@omnitron-dev/netron-browser` | Tout le contenu, y compris `AuthenticationClient`, les utilitaires de stockage de jetons et de transport, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` pour la gestion du cycle de vie et de la reconnexion des WebSockets en pool), `LeaderStatus` et `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` seul |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` seul |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` seul (charge dynamiquement uniquement le transport configuré lors du premier appel à `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (charge uniquement les transports nécessaires à la demande) |
| `@omnitron-dev/netron-browser/middleware` | Tous les middlewares intégrés |
| `@omnitron-dev/netron-browser/packet` | Utilitaires de format filaire (rarement utilisés directement) |
| `@omnitron-dev/netron-browser/errors` | Miroir de la hiérarchie `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Analyse d'URL, normalisation d'en-têtes, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tous les types publics (y compris `BackendAdmission`) |

Il n'existe aucun sous-chemin `/core`, `/core-tasks`, `/transport` ni `/routing` — ces
lignes décrivaient une organisation que le paquet ne possède pas, et toute importation
suivant l'un de ces chemins échoue lors de la résolution. Ce qu'ils désignaient se
trouve à la racine ou sous `/client`. `AuthenticationClient` se trouve également à la
racine, et non sous un sous-chemin `/auth`.

## Caractéristiques de performance {#performance-characteristics}

| Opération | Coût |
| --------- | ---- |
| HTTP RPC sur LAN | 0,5–2 ms |
| WebSocket RPC après connexion | 0,1–0,5 ms |
| Reconnexion WS à froid | 100 ms – 1 s (selon le backoff) |
| Appel mis en cache (succès LRU) | ~0,01 ms (aucun réseau) |
| Surcoût des middlewares par appel | ~0,05 ms par middleware enregistré |
| Accès par proxy | ~0,01 ms par lecture de propriété |

Bundle : ~20–30 ko compressés avec gzip pour l'import racine. Les imports
par sous-chemin permettent de n'embarquer que le transport utilisé (HTTP uniquement : ~12 ko).

## Exemples {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` illustre la
consommation binaire de `ReadableStream` sur WebSocket ; consultez [Transports](./transports.md),
[Authentification](./auth.md), [Multi-backend](./multi-backend.md) et
[Middlewares](./middleware.md) pour des recettes HTTP, d'authentification et de routage.

## Bonnes pratiques {#best-practices}

- **Utilisez des proxys de service plutôt que `invoke` brut.** Les types se propagent
  de bout en bout ; les refactorisations restent sûres.
- **Un client par backend.** Ne le recréez pas à chaque rendu :
  considérez le client comme un singleton à longue durée de vie.
- **Branchez `AuthenticationClient` une seule fois.** La synchronisation inter-onglets
  nécessite une instance unique pour partager l'état via l'événement `storage`.
- **Mettez en cache les lectures idempotentes, pas les écritures.** Les mutations doivent
  invalider par étiquette (`tag`), et non mettre en cache.
- **Coupe-circuit avant nouvelle tentative.** Un `RetryManager` configuré
  avec `circuitBreaker` vérifie le coupe-circuit avant chaque tentative :
  un coupe-circuit déclenché empêche ainsi la boucle de réessai de surcharger
  un backend hors service.
- **Définissez `timeout` explicitement.** `HttpClient` fixe `timeout`
  à `30_000` ms par défaut et rejette avec une simple `Error`
  (`code: 'TIMEOUT'`) ou `HttpRefusalError` lors des refus de transport
  (`WebSocketClient` et `HttpRemotePeer` reconstruisent
  `TitanError` / `TimeoutError`) ; ajustez les délais par point de terminaison
  pour garantir une expérience client prévisible.
- **Bornez les reconnexions.** `maxReconnectAttempts` empêche les onglets
  de tenter de se reconnecter indéfiniment après une panne permanente.

## Anti-patrons {#anti-patterns}

- **Stocker les jetons dans les cookies et `localStorage`.** Choisissez l'un des deux.
  Les contextes intersites fonctionnent mieux avec des cookies HttpOnly ; les applications
  sur le même site fonctionnent mieux avec `localStorage` + `AuthenticationClient`.
- **Créer un nouveau client à chaque appel.** Cela annule l'effet du cache,
  casse la reconnexion WS et gaspille des connexions.
- **Intercepter `Error` de manière générique.** Perdre les codes typés ou les statuts HTTP
  masque les erreurs exploitables ; vérifiez `instanceof TitanError`
  (ainsi que `errorStatus(e)` / `HttpRefusalError` lorsque vous appelez
  `HttpClient` directement).
- **Cumuler l'option `retry` de `HttpClient` avec la méthode fluide
  `.retry(...)`.** Les doubles tentatives amplifient la charge en cas de panne ;
  choisissez une seule couche.
- **`maxReconnectAttempts: Infinity`.** Un serveur réellement hors service
  recevra indéfiniment des tentatives de connexion de chaque onglet.

## Voir aussi {#see-also}

- [netron-react](./react.md) — Hooks React construits sur ce client
- [Titan / Netron](../../titan/netron.md) — Côté serveur
- [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx) — Erreurs typées
- [Prism](../prism/index.md) — Composants d'interface utilisateur associés à ce client
