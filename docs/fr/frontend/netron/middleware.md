---
sidebar_position: 5
id: "fr/frontend/netron/middleware"
slug: "/fr/docs/frontend/netron/middleware"
title: "Les middlewares"
description: "Pipeline de middlewares en trois étapes, middlewares intégrés et personnalisés."
locale: "fr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# Les middlewares {#middleware}

Le pipeline de middlewares s'exécute autour de chaque appel RPC :
authentification, journalisation, mesure du temps, transformation des erreurs, CSRF et hooks personnalisés.
Il s'articule en trois étapes, chacune ordonnée par priorité.

Dans `@omnitron-dev/netron-browser`, les middlewares sont des **fonctions
fabriques qui retournent une `MiddlewareFunction`** — il n'existe pas de
classes de middleware. Vous les enregistrez sur un `HttpClient` ou un
`WebSocketClient` (et non sur `NetronClient` — voir
[Enregistrer un middleware](#registering-middleware)).

## Pipeline en trois étapes {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Étape | Constante | Exécution | Usages typiques |
| ----- | --------- | --------- | --------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Avant l'appel du transport | Ajouter l'en-tête d'authentification, ajouter le jeton CSRF, démarrer le chronomètre |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Après un appel réussi du transport | Journaliser/mesurer la réponse, lire les en-têtes de réponse |
| `error` | `MiddlewareStage.ERROR` | Lorsque le transport lève une erreur | Rafraîchir le jeton et réessayer (authentification), transformer les erreurs |

Au sein d'une même étape, une valeur `priority` plus faible s'exécute en premier (`100` par défaut). L'étape d'erreur exécute vos middlewares d'erreur ; sur le transport HTTP, un middleware qui signale une nouvelle tentative d'authentification déclenche exactement **un** nouvel envoi de la requête (voir
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Les mécanismes de nouvelle tentative, de mise en cache et de coupe-circuit ne sont **pas** des middlewares dans
> ce paquet — voir [Ce qui n'est pas un middleware](#not-middleware).

## Structure d'un middleware {#middleware-shape}

Un middleware est une simple fonction : `(ctx, next) => …`. Appelez
`await next()` pour exécuter le reste de la chaîne.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

Le contexte (`ClientMiddlewareContext`) :

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

La configuration par middleware (`MiddlewareConfig`, tous les champs sont facultatifs sauf
`name`) :

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Enregistrer un middleware {#registering-middleware}

`client.use(middleware, config?, stage?)` enregistre un middleware
et retourne `this` (chaînable). Disponible sur `HttpClient` et
`WebSocketClient`. `stage` vaut par défaut
`MiddlewareStage.PRE_REQUEST`.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Vous pouvez aussi construire un pipeline à l'avance et le passer en option. L'option `middleware`
est une instance **unique** d'`IMiddlewareManager` (une instance de `MiddlewarePipeline`) — **et non un tableau** :

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` ne dispose d'aucune option de middleware.** L'API haut niveau
`createClient()` / `NetronClient` n'expose **aucune**
option de middleware. Pour enregistrer des middlewares, instanciez directement un
`HttpClient` ou un `WebSocketClient` et utilisez `.use(...)` (ou
l'option de pipeline `middleware` ci-dessus).

## Middlewares intégrés {#built-in-middleware}

La plupart des fabriques sont importables depuis la racine du paquet
(`@omnitron-dev/netron-browser`). Les deux assistants d'**erreur** d'authentification
se trouvent uniquement dans le sous-chemin `/middleware` — ils sont signalés dans le texte.

### `createAuthMiddleware` {#createauthmiddleware}

Ajoute le jeton d'authentification aux requêtes sortantes lors de l'étape **pre-request**.
`tokenProvider` est obligatoire ; tout le reste est facultatif.
Une stratégie `transport` (`bearer` / `cookie` / `hybrid`) peut être fournie
pour le mode cookie T#176 ; si elle est omise, un transport bearer est
synthétisé à partir des options héritées `headerName` / `tokenPrefix`.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Option | Par défaut | Remarques |
| ------ | ---------- | --------- |
| `tokenProvider` | — | **Obligatoire.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (synthétisé) | Stratégie `IClientTokenTransport` ; `cookie`/`hybrid` définissent `credentials: 'include'` |
| `headerName` | `'Authorization'` | Mode bearer hérité uniquement ; ignoré lorsque `transport` est fourni |
| `tokenPrefix` | `'Bearer '` | Mode bearer hérité uniquement ; ignoré lorsque `transport` est fourni |
| `skipServices` | `[]` | Noms de services à ignorer |
| `skipMethods` | `[]` | Paires `service.method` à ignorer |

Assistants de fournisseur de jetons :

- `SimpleTokenProvider(token | () => string | null)` — encapsule une
  chaîne statique ou un accesseur.
- `StorageTokenProvider(storage, key)` — lit depuis
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importez depuis le **sous-chemin `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ces deux assistants ne sont
> pas réexportés depuis la racine du paquet.

Un middleware de l'étape **error** qui gère les échecs d'authentification : sur un code 401,
il rafraîchit le jeton via `AuthenticationClient` et signale
une nouvelle tentative (le transport HTTP renvoie la requête une fois) ; les codes 403 et 429 remontent
via des callbacks. Enregistrez-le sur l'étape `ERROR`.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Option | Par défaut | Remarques |
| ------ | ---------- | --------- |
| `authClient` | — | **Obligatoire.** `AuthenticationClient` utilisé pour le rafraîchissement |
| `onSessionExpired` | — | Appelé sur un code 401 lorsque le rafraîchissement échoue |
| `onAccessDenied` | — | Appelé sur un code 403 avec `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Appelé sur un code 429 avec `retryAfter` en secondes |
| `maxRetries` | `1` | Nombre maximal de tentatives de rafraîchissement et réessai |
| `retryStatusCodes` | `[401]` | Codes déclenchant le rafraîchissement et le réessai |
| `emitEvents` | `true` | Émet des événements sur le client d'authentification |

Il existe également un raccourci :

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

Le sous-chemin `/middleware` exporte aussi les assistants de classification `isAuthError(error)`
et `isRateLimitError(error)`, ainsi que les constantes de noms d'événements `AuthErrorEvents`
émises lorsque `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Journalise les requêtes, les réponses et les erreurs. Enveloppe les trois étapes
autour de `next()`.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Option | Par défaut | Remarques |
| ------ | ---------- | --------- |
| `logger` | `new ConsoleLogger()` | Tout `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Inclut `ctx.args` — à éviter en production |
| `logResponsePayload` | `false` | Inclut `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : l'interface `Logger`, la classe `ConsoleLogger` et
le type `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mesure la durée des appels via l'API `performance`, enregistre les mesures dans un
collecteur et peut signaler les appels lents.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Option | Par défaut | Remarques |
| ------ | ---------- | --------- |
| `collector` | — | `MetricsCollector` ; `InMemoryMetricsCollector` est fourni |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` par appel |
| `slowThreshold` | — | Seuil en ms pour le callback d'appel lent |
| `onSlowRequest` | console.warn | Appelé lorsque `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : les types `MetricsCollector` / `PerformanceMetrics` et
`InMemoryMetricsCollector` (racine du paquet). Pour observer les entrées
`performance.measure` émises, il existe également `createPerformanceObserver(cb)`,
exporté uniquement depuis le sous-chemin `/middleware`
(`@omnitron-dev/netron-browser/middleware`), et non depuis la racine du paquet.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un middleware de l'étape **error** qui normalise les erreurs levées selon une
structure `NormalizedError` cohérente et associe (en option) les codes à des
messages destinés à l'utilisateur.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| Option | Par défaut | Remarques |
| ------ | ---------- | --------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Appelé avec l'erreur normalisée |
| `includeStack` | `true` | Inclure `error.stack` |
| `includeContext` | `true` | Inclure `service` / `method` |
| `errorMessages` | `{}` | Table de correspondance code d'erreur → message |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : `defaultErrorTransformer`, `CommonErrorMessages`,
et les gardes `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pre-request pour l'authentification en mode cookie (T#176). Lit le
cookie CSRF et le recopie dans l'en-tête `X-CSRF-Token`
(double soumission). Sans effet hors du navigateur ou tant que le cookie
n'est pas défini.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Option | Par défaut | Remarques |
| ------ | ---------- | --------- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF à lire |
| `headerName` | `'X-CSRF-Token'` | En-tête dans lequel le recopier |
| `skipMethods` | `[]` | Paires `service.method` exemptées par le serveur |

Enregistrez-le aux côtés de `createAuthMiddleware` lorsque vous utilisez le
transport de jeton par cookie ; le mode bearer n'en a pas besoin.

## Middlewares personnalisés {#custom-middleware}

Toute fonction `(ctx, next)` convient. Lisez ou modifiez `ctx.request.headers`
avant `next()` ; inspectez `ctx.response` / `ctx.error` après.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Modèles utiles {#useful-patterns}

**Ignorer le transport en cas de succès du cache** (définissez `skipRemaining` et
renseignez `ctx.response`) :

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Étiquetage des erreurs pour Sentry** (à enregistrer sur l'étape `ERROR`) :

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Restreindre à certains services ou méthodes** via la configuration :

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Règles d'ordonnancement {#ordering-rules}

Au sein d'une étape, une valeur `priority` plus faible s'exécute en premier (`100` par défaut).
Les middlewares limités à un service ou à une méthode sont fusionnés avec les
middlewares globaux et l'ensemble est retrié par priorité. Voici un ordre
typique :

| Étape | Priorité | Middleware | Raison |
| ----- | -------- | ---------- | ------ |
| pre-request | 10 | Authentification | Ajouter le jeton avant le transport |
| pre-request | 20 | CSRF | Ajouter l'en-tête CSRF (mode cookie) |
| pre-request | 30 | Mesure du temps (début) | Encadrer l'appel |
| pre-request | 50 | Tenant / contexte | Autres attributs de requête |
| post-response | 30 | Journalisation | Journal final |
| post-response | 50 | Mesure du temps (enregistrement) | Enregistrer la latence |
| error | 10 | Gestionnaire d'erreurs d'auth | Rafraîchir et réessayer sur 401 |
| error | 100 | Transformation d'erreur | Normaliser l'erreur levée |
| error | 200 | Sentry | Signaler, puis relancer l'erreur |

## Ce qui n'est pas un middleware {#not-middleware}

Certaines fonctionnalités qui *ressemblent* à des middlewares sont configurées
ailleurs dans ce paquet — ne cherchez pas de fabriques de middleware
pour celles-ci.

### Nouvelle tentative — une option de `HttpClient` {#retry--an-httpclient-option}

La nouvelle tentative de requête n'est **pas** un middleware. C'est une option
intégrée à `HttpClient` : définissez `retry: true` et `maxRetries`. Le délai d'attente
est exponentiel (`2^n × 1000ms`) et s'applique **uniquement au transport
HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Consultez [Client navigateur](./browser.md) pour la liste complète des options du client.

### Coupe-circuit et mise en cache — l'interface HTTP fluide {#circuit-breaking--caching--the-fluent-http-interface}

Le coupe-circuit et la mise en cache des réponses résident dans **l'interface
HTTP fluide avancée** (`HttpRemotePeer` / `FluentInterface`,
la même surface que `@omnitron-dev/netron-http-core`), et non dans le
pipeline de middlewares :

- **Mise en cache** — `HttpCacheManager`, `CacheOptions` (et le
  constructeur fluide par appel `.cache({ ... })`).
- **Coupe-circuit** — `CircuitBreakerOptions`.
- **Nouvelle tentative fluide** — `RetryOptions` avec un champ `attempts`
  (par ex. `.retry({ attempts: 3 })`). Notez que ce champ `attempts` est
  l'option de nouvelle tentative *fluide* — il est sans lien avec les options
  `retry`/`maxRetries` de `HttpClient` ci-dessus, et il n'existe
  aucun middleware de nouvelle tentative.

Ces éléments sont exportés depuis la racine du paquet pour un usage avancé
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Ils sont
documentés avec l'interface fluide, et non ici.

## Bonnes pratiques {#best-practices}

- **Utilisez toujours `await next()`.** Un appel sans attente brise l'ordre d'exécution et
  perd la réponse ou l'erreur.
- **Initialisez `ctx.request.headers` avant d'y écrire.** Les deux peuvent être
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Relancez l'erreur dans un middleware d'erreur** sauf si vous la récupérez réellement —
  absorber l'erreur masque les défaillances.
- **Nommez vos middlewares.** `config.name` apparaît dans les
  métriques par middleware du pipeline (`getMetrics()`).
- **Ne journalisez pas les charges utiles en production.** Laissez `logRequestPayload`
  désactivé, ou utilisez `skipServices` / `skipMethods` pour les appels sensibles.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md) — options de `HttpClient`, dont `retry` / `maxRetries`
- [Authentification](./auth.md) — `AuthenticationClient`, transports de jetons, mode cookie
- [Gestion des erreurs](./errors.md) — types et codes d'erreur
- [Transports](./transports.md) — ce que les middlewares enveloppent
