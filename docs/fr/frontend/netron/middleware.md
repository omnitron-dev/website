---
sidebar_position: 5
id: "fr/frontend/netron/middleware"
slug: "/fr/docs/frontend/netron/middleware"
title: "Les middlewares"
description: "Pipeline de middleware en trois étapes, middlewares intégrés et middlewares personnalisés."
locale: "fr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Les middlewares {#middleware}

Le pipeline de middleware s’exécute autour de chaque invocation RPC —
authentification, journalisation, mesure du temps, transformation
d’erreurs, CSRF et hooks personnalisés. Il comporte trois étapes,
avec un ordre de priorité à l’intérieur de chacune.

Dans `@omnitron-dev/netron-browser`, les middlewares sont des
**fonctions fabriques (factory functions) qui retournent une
`MiddlewareFunction`** — il n’existe pas de classes de middleware.
Vous les enregistrez sur un `HttpClient` ou un `WebSocketClient`
(et non sur `NetronClient` — voir
[Enregistrement des middlewares](#registering-middleware)).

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

| Étape | Constante | Moment d’exécution | Usages typiques |
| ----- | --------- | ------------------ | --------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Avant l’appel de transport | Joindre l’en-tête d’authentification, joindre le jeton CSRF, démarrer le chronométrage |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Après un appel de transport réussi | Journaliser/mesurer la réponse, lire les en-têtes de réponse |
| `error` | `MiddlewareStage.ERROR` | Après qu’un transport a levé une erreur | Rafraîchir le jeton et réessayer (authentification), transformer les erreurs |

Au sein d’une étape, la valeur de `priority` la plus faible s’exécute
en premier (`100` par défaut). L’étape d’erreur exécute vos
middlewares d’erreur ; sur le transport HTTP, un middleware qui
signale une nouvelle tentative d’authentification déclenche exactement
**un** nouvel envoi de la requête (voir
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> La logique de nouvelle tentative (retry), la mise en cache et le
> coupe-circuit (circuit-breaking) ne sont **pas** des middlewares
> dans ce package — voir [Ce qui n’est pas un middleware](#not-middleware).

## Structure d’un middleware {#middleware-shape}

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

La configuration par middleware (`MiddlewareConfig`, tous les champs
sont optionnels sauf `name`) :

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

## Enregistrement des middlewares {#registering-middleware}

`client.use(middleware, config?, stage?)` enregistre un middleware
et retourne `this` (chaînable). Cette méthode est disponible sur
`HttpClient` et `WebSocketClient`. Par défaut, `stage` vaut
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

Vous pouvez aussi construire un pipeline à l’avance et le passer en
option. L’option `middleware` est une **unique** instance de
`IMiddlewareManager` (une instance de `MiddlewarePipeline`) — **et
non un tableau** :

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

**`createClient()` / `NetronClient` ne propose pas d’option `middleware`.**
L’API haut niveau `createClient()` / `NetronClient` n’expose **aucune**
option de middleware. Pour enregistrer des middlewares, instanciez
directement un `HttpClient` ou un `WebSocketClient` et utilisez
`.use(...)` (ou l’option `middleware` du pipeline ci-dessus).

## Middlewares intégrés {#built-in-middleware}

La plupart des fabriques sont importables depuis la racine du package
(`@omnitron-dev/netron-browser`). Les deux utilitaires d’**erreur**
liés à l’authentification se trouvent uniquement sur le sous-chemin
`/middleware` — cela est précisé pour chacun.

### `createAuthMiddleware` {#createauthmiddleware}

Ajoute le jeton d’authentification aux requêtes sortantes lors de
l’étape **pre-request**. `tokenProvider` est requis ; tout le reste
est optionnel. Une stratégie `transport` (`bearer` / `cookie` /
`hybrid`) peut être fournie pour le mode cookie (T#176) ; si elle est
omise, un transport `bearer` est synthétisé à partir des options
héritées `headerName` / `tokenPrefix`.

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

| Option | Défaut | Remarques |
| ------ | ------ | --------- |
| `tokenProvider` | — | **Requis.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (synthétisé) | Stratégie `IClientTokenTransport` ; `cookie`/`hybrid` définissent `credentials: 'include'` |
| `headerName` | `'Authorization'` | Option héritée pour `bearer` uniquement ; ignorée si `transport` est fourni |
| `tokenPrefix` | `'Bearer '` | Option héritée pour `bearer` uniquement ; ignorée si `transport` est fourni |
| `skipServices` | `[]` | Noms des services à ignorer |
| `skipMethods` | `[]` | Paires `service.method` à ignorer |

Utilitaires de fournisseur de jetons :

- `SimpleTokenProvider(token | () => string | null)` — encapsule une
  chaîne statique ou un accesseur.
- `StorageTokenProvider(storage, key)` — lit le jeton depuis
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importez depuis le **sous-chemin `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ces deux utilitaires ne
> sont pas réexportés depuis la racine du package.

Un middleware d’étape **error** qui gère les échecs
d’authentification : en cas de code 401, il rafraîchit le jeton via
`AuthenticationClient` et signale une nouvelle tentative (le
transport HTTP renvoie la requête une fois) ; les codes 403 et 429
sont remontés via des callbacks. Enregistrez-le sur l’étape `ERROR`.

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

| Option | Défaut | Remarques |
| ------ | ------ | --------- |
| `authClient` | — | **Requis.** `AuthenticationClient` utilisé pour le rafraîchissement |
| `onSessionExpired` | — | Appelé sur 401 lorsque le rafraîchissement échoue |
| `onAccessDenied` | — | Appelé sur 403 avec `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Appelé sur 429 avec `retryAfter` en secondes |
| `maxRetries` | `1` | Nombre maximal de tentatives de rafraîchissement et de réessai |
| `retryStatusCodes` | `[401]` | Codes déclenchant un rafraîchissement et un réessai |
| `emitEvents` | `true` | Émet des événements sur le client d’authentification |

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

Le sous-chemin `/middleware` exporte aussi les utilitaires de
classification `errorStatus(error)`, `isAuthError(error)` et
`isRateLimitError(error)` (`errorStatus` et `isAuthError` sont
également réexportés depuis `@omnitron-dev/prism/netron`), ainsi que
les constantes de noms d’événements `AuthErrorEvents` émises lorsque
`emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Journalise les requêtes, les réponses et les erreurs. Enveloppe les
trois étapes autour de `next()`.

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

| Option | Défaut | Remarques |
| ------ | ------ | --------- |
| `logger` | `new ConsoleLogger()` | Tout `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Inclure `ctx.args` — à éviter en production |
| `logResponsePayload` | `false` | Inclure `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listes d’exclusion |

Également exportés : l’interface `Logger`, la classe `ConsoleLogger`
et le type `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mesure la durée des appels via l’API `performance`, enregistre les
données dans un collecteur et peut signaler les appels lents.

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

| Option | Défaut | Remarques |
| ------ | ------ | --------- |
| `collector` | — | `MetricsCollector` ; `InMemoryMetricsCollector` est fourni |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` pour chaque appel |
| `slowThreshold` | — | Seuil en ms pour le callback d’appel lent |
| `onSlowRequest` | console.warn | Appelé lorsque `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listes d’exclusion |

Également exportés : les types `MetricsCollector` /
`PerformanceMetrics` et `InMemoryMetricsCollector` (racine du
package). Pour observer les entrées `performance.measure` émises, il
existe aussi `createPerformanceObserver(cb)`, qui est exporté
uniquement depuis le sous-chemin `/middleware`
(`@omnitron-dev/netron-browser/middleware`), et non depuis la racine du
package.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un middleware d’étape **error** qui normalise les erreurs levées
dans un format cohérent `NormalizedError` et associe
(optionnellement) les codes à des messages destinés à l’utilisateur.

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

| Option | Défaut | Remarques |
| ------ | ------ | --------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Appelé avec l’erreur normalisée |
| `includeStack` | `true` | Inclure `error.stack` |
| `includeContext` | `true` | Inclure `service` / `method` |
| `errorMessages` | `{}` | Table de correspondance code d’erreur → message |
| `skipServices` / `skipMethods` | `[]` | Listes d’exclusion |

Également exportés : `defaultErrorTransformer`,
`CommonErrorMessages`, ainsi que les gardes `isRetryableError`,
`isClientError` et `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware `pre-request` pour l’authentification en mode cookie
(T#176). Lit le cookie CSRF et le renvoie dans l’en-tête
`X-CSRF-Token` (double soumission). Sans effet en dehors du navigateur
ou avant que le cookie ne soit défini.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Option | Défaut | Remarques |
| ------ | ------ | --------- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF à lire |
| `headerName` | `'X-CSRF-Token'` | En-tête dans lequel le renvoyer |
| `skipMethods` | `[]` | Paires `service.method` exemptées par le serveur |

Enregistrez-le aux côtés de `createAuthMiddleware` lorsque vous
utilisez le transport de jeton par cookie ; le mode `bearer` n’en a
pas besoin.

## Middlewares personnalisés {#custom-middleware}

Toute fonction `(ctx, next)` convient. Lisez ou modifiez
`ctx.request.headers` avant `next()` ; inspectez `ctx.response` /
`ctx.error` après.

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

**Ignorer le transport en cas de succès du cache** (définissez
`skipRemaining` et renseignez `ctx.response`) :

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

**Étiquetage des erreurs pour Sentry** (à enregistrer sur l’étape
`ERROR`) :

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

**Restreindre à certains services/méthodes** via la configuration :

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Règles d’ordonnancement {#ordering-rules}

Au sein d’une étape, la valeur de `priority` la plus faible s’exécute
en premier (`100` par défaut). Les middlewares limités à un service ou
à une méthode sont fusionnés avec les middlewares globaux, puis
l’ensemble est retrié par priorité. Voici un ordonnancement typique :

| Étape | Priorité | Middleware | Raison |
| ----- | -------- | ---------- | ------ |
| pre-request | 10 | Authentification | Joindre le jeton avant le transport |
| pre-request | 20 | CSRF | Joindre l’en-tête CSRF (mode cookie) |
| pre-request | 30 | Chronométrage (début) | Encadrer l’appel |
| pre-request | 50 | Locataire / contexte | Autres attributs de requête |
| post-response | 30 | Journalisation | Journal final |
| post-response | 50 | Chronométrage (enregistrement) | Enregistrer la latence |
| error | 10 | Gestionnaire d’erreur d’authentification | Rafraîchir + réessayer sur 401 |
| error | 100 | Transformation d’erreur | Normaliser l’erreur levée |
| error | 200 | Sentry | Signaler, puis relancer l’erreur |

## Ce qui n’est pas un middleware {#not-middleware}

Certaines fonctionnalités qui *ressemblent* à des middlewares sont
configurées ailleurs dans ce package — ne cherchez pas de fabriques
de middlewares pour elles.

### Nouvelle tentative (retry) — une option de `HttpClient` {#retry--an-httpclient-option}

La nouvelle tentative de requête n’est **pas** un middleware. C’est
une option intégrée de `HttpClient` : définissez `retry: true` et
`maxRetries`. Le délai d’attente est exponentiel (`2^n × 1000ms`) et
ne s’applique qu’au **transport HTTP uniquement**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Voir [Client navigateur](./browser.md) pour la liste complète des
options du client.

### Coupe-circuit et mise en cache — l’interface HTTP fluide {#circuit-breaking--caching--the-fluent-http-interface}

Le coupe-circuit (circuit-breaking) et la mise en cache des réponses
résident dans l’**interface HTTP fluide avancée** (`HttpRemotePeer` /
`FluentInterface`, la même surface que `@omnitron-dev/netron-http-core`),
et non dans le pipeline de middleware :

- **Mise en cache** — `HttpCacheManager`, `CacheOptions` (et le
  constructeur fluide par appel `.cache({ ... })`).
- **Coupe-circuit** — `CircuitBreakerOptions`.
- **Nouvelle tentative fluide** — `RetryOptions` avec un champ
  `attempts` (par exemple `.retry({ attempts: 3 })`). Notez que ce
  champ `attempts` est l’option de nouvelle tentative *fluide* — il
  est sans lien avec les options `retry`/`maxRetries` de `HttpClient`
  ci-dessus, et il n’existe pas de middleware de nouvelle tentative.

Ces éléments sont exportés depuis la racine du package pour un usage
avancé (`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Ils sont
documentés avec l’interface fluide, et non ici.

## Bonnes pratiques {#best-practices}

- **Appelez toujours `await next()`.** Un appel sans `await` (fire-and-forget)
  casse l’ordre d’exécution et fait perdre la réponse ou l’erreur.
- **Initialisez `ctx.request.headers` avant d’écrire.** Les deux
  peuvent être `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Relancez l’erreur dans un middleware d’erreur** à moins que vous
  ne la récupériez réellement — avaler l’erreur masque les pannes.
- **Nommez vos middlewares.** `config.name` apparaît dans les
  métriques par middleware du pipeline (`getMetrics()`).
- **Ne journalisez pas les charges utiles (payloads) en production.**
  Laissez `logRequestPayload` désactivé, ou utilisez `skipServices` /
  `skipMethods` pour les appels sensibles.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md) — options de `HttpClient`, dont `retry` / `maxRetries`
- [Authentification](./auth.md) — `AuthenticationClient`, transports de jetons, mode cookie
- [Gestion des erreurs](./errors.md) — types et codes d’erreur
- [Transports](./transports.md) — ce que le middleware enveloppe
