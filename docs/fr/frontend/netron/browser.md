---
sidebar_position: 3
id: "fr/frontend/netron/browser"
slug: "/fr/docs/frontend/netron/browser"
title: "Client navigateur netron-browser"
description: "Client RPC Netron optimisé pour le navigateur — HTTP / WebSocket / multi-backend."
locale: "fr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# Client navigateur netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` est le **client RPC navigateur
indépendant de tout framework** pour les services Titan. Double transport
(HTTP + WebSocket), proxys de services typés de manière sûre, pipeline
de middlewares (authentification / journalisation / mesure de durée / transformation d'erreurs / CSRF),
interface HTTP fluide optionnelle pour la mise en cache / les nouvelles tentatives /
le coupe-circuit, un `AuthenticationClient` avec synchronisation entre onglets et un
pool multi-backend lorsque vous communiquez avec plusieurs serveurs Netron.

> **Fonctionne avec n'importe quel frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, processus de rendu Electron —
> partout où vous pouvez effectuer un `import` de module ES. Non lié à React.
> Pour les hooks / fournisseurs / l'intégration du cache spécifiques à React, consultez
> [netron-react](./react.md) — une couche **optionnelle** par-dessus
> ce paquet.
>
> Le **côté serveur** réside dans Titan sous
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

> La mise en cache, les nouvelles tentatives avancées et le coupe-circuit ne font **pas** partie
> du pipeline d'invocation — ils résident dans l'[interface HTTP
> fluide](#fluent-http-interface--caching-retry-circuit-breaking) optionnelle
> accessible via `peer.queryFluentInterface(...)`.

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
écouteur Netron binaire. Fournissez une URL de base absolue dans les deux cas.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Le client HTTP direct ne réessaie une erreur réseau que si le client active
les nouvelles tentatives et que l'appel déclare `idempotent: true`. L'annulation et
l'expiration du délai mettent fin à l'invocation. Lorsque le serveur répond avec le statut HTTP `429` ou `503`,
`HttpClient` analyse les en-têtes `Retry-After` numériques ou au format date RFC-UTC et attache
`retryAfterMs?: number` à l'erreur `RefusalError` levée. `HttpClient` et
`WebSocketClient` capturent tous deux la révision de session actuelle de `AuthenticationClient`
avant `PRE_REQUEST` et interrompent avec `DOMException('Session changed', 'AbortError')`
si la session change avant la transmission. Une reconnexion WebSocket ouvre une nouvelle
connexion ; les appels toujours en attente sur la socket fermée sont rejetés.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consultez [Transports](./transports.md) pour le format de transmission, la négociation, les événements
de reconnexion et les politiques de nouvelle tentative. Pour la mise en cache et la déduplication par lecture, consultez l'[interface HTTP fluide](#fluent-http-interface--caching-retry-circuit-breaking).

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
appel RPC vers le service nommé. Aucune génération de code requise —
votre fichier `.d.ts` partagé suffit.

Pour éviter de répéter les noms de services sous forme de chaînes et les génériques entre le serveur et le client,
passez directement un `ServiceDescriptor.of<T>(name, version?)` partagé depuis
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
// desc.methods, desc.subscriptions, desc.types, ...
```

Utile pour concevoir des interfaces utilisateur génériques qui inspectent un service à
l'exécution.

## Pipeline de middlewares {#middleware-pipeline}

Un middleware s'exécute autour de chaque invocation. Trois étapes :

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Chaque middleware possède une `priority` — la valeur la plus basse s'exécute en premier au sein de son
étape.

### Middlewares intégrés {#built-in-middleware}

Tous les middlewares intégrés sont des **fonctions fabriques** (`create*`) :

| Middleware | Étape | Rôle |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Attacher `Authorization: Bearer ...` depuis un fournisseur de jetons |
| `createLoggingMiddleware` | pre + post + error | Journalisation structurée des requêtes/réponses |
| `createTimingMiddleware` | pre + post | Métriques de durée par appel |
| `createErrorTransformMiddleware` | error | Normaliser les erreurs de transport dans un format cohérent |
| `createCsrfMiddleware` | pre | Attacher l'en-tête double soumission CSRF (mode cookie) |

> Il n'existe **aucun** middleware de nouvelle tentative, de mise en cache ou de coupe-circuit.
> La nouvelle tentative est une option de `HttpClient` ; la mise en cache et le coupe-circuit
> résident dans l'[interface HTTP
> fluide](#fluent-http-interface--caching-retry-circuit-breaking).
> Consultez [Middlewares → Ce qui n'est pas un middleware](./middleware.md#not-middleware).

> `createClient(...)` renvoie `NetronClient`, qui n'expose **pas** `.use()`.
> Enregistrez les middlewares directement sur `HttpClient` ou `WebSocketClient`.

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

## Interface HTTP fluide — mise en cache, nouvelle tentative, coupe-circuit {#fluent-http-interface--caching-retry-circuit-breaking}

Pour les appels sur transport HTTP, vous pouvez opter pour une **interface fluide**
qui ajoute la mise en cache par appel, les nouvelles tentatives, la déduplication, le délai d'expiration et
plus encore — sans toucher au pipeline de middlewares. Elle est accessible
via `queryFluentInterface<T>(...)` du pair HTTP (transport HTTP
uniquement ; indisponible sur WebSocket) :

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
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
renvoie un proxy configurable ; accédez à la méthode via `.api`
(ou appelez-la directement sur le proxy) pour l'exécuter. La configuration
s'applique uniquement à cet appel.

> Les primitives fluides (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) sont réexportées depuis la racine du
> paquet et partagées avec `@omnitron-dev/netron-http-core`.

### Mise en cache {#caching}

La mise en cache est fournie par `HttpCacheManager` de l'interface fluide,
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
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Un `HttpCacheManager` partagé peut être attaché au pair afin que chaque
interface fluide qu'il crée utilise le même cache et les mêmes statistiques — et pour
que vous puissiez invalider par **étiquette** (la forme tableau de `invalidate()`
correspond aux étiquettes, pas aux clés) :

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Remarque :** Les options `http.caching` / `http.cacheTTL` de `createClient`
> sont actuellement inactives — le `HttpClient` de base ne met pas
> en cache. Utilisez l'interface fluide (ou le cache de requêtes de netron-react —
> consultez [Mise en cache](./caching.md)) pour la mise en cache des réponses.

`LRUCache` (issu de `@omnitron-dev/netron-browser/utils`) est un
utilitaire de cache borné d'usage général — pas un middleware de cache
de requêtes.

### Nouvelle tentative et coupe-circuit {#retry--circuit-breaking}

La méthode fluide `.retry(...)` accepte un `RetryOptions` :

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

Le coupe-circuit est configuré sur un `RetryManager` via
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

Lorsque le disjoncteur est ouvert, les appels échouent immédiatement avec une `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, message
`"Circuit breaker is open"`) jusqu'à ce que le délai de refroidissement soit écoulé ; après
le refroidissement, une sonde s'exécute et un succès referme le disjoncteur. Il n'existe
aucune classe `CircuitOpenError` — vérifiez `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Authentification {#authentication}

La véritable classe est **`AuthenticationClient`** (issue de
`@omnitron-dev/netron-browser`) — il n'existe pas de `AuthManager`.
Instanciez-en un, attachez-le au client de transport, puis pilotez-le
avec `setAuth()` / `clearAuth()` / `logout()` :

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

- **Stockage de jetons** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (par défaut) / `NoopTokenStorage` (mode
  cookie).
- **Actualisation automatique et isolation de session** — planifie une actualisation avant l'expiration via
  `refreshConfig` ; `refreshToken()` regroupe les appels par jeton d'actualisation et annule
  les actualisations obsolètes lorsque la session change (`getSessionRevision()`).
- **Surveillance de portée** — `watchAuthScope(auth, onChange)` notifie les propriétaires de cache
  lorsque l'identité effective ou les autorisations changent tout en ignorant les actualisations de routine de même portée.
- **Synchronisation entre onglets** — la connexion / déconnexion dans un onglet se propage
  à tous les onglets ouverts (via l'événement `storage`).
- **Délai d'inactivité** — déclenche automatiquement `clearAuth()` après N ms sans
  activité (`inactivityConfig`).
- **Événements** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Lisez le jeton actuel avec `auth.getToken()` (synchrone,
`string | undefined`) et vérifiez l'état avec
`auth.isAuthenticated()`. Pour la référence complète — backends de stockage,
transports de jetons, mode cookie — consultez
[Authentification](./auth.md).

## Client multi-backend {#multi-backend-client}

Lorsque l'application communique avec plusieurs serveurs Netron — par exemple, un pour
l'identité, un pour les médias, un pour l'analytique — encapsulez chacun dans un
`BackendClient` et regroupez-les dans un pool :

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

Un motif sous forme de chaîne correspond par préfixe, et non comme un glob ; une `RegExp`
couvre tout cas plus complexe. Un appel ne correspondant à aucune règle est dirigé vers
`defaultBackend` plutôt que de lever une erreur. `MultiBackendClient` et `BackendPool`
exposent également `getQueryScopeRevision()` et `onQueryScopeChange(listener)` — ils
surveillent automatiquement les instances `AuthenticationClient` configurées via
`watchAuthScope` et incrémentent la révision lorsque des backends sont mis à jour ou
supprimés.

### Contrôles d'intégrité {#health-checks}

`enableHealthChecks` (désactivé par défaut) et `healthCheckInterval`
(30s) amènent le pool à sonder ses backends. Rien ne redirige le trafic
hors d'un backend défaillant — il n'y a ni table de basculement ni
politique `onUnhealthy` ; un appel vers un backend hors service échoue comme
n'importe quel autre appel.

→ [Multi-backend](./multi-backend.md) pour le routage, l'authentification
par backend et le fournisseur React.

## Erreurs {#errors}

Les sous-classes `TitanError` côté serveur arrivent sous la même classe côté
client — le format de transmission préserve le nom du constructeur et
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

→ Consultez [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx)
pour la référence complète des codes.

## Sous-chemins {#subpaths}

| Sous-chemin | Contenu |
| ----------- | ------- |
| `@omnitron-dev/netron-browser` | Tout, y compris `AuthenticationClient` ainsi que les assistants de stockage et de transport de jetons |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` uniquement |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` uniquement |
| `@omnitron-dev/netron-browser/middleware` | Tous les middlewares intégrés |
| `@omnitron-dev/netron-browser/packet` | Assistants de format de transmission (rarement utilisés directement) |
| `@omnitron-dev/netron-browser/errors` | Miroir de la hiérarchie `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Analyse d'URL, normalisation des en-têtes, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tous les types publics |

Il n'existe aucun sous-chemin `/core`, `/core-tasks`, `/transport` ou `/routing` — ces
lignes décrivaient une structure que le paquet ne possède pas, et tout import utilisant l'un
d'eux échoue à la résolution. Ce qu'ils désignaient se trouve à la racine ou sous `/client`.
`AuthenticationClient` se trouve également à la racine, et non sous un sous-chemin `/auth`.

## Caractéristiques de performance {#performance-characteristics}

| Opération | Coût |
| --------- | ---- |
| RPC HTTP sur LAN | 0,5–2 ms |
| RPC WebSocket après connexion | 0,1–0,5 ms |
| Reconnexion WS à froid | 100 ms – 1 s (selon le délai de backoff) |
| Appel en cache (succès LRU) | ~0,01 ms (aucun réseau) |
| Surcoût de middleware par appel | ~0,05 ms par middleware enregistré |
| Accès proxy | ~0,01 ms par lecture de propriété |

Bundle : ~20–30 kB compressés en gzip pour l'import racine. Les imports de sous-chemins
permettent de ne livrer que le transport utilisé (HTTP uniquement : ~12 kB).

## Exemples {#examples}

Le paquet fournit des exemples exécutables dans
`packages/netron-browser/examples/` couvrant :

- Utilisation HTTP de base
- Abonnements WebSocket
- Flux d'authentification
- Routage multi-backend
- Middlewares personnalisés

## Bonnes pratiques {#best-practices}

- **Utilisez des proxies de service plutôt que `invoke` brut.** Les types
  sont propagés et les refactorisations restent sûres.
- **Un client par backend.** Ne le recréez pas à chaque rendu : considérez
  le client comme un singleton à longue durée de vie.
- **Initialisez `AuthenticationClient` une seule fois.** La synchronisation
  inter-onglets nécessite une instance unique pour partager l'état via
  l'événement `storage`.
- **Mettez en cache les lectures idempotentes, pas les écritures.** Les
  mutations doivent invalider par tag, et non mettre en cache.
- **Placez le coupe-circuit avant la nouvelle tentative.** Un `RetryManager`
  configuré avec `circuitBreaker` vérifie le coupe-circuit avant chaque
  tentative : un coupe-circuit déclenché empêche ainsi la boucle de réessai
  de saturer un backend hors service.
- **Définissez `timeout` explicitement.** Par défaut, le `fetch` du
  navigateur n'a pratiquement aucun délai d'expiration ; exposez l'erreur
  sous forme de `TimeoutError` pour une expérience client propre.
- **Limitez les reconnexions.** `maxReconnectAttempts` empêche les onglets
  de tenter de se reconnecter indéfiniment après une panne définitive.

## Anti-modèles {#anti-patterns}

- **Stocker les jetons à la fois dans les cookies et dans `localStorage`.**
  Choisissez une seule approche. Les contextes inter-sites fonctionnent
  mieux avec des cookies HttpOnly ; les applications sur le même site
  fonctionnent mieux avec `localStorage` + `AuthenticationClient`.
- **Créer un nouveau client à chaque appel.** Cela annule la mise en
  cache, casse la reconnexion WS et gaspille des connexions.
- **Intercepter `Error` de manière générique.** Vous perdez le champ
  `code` typé ; vérifiez toujours `instanceof TitanError`.
- **Empiler l'option `retry` de `HttpClient` avec la méthode fluente
  `.retry(...)`.** Les doubles tentatives amplifient la charge en cas
  d'échec ; choisissez une seule couche.
- **`maxReconnectAttempts: Infinity`.** Un serveur réellement hors service
  conservera indéfiniment des connexions ouvertes depuis chaque onglet.

## Voir aussi {#see-also}

- [netron-react](./react.md) — Hooks React construits sur ce client
- [Titan / Netron](../../titan/netron.md) — côté serveur
- [Titan / Catalogue d'erreurs](../../titan/modules/errors-catalog.mdx) — erreurs typées
- [Prism](../prism/index.md) — composants d'interface utilisateur associés à ce client
