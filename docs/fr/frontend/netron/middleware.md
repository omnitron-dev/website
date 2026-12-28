---
sidebar_position: 5
id: "fr/frontend/netron/middleware"
slug: "/fr/docs/frontend/netron/middleware"
title: "Les middlewares"
description: "Pipeline de middleware en trois étapes, middlewares intégrés et middlewares personnalisés."
locale: "fr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# Les middlewares {#middleware}

Le pipeline de middleware s'exécute autour de chaque appel RPC :
authentification, journalisation, mesure de latence, transformation
d'erreurs, protection CSRF et hooks personnalisés. Il comporte trois
étapes, avec une gestion des priorités au sein de chacune.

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

| Étape | Constante | Exécution | Cas d'usage typiques |
| ----- | --------- | --------- | -------------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Avant l'appel de transport | Joindre l'en-tête d'authentification, joindre le jeton CSRF, démarrer le chronométrage |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Après un appel de transport réussi | Journaliser/mesurer la réponse, lire les en-têtes de réponse |
| `error` | `MiddlewareStage.ERROR` | Après une exception levée par le transport | Rafraîchissement du jeton et réessai (auth), transformation des erreurs |

Au sein d'une étape, la valeur de `priority` la plus faible s'exécute en
premier (`100` par défaut). `HttpClient` et `WebSocketClient` exécutent
`PRE_REQUEST`, l'appel de transport, `POST_RESPONSE` et `ERROR` comme des
passes **distinctes** du pipeline : un middleware `PRE_REQUEST` n'enveloppe
pas la requête réseau dans un `try { await next(); } catch`, et à l'étape
`ERROR`, `ctx.error` est déjà renseigné tandis que `next()` ne lève pas
d'exception (les exceptions levées à l'intérieur d'un middleware `ERROR` sont
interceptées par `HttpClient` afin de préserver l'erreur de transport
d'origine). Sur le transport HTTP, un middleware de l'étape `ERROR` qui
signale une nouvelle tentative d'authentification déclenche exactement
**un** renvoi de la requête lorsque la session `auth:revision` n'a pas changé
(voir [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> La logique de réessai, la mise en cache et le coupe-circuit
> (*circuit-breaking*) ne sont **pas** des middlewares dans ce package —
> voir [Ce qui n'est pas un middleware](#not-middleware).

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

La configuration propre à chaque middleware passée à
`client.use(mw, config?, stage?)` est de type `Partial<MiddlewareConfig>`
(chaque champ, y compris `name`, est optionnel) :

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

`client.use(middleware, config?, stage?)` enregistre un middleware et
retourne `this` (chaînable). Disponible sur `HttpClient` et
`WebSocketClient`. Par défaut, `stage` vaut `MiddlewareStage.PRE_REQUEST`.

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

Vous pouvez également construire un pipeline à l'avance et le passer en
option. L'option `middleware` attend un **unique** `IMiddlewareManager`
(une instance de `MiddlewarePipeline`) — **et non un tableau** :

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

**`createClient()` / `NetronClient` ne possède pas d'option de middleware.**
L'API de haut niveau `createClient()` / `NetronClient` n'expose **aucune**
option de middleware. Pour enregistrer des middlewares, instanciez directement
un `HttpClient` ou un `WebSocketClient` et utilisez `.use(...)` (ou l'option
de pipeline `middleware` ci-dessus).

## Middlewares intégrés {#built-in-middleware}

La plupart des fabriques peuvent être importées depuis la racine du package
(`@omnitron-dev/netron-browser`). Les deux assistants d'**erreur**
d'authentification sont uniquement disponibles via le sous-chemin `/middleware`
— cela est précisé dans leur section respective.

### `createAuthMiddleware` {#createauthmiddleware}

Joint le jeton d'authentification aux requêtes sortantes à l'étape
**pre-request**. `tokenProvider` est requis ; tout le reste est optionnel.
Une stratégie `transport` (bearer / cookie / hybrid) peut être fournie pour le
mode cookie T#176 ; si elle est omise, un transport bearer est synthétisé à
partir des options historiques `headerName` / `tokenPrefix`.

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

| Option | Défaut | Notes |
| ------ | ------ | ----- |
| `tokenProvider` | — | **Requis.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (synthétisé) | Stratégie `IClientTokenTransport` ; cookie/hybrid définissent `credentials: 'include'` |
| `headerName` | `'Authorization'` | Option historique bearer uniquement ; ignorée si `transport` est fourni |
| `tokenPrefix` | `'Bearer '` | Option historique bearer uniquement ; ignorée si `transport` est fourni |
| `skipServices` | `[]` | Noms de services à ignorer |
| `skipMethods` | `[]` | Paires `service.method` à ignorer |

Assistants de fournisseur de jetons :

- `SimpleTokenProvider(token | () => string | null)` — encapsule une chaîne
  statique ou une fonction d'accès.
- `StorageTokenProvider(storage, key)` — lit depuis `localStorage` /
  `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importez depuis le **sous-chemin `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ces deux assistants ne sont pas
> réexportés depuis la racine du package.

Un middleware de l'étape **error** qui gère les échecs d'authentification :
en cas d'erreur 401, il vérifie que `auth:revision` correspond toujours à
`authClient.getSessionRevision()` avant et après `refreshToken()` (afin qu'une
erreur 401 obsolète issue d'une session précédente n'efface ni ne réessaie
jamais sur une session plus récente) et signale une nouvelle tentative (le
transport HTTP renvoie la requête une fois) ; les codes 403 et 429 remontent
via des callbacks (en utilisant la fenêtre `retryAfterMs` / `Retry-After`
analysée sur 429/503). Enregistrez-le sur l'étape `ERROR`.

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

| Option | Défaut | Notes |
| ------ | ------ | ----- |
| `authClient` | — | **Requis.** `AuthenticationClient` utilisé pour le rafraîchissement |
| `onSessionExpired` | — | Appelé sur 401 lorsque le rafraîchissement échoue |
| `onAccessDenied` | — | Appelé sur 403 avec `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Appelé sur 429 avec `retryAfter` en secondes |
| `maxRetries` | `1` | Nombre maximal de tentatives de rafraîchissement et de réessai |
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

Le sous-chemin `/middleware` exporte également les assistants de
classification `errorStatus(error)`, `isAuthError(error)` et
`isRateLimitError(error)` (`errorStatus` et `isAuthError` sont aussi
réexportés depuis `@omnitron-dev/prism/netron`), ainsi que les constantes de
noms d'événements `AuthErrorEvents` émis lorsque `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Journalise les métadonnées des requêtes, les réponses ou les erreurs selon
l'étape sur laquelle il est enregistré. Comme `PRE_REQUEST`, l'envoi sur le
transport, `POST_RESPONSE` et `ERROR` s'exécutent comme des passes distinctes
du pipeline, l'enregistrer sur `PRE_REQUEST` journalise avant la transmission
(et ne couvre pas la latence du transport) ; enregistrez des gestionnaires
distincts ou passez-le à `POST_RESPONSE` / `ERROR` selon vos besoins.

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

| Option | Défaut | Notes |
| ------ | ------ | ----- |
| `logger` | `new ConsoleLogger()` | Tout `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Inclut `ctx.args` — à éviter en production |
| `logResponsePayload` | `false` | Inclut `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Également exportés : l'interface `Logger`, la classe `ConsoleLogger` et le
type `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mesure l'exécution d'une étape de middleware via l'API `performance`,
l'enregistre dans un collecteur et peut signaler les durées lentes. Comme
l'exécution du transport a lieu entre les passes `PRE_REQUEST` et
`POST_RESPONSE` plutôt qu'à l'intérieur du `next()` de `PRE_REQUEST`, utilisez
`ctx.timing.start` dans un gestionnaire `POST_RESPONSE` pour mesurer la
latence de transport de bout en bout.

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

| Option | Défaut | Notes |
| ------ | ------ | ----- |
| `collector` | — | `MetricsCollector` ; `InMemoryMetricsCollector` fourni |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` à chaque appel |
| `slowThreshold` | — | Seuil en ms pour le callback d'appel lent |
| `onSlowRequest` | console.warn | Appelé lorsque `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Également exportés : les types `MetricsCollector` / `PerformanceMetrics` et
`InMemoryMetricsCollector` (racine du package). Pour observer les entrées
`performance.measure` émises, `createPerformanceObserver(cb)` est également
disponible, exporté uniquement depuis le sous-chemin `/middleware`
(`@omnitron-dev/netron-browser/middleware`), et non depuis la racine du
package.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un assistant de l'étape **error** qui normalise les erreurs selon une
structure `NormalizedError` cohérente et associe (en option) des codes à des
messages destinés à l'utilisateur. Enregistrez-le sur `MiddlewareStage.ERROR`
(notez que `HttpClient` et `WebSocketClient` exécutent `ERROR` comme une
passe distincte avec `ctx.error` déjà défini plutôt que de lever une exception
depuis `next()`, inspectez donc directement `ctx.error` lorsque vous écrivez
un middleware d'erreur personnalisé) :

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| Option | Défaut | Notes |
| ------ | ------ | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Appelé avec l'erreur normalisée |
| `includeStack` | `true` | Inclure `error.stack` |
| `includeContext` | `true` | Inclure `service` / `method` |
| `errorMessages` | `{}` | Table de correspondance code d'erreur → message |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Également exportés : `defaultErrorTransformer`, `CommonErrorMessages` et les
gardes `isRetryableError`, `isClientError` et `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware de pré-requête pour l'authentification en mode cookie (T#176). Lit
le cookie CSRF et le renvoie dans l'en-tête `X-CSRF-Token` (double
soumission). Sans effet hors du navigateur ou avant que le cookie ne soit
défini.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Option | Défaut | Notes |
| ------ | ------ | ----- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF à lire |
| `headerName` | `'X-CSRF-Token'` | En-tête dans lequel le renvoyer |
| `skipMethods` | `[]` | Paires `service.method` exemptées par le serveur |

Enregistrez-le aux côtés de `createAuthMiddleware` lorsque vous utilisez le
transport de jeton par cookie ; le mode bearer n'en a pas besoin.

## Middlewares personnalisés {#custom-middleware}

Toute fonction `(ctx, next)` convient. Lisez ou modifiez
`ctx.request.headers` avant `next()` ; inspectez `ctx.response` / `ctx.error`
après.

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

**Court-circuiter le transport lors d'un succès en cache** (définissez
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

**Étiquetage des erreurs pour Sentry** (enregistrez-le sur l'étape `ERROR` et
inspectez directement `ctx.error` — les erreurs de transport sont transmises
via `ctx.error`, et non levées par `next()`) :

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Restreindre à des services ou méthodes spécifiques** via la configuration
(`methods` correspond au nom simple de la méthode `ctx.method`, et non à
`service.method`) :

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Règles d'ordonnancement {#ordering-rules}

Au sein d'une étape, la valeur de `priority` la plus faible s'exécute en
premier (`100` par défaut). Les middlewares ciblés par service ou par méthode
sont fusionnés avec les middlewares globaux et l'ensemble est retrié par
priorité. Voici un ordonnancement typique :

| Étape | Priorité | Middleware | Raison |
| ----- | -------- | ---------- | ------ |
| pre-request | 10 | Auth | Joindre le jeton avant le transport |
| pre-request | 20 | CSRF | Joindre l'en-tête CSRF (mode cookie) |
| pre-request | 30 | Timing (début) | Encadrer l'appel |
| pre-request | 50 | Tenant / contexte | Autres attributs de requête |
| post-response | 30 | Journalisation | Journalisation finale |
| post-response | 50 | Timing (enregistrement) | Enregistrer la latence |
| error | 10 | Gestionnaire d'erreurs d'authentification | Rafraîchir + réessayer sur 401 |
| error | 100 | Transformation d'erreurs | Normaliser l'erreur levée |
| error | 200 | Sentry | Signaler, puis relancer l'erreur |

## Ce qui n'est pas un middleware {#not-middleware}

Certaines fonctionnalités qui *ressemblent* à des middlewares sont configurées
ailleurs dans ce paquet — ne cherchez pas de fabriques de middlewares
pour elles.

### Réessais — une option de `HttpClient` {#retry--an-httpclient-option}

La réexécution des requêtes n'est **pas** un middleware. C'est une option
intégrée de `HttpClient` : définissez `retry: true` et `maxRetries`, et
marquez chaque appel réessayable avec `{ idempotent: true }` (`HttpClient`
ne réessaie jamais automatiquement un appel non idempotent). Le délai
d'attente est exponentiel (`2^n × 1000ms`), respecte l'en-tête HTTP
`429` / `503` `Retry-After` (`retryAfterMs`), et s'applique **uniquement au
transport HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Consultez [Client navigateur](./browser.md) pour la liste complète des options du client.

### Coupe-circuit et mise en cache — l'interface HTTP fluide {#circuit-breaking--caching--the-fluent-http-interface}

Le coupe-circuit et la mise en cache des réponses résident dans
l'**interface HTTP fluide avancée** (`HttpRemotePeer` / `FluentInterface`,
la même surface que `@omnitron-dev/netron-http-core`), et non dans le
pipeline de middlewares :

- **Mise en cache** — `HttpCacheManager`, `CacheOptions` (et le
  constructeur fluide par appel `.cache({ ... })`).
- **Coupe-circuit** — `CircuitBreakerOptions`.
- **Réessai fluide** — `RetryOptions` avec un champ `attempts` (par exemple
  `.retry({ attempts: 3 })`). Notez que ce champ `attempts` est l'option
  de réessai *fluide* — il est sans lien avec les options `retry`/`maxRetries`
  de `HttpClient` ci-dessus, et il n'existe pas de middleware de réessai.

Ces éléments sont exportés depuis la racine du paquet pour un usage avancé
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Ils sont
documentés avec l'interface fluide, et non ici.

## Bonnes pratiques {#best-practices}

- **Exécutez toujours `await next()`.** Les appels sans attente
  (fire-and-forget) rompent l'ordre d'exécution et perdent la réponse ou
  l'erreur.
- **Initialisez `ctx.request.headers` avant d'y écrire.** Les deux peuvent
  être `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Relancez l'erreur dans un middleware d'erreur**, à moins que vous ne la
  récupériez réellement — absorber l'erreur masque les défaillances.
- **Nommez votre middleware.** `config.name` apparaît dans les métriques
  par middleware du pipeline (`getMetrics()`).
- **Ne journalisez pas les charges utiles en production.** Laissez
  `logRequestPayload` désactivé, ou utilisez `skipServices` / `skipMethods`
  pour les appels sensibles.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md) — options de `HttpClient`, y compris `retry` / `maxRetries`
- [Authentification](./auth.md) — `AuthenticationClient`, transports de jetons, mode cookie
- [Gestion des erreurs](./errors.md) — types et codes d'erreur
- [Transports](./transports.md) — ce que les middlewares encapsulent
