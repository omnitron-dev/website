---
sidebar_position: 5
id: "fr/frontend/netron/middleware"
slug: "/fr/docs/frontend/netron/middleware"
title: "Intergiciels"
description: "Pipeline de middleware en trois étapes, middlewares intégrés et middlewares personnalisés."
locale: "fr"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Intergiciels {#middleware}

Le pipeline de middleware s'exécute autour de chaque appel RPC —
authentification, journalisation, mesure du temps d'exécution, transformation
d'erreurs, protection CSRF, hooks personnalisés. Il comporte trois étapes,
avec un ordre de priorité au sein de chacune.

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Avant l'appel de transport | Ajouter l'en-tête d'authentification, ajouter le jeton CSRF, démarrer le chronométrage |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Après un appel de transport réussi | Journaliser/mesurer la réponse, lire les en-têtes de réponse |
| `error` | `MiddlewareStage.ERROR` | Après qu'un transport a levé une erreur | Rafraîchir le jeton et réessayer (auth), transformer les erreurs |

Au sein d'une étape, la valeur de `priority` la plus faible s'exécute en
premier (`100` par défaut). `HttpClient` et `WebSocketClient` exécutent
`PRE_REQUEST`, l'appel de transport, `POST_RESPONSE` et `ERROR` comme des
passes de pipeline **distinctes** — un middleware `PRE_REQUEST` n'enveloppe
pas la requête réseau dans un `try { await next(); } catch`, et à l'étape
`ERROR`, `ctx.error` est déjà renseigné tandis que `next()` ne lève pas
d'exception (les exceptions levées à l'intérieur d'un middleware `ERROR` sont
interceptées par `HttpClient` afin de préserver l'erreur de transport
d'origine). Sur le transport HTTP, un middleware de l'étape `ERROR` qui
signale une nouvelle tentative d'authentification déclenche au maximum **un**
nouvel envoi de la requête lorsque la session `auth:revision` n'a pas changé
**et** que soit le serveur a renvoyé une enveloppe Titan 401 pré-RPC explicite
(sans `id`, `success` ni `data`), soit l'appel a été marqué
`idempotent: true`. Une réponse HTTP 401 vide ou un échec RPC nécessite
`idempotent: true`, et une erreur levée dans un middleware `POST_RESPONSE` ne
rejoue jamais un RPC réussi (voir
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> La gestion des nouvelles tentatives (retry), la mise en cache et le
> coupe-circuit (circuit-breaking) ne sont **pas** des middlewares dans ce
> paquet — voir [Ce qui n'est pas un middleware](#not-middleware).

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

La configuration par middleware passée à `client.use(mw, config?, stage?)` est
de type `Partial<MiddlewareConfig>` (chaque champ, y compris `name`, est
optionnel) :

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

`client.use(middleware, config?, stage?)` enregistre un middleware et retourne
`this` (chaînable). Disponible sur `HttpClient` et `WebSocketClient`. `stage`
vaut par défaut `MiddlewareStage.PRE_REQUEST`.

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

Vous pouvez aussi construire un pipeline à l'avance et le passer en option.
L'option `middleware` attend un **unique** `IMiddlewareManager` (une instance
de `MiddlewarePipeline`) — **et non un tableau** :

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

**`createClient()` / `NetronClient` ne dispose d'aucune option `middleware`.**
L'API haut niveau `createClient()` / `NetronClient` n'expose **aucune** option
de middleware. Pour enregistrer un middleware, instanciez directement un
`HttpClient` ou un `WebSocketClient` et utilisez `.use(...)` (ou l'option
de pipeline `middleware` ci-dessus).

## Middlewares intégrés {#built-in-middleware}

La plupart des fabriques peuvent être importées depuis la racine du paquet
(`@omnitron-dev/netron-browser`). Les deux utilitaires d'**erreur**
d'authentification ne sont disponibles que sur le sous-chemin `/middleware` —
ils sont signalés comme tels ci-dessous.

### `createAuthMiddleware` {#createauthmiddleware}

Ajoute le jeton d'authentification aux requêtes sortantes à l'étape
**pre-request**. `tokenProvider` est requis ; tout le reste est optionnel. Une
stratégie `transport` (`bearer` / `cookie` / `hybrid`) peut être fournie pour
le mode cookie T#176 ; si elle est omise, un transport bearer est synthétisé à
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

| Option | Valeur par défaut | Remarques |
| ------ | ----------------- | --------- |
| `tokenProvider` | — | **Requis.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (synthétisé) | Stratégie `IClientTokenTransport` ; `cookie`/`hybrid` définissent `credentials: 'include'` |
| `headerName` | `'Authorization'` | Mode bearer historique uniquement ; ignoré lorsque `transport` est fourni |
| `tokenPrefix` | `'Bearer '` | Mode bearer historique uniquement ; ignoré lorsque `transport` est fourni |
| `skipServices` | `[]` | Noms de services à ignorer |
| `skipMethods` | `[]` | Paires `service.method` à ignorer |

Utilitaires de fournisseur de jetons :

- `SimpleTokenProvider(token | () => string | null)` — encapsule une chaîne
  statique ou une fonction d'accès.
- `StorageTokenProvider(storage, key)` — lit depuis `localStorage` /
  `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> À importer depuis le **sous-chemin `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Ces deux utilitaires ne sont pas
> réexportés depuis la racine du paquet.

Un middleware de l'étape **error** qui gère les échecs d'authentification :
sur une erreur 401, il vérifie que `auth:revision` correspond toujours à
`authClient.getSessionRevision()` avant et après `refreshToken()` (afin qu'une
erreur 401 obsolète provenant d'une session précédente ne réinitialise jamais
une session plus récente ni ne relance de requête dedans) et signale une
nouvelle tentative. Le transport HTTP ne réexpédie la requête qu'une seule fois
uniquement lorsque l'échec était une enveloppe Titan 401 pré-RPC explicite ou
que l'invocation porte `idempotent: true` (les réponses HTTP 401 vides et les
erreurs RPC exigent `idempotent: true`, et les échecs `POST_RESPONSE` ne
rejouent jamais un appel validé). Les codes 403 et 429 remontent via des
callbacks (en utilisant la fenêtre `retryAfterMs` / `Retry-After` analysée sur
429/503). Enregistrez-le à l'étape `ERROR`.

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

| Option | Valeur par défaut | Remarques |
| ------ | ----------------- | --------- |
| `authClient` | — | **Requis.** `AuthenticationClient` utilisé pour le rafraîchissement |
| `onSessionExpired` | — | Appelé sur 401 lorsque le rafraîchissement échoue |
| `onAccessDenied` | — | Appelé sur 403 avec `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Appelé sur 429 avec `retryAfter` en secondes |
| `maxRetries` | `1` | Nombre maximal de tentatives de rafraîchissement et de réessai |
| `retryStatusCodes` | `[401]` | Codes qui déclenchent le rafraîchissement et le réessai |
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

Le sous-chemin `/middleware` exporte également les utilitaires de
classification `errorStatus(error)` (qui inspecte
`TitanError.responseStatus` avant la propriété mappée `httpStatus`),
`isAuthError(error)` et `isRateLimitError(error)` (`errorStatus` et
`isAuthError` sont aussi réexportés depuis `@omnitron-dev/prism/netron`),
ainsi que les constantes de noms d'événements `AuthErrorEvents` émises
lorsque `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Journalise les métadonnées des requêtes, les réponses ou les erreurs selon
l'étape à laquelle il est enregistré. Comme `PRE_REQUEST`, l'envoi sur le
transport, `POST_RESPONSE` et `ERROR` s'exécutent en passes de pipeline
distinctes, l'enregistrement en `PRE_REQUEST` journalise avant la transmission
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

| Option | Valeur par défaut | Remarques |
| ------ | ----------------- | --------- |
| `logger` | `new ConsoleLogger()` | Tout `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Inclut `ctx.args` — à éviter en production |
| `logResponsePayload` | `false` | Inclut `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : l'interface `Logger`, la classe `ConsoleLogger` et le
type `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mesure l'exécution des étapes de middleware via l'API `performance`,
enregistre les mesures dans un collecteur et peut signaler les durées lentes.
Comme l'exécution du transport se déroule entre les passes `PRE_REQUEST` et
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

| Option | Valeur par défaut | Remarques |
| ------ | ----------------- | --------- |
| `collector` | — | `MetricsCollector` ; `InMemoryMetricsCollector` est fourni |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` par appel |
| `slowThreshold` | — | Seuil en ms pour le callback d'appel lent |
| `onSlowRequest` | console.warn | Appelé lorsque `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : les types `MetricsCollector` / `PerformanceMetrics`
et `InMemoryMetricsCollector` (racine du paquet). Pour observer les entrées
`performance.measure` émises, il existe également
`createPerformanceObserver(cb)`, exporté uniquement depuis le sous-chemin
`/middleware` (`@omnitron-dev/netron-browser/middleware`), et non depuis la
racine du paquet.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un utilitaire de l'étape **error** qui normalise les erreurs selon une
structure cohérente `NormalizedError` et (optionnellement) associe les codes
à des messages destinés aux utilisateurs. Enregistrez-le sur
`MiddlewareStage.ERROR` (notez que `HttpClient` et `WebSocketClient`
exécutent `ERROR` comme une passe distincte avec `ctx.error` déjà défini
plutôt que de lever une exception depuis `next()`, inspectez donc directement
`ctx.error` lorsque vous écrivez un middleware personnalisé pour l'étape
d'erreur) :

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

| Option | Valeur par défaut | Remarques |
| ------ | ----------------- | --------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Appelé avec l'erreur normalisée |
| `includeStack` | `true` | Inclure `error.stack` |
| `includeContext` | `true` | Inclure `service` / `method` |
| `errorMessages` | `{}` | Table de correspondance code d'erreur → message |
| `skipServices` / `skipMethods` | `[]` | Listes d'exclusion |

Sont également exportés : `defaultErrorTransformer`, `CommonErrorMessages`,
ainsi que les gardes `isRetryableError`, `isClientError` et `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware `pre-request` pour l'authentification en mode cookie (T#176). Lit
le cookie CSRF et le renvoie dans l'en-tête `X-CSRF-Token` (double
soumission). Sans effet hors navigateur ou avant que le cookie ne soit défini.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Option | Valeur par défaut | Remarques |
| ------ | ----------------- | --------- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF à lire |
| `headerName` | `'X-CSRF-Token'` | En-tête dans lequel le renvoyer |
| `skipMethods` | `[]` | Paires `service.method` exemptées par le serveur |

Enregistrez-le aux côtés de `createAuthMiddleware` lorsque vous utilisez le
transport de jeton par cookie ; le mode bearer n'en a pas besoin.

## Middlewares personnalisés {#custom-middleware}

N'importe quelle fonction `(ctx, next)` convient. Lisez ou modifiez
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

### Motifs utiles {#useful-patterns}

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

**Étiquetage des erreurs pour Sentry** (enregistrez à l'étape `ERROR` et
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

**Restreindre à certains services/méthodes** via la configuration (`methods`
correspond au nom de méthode nu `ctx.method`, et non à `service.method`) :

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Règles d'ordonnancement {#ordering-rules}

Au sein d'une étape, la valeur de `priority` la plus faible s'exécute en
premier (`100` par défaut). Les middlewares portés par un service ou une
méthode sont fusionnés avec les middlewares globaux et l'ensemble est retrié
par priorité. Un ordonnancement typique :

| Étape | Priorité | Middleware | Raison |
| ----- | -------- | ---------- | ------ |
| pre-request | 10 | Auth | Attacher le jeton avant le transport |
| pre-request | 20 | CSRF | Attacher l'en-tête CSRF (mode cookie) |
| pre-request | 30 | Timing (start) | Encadrer l'appel |
| pre-request | 50 | Tenant / contexte | Autres attributs de requête |
| post-response | 30 | Logging | Journalisation finale |
| post-response | 50 | Timing (record) | Enregistrer la latence |
| error | 10 | Gestionnaire d'erreur auth | Rafraîchir et réessayer sur 401 |
| error | 100 | Error transform | Normaliser l'erreur levée |
| error | 200 | Sentry | Signaler, puis relancer |

## Ce qui n'est pas un middleware {#not-middleware}

Certaines fonctionnalités qui *ressemblent* à des middlewares sont configurées
ailleurs dans ce package — ne cherchez pas de fabriques de middleware
pour celles-ci.

### Nouvelle tentative — une option d'`HttpClient` {#retry--an-httpclient-option}

La nouvelle tentative de requête n'est **pas** un middleware. C'est une option
intégrée d'`HttpClient` : définissez `retry: true` et `maxRetries`, puis marquez chaque
appel réessayable avec `{ idempotent: true }` (`HttpClient` ne réessaye jamais
automatiquement un appel non idempotent). Le délai d'attente est exponentiel
(`2^n × 1000ms`), respecte l'en-tête `Retry-After` des réponses HTTP `429` / `503` (`retryAfterMs`),
et s'applique **uniquement au transport HTTP**.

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

### Disjoncteur et mise en cache — l'interface HTTP fluide {#circuit-breaking--caching--the-fluent-http-interface}

Le disjoncteur et la mise en cache des réponses résident dans **l'interface
HTTP fluide avancée** (`HttpRemotePeer` / `FluentInterface`,
la même surface que `@omnitron-dev/netron-http-core`), et non dans le
pipeline de middlewares :

- **Mise en cache** — `HttpCacheManager`, `CacheOptions` (ainsi que le
  constructeur fluide par appel `.cache({ ... })`).
- **Disjoncteur** — `CircuitBreakerOptions`.
- **Nouvelle tentative fluide** — `RetryOptions` avec un champ `attempts`
  (par exemple `.retry({ attempts: 3 })`). Notez que ce champ `attempts` est
  l'option de nouvelle tentative *fluide* — elle est sans rapport avec les options
  `retry`/`maxRetries` d'`HttpClient` ci-dessus, et il n'existe
  pas de middleware de nouvelle tentative.

Ces éléments sont exportés depuis la racine du package pour un usage avancé
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Ils sont
documentés avec l'interface fluide, et non ici.

## Bonnes pratiques {#best-practices}

- **Faites toujours `await next()`.** Un appel sans attente (*fire-and-forget*) rompt l'ordre d'exécution et
  perd la réponse ou l'erreur.
- **Initialisez `ctx.request.headers` avant d'y écrire.** Les deux peuvent être
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Relancez l'erreur dans un middleware d'erreur**, sauf si vous la récupérez réellement —
  absorber l'erreur masque les défaillances.
- **Nommez vos middlewares.** `config.name` apparaît dans les
  métriques par middleware du pipeline (`getMetrics()`).
- **Ne journalisez pas les charges utiles en production.** Laissez `logRequestPayload`
  désactivé, ou utilisez `skipServices` / `skipMethods` pour les appels sensibles.

## Voir aussi {#see-also}

- [Client navigateur](./browser.md) — options d'`HttpClient`, notamment `retry` / `maxRetries`
- [Authentification](./auth.md) — `AuthenticationClient`, transports de jetons, mode cookie
- [Gestion des erreurs](./errors.md) — types et codes d'erreur
- [Transports](./transports.md) — ce que le middleware enveloppe
