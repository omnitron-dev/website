---
sidebar_position: 5
id: "fr/frontend/netron/middleware"
slug: "/fr/docs/frontend/netron/middleware"
title: "Les middlewares"
description: "Pipeline de middlewares en trois étapes, middlewares intégrés et middlewares personnalisés."
locale: "fr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# Les middlewares {#middleware}

Le pipeline de middlewares s'exécute autour de chaque invocation RPC : authentification, journalisation, mesure du temps, transformation d'erreurs, CSRF, hooks personnalisés. Il comporte trois étapes, chacune ordonnée par priorité.

Dans `@omnitron-dev/netron-browser`, les middlewares sont des **fonctions fabriques qui renvoient une `MiddlewareFunction`** : il n'existe pas de classes de middleware. Vous les enregistrez sur un `HttpClient` ou un `WebSocketClient` (et non sur `NetronClient` — voir [Enregistrement des middlewares](#registering-middleware)).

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

| Étape | Constante | Moment d'exécution | Usages typiques |
| ----- | --------- | ------------------ | --------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Avant l'appel de transport | Ajouter l'en-tête d'authentification, ajouter le jeton CSRF, démarrer le chronométrage |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Après un appel de transport réussi | Journaliser/mesurer la réponse, lire les en-têtes de réponse |
| `error` | `MiddlewareStage.ERROR` | Après une exception levée par le transport | Rafraîchir le jeton et réessayer (authentification), transformer les erreurs |

Au sein d'une même étape, la valeur de `priority` la plus faible s'exécute en premier (`100` par défaut). `HttpClient` et `WebSocketClient` exécutent `PRE_REQUEST`, l'appel de transport, `POST_RESPONSE` et `ERROR` comme des passes de pipeline **distinctes** : un middleware `PRE_REQUEST` n'enveloppe pas la requête réseau dans un bloc `try { await next(); } catch`, et à l'étape `ERROR`, `ctx.error` est déjà renseigné tandis que `next()` ne lève pas d'exception (les exceptions levées à l'intérieur d'un middleware `ERROR` sont interceptées par `HttpClient` afin de préserver l'erreur de transport d'origine). Sur le transport HTTP, un middleware de l'étape `ERROR` qui signale une nouvelle tentative d'authentification déclenche au plus **un** nouvel envoi de la requête lorsque la session `auth:revision` n'a pas changé **et** que soit le serveur a renvoyé une enveloppe Titan 401 pré-RPC explicite (sans `id`, `success` ni `data`), soit l'appel a été marqué `idempotent: true`. Une réponse HTTP 401 vide ou un échec RPC nécessite `idempotent: true`, et une erreur levée dans un middleware `POST_RESPONSE` ne rejoue jamais un RPC réussi (voir [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Les mécanismes de nouvelle tentative (retry), de mise en cache et de disjoncteur (circuit-breaking) ne sont **pas** des middlewares dans ce paquet — voir [Ce qui n'est pas un middleware](#not-middleware).

## Structure d'un middleware {#middleware-shape}

Un middleware est une simple fonction : `(ctx, next) => …`. Appelez `await next()` pour exécuter le reste de la chaîne.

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

La configuration par middleware passée à `client.use(mw, config?, stage?)` est de type `Partial<MiddlewareConfig>` (chaque champ, y compris `name`, est facultatif) :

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

`client.use(middleware, config?, stage?)` enregistre un middleware et renvoie `this` (chaînable). Disponible sur `HttpClient` et `WebSocketClient`. Par défaut, `stage` vaut `MiddlewareStage.PRE_REQUEST`.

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

Vous pouvez aussi construire un pipeline à l'avance et le passer en option. L'option `middleware` est un **unique** `IMiddlewareManager` (une instance de `MiddlewarePipeline`) — et **non un tableau** :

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

**`createClient()` / `NetronClient` ne dispose d'aucune option middleware.** L'API de haut niveau `createClient()` / `NetronClient` n'expose **aucune** option de middleware. Pour enregistrer un middleware, instanciez directement un `HttpClient` ou un `WebSocketClient` et utilisez `.use(...)` (ou l'option de pipeline `middleware` ci-dessus).

## Middlewares intégrés {#built-in-middleware}

La plupart des fabriques peuvent être importées depuis la racine du paquet (`@omnitron-dev/netron-browser`). Les deux assistants d'**erreur** d'authentification se trouvent uniquement sur le sous-chemin `/middleware` — ils sont signalés au fil du texte.

### `createAuthMiddleware` {#createauthmiddleware}

Ajoute le jeton d'authentification aux requêtes sortantes lors de l'étape **pre-request**. `tokenProvider` est requis ; tout le reste est facultatif. Une stratégie `transport` (bearer / cookie / hybrid) peut être fournie pour le mode cookie T#176 ; si elle est omise, un transport bearer est synthétisé à partir des anciennes options `headerName` / `tokenPrefix`.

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

| Option | Valeur par défaut | Notes |
| ------ | ----------------- | ----- |
| `tokenProvider` | — | **Requis.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (synthétisé) | Stratégie `IClientTokenTransport` ; les modes cookie/hybrid définissent `credentials: 'include'` |
| `headerName` | `'Authorization'` | Ancien mode bearer uniquement ; ignoré lorsque `transport` est fourni |
| `tokenPrefix` | `'Bearer '` | Ancien mode bearer uniquement ; ignoré lorsque `transport` est fourni |
| `skipServices` | `[]` | Noms de services à ignorer |
| `skipMethods` | `[]` | Paires `service.method` à ignorer |

Assistants pour fournisseur de jetons :

- `SimpleTokenProvider(token | () => string | null)` — encapsule une chaîne statique ou une fonction d'accès.
- `StorageTokenProvider(storage, key)` — lit depuis `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importez depuis le **sous-chemin `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Ces deux assistants ne sont pas réexportés depuis la racine du paquet.

Un middleware d'étape **error** qui gère les échecs d'authentification : sur un code 401, il vérifie que `auth:revision` correspond toujours à `authClient.getSessionRevision()` avant et après `refreshToken()` (afin qu'un 401 obsolète d'une session précédente n'efface jamais une nouvelle session ni ne déclenche une nouvelle tentative dessus) et signale une nouvelle tentative. Le transport HTTP ne réexpédie la requête qu'une seule fois uniquement lorsque l'échec était une enveloppe Titan 401 pré-RPC explicite ou que l'invocation porte `idempotent: true` (les réponses HTTP 401 vides et les erreurs RPC exigent `idempotent: true`, et les échecs dans `POST_RESPONSE` ne rejouent jamais un appel validé). Le code 403 invoque `onAccessDenied`, et le code 429 invoque `onRateLimited` (en lisant `error.details?.retryAfter` en secondes ou `ctx.response?.headers?.['retry-after']`, avec `60` s par défaut ; il ne se déclenche pas sur `503` et ne lit pas `error.retryAfterMs`). Enregistrez-le sur l'étape `ERROR`.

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

| Option | Valeur par défaut | Notes |
| ------ | ----------------- | ----- |
| `authClient` | — | **Requis.** `AuthenticationClient` utilisé pour le rafraîchissement |
| `onSessionExpired` | — | Appelé sur un code 401 lorsque le rafraîchissement échoue |
| `onAccessDenied` | — | Appelé sur un code 403 avec `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Appelé sur un code 429 avec `retryAfter` en secondes |
| `maxRetries` | `1` | Nombre maximal de tentatives de rafraîchissement et de réessai |
| `retryStatusCodes` | `[401]` | Codes déclenchant un rafraîchissement suivi d'une nouvelle tentative |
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

Le sous-chemin `/middleware` exporte également les assistants de classification `errorStatus(error)` (qui inspecte `TitanError.responseStatus` avant le `httpStatus` mappé), `isAuthError(error)` et `isRateLimitError(error)` (`errorStatus` et `isAuthError` sont aussi réexportés depuis `@omnitron-dev/prism/netron`), ainsi que les constantes de noms d'événements `AuthErrorEvents` émises lorsque `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Journalise les métadonnées des requêtes et les réponses via un wrapper autour de `next()` (`try { await next(); } catch ...`). Comme `PRE_REQUEST`, l'envoi sur le transport, `POST_RESPONSE` et `ERROR` s'exécutent en passes de pipeline distinctes, son enregistrement dans `PRE_REQUEST` journalise avant la transmission (et ne couvre pas la latence du transport) et n'intercepte que les erreurs levées par les middlewares situés en aval dans cette même passe — il ne lit jamais `ctx.error`. Pour journaliser les échecs de transport ou RPC dans `MiddlewareStage.ERROR`, enregistrez un middleware d'erreur personnalisé qui inspecte directement `ctx.error`.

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

| Option | Valeur par défaut | Notes |
| ------ | ----------------- | ----- |
| `logger` | `new ConsoleLogger()` | Tout `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Inclure `ctx.args` — à éviter en production |
| `logResponsePayload` | `false` | Inclure `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : l'interface `Logger`, la classe `ConsoleLogger` et le type `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mesure l'exécution de l'étape du middleware via l'API `performance`, l'enregistre dans un collecteur et peut signaler les durées lentes. Comme l'exécution du transport se déroule entre les passes `PRE_REQUEST` et `POST_RESPONSE` plutôt qu'à l'intérieur du `next()` de `PRE_REQUEST`, utilisez `ctx.timing.start` dans un gestionnaire `POST_RESPONSE` pour mesurer la latence de transport de bout en bout.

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

| Option | Valeur par défaut | Notes |
| ------ | ----------------- | ----- |
| `collector` | — | `MetricsCollector` ; `InMemoryMetricsCollector` est fourni |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` par appel |
| `slowThreshold` | — | Seuil en ms pour le rappel d'appel lent |
| `onSlowRequest` | console.warn | Appelé lorsque `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : les types `MetricsCollector` / `PerformanceMetrics` et `InMemoryMetricsCollector` (à la racine du paquet). Pour observer les entrées `performance.measure` émises, il existe également `createPerformanceObserver(cb)`, exporté uniquement depuis le sous-chemin `/middleware` (`@omnitron-dev/netron-browser/middleware`), et non depuis la racine du paquet.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un assistant de style wrapper qui normalise les erreurs levées à l'intérieur de `try { return await next(); } catch (error)` vers une structure `NormalizedError` cohérente et associe (en option) les codes à des messages destinés à l'utilisateur.

:::warning{title="Pipelines de type wrapper uniquement"}
`createErrorTransformMiddleware` intercepte les erreurs levées par `next()` et ne lit **pas** `ctx.error`. Comme `HttpClient` et `WebSocketClient` exécutent `MiddlewareStage.ERROR` comme une passe distincte avec `ctx.error` déjà renseigné (en ignorant les erreurs levées par les gestionnaires `ERROR` et en relançant l'erreur de transport d'origine), enregistrer `createErrorTransformMiddleware` sur `HttpClient` ou `WebSocketClient` est sans effet. Sur ces clients, écrivez un gestionnaire `MiddlewareStage.ERROR` qui lit directement `ctx.error` (par exemple, pour effectuer un signalement vers Sentry) et appelez `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| Option | Valeur par défaut | Notes |
| ------ | ----------------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Appelé avec l'erreur normalisée |
| `includeStack` | `true` | Inclure `error.stack` |
| `includeContext` | `true` | Inclure `service` / `method` |
| `errorMessages` | `{}` | Table de correspondance code d'erreur → message |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : `defaultErrorTransformer`, `CommonErrorMessages`, ainsi que les gardes `isRetryableError`, `isClientError` et `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware de pré-requête pour l'authentification en mode cookie (T#176). Lit le cookie CSRF et le répercute dans l'en-tête `X-CSRF-Token` (double soumission). Sans effet en dehors du navigateur ou avant que le cookie ne soit défini.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Option | Valeur par défaut | Notes |
| ------ | ----------------- | ----- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF à lire |
| `headerName` | `'X-CSRF-Token'` | En-tête dans lequel le répercuter |
| `skipMethods` | `[]` | Paires `service.method` exemptées par le serveur |

Enregistrez-le aux côtés de `createAuthMiddleware` lorsque vous utilisez le transport de jetons par cookie ; le mode bearer n'en a pas besoin.

## Middlewares personnalisés {#custom-middleware}

N'importe quelle fonction `(ctx, next)` convient. Lisez ou modifiez `ctx.request.headers` avant `next()` ; inspectez `ctx.response` / `ctx.error` après.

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

**Ignorer le transport en cas de succès du cache** (définissez `skipRemaining` et renseignez `ctx.response`) :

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

**Étiquetage des erreurs pour Sentry** (enregistrez-le sur l'étape `ERROR` et inspectez directement `ctx.error` — les erreurs de transport sont transmises via `ctx.error` et ne sont pas levées par `next()`) :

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

**Restreindre à certains services/méthodes** via la configuration (`methods` correspond au nom nu de la méthode `ctx.method`, et non à `service.method`) :

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Règles d'ordonnancement {#ordering-rules}

Au sein d'une phase, une valeur `priority` plus faible s'exécute en premier (`100` par défaut).
Les middlewares de portée service et méthode sont fusionnés avec les
middlewares globaux et l'ensemble est retrié par priorité. Voici un
ordonnancement typique :

| Phase | Priorité | Middleware | Pourquoi |
| ----- | -------- | ---------- | -------- |
| pre-request | 10 | Authentification | Joindre le jeton avant le transport |
| pre-request | 20 | CSRF | Joindre l'en-tête CSRF (mode cookie) |
| pre-request | 30 | Chronométrage (début) | Encadrer l'appel |
| pre-request | 50 | Tenant / contexte | Autres attributs de requête |
| post-response | 30 | Journalisation | Journalisation finale |
| post-response | 50 | Chronométrage (enregistrement) | Enregistrer la latence |
| error | 10 | Gestionnaire d'erreur d'authentification | Rafraîchir + réessayer sur 401 |
| error | 100 | Transformation d'erreur | Normaliser l'erreur levée |
| error | 200 | Sentry | Signaler, puis relancer |

## Ce qui n'est pas un middleware {#not-middleware}

Certaines fonctionnalités qui *ressemblent* à des middlewares sont configurées
ailleurs dans ce package — ne cherchez pas de fabriques de middlewares
pour celles-ci.

### Nouvelle tentative — une option de `HttpClient` {#retry--an-httpclient-option}

La nouvelle tentative de requête n'est **pas** un middleware. Il s'agit d'une
option intégrée de `HttpClient` : définissez `retry: true` et `maxRetries`, et marquez chaque
appel réessayable avec `{ idempotent: true }` (`HttpClient` ne réessaye jamais automatiquement une
invocation non idempotente). `HttpClient` réessaye **uniquement les échecs
`fetch()` au niveau réseau** avec un délai exponentiel (`Math.min(2 ** attempt * 1000, 30_000)` ms) ;
il ne réessaye pas les réponses HTTP `429`/`503` et ne lit pas `retryAfterMs`. Pour
les nouvelles tentatives tenant compte des statuts `429`/`503` et les planchers `Retry-After` (`retryAfterMs`), utilisez
l'interface HTTP fluide (`RetryManager` / `.retry({ ... })`) ci-dessous.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Consultez [Client navigateur](./browser.md) pour la liste complète des options client.

### Coupe-circuit et mise en cache — l'interface HTTP fluide {#circuit-breaking--caching--the-fluent-http-interface}

Le coupe-circuit et la mise en cache des réponses se trouvent dans **l'interface
HTTP fluide avancée** (`HttpRemotePeer` / `FluentInterface`,
la même surface que `@omnitron-dev/netron-http-core`), et non dans le
pipeline de middlewares :

- **Mise en cache** — `HttpCacheManager`, `CacheOptions` (et le
  constructeur fluide par appel `.cache({ ... })`).
- **Coupe-circuit** — `CircuitBreakerOptions`.
- **Nouvelle tentative fluide** — `RetryOptions` avec un champ `attempts`
  (par ex. `.retry({ attempts: 3 })`). Notez que ce champ `attempts` est
  l'option de nouvelle tentative *fluide* — il est sans rapport avec les
  options `retry`/`maxRetries` de `HttpClient` ci-dessus, et il n'existe
  aucun middleware de nouvelle tentative.

Ces éléments sont exportés depuis la racine du package pour un usage avancé
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Ils sont
documentés avec l'interface fluide, et non ici.

## Bonnes pratiques {#best-practices}

- **Utilisez toujours `await next()`.** Les appels sans attente (« fire-and-forget ») brisent l'ordonnancement et
  perdent la réponse ou l'erreur.
- **Initialisez `ctx.request.headers` avant d'écrire.** Les deux peuvent être
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Observez `ctx.error` dans `MiddlewareStage.ERROR` sans vous attendre à un remplacement.**
  `HttpClient` et `WebSocketClient` ignorent les erreurs levées par les middlewares `ERROR`
  et relancent l'erreur de transport d'origine une fois la phase terminée.
- **Nommez vos middlewares.** `config.name` apparaît dans les
  métriques par middleware du pipeline (`getMetrics()`).
- **Ne journalisez pas les charges utiles en production.** Laissez `logRequestPayload`
  désactivé, ou utilisez `skipServices` / `skipMethods` pour les appels sensibles.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md) — options de `HttpClient`, y compris `retry` / `maxRetries`
- [Authentification](./auth.md) — `AuthenticationClient`, transports de jetons, mode cookie
- [Gestion des erreurs](./errors.md) — types et codes d'erreur
- [Transports](./transports.md) — ce que les middlewares encapsulent
