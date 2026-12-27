---
sidebar_position: 3
id: "fr/frontend/netron/browser"
slug: "/fr/docs/frontend/netron/browser"
title: "Client navigateur netron-browser"
description: "Client RPC Netron optimisé pour le navigateur — HTTP / WebSocket / multi-backend."
locale: "fr"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` est le **client RPC pour navigateur indépendant de tout framework** destiné aux services Titan. Il propose un double transport (HTTP + WebSocket), des proxys de service sûrs du point de vue des types, un pipeline de middlewares (authentification / journalisation / chronométrage / transformation d'erreurs / CSRF), une interface HTTP fluide optionnelle pour la mise en cache, les nouvelles tentatives et le disjoncteur, un `AuthenticationClient` avec synchronisation inter-onglets, ainsi qu'un pool multi-backend lorsque vous communiquez avec plusieurs serveurs Netron.

> **Fonctionne avec n'importe quel frontend.** Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, renderers Electron — partout où vous pouvez importer un module ES avec `import`. Aucune dépendance à React. Pour les hooks, fournisseurs et l'intégration du cache propres à React, consultez [netron-react](./react.md) — une couche **optionnelle** construite au-dessus de ce paquet.
>
> Le **côté serveur** réside dans Titan sous `@omnitron-dev/titan/netron` (avec les quatre transports). Associez ce client à ce serveur.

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

> La mise en cache, les politiques de nouvelle tentative avancées et le disjoncteur ne font **pas** partie du pipeline d'invocation — ils résident dans l'[interface HTTP fluide](#fluent-http-interface--caching-retry-circuit-breaking) optionnelle, accessible via `peer.queryFluentInterface(...)`.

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

`createClient` sélectionne HTTP par défaut. Choisissez `'websocket'` pour un écouteur Netron binaire. Fournissez une URL de base absolue dans les deux cas.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Le client HTTP direct ne réessaie une requête après un échec réseau que si le client active les nouvelles tentatives et que l'appel déclare `idempotent: true`. L'annulation et l'expiration du délai mettent fin à l'invocation. Une reconnexion WebSocket ouvre une nouvelle connexion ; les appels encore en attente sur le socket fermé sont rejetés.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consultez [Transports](./transports.md) pour le format filaire, l'établissement de liaison (*handshake*), les événements de reconnexion et les politiques de nouvelle tentative. Pour la mise en cache et la déduplication par lecture, consultez l'[interface HTTP fluide](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxys de service — RPC typé {#service-proxies--typed-rpc}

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

Le proxy est un `Proxy` qui résout tout accès à une propriété en un appel RPC vers le service nommé. Aucune génération de code n'est nécessaire — votre `.d.ts` partagé suffit.

### Descripteur de service {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Utile pour concevoir des interfaces utilisateur génériques qui inspectent un service à l'exécution.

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

Chaque middleware possède une `priority` — la valeur la plus faible s'exécute en premier au sein de son étape.

### Middlewares intégrés {#built-in-middleware}

Tous les middlewares intégrés sont des **fonctions fabriques** (`create*`) :

| Middleware | Étape | Rôle |
| ---------- | ----- | ---- |
| `createAuthMiddleware` | pre | Ajoute l'en-tête `Authorization: Bearer ...` depuis un fournisseur de jetons |
| `createLoggingMiddleware` | pre + post + error | Journalisation structurée des requêtes et réponses |
| `createTimingMiddleware` | pre + post | Métriques de durée par appel |
| `createErrorTransformMiddleware` | error | Normalise les erreurs de transport dans un format cohérent |
| `createCsrfMiddleware` | pre | Ajoute l'en-tête CSRF de double soumission (mode cookie) |

> Il n'existe **aucun** middleware de nouvelle tentative, de cache ou de disjoncteur. La gestion des nouvelles tentatives est une option de `HttpClient` ; la mise en cache et le disjoncteur vivent dans l'[interface HTTP fluide](#fluent-http-interface--caching-retry-circuit-breaking). Consultez [Middlewares → Hors middleware](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middlewares personnalisés {#custom-middleware}

Un middleware est une simple fonction `(ctx, next) => Promise<void>` ; enregistrez-le avec `client.use(fn, config?, stage?)` :

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Consultez [Middlewares](./middleware.md) pour connaître la structure complète du contexte, les étapes et les règles d'enregistrement.

## Interface HTTP fluide — mise en cache, nouvelles tentatives, disjoncteur {#fluent-http-interface--caching-retry-circuit-breaking}

Pour les appels sur transport HTTP, vous pouvez activer une **interface fluide** qui ajoute la mise en cache par appel, les nouvelles tentatives, la déduplication, le délai d'expiration, et bien plus — sans toucher au pipeline de middlewares. Elle est accessible via `queryFluentInterface<T>(...)` sur le pair HTTP (transport HTTP uniquement ; indisponible sur WebSocket) :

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

Chaque méthode chaînable (`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) renvoie un proxy configurable ; accédez à la méthode via `.api` (ou appelez-la directement sur le proxy) pour l'exécuter. La configuration ne s'applique qu'à cet appel.

> Les primitives fluides (`FluentInterface`, `HttpCacheManager`, `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) sont réexportées depuis la racine du paquet et partagées avec `@omnitron-dev/netron-http-core`.

### Mise en cache {#caching}

La mise en cache est fournie par le `HttpCacheManager` de l'interface fluide, et non par un middleware. Configurez-la par appel avec `.cache(...)` :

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

Un `HttpCacheManager` partagé peut être attaché au pair afin que chaque interface fluide qu'il crée utilise le même cache et les mêmes statistiques — et afin que vous puissiez invalider par **tag** (la forme tableau de `invalidate()` correspond aux tags, et non aux clés) :

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Note :** Les options `http.caching` / `http.cacheTTL` de `createClient` sont actuellement inactives — le `HttpClient` de base ne met pas en cache. Utilisez l'interface fluide (ou le cache de requêtes de netron-react — consultez [Mise en cache](./caching.md)) pour la mise en cache des réponses.

`LRUCache` (depuis `@omnitron-dev/netron-browser/utils`) est un utilitaire de cache borné d'usage général — et non un middleware de cache de requêtes.

### Nouvelles tentatives et disjoncteur {#retry--circuit-breaking}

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

Le disjoncteur se configure sur un `RetryManager` via `CircuitBreakerOptions` et s'attache au pair :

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

Lorsque le disjoncteur est ouvert, les appels échouent immédiatement avec une `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, message `"Circuit breaker is open"`) jusqu'à ce que le délai de refroidissement soit écoulé ; après ce délai, une sonde est exécutée et un succès referme le disjoncteur. Il n'existe pas de classe `CircuitOpenError` — testez `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Authentification {#authentication}

La véritable classe est **`AuthenticationClient`** (depuis `@omnitron-dev/netron-browser`) — il n'existe pas de `AuthManager`. Instanciez-en une, attachez-la au client de transport, puis pilotez-la avec `setAuth()` / `clearAuth()` / `logout()` :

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

- **Stockage de jetons** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage` (par défaut) / `NoopTokenStorage` (mode cookie).
- **Rafraîchissement automatique** — planifie un rafraîchissement avant l'expiration via `refreshConfig` ; `refreshToken()` fusionne les appels concurrents.
- **Synchronisation inter-onglets** — la connexion ou la déconnexion dans un onglet se propage à tous les onglets ouverts (via l'événement `storage`).
- **Expiration par inactivité** — appelle automatiquement `clearAuth()` après N ms sans activité (`inactivityConfig`).
- **Événements** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Lisez le jeton courant avec `auth.getToken()` (synchrone, `string | undefined`) et vérifiez l'état avec `auth.isAuthenticated()`. Pour la référence complète — backends de stockage, transports de jetons, mode cookie — consultez [Authentification](./auth.md).

## Client multi-backend {#multi-backend-client}

Lorsque l'application communique avec plusieurs serveurs Netron — par exemple un pour l'identité, un pour les médias et un pour l'analytique — encapsulez chacun dans un `BackendClient` et regroupez-les dans un pool :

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

Un motif sous forme de chaîne correspond par préfixe, et non comme un glob ; une `RegExp` couvre tout besoin plus avancé. Un appel ne correspondant à aucune règle est envoyé vers `defaultBackend` plutôt que de lever une erreur.

### Contrôles de santé {#health-checks}

`enableHealthChecks` (désactivé par défaut) et `healthCheckInterval` (30 s) amènent le pool à sonder périodiquement ses backends. Rien ne redirige le trafic hors d'un backend défaillant — il n'existe ni table de bascule ni politique `onUnhealthy` ; un appel vers un backend hors service échoue comme n'importe quel autre appel.

→ Consultez [Multi-backend](./multi-backend.md) pour le routage, l'authentification par backend et le fournisseur React.

## Erreurs {#errors}

Les sous-classes de `TitanError` côté serveur arrivent sous la même classe côté client — le format filaire préserve le nom du constructeur et le `code` :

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

→ Consultez [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx) pour la référence complète des codes.

## Sous-chemins {#subpaths}

| Sous-chemin | Contenu |
| ----------- | ------- |
| `@omnitron-dev/netron-browser` | Tout, y compris `AuthenticationClient` ainsi que les utilitaires de stockage de jetons et de transport |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` uniquement |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` uniquement |
| `@omnitron-dev/netron-browser/middleware` | Tous les middlewares intégrés |
| `@omnitron-dev/netron-browser/packet` | Utilitaires de format filaire (rarement utilisés directement) |
| `@omnitron-dev/netron-browser/errors` | Miroir de la hiérarchie `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Analyse d'URL, normalisation d'en-têtes, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tous les types publics |

Il n'existe aucun sous-chemin `/core`, `/core-tasks`, `/transport` ou `/routing` — ces lignes décrivaient une organisation que le paquet n'a pas, et toute importation suivant l'un de ces chemins échoue à la résolution. Ce qu'ils désignaient se trouve à la racine ou sous `/client`. `AuthenticationClient` se trouve également à la racine, et non sous un sous-chemin `/auth`.

## Caractéristiques de performance {#performance-characteristics}

| Opération | Coût |
| --------- | ---- |
| RPC HTTP sur LAN | 0,5–2 ms |
| RPC WebSocket après connexion | 0,1–0,5 ms |
| Reconnexion WS à froid | 100 ms – 1 s (selon le backoff) |
| Appel en cache (succès LRU) | ~0,01 ms (aucun appel réseau) |
| Surcoût de middleware par appel | ~0,05 ms par middleware enregistré |
| Accès via proxy | ~0,01 ms par lecture de propriété |

Bundle : ~20–30 ko compressé en gzip pour l'importation racine. Les importations par sous-chemin permettent de ne livrer que le transport utilisé (HTTP uniquement : ~12 ko).

## Exemples {#examples}

Le paquet inclut des exemples exécutables dans `packages/netron-browser/examples/` couvrant :

- Utilisation HTTP de base
- Abonnements WebSocket
- Flux d'authentification
- Routage multi-backend
- Middlewares personnalisés

## Bonnes pratiques {#best-practices}

- **Utilisez des proxys de service, pas `invoke` brut.** Les types circulent de bout en bout ; les refactorisations restent sûres.
- **Un client par backend.** Ne le recréez pas à chaque rendu — traitez le client comme un singleton de longue durée.
- **Branchez `AuthenticationClient` une seule fois.** La synchronisation inter-onglets nécessite une instance unique pour partager l'état via l'événement `storage`.
- **Mettez en cache les lectures idempotentes, pas les écritures.** Les mutations doivent invalider par tag, et non mettre en cache.
- **Disjoncteur avant les nouvelles tentatives.** Un `RetryManager` configuré avec `circuitBreaker` vérifie le disjoncteur avant chaque tentative ; ainsi, un disjoncteur déclenché empêche la boucle de nouvelles tentatives de marteler un backend hors service.
- **Définissez `timeout` explicitement.** Les valeurs par défaut de fetch dans le navigateur équivalent pratiquement à l'absence de délai ; exposez-le sous forme de `TimeoutError` pour une expérience client propre.
- **Bornez les reconnexions.** `maxReconnectAttempts` évite que les onglets ne tentent de se connecter indéfiniment après une panne définitive.

## Pratiques à éviter {#anti-patterns}

- **Stocker les jetons dans les cookies + localStorage.** Choisissez une seule approche. Les contextes inter-sites fonctionnent mieux avec des cookies HttpOnly ; les applications même-site fonctionnent mieux avec localStorage + `AuthenticationClient`.
- **Un nouveau client par appel.** Annule le bénéfice du cache, casse la reconnexion WS et gaspille des connexions.
- **Intercepter `Error` de manière générique.** Vous perdez le `code` typé ; vérifiez toujours `instanceof TitanError`.
- **Cumuler l'option `retry` de `HttpClient` avec le `.retry(...)` fluide.** Les doubles tentatives amplifient la charge en cas de panne ; choisissez une seule couche.
- **`maxReconnectAttempts: Infinity`.** Un serveur réellement hors service maintiendra des connexions ouvertes depuis chaque onglet indéfiniment.

## Voir aussi {#see-also}

- [netron-react](./react.md) — Hooks React construits sur ce client
- [Titan / Netron](../../titan/netron.md) — Côté serveur
- [Titan / Catalogue des erreurs](../../titan/modules/errors-catalog.mdx) — Erreurs typées
- [Prism](../prism/index.md) — Composants d'interface utilisateur qui s'associent à ce client
