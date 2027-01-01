---
sidebar_position: 3
id: "fr/frontend/netron/browser"
slug: "/fr/docs/frontend/netron/browser"
title: "netron-browser — Client navigateur"
description: "Client RPC Netron optimisé pour le navigateur — HTTP / WebSocket / multi-backend."
locale: "fr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` est le **client RPC pour navigateur,
indépendant de tout framework**, destiné aux services Titan. Il propose
un double transport (HTTP + WebSocket), des proxys de services sûrs du
point de vue des types, un pipeline de middlewares (authentification /
journalisation / mesure du temps / transformation d'erreurs / CSRF), une
interface HTTP fluide optionnelle pour la mise en cache, les nouvelles
tentatives et le disjoncteur, un `AuthenticationClient` avec
synchronisation inter-onglets, ainsi qu'un pool multi-backend lorsque
vous communiquez avec plusieurs serveurs Netron.

> **Fonctionne avec n'importe quel frontend.** Vanilla JS, Vue, Svelte,
> Solid, Angular, Lit, React, Web Workers, renderers Electron — partout
> où vous pouvez utiliser `import` avec un module ES. Non lié à React.
> Pour les hooks, fournisseurs et l'intégration du cache spécifiques à
> React, consultez [netron-react](./react.md) — une couche **optionnelle**
> au-dessus de ce paquet.
>
> Le **côté serveur** se trouve dans Titan sous
> `@omnitron-dev/titan/netron` (avec les quatre transports). Associez
> ce client à ce serveur.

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

> La mise en cache, les politiques de nouvelle tentative avancées et le
> disjoncteur ne font **pas** partie du pipeline d'invocation — ils se
> trouvent dans l'[interface HTTP fluide](#fluent-http-interface--caching-retry-circuit-breaking)
> optionnelle accessible via `peer.queryFluentInterface(...)`.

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

`createClient` sélectionne HTTP par défaut. Choisissez `'websocket'` pour
un écouteur Netron binaire. Fournissez une URL de base absolue dans les
deux cas.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Le client HTTP direct ne réessaie une erreur réseau que lorsque le
client active les nouvelles tentatives et que l'appel déclare
`idempotent: true`. L'annulation et l'expiration du délai mettent fin à
l'invocation. Lorsque le serveur répond avec le code HTTP `429` ou
`503`, `HttpClient` accepte les refus de passerelle non corrélés
(`{ success: false, error: { code, message, details? } }` sans
`id`/`data`/`result`), analyse les en-têtes `Retry-After` numériques ou
au format de date RFC-UTC, et attache `retryAfterMs?: number` à
l'erreur `HttpRefusalError` levée (non défini lorsque `Retry-After` est
absent ou mal formé) ; les enveloppes RPC mixtes (par exemple le champ
plat Titan `error: true` combiné avec `id`, `success`, `data` ou
`result`) sont rejetées avec `InvalidResponseError`. `HttpClient` et
`WebSocketClient` capturent tous deux la révision de session courante de
`AuthenticationClient` avant `PRE_REQUEST` et interrompent l'appel avec
`DOMException('Session changed', 'AbortError')` si la session change
avant la transmission. Une reconnexion WebSocket ouvre une nouvelle
connexion ; les appels encore en attente sur la socket fermée sont
rejetés.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consultez [Transports](./transports.md) pour le format filaire, la
négociation de connexion, les événements de reconnexion et les politiques
de nouvelle tentative. Pour la mise en cache et la déduplication par
lecture, consultez l'[interface HTTP fluide](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxys de services — RPC typé {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

Le proxy est un `Proxy` qui résout tout accès à une propriété en un
appel RPC vers le service nommé. Aucune génération de code n'est requise
— votre `.d.ts` partagé suffit.

Pour éviter de répéter les noms de services sous forme de chaînes et les
génériques entre le serveur et le client, passez un
`ServiceDescriptor.of<T>(name, version?)` partagé depuis
`@omnitron-dev/netron-protocol` directement à `client.service(desc)` ou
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
// desc.methods, desc.subscriptions, desc.types, ...
```

Utile pour concevoir des interfaces utilisateur génériques qui inspectent
un service à l'exécution.

## Pipeline de middlewares {#middleware-pipeline}

Les middlewares s'exécutent autour de chaque invocation. Trois étapes :

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Chaque middleware dispose d'une `priority` — la valeur la plus basse
s'exécute en premier dans son étape.

### Middlewares intégrés {#built-in-middleware}

Tous les middlewares intégrés sont des **fonctions fabriques** (`create*`) :

| Middleware | Étape | Rôle |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Ajoute `Authorization: Bearer ...` depuis un fournisseur de jetons |
| `createLoggingMiddleware` | pre + post + error | Journalisation structurée des requêtes et réponses |
| `createTimingMiddleware` | pre + post | Métriques de durée par appel |
| `createErrorTransformMiddleware` | error | Normalise les erreurs de transport dans une structure cohérente |
| `createCsrfMiddleware` | pre | Ajoute l'en-tête CSRF double-submit (mode cookie) |

> Il n'existe **aucun** middleware de nouvelle tentative, de mise en
> cache ou de disjoncteur. La nouvelle tentative est une option de
> `HttpClient` ; la mise en cache et le disjoncteur se trouvent dans
> l'[interface HTTP fluide](#fluent-http-interface--caching-retry-circuit-breaking).
> Consultez [Middlewares → Ce qui n'est pas un middleware](./middleware.md#not-middleware).

> `createClient(...)` renvoie un `NetronClient`, qui n'expose **pas**
> `.use()`. Enregistrez les middlewares directement sur `HttpClient` ou
> `WebSocketClient`.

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
enregistrez-le avec `http.use(fn, config?, stage?)` (ou `ws.use(...)`) :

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

Consultez [Middlewares](./middleware.md) pour la structure complète du
contexte, les étapes et les règles d'enregistrement.

## Interface HTTP fluide — mise en cache, nouvelle tentative, disjoncteur {#fluent-http-interface--caching-retry-circuit-breaking}

Pour les appels sur transport HTTP, vous pouvez opter pour une
**interface fluide** qui ajoute la mise en cache par appel, les
nouvelles tentatives, la déduplication, le délai d'expiration et plus
encore — sans toucher au pipeline de middlewares. Elle est accessible via
`queryFluentInterface<T>(...)` du pair HTTP (transport HTTP uniquement ;
non disponible sur WebSocket) :

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

Chaque méthode chaînable (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) renvoie un
proxy configurable ; accédez à la méthode via `.api` (ou appelez-la
directement sur le proxy) pour l'exécuter. La configuration s'applique à
cet appel uniquement.

> Les primitives fluides (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) sont réexportées depuis la racine du
> paquet et partagées avec `@omnitron-dev/netron-http-core`.

### Mise en cache {#caching}

La mise en cache est assurée par `HttpCacheManager` de l'interface
fluide, et non par un middleware. Configurez-la par appel avec
`.cache(...)` :

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Un `HttpCacheManager` partagé peut être attaché au pair afin que chaque
interface fluide qu'il crée utilise le même cache et les mêmes
statistiques — et que vous puissiez invalider par **étiquette** (la
forme tableau de `invalidate()` correspond aux étiquettes, pas aux
clés) :

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Remarque :** Les options `http.caching` / `http.cacheTTL` de
> `createClient` sont actuellement inactives — le client `HttpClient` de
> base ne met pas en cache. Utilisez l'interface fluide (ou le cache de
> requêtes de netron-react — consultez [Mise en cache](./caching.md))
> pour la mise en cache des réponses.

`LRUCache` (de `@omnitron-dev/netron-browser/utils`) est un utilitaire de
cache borné à usage général — pas un middleware de cache de requêtes.

### Nouvelles tentatives et disjoncteur {#retry--circuit-breaking}

La méthode fluide `.retry(...)` accepte un `RetryOptions` (le
`shouldRetry` par défaut exige `idempotent: true` pour HTTP `429` ainsi
que `408`, `5xx`, les réinitialisations de connexion et les dépassements
de délai ; seuls les échecs antérieurs à la connexion comme
`ECONNREFUSED`/`ENOTFOUND` sont réessayés sans `idempotent: true`, et
`TitanError.responseStatus` prime sur les codes décodés).
`RetryManager` respecte les fenêtres `retryAfterMs` /
`details.retryAfter` du serveur (en échouant immédiatement si l'attente
requise dépasse `maxDelay` ou `2_147_483_647` ms), utilise une fenêtre
glissante d'horodatages avec une seule sonde en mode semi-ouvert pour le
disjoncteur, et isole les exceptions des observateurs afin que les
erreurs des écouteurs ne rejouent jamais un appel déjà validé :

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
  .api.findById('u_42');
```

Le disjoncteur est configuré sur un `RetryManager` via
`CircuitBreakerOptions` et attaché au pair :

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

Lorsque le disjoncteur est ouvert, les appels échouent immédiatement avec
une `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, message
`"Circuit breaker is open"`) jusqu'à ce que le délai de refroidissement
soit écoulé ; après ce délai, une sonde s'exécute et son succès referme
le disjoncteur. Il n'existe pas de classe `CircuitOpenError` — vérifiez
`e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Authentification {#authentication}

La véritable classe est **`AuthenticationClient`** (depuis
`@omnitron-dev/netron-browser`) — il n'existe pas d'`AuthManager`.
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

- **Stockage des jetons** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (par défaut) / `NoopTokenStorage` (mode
  cookie).
- **Actualisation automatique et isolation de session** — planifie une
  actualisation avant expiration via `refreshConfig` ; `refreshToken()`
  regroupe les appels par jeton d'actualisation et annule les
  actualisations obsolètes lorsque la session change
  (`getSessionRevision()`).
- **Surveillance de portée** — `watchAuthScope(auth, onChange)` notifie
  les propriétaires de cache lorsque l'identité effective ou les droits
  changent, tout en ignorant les actualisations de routine à portée
  identique.
- **Synchronisation inter-onglets** — la connexion ou déconnexion dans un
  onglet se propage à tous les onglets ouverts (via l'événement
  `storage`).
- **Délai d'inactivité** — appelle automatiquement `clearAuth()` après
  N ms sans activité (`inactivityConfig`).
- **Événements** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Lisez le jeton courant avec `auth.getToken()` (synchrone,
`string | undefined`) et vérifiez l'état avec
`auth.isAuthenticated()`. Pour la référence complète — backends de
stockage, transports de jetons, mode cookie — consultez
[Authentification](./auth.md).

## Client multi-backend {#multi-backend-client}

Lorsque l'application communique avec plusieurs serveurs Netron — par
exemple un pour l'identité, un pour les médias, un pour l'analytique —
enveloppez chacun dans un `BackendClient` et regroupez-les dans un pool :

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

Un motif sous forme de chaîne correspond par préfixe, et non comme un
glob ; une `RegExp` couvre tout besoin plus avancé. Un appel ne
correspondant à aucune règle est dirigé vers `defaultBackend` plutôt que
de lever une erreur. `MultiBackendClient` et `BackendPool` exposent
également `getQueryScopeRevision()` et `onQueryScopeChange(listener)` —
ils surveillent automatiquement les instances `AuthenticationClient`
configurées via `watchAuthScope` et incrémentent la révision lorsque des
backends sont mis à jour ou supprimés. Pour mettre en pause les nouveaux
appels vers un backend nommé tout en laissant les appels en cours se
terminer (sans jamais rediriger vers un autre backend), définissez
`draining: true` dans sa configuration ou appelez
`client.setBackendDraining(name, true)` et inspectez
`client.getBackendStatus(name)` (`BackendAdmission` :
`{ draining, inFlight }`) : les nouveaux appels (y compris via les
proxys de services conservés) sont immédiatement rejetés avec `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) et arrêtent les
nouvelles tentatives d'authentification/réseau HTTP.

### Vérifications de santé {#health-checks}

`enableHealthChecks` (désactivé par défaut) et `healthCheckInterval`
(30 s) amènent le pool à sonder ses backends. Rien ne redirige en
dehors d'un backend défaillant — il n'y a ni table de basculement ni
politique `onUnhealthy` ; un appel vers un backend hors service échoue
comme n'importe quel autre appel.

→ [Multi-backend](./multi-backend.md) pour le routage,
l'authentification par backend et le fournisseur React.

## Erreurs {#errors}

Les sous-classes `TitanError` côté serveur arrivent sous la même classe
côté client — le format filaire préserve le nom du constructeur et
`code` :

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Consultez [Titan / Catalogue d'erreurs](../../titan/modules/errors-catalog.mdx)
pour la référence complète des codes.

## Sous-chemins {#subpaths}

| Sous-chemin | Contenu |
| ----------- | ------- |
| `@omnitron-dev/netron-browser` | Tout, y compris `AuthenticationClient`, le stockage des jetons + les utilitaires de transport, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` pour la gestion du cycle de vie et des reconnexions WebSocket en pool) et `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` seul |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` seul |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` seul (charge dynamiquement uniquement le transport configuré au premier `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (charge uniquement les transports nécessaires à la demande) |
| `@omnitron-dev/netron-browser/middleware` | Tous les middlewares intégrés |
| `@omnitron-dev/netron-browser/packet` | Utilitaires de format filaire (rarement utilisés directement) |
| `@omnitron-dev/netron-browser/errors` | Miroir de la hiérarchie `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Analyse d'URL, normalisation d'en-têtes, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tous les types publics (y compris `BackendAdmission`, `LeaderStatus`) |

Il n'existe aucun sous-chemin `/core`, `/core-tasks`, `/transport` ou `/routing` — ces
lignes décrivaient une structure que le paquet ne possède pas, et tout import suivant
l'un d'eux échoue lors de la résolution. Ce qu'ils désignaient se trouve à la racine ou sous `/client`.
De même, `AuthenticationClient` se trouve à la racine, et non sous un sous-chemin `/auth`.

## Caractéristiques de performance {#performance-characteristics}

| Opération | Coût |
| --------- | ---- |
| RPC HTTP sur réseau local (LAN) | 0,5–2 ms |
| RPC WebSocket après connexion | 0,1–0,5 ms |
| Reconnexion WS à froid | 100 ms – 1 s (selon le backoff) |
| Appel en cache (succès LRU) | ~0,01 ms (sans réseau) |
| Surcoût des middlewares par appel | ~0,05 ms par middleware enregistré |
| Accès par proxy | ~0,01 ms par lecture de propriété |

Taille du bundle : ~20–30 ko compressé avec gzip pour l'import racine. Les imports par sous-chemin
permettent de n'embarquer que le transport utilisé (HTTP uniquement : ~12 ko).

## Exemples {#examples}

Le paquet fournit des exemples exécutables dans
`packages/netron-browser/examples/` couvrant :

- L'utilisation HTTP de base
- Les abonnements WebSocket
- Le flux d'authentification
- Le routage multi-backend
- Les middlewares personnalisés

## Bonnes pratiques {#best-practices}

- **Utilisez des proxies de service, pas `invoke` brut.** Les types circulent de bout en bout ;
  les refactorisations restent sûres.
- **Un client par backend.** Ne le recréez pas à chaque rendu —
  traitez le client comme un singleton de longue durée.
- **Connectez `AuthenticationClient` une seule fois.** La synchronisation inter-onglets nécessite une
  instance unique pour partager l'état via l'événement `storage`.
- **Mettez en cache les lectures idempotentes, pas les écritures.** Les mutations doivent
  invalider par étiquette (tag), et non mettre en cache.
- **Disjoncteur avant nouvelle tentative.** Un `RetryManager` configuré
  avec `circuitBreaker` vérifie l'état du disjoncteur avant chaque tentative,
  de sorte qu'un disjoncteur déclenché empêche la boucle de réessai de surcharger un
  backend hors service.
- **Définissez `timeout`** explicitement. Par défaut, `fetch` dans le navigateur n'a
  pratiquement aucun délai d'expiration ; remontez une erreur `TimeoutError` pour offrir une
  expérience client propre.
- **Reconnexions bornées.** `maxReconnectAttempts` empêche les onglets
  de tenter de se reconnecter indéfiniment après une panne permanente.

## Anti-patrons {#anti-patterns}

- **Stocker les jetons dans les cookies + localStorage.** Choisissez une seule option. Les contextes
  inter-sites fonctionnent mieux avec des cookies HttpOnly ; les applications
  sur le même site fonctionnent mieux avec localStorage + `AuthenticationClient`.
- **Créer un nouveau client par appel.** Annule le bénéfice du cache, casse la reconnexion WS
  et gaspille des connexions.
- **Intercepter `Error` de manière générique.** Vous perdez le `code` typé ;
  vérifiez toujours `instanceof TitanError`.
- **Cumuler l'option `retry` de `HttpClient` avec la méthode fluente
  `.retry(...)`.** Les doubles réessais amplifient la charge en cas d'échec ; choisissez une seule
  couche.
- **`maxReconnectAttempts: Infinity`.** Un serveur réellement hors service
  conservera indéfiniment des connexions ouvertes depuis chaque onglet.

## Voir aussi {#see-also}

- [netron-react](./react.md) — Hooks React construits sur ce client
- [Titan / Netron](../../titan/netron.md) — côté serveur
- [Titan / Catalogue d'erreurs](../../titan/modules/errors-catalog.mdx) — erreurs typées
- [Prism](../prism/index.md) — composants d'interface utilisateur associés à ce client
