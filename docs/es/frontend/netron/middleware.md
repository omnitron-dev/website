---
sidebar_position: 5
id: "es/frontend/netron/middleware"
slug: "/es/docs/frontend/netron/middleware"
title: "Capa de middleware"
description: "Pipeline de middleware en tres etapas, middlewares integrados y middleware personalizado."
locale: "es"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# Capa de middleware {#middleware}

El pipeline de middleware se ejecuta alrededor de cada invocación RPC:
autenticación, registro de logs, medición de tiempos, transformación de errores, CSRF y hooks personalizados.
Tres etapas, con prioridad dentro de cada una.

Los middlewares en `@omnitron-dev/netron-browser` son **funciones
de fábrica que devuelven una `MiddlewareFunction`** — no existen
clases de middleware. Se registran en un `HttpClient` o
`WebSocketClient` (no en `NetronClient` — consulta
[Registro de middleware](#registering-middleware)).

## Pipeline de tres etapas {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Etapa | Constante | Cuándo se ejecuta | Usos típicos |
| ----- | --------- | ----------------- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Antes de la llamada de transporte | Adjuntar la cabecera de autenticación, adjuntar el token CSRF, iniciar la medición de tiempo |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Después de una llamada de transporte exitosa | Registrar o medir la respuesta, leer las cabeceras de respuesta |
| `error` | `MiddlewareStage.ERROR` | Después de que el transporte lance una excepción | Renovar el token y reintentar (autenticación), transformar errores |

Dentro de una etapa, un valor menor de `priority` se ejecuta primero (por defecto `100`). `HttpClient` y
`WebSocketClient` ejecutan `PRE_REQUEST`, la llamada de transporte, `POST_RESPONSE`
y `ERROR` como pasadas **separadas** del pipeline: un middleware de `PRE_REQUEST` no
envuelve la solicitud de red en un `try { await next(); } catch`, y en la
etapa `ERROR`, `ctx.error` ya está poblado mientras que `next()` no lanza excepciones
(las excepciones lanzadas dentro de un middleware de `ERROR` son capturadas por `HttpClient` para
preservar el error de transporte original). En el transporte HTTP, un middleware de la etapa `ERROR` que señala un reintento de autenticación
desencadena como máximo **un** reenvío de la solicitud cuando la sesión `auth:revision`
no ha cambiado **y** el servidor devolvió un sobre Titan 401 explícito previo a la RPC (sin `id`, `success` ni `data`) o la llamada se marcó con
`idempotent: true`. Un HTTP 401 vacío o un fallo RPC requiere
`idempotent: true`, y un error lanzado en un middleware de `POST_RESPONSE` nunca
vuelve a ejecutar una RPC exitosa (consulta
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> El reintento, el almacenamiento en caché y los disyuntores **no** son middleware en
> este paquete — consulta [Lo que no es middleware](#not-middleware).

## Estructura del middleware {#middleware-shape}

Un middleware es una función simple: `(ctx, next) => …`. Llama a
`await next()` para ejecutar el resto de la cadena.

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

El contexto (`ClientMiddlewareContext`):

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

La configuración por middleware que se pasa a `client.use(mw, config?, stage?)` es
`Partial<MiddlewareConfig>` (todos los campos, incluido `name`, son opcionales):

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

## Registro de middleware {#registering-middleware}

`client.use(middleware, config?, stage?)` registra un middleware
y devuelve `this` (encadenable). Está disponible en `HttpClient` y
`WebSocketClient`. El valor por defecto de `stage` es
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

O bien construye un pipeline de antemano y pásalo como opción. La opción `middleware`
es una **única** instancia de `IMiddlewareManager` (una instancia de `MiddlewarePipeline`),
**no un arreglo**:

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

**`createClient()` / `NetronClient` no tiene ninguna opción `middleware`.** La
API de alto nivel `createClient()` / `NetronClient` **no** expone ninguna
opción `middleware`. Para registrar middleware, instancia directamente un
`HttpClient` o `WebSocketClient` y utiliza `.use(...)` (o
la opción de pipeline `middleware` mostrada arriba).

## Middleware integrado {#built-in-middleware}

La mayoría de las fábricas se pueden importar desde la raíz del paquete
(`@omnitron-dev/netron-browser`). Los dos helpers de **error** de autenticación
residen únicamente en el subcamino `/middleware` — se indican en línea.

### `createAuthMiddleware` {#createauthmiddleware}

Adjunta el token de autenticación a las solicitudes salientes en la etapa
**pre-request**. `tokenProvider` es obligatorio; todo lo demás es opcional.
Se puede proporcionar una estrategia `transport` (bearer / cookie / hybrid)
para el modo cookie T#176; si se omite, se sintetiza un transporte bearer
a partir de las opciones heredadas `headerName` / `tokenPrefix`.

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

| Opción | Valor por defecto | Notas |
| ------ | ----------------- | ----- |
| `tokenProvider` | — | **Obligatorio.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (sintetizado) | Estrategia `IClientTokenTransport`; cookie/hybrid configuran `credentials: 'include'` |
| `headerName` | `'Authorization'` | Solo bearer heredado; se ignora cuando se proporciona `transport` |
| `tokenPrefix` | `'Bearer '` | Solo bearer heredado; se ignora cuando se proporciona `transport` |
| `skipServices` | `[]` | Nombres de servicio que se deben omitir |
| `skipMethods` | `[]` | Pares `service.method` que se deben omitir |

Helpers de proveedor de tokens:

- `SimpleTokenProvider(token | () => string | null)` — envuelve una
  cadena estática o una función getter.
- `StorageTokenProvider(storage, key)` — lee desde
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Impórtalo desde el **subcamino `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Estos dos helpers
> no se reexportan desde la raíz del paquete.

Un middleware de la etapa **error** que gestiona los fallos de autenticación: ante un 401,
verifica que `auth:revision` siga coincidiendo con `authClient.getSessionRevision()`
tanto antes como después de `refreshToken()` (de modo que un 401 obsoleto de una sesión anterior
nunca limpie ni reintente sobre una sesión más reciente) y señala un reintento. El transporte HTTP
reenvía una sola vez únicamente cuando el fallo fue un sobre Titan 401 explícito previo a la RPC
o la invocación incluye `idempotent: true` (las respuestas HTTP 401 vacías
y los errores RPC requieren `idempotent: true`, y los fallos de `POST_RESPONSE` nunca
vuelven a ejecutar una llamada confirmada). El código 403 invoca `onAccessDenied` y el 429 invoca
`onRateLimited` (leyendo `error.details?.retryAfter` en segundos o
`ctx.response?.headers?.['retry-after']`, con `60` s por defecto; no se dispara
con `503` ni lee `error.retryAfterMs`). Regístralo en la etapa `ERROR`.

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

| Opción | Valor por defecto | Notas |
| ------ | ----------------- | ----- |
| `authClient` | — | **Obligatorio.** `AuthenticationClient` utilizado para la renovación |
| `onSessionExpired` | — | Se invoca en 401 cuando falla la renovación |
| `onAccessDenied` | — | Se invoca en 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Se invoca en 429 con `retryAfter` en segundos |
| `maxRetries` | `1` | Número máximo de intentos de renovación y reintento |
| `retryStatusCodes` | `[401]` | Códigos que desencadenan renovación y reintento |
| `emitEvents` | `true` | Emite eventos en el cliente de autenticación |

También existe un atajo:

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

El subcamino `/middleware` también exporta los helpers de clasificación
`errorStatus(error)` (que inspecciona `TitanError.responseStatus` antes del
`httpStatus` mapeado), `isAuthError(error)` e `isRateLimitError(error)`
(`errorStatus` e `isAuthError` también se reexportan desde
`@omnitron-dev/prism/netron`), además de las constantes de nombres de eventos `AuthErrorEvents`
emitidas cuando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra los metadatos de la solicitud y las respuestas mediante un envoltorio alrededor de `next()` (`try { await
next(); } catch ...`). Dado que `PRE_REQUEST`, el envío por transporte,
`POST_RESPONSE` y `ERROR` se ejecutan como pasadas separadas del pipeline, registrarlo en
`PRE_REQUEST` escribe el log antes de la transmisión (y no abarca la latencia del transporte)
y solo captura errores lanzados por middlewares posteriores dentro de esa misma pasada
— nunca lee `ctx.error`. Para registrar fallos de transporte o RPC en
`MiddlewareStage.ERROR`, registra un middleware de error personalizado que inspeccione
`ctx.error` directamente.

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

| Opción | Valor por defecto | Notas |
| ------ | ----------------- | ----- |
| `logger` | `new ConsoleLogger()` | Cualquier `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Incluye `ctx.args` — evítalo en producción |
| `logResponsePayload` | `false` | Incluye `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: la interfaz `Logger`, la clase `ConsoleLogger` y el
tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mide la ejecución de la etapa de middleware mediante la API `performance`, registra los datos en un
recolector y puede marcar duraciones lentas. Dado que la ejecución del transporte ocurre entre
las pasadas `PRE_REQUEST` y `POST_RESPONSE` en lugar de dentro del `next()` de
`PRE_REQUEST`, utiliza `ctx.timing.start` en un manejador de `POST_RESPONSE` cuando midas
la latencia de transporte de extremo a extremo.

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

| Opción | Valor por defecto | Notas |
| ------ | ----------------- | ----- |
| `collector` | — | `MetricsCollector`; se incluye `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` por cada llamada |
| `slowThreshold` | — | Umbral en ms para el callback de llamadas lentas |
| `onSlowRequest` | console.warn | Se invoca cuando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: los tipos `MetricsCollector` / `PerformanceMetrics` y
`InMemoryMetricsCollector` (raíz del paquete). Para observar las entradas
`performance.measure` emitidas también existe `createPerformanceObserver(cb)`,
que se exporta únicamente desde el subcamino `/middleware`
(`@omnitron-dev/netron-browser/middleware`), no desde la raíz del paquete.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un helper de estilo envoltorio que normaliza los errores lanzados dentro de `try { return await next(); } catch (error)` en una estructura consistente `NormalizedError` y (opcionalmente) mapea códigos a mensajes orientados al usuario.

:::warning{title="Solo para pipelines de estilo envoltorio"}
`createErrorTransformMiddleware` captura los errores lanzados por `next()` y **no** lee `ctx.error`. Dado que `HttpClient` y `WebSocketClient` ejecutan `MiddlewareStage.ERROR` como una pasada separada con `ctx.error` ya poblado (descartando los errores lanzados por los manejadores de `ERROR` y volviendo a lanzar el error de transporte original), registrar `createErrorTransformMiddleware` en `HttpClient` o `WebSocketClient` no tiene efecto. En esos clientes, escribe un manejador de `MiddlewareStage.ERROR` que lea `ctx.error` directamente (por ejemplo, para informar a Sentry) y llama a `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`.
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

| Opción | Valor por defecto | Notas |
| ------ | ----------------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Se invoca con el error normalizado |
| `includeStack` | `true` | Incluye `error.stack` |
| `includeContext` | `true` | Incluye `service` / `method` |
| `errorMessages` | `{}` | Mapa de código de error → mensaje |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: `defaultErrorTransformer`, `CommonErrorMessages`
y los guardias `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware de pre-solicitud para autenticación en modo cookie (T#176). Lee la
cookie CSRF y la reenvía en la cabecera `X-CSRF-Token`
(doble envío). No hace nada fuera del navegador ni antes de que se establezca
la cookie.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opción | Valor por defecto | Notas |
| ------ | ----------------- | ----- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF que se debe leer |
| `headerName` | `'X-CSRF-Token'` | Cabecera en la que se reenvía |
| `skipMethods` | `[]` | Pares `service.method` que el servidor ha eximido |

Regístralo junto con `createAuthMiddleware` cuando utilices el
transporte de token por cookie; el modo bearer no lo necesita.

## Middleware personalizado {#custom-middleware}

Cualquier función `(ctx, next)` funciona. Lee o escribe `ctx.request.headers`
antes de `next()`; inspecciona `ctx.response` / `ctx.error` después.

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

### Patrones útiles {#useful-patterns}

**Omitir el transporte cuando hay un acierto en caché** (establece `skipRemaining` y
rellena `ctx.response`):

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

**Etiquetado de errores para Sentry** (regístralo en la etapa `ERROR` e inspecciona
`ctx.error` directamente — los errores de transporte se entregan mediante `ctx.error`, no
son lanzados por `next()`):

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

**Restringir a servicios/métodos específicos** mediante configuración (`methods` coincide con el
nombre simple del método `ctx.method`, no con `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Reglas de ordenamiento {#ordering-rules}

Dentro de una etapa, un valor menor de `priority` se ejecuta primero (el valor predeterminado es `100`).
Los middleware con alcance de servicio y de método se combinan con los middleware
globales y todo el conjunto se vuelve a ordenar por prioridad. Un orden
típico:

| Etapa | Prioridad | Middleware | Motivo |
| ----- | --------- | ---------- | ------ |
| pre-request | 10 | Autenticación | Adjuntar token antes del transporte |
| pre-request | 20 | CSRF | Adjuntar encabezado CSRF (modo cookie) |
| pre-request | 30 | Medición de tiempo (inicio) | Delimitar la llamada |
| pre-request | 50 | Inquilino / contexto | Otros atributos de la solicitud |
| post-response | 30 | Registro (logging) | Registro final |
| post-response | 50 | Medición de tiempo (registro) | Registrar latencia |
| error | 10 | Manejador de errores de autenticación | Renovar + reintentar en 401 |
| error | 100 | Transformación de errores | Normalizar el error lanzado |
| error | 200 | Sentry | Reportar y luego volver a lanzar |

## Lo que no es middleware {#not-middleware}

Algunas capacidades que *parecen* middleware se configuran
en otra parte de este paquete; no busques fábricas de middleware
para ellas.

### Reintento — una opción de `HttpClient` {#retry--an-httpclient-option}

El reintento de solicitudes **no** es un middleware. Es una opción
integrada de `HttpClient`: configura `retry: true` y `maxRetries`, y marca cada
llamada reintentable con `{ idempotent: true }` (`HttpClient` nunca reintenta
automáticamente una invocación no idempotente). `HttpClient` reintenta **únicamente
los fallos de `fetch()` a nivel de red** con retroceso exponencial (`Math.min(2 ** attempt * 1000, 30_000)` ms);
no reintenta respuestas HTTP `429`/`503` ni lee `retryAfterMs`. Para
reintentos conscientes del estado `429`/`503` y límites mínimos de `Retry-After` (`retryAfterMs`), usa
la interfaz HTTP fluida (`RetryManager` / `.retry({ ... })`) a continuación.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Consulta [Cliente de navegador](./browser.md) para ver todas las opciones del cliente.

### Disyuntor y almacenamiento en caché — la interfaz HTTP fluida {#circuit-breaking--caching--the-fluent-http-interface}

El disyuntor (circuit-breaking) y el almacenamiento en caché de respuestas residen en la **interfaz
HTTP fluida avanzada** (`HttpRemotePeer` / `FluentInterface`,
la misma superficie que `@omnitron-dev/netron-http-core`), no en el
pipeline de middleware:

- **Almacenamiento en caché** — `HttpCacheManager`, `CacheOptions` (y el
  constructor fluido por llamada `.cache({ ... })`).
- **Disyuntor (circuit breaking)** — `CircuitBreakerOptions`.
- **Reintento fluido** — `RetryOptions` con un campo `attempts`
  (p. ej. `.retry({ attempts: 3 })`). Ten en cuenta que este campo `attempts` es
  la opción de reintento *fluido* — no está relacionado con las
  opciones `retry`/`maxRetries` de `HttpClient` mencionadas arriba, y no existe
  ningún middleware de reintento.

Estos elementos se exportan desde la raíz del paquete para uso avanzado
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Se
documentan junto con la interfaz fluida, no aquí.

## Buenas prácticas {#best-practices}

- **Usa siempre `await next()`.** El patrón fire-and-forget rompe el ordenamiento y
  pierde la respuesta o el error.
- **Inicializa `ctx.request.headers` antes de escribir.** Ambos pueden ser
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Observa `ctx.error` en `MiddlewareStage.ERROR` sin esperar un reemplazo.**
  `HttpClient` y `WebSocketClient` descartan los errores lanzados por el middleware `ERROR`
  y vuelven a lanzar el error de transporte original una vez finalizada la etapa.
- **Asigna un nombre a tu middleware.** `config.name` aparece en las
  métricas por middleware del pipeline (`getMetrics()`).
- **No registres cargas útiles en producción.** Mantén desactivado `logRequestPayload`,
  o usa `skipServices` / `skipMethods` para llamadas sensibles.

## Véase también {#see-also}

- [Cliente de navegador](./browser.md) — opciones de `HttpClient` que incluyen `retry` / `maxRetries`
- [Autenticación](./auth.md) — `AuthenticationClient`, transportes de tokens, modo cookie
- [Manejo de errores](./errors.md) — tipos y códigos de error
- [Transportes](./transports.md) — lo que envuelve el middleware
