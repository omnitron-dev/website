---
sidebar_position: 5
id: "es/frontend/netron/middleware"
slug: "/es/docs/frontend/netron/middleware"
title: "Pipeline de middleware"
description: "Pipeline de middleware en tres etapas, funciones integradas y middleware personalizado."
locale: "es"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "3e036e78e9d56e14"
---

# Pipeline de middleware {#middleware}

El pipeline de middleware se ejecuta alrededor de cada invocación RPC —
autenticación, registro (logging), medición de tiempo, transformación de errores, CSRF y hooks personalizados.
Consta de tres etapas, ordenadas por prioridad dentro de cada una.

En `@omnitron-dev/netron-browser`, los middleware son **funciones
fábrica que devuelven una `MiddlewareFunction`** — no existen clases de
middleware. Se registran en un `HttpClient` o un
`WebSocketClient` (no en `NetronClient` — consulta
[Registro de middleware](#registering-middleware)).

## Pipeline en tres etapas {#three-stage-pipeline}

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
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Antes de la llamada de transporte | Adjuntar cabecera de autenticación, adjuntar token CSRF, iniciar medición de tiempo |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Después de una llamada de transporte exitosa | Registrar/medir la respuesta, leer cabeceras de respuesta |
| `error` | `MiddlewareStage.ERROR` | Después de que el transporte lance un error | Renovar token y reintentar (autenticación), transformar errores |

Dentro de una etapa, un valor de `priority` menor se ejecuta primero (por defecto `100`). La
etapa de error ejecuta tu middleware de errores; en el transporte HTTP, un
middleware que indica un reintento de autenticación desencadena exactamente **un**
reenvío de la petición (consulta
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Los reintentos, la caché y el patrón circuit breaker **no** son middleware en
> este paquete — consulta [Qué no es middleware](#not-middleware).

## Estructura de un middleware {#middleware-shape}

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

La configuración por middleware (`MiddlewareConfig`, toda opcional excepto
`name`):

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
`WebSocketClient`. Por defecto, `stage` es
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

También puedes construir un pipeline de antemano y pasarlo como opción. La opción `middleware`
es una **única** instancia de `IMiddlewareManager` (una instancia de
`MiddlewarePipeline`) — **no un array**:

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

**`createClient()` / `NetronClient` no tiene una opción de middleware.** La
API de alto nivel `createClient()` / `NetronClient` **no** expone ninguna
opción de middleware. Para registrar middleware, instancia un
`HttpClient` o `WebSocketClient` directamente y usa `.use(...)` (o
la opción de pipeline `middleware` mostrada arriba).

## Middleware integrado {#built-in-middleware}

La mayoría de las fábricas se pueden importar desde la raíz del paquete
(`@omnitron-dev/netron-browser`). Los dos helpers de **error** de autenticación
residen únicamente en el subpaquete `/middleware` — se indican en su sección correspondiente.

### `createAuthMiddleware` {#createauthmiddleware}

Adjunta el token de autenticación a las peticiones salientes en la etapa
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
| ------ | ------- | ----- |
| `tokenProvider` | — | **Obligatorio.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (sintetizado) | Estrategia `IClientTokenTransport`; cookie/hybrid establecen `credentials: 'include'` |
| `headerName` | `'Authorization'` | Heredado solo para bearer; se ignora cuando se pasa `transport` |
| `tokenPrefix` | `'Bearer '` | Heredado solo para bearer; se ignora cuando se pasa `transport` |
| `skipServices` | `[]` | Nombres de servicios que se deben omitir |
| `skipMethods` | `[]` | Pares `service.method` que se deben omitir |

Helpers de proveedor de tokens:

- `SimpleTokenProvider(token | () => string | null)` — envuelve una
  cadena estática o una función getter.
- `StorageTokenProvider(storage, key)` — lee desde
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importar desde el **subpaquete `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Estos dos helpers
> no se reexportan desde la raíz del paquete.

Es un middleware de la etapa **error** que gestiona los fallos de autenticación: en un 401
renueva el token mediante el `AuthenticationClient` y solicita
un reintento (el transporte HTTP reenvía la petición una vez); 403 y 429 se notifican
mediante callbacks. Regístralo en la etapa `ERROR`.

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
| ------ | ------- | ----- |
| `authClient` | — | **Obligatorio.** `AuthenticationClient` utilizado para la renovación |
| `onSessionExpired` | — | Se invoca en 401 cuando falla la renovación |
| `onAccessDenied` | — | Se invoca en 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Se invoca en 429 con `retryAfter` en segundos |
| `maxRetries` | `1` | Número máximo de intentos de renovación y reintento |
| `retryStatusCodes` | `[401]` | Códigos que activan la renovación y el reintento |
| `emitEvents` | `true` | Emitir eventos en el cliente de autenticación |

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

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra peticiones, respuestas y errores. Envuelve las tres etapas
alrededor de `next()`.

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
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Cualquier `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Incluir `ctx.args` — evitar en producción |
| `logResponsePayload` | `false` | Incluir `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: la interfaz `Logger`, la clase `ConsoleLogger` y
el tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mide la duración de la llamada mediante la API `performance`, la registra en un
recolector y puede señalar las llamadas lentas.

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
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; se proporciona `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` por cada llamada |
| `slowThreshold` | — | Umbral en ms para el callback de llamadas lentas |
| `onSlowRequest` | console.warn | Se invoca cuando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: los tipos `MetricsCollector` / `PerformanceMetrics` y
`InMemoryMetricsCollector` (raíz del paquete). Para observar las entradas
`performance.measure` emitidas también existe `createPerformanceObserver(cb)`,
que se exporta únicamente desde el subpaquete `/middleware`
(`@omnitron-dev/netron-browser/middleware`), no desde la raíz del paquete.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Es un middleware de la etapa **error** que normaliza los errores lanzados en una
estructura `NormalizedError` consistente y (opcionalmente) asigna códigos a
mensajes orientados al usuario.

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

| Opción | Valor por defecto | Notas |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Se invoca con el error normalizado |
| `includeStack` | `true` | Incluir `error.stack` |
| `includeContext` | `true` | Incluir `service` / `method` |
| `errorMessages` | `{}` | Mapa de código de error → mensaje |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: `defaultErrorTransformer`, `CommonErrorMessages`
y los guardias de tipo `isRetryableError`, `isClientError` e
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware de etapa pre-request para la autenticación en modo cookie (T#176). Lee la
cookie CSRF y la reenvía en la cabecera `X-CSRF-Token`
(doble envío). No hace nada fuera del navegador o antes de que la cookie
esté establecida.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opción | Valor por defecto | Notas |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF que se debe leer |
| `headerName` | `'X-CSRF-Token'` | Cabecera en la que se reenvía |
| `skipMethods` | `[]` | Pares `service.method` exentos por el servidor |

Registra este middleware junto con `createAuthMiddleware` cuando uses el
transporte de tokens por cookie; el modo bearer no lo necesita.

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

**Omitir el transporte cuando hay un acierto de caché** (establece `skipRemaining` y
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

**Etiquetado de errores para Sentry** (regístralo en la etapa `ERROR`):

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

**Restringir a servicios o métodos específicos** mediante la configuración:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Reglas de ordenamiento {#ordering-rules}

Dentro de una etapa, un valor de `priority` menor se ejecuta primero (por defecto `100`).
Los middleware con alcance de servicio y de método se combinan con los middleware
globales y todo el conjunto se vuelve a ordenar por prioridad. Un orden
típico:

| Etapa | Prioridad | Middleware | Motivo |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Autenticación | Adjuntar el token antes del transporte |
| pre-request | 20 | CSRF | Adjuntar la cabecera CSRF (modo cookie) |
| pre-request | 30 | Medición de tiempo (inicio) | Delimitar la llamada |
| pre-request | 50 | Inquilino / contexto | Otros atributos de la petición |
| post-response | 30 | Registro (logging) | Registro final |
| post-response | 50 | Medición de tiempo (registro) | Registrar la latencia |
| error | 10 | Manejador de errores de autenticación | Renovar + reintentar en 401 |
| error | 100 | Transformación de errores | Normalizar el error lanzado |
| error | 200 | Sentry | Reportar y luego volver a lanzar |

## Qué no es middleware {#not-middleware}

Algunas capacidades que *parecen* middleware se configuran en
otra parte de este paquete — no busques fábricas de middleware
para ellas.

### Reintentos — una opción de `HttpClient` {#retry--an-httpclient-option}

El reintento de peticiones **no** es middleware. Es una opción integrada de
`HttpClient`: configura `retry: true` y `maxRetries`. El retroceso (backoff)
es exponencial (`2^n × 1000ms`) y se aplica **únicamente al transporte
HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Consulta [Cliente del navegador](./browser.md) para ver todas las opciones del cliente.

### Disyuntor y caché — la interfaz HTTP fluida {#circuit-breaking--caching--the-fluent-http-interface}

El disyuntor (circuit-breaking) y el almacenamiento en caché de respuestas residen en la **interfaz
HTTP fluida avanzada** (`HttpRemotePeer` / `FluentInterface`,
la misma superficie que `@omnitron-dev/netron-http-core`), no en el
pipeline de middleware:

- **Caché** — `HttpCacheManager`, `CacheOptions` (y el
  constructor fluido por llamada `.cache({ ... })`).
- **Disyuntor (circuit breaking)** — `CircuitBreakerOptions`.
- **Reintento fluido** — `RetryOptions` con un campo `attempts`
  (por ejemplo, `.retry({ attempts: 3 })`). Ten en cuenta que este campo `attempts` es
  la opción de reintento *fluido* — no guarda relación con las opciones
  `retry`/`maxRetries` de `HttpClient` mencionadas arriba, y no
  existe un middleware de reintentos.

Estos elementos se exportan desde la raíz del paquete para uso avanzado
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Se documentan
junto con la interfaz fluida, no aquí.

## Buenas prácticas {#best-practices}

- **Siempre usa `await next()`.** Invocarlo sin esperar rompe el ordenamiento y
  pierde la respuesta o el error.
- **Inicializa `ctx.request.headers` antes de escribir.** Ambos pueden ser
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Vuelve a lanzar el error en el middleware de errores** a menos que realmente te recuperes de él —
  silenciar el error oculta los fallos.
- **Asigna un nombre a tu middleware.** `config.name` aparece en las
  métricas por middleware del pipeline (`getMetrics()`).
- **No registres payloads en producción.** Mantén `logRequestPayload`
  desactivado, o utiliza `skipServices` / `skipMethods` para las llamadas sensibles.

## Véase también {#see-also}

- [Cliente del navegador](./browser.md) — opciones de `HttpClient`, incluidas `retry` / `maxRetries`
- [Autenticación](./auth.md) — `AuthenticationClient`, transportes de tokens y modo cookie
- [Manejo de errores](./errors.md) — tipos y códigos de error
- [Transportes](./transports.md) — lo que envuelve el middleware
