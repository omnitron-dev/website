---
sidebar_position: 5
id: "es/frontend/netron/middleware"
slug: "/es/docs/frontend/netron/middleware"
title: "Sistema de middleware"
description: "Canalización de middleware en tres etapas, integrados y middleware personalizado."
locale: "es"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Sistema de middleware {#middleware}

La canalización de middleware se ejecuta alrededor de cada invocación RPC: autenticación, registro, medición de tiempos, transformación de errores, CSRF y hooks personalizados. Tres etapas, priorizadas dentro de cada una.

Los middleware en `@omnitron-dev/netron-browser` son **funciones de fábrica que devuelven una `MiddlewareFunction`**; no existen clases de middleware. Se registran en un `HttpClient` o `WebSocketClient` (no en `NetronClient`; consulta [Registro de middleware](#registering-middleware)).

## Canalización en tres etapas {#three-stage-pipeline}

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Antes de la llamada al transporte | Adjuntar encabezado de autenticación, adjuntar token CSRF, iniciar medición de tiempo |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Después de una llamada exitosa al transporte | Registrar/medir la respuesta, leer encabezados de respuesta |
| `error` | `MiddlewareStage.ERROR` | Después de que el transporte lance un error | Actualizar token y reintentar (autenticación), transformar errores |

Dentro de una etapa, un valor menor en `priority` se ejecuta primero (`100` por defecto). La etapa de error ejecuta tus middleware de error; en el transporte HTTP, un middleware que señala un reintento de autenticación desencadena exactamente **un** reenvío de la solicitud (consulta [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Los reintentos, el almacenamiento en caché y el circuit-breaking **no** son middleware en este paquete; consulta [Qué no es middleware](#not-middleware).

## Estructura del middleware {#middleware-shape}

Un middleware es una función simple: `(ctx, next) => …`. Llama a `await next()` para ejecutar el resto de la cadena.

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

La configuración por middleware (`MiddlewareConfig`, todo opcional excepto `name`):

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

`client.use(middleware, config?, stage?)` registra un middleware y devuelve `this` (encadenable). Está disponible en `HttpClient` y `WebSocketClient`. `stage` toma por defecto `MiddlewareStage.PRE_REQUEST`.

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

O bien construye una canalización de antemano y pásala como opción. La opción `middleware` es una **única** `IMiddlewareManager` (una instancia de `MiddlewarePipeline`), **no un arreglo**:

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

**`createClient()` / `NetronClient` no tiene opción de middleware.** La API de alto nivel `createClient()` / `NetronClient` **no** expone ninguna opción de middleware. Para registrar middleware, construye un `HttpClient` o `WebSocketClient` directamente y usa `.use(...)` (o la opción `middleware` de canalización anterior).

## Middleware integrados {#built-in-middleware}

La mayoría de las fábricas se pueden importar desde la raíz del paquete (`@omnitron-dev/netron-browser`). Los dos helpers de **error** de autenticación viven únicamente en la subruta `/middleware` y se indican en línea.

### `createAuthMiddleware` {#createauthmiddleware}

Adjunta el token de autenticación a las solicitudes salientes en la etapa **pre-request**. `tokenProvider` es obligatorio; todo lo demás es opcional. Se puede proporcionar una estrategia `transport` (bearer / cookie / hybrid) para el modo cookie de T#176; si se omite, se sintetiza un transporte bearer a partir de las opciones heredadas `headerName` / `tokenPrefix`.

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
| `headerName` | `'Authorization'` | Heredado solo para bearer; se ignora cuando se proporciona `transport` |
| `tokenPrefix` | `'Bearer '` | Heredado solo para bearer; se ignora cuando se proporciona `transport` |
| `skipServices` | `[]` | Nombres de servicios a omitir |
| `skipMethods` | `[]` | Pares `service.method` a omitir |

Helpers para proveedores de tokens:

- `SimpleTokenProvider(token | () => string | null)` — envuelve una cadena estática o una función getter.
- `StorageTokenProvider(storage, key)` — lee desde `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importar desde la **subruta `/middleware`**: `@omnitron-dev/netron-browser/middleware`. Estos dos helpers no se reexportan desde la raíz del paquete.

Un middleware de la etapa **error** que maneja los fallos de autenticación: ante un 401 actualiza el token mediante `AuthenticationClient` y señala un reintento (el transporte HTTP reenvía una vez); 403 y 429 se exponen a través de callbacks. Regístralo en la etapa `ERROR`.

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
| `authClient` | — | **Obligatorio.** `AuthenticationClient` usado para la actualización |
| `onSessionExpired` | — | Se invoca en 401 cuando falla la actualización |
| `onAccessDenied` | — | Se invoca en 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Se invoca en 429 con `retryAfter` en segundos |
| `maxRetries` | `1` | Máximo de intentos de actualización y reintento |
| `retryStatusCodes` | `[401]` | Códigos que activan actualización y reintento |
| `emitEvents` | `true` | Emitir eventos en el cliente de autenticación |

También existe una forma abreviada:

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

La subruta `/middleware` también exporta los helpers de clasificación `errorStatus(error)`, `isAuthError(error)` e `isRateLimitError(error)` (`errorStatus` e `isAuthError` también se reexportan desde `@omnitron-dev/prism/netron`), además de las constantes de nombres de eventos `AuthErrorEvents` emitidas cuando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra solicitudes, respuestas y errores. Envuelve las tres etapas alrededor de `next()`.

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
| `skipServices` / `skipMethods` | `[]` | Listas de omisión |

También se exportan: la interfaz `Logger`, la clase `ConsoleLogger` y el tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mide la duración de la llamada mediante la API `performance`, registra los datos en un recopilador y puede señalar llamadas lentas.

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
| `slowThreshold` | — | Umbral en ms para el callback de llamada lenta |
| `onSlowRequest` | console.warn | Se invoca cuando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listas de omisión |

También se exportan: los tipos `MetricsCollector` / `PerformanceMetrics` e `InMemoryMetricsCollector` (raíz del paquete). Para observar las entradas `performance.measure` emitidas también existe `createPerformanceObserver(cb)`, que se exporta únicamente desde la subruta `/middleware` (`@omnitron-dev/netron-browser/middleware`), no desde la raíz del paquete.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un middleware de la etapa **error** que normaliza los errores lanzados en una estructura coherente `NormalizedError` y (opcionalmente) asigna códigos a mensajes orientados al usuario.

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
| `skipServices` / `skipMethods` | `[]` | Listas de omisión |

También se exportan: `defaultErrorTransformer`, `CommonErrorMessages` y los guards `isRetryableError`, `isClientError` e `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware de etapa pre-request para autenticación en modo cookie (T#176). Lee la cookie CSRF y la reenvía en el encabezado `X-CSRF-Token` (double-submit). No realiza ninguna operación fuera del navegador ni antes de que la cookie esté establecida.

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
| `cookieName` | `'omni_csrf'` | Cookie CSRF a leer |
| `headerName` | `'X-CSRF-Token'` | Encabezado donde reenviarla |
| `skipMethods` | `[]` | Pares `service.method` que el servidor ha eximido |

Regístralo junto con `createAuthMiddleware` cuando uses el transporte de tokens por cookie; el modo bearer no lo necesita.

## Middleware personalizado {#custom-middleware}

Cualquier función `(ctx, next)` funciona. Lee o escribe `ctx.request.headers` antes de `next()`; inspecciona `ctx.response` / `ctx.error` después.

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

**Omitir el transporte cuando hay acierto en caché** (establece `skipRemaining` y rellena `ctx.response`):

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

Dentro de una etapa, un valor menor en `priority` se ejecuta primero (`100` por defecto). Los middleware con ámbito de servicio y de método se combinan con los middleware globales y todo el conjunto se vuelve a ordenar por prioridad. Un orden típico:

| Etapa | Prioridad | Middleware | Motivo |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Adjuntar token antes del transporte |
| pre-request | 20 | CSRF | Adjuntar encabezado CSRF (modo cookie) |
| pre-request | 30 | Timing (inicio) | Delimitar la llamada |
| pre-request | 50 | Inquilino / contexto | Otros atributos de la solicitud |
| post-response | 30 | Registro (Logging) | Registro final |
| post-response | 50 | Timing (registro) | Registrar latencia |
| error | 10 | Manejador de errores de Auth | Actualizar + reintentar en 401 |
| error | 100 | Transformación de errores | Normalizar el error lanzado |
| error | 200 | Sentry | Reportar y luego volver a lanzar |

## Qué no es middleware {#not-middleware}

Algunas capacidades que *parecen* middleware se configuran en otra parte de este paquete; no busques fábricas de middleware para ellas.

### Reintentos: una opción de `HttpClient` {#retry--an-httpclient-option}

El reintento de solicitudes **no** es un middleware. Es una opción integrada de `HttpClient`: establece `retry: true` y `maxRetries`. El retroceso es exponencial (`2^n × 1000ms`) y se aplica **únicamente al transporte HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Consulta [Cliente de navegador](./browser.md) para ver todas las opciones del cliente.

### Circuit-breaking y caché: la interfaz HTTP fluida {#circuit-breaking--caching--the-fluent-http-interface}

El circuit-breaking y el almacenamiento en caché de respuestas viven en la **interfaz HTTP fluida avanzada** (`HttpRemotePeer` / `FluentInterface`, la misma superficie que `@omnitron-dev/netron-http-core`), no en la canalización de middleware:

- **Almacenamiento en caché** — `HttpCacheManager`, `CacheOptions` (y el constructor fluido por llamada `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Reintento fluido** — `RetryOptions` con un campo `attempts` (p. ej., `.retry({ attempts: 3 })`). Ten en cuenta que este campo `attempts` pertenece a la opción de reintento *fluida*: no está relacionado con las opciones `retry`/`maxRetries` de `HttpClient` descritas arriba, y no existe un middleware de reintentos.

Estos se exportan desde la raíz del paquete para uso avanzado (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Se documentan junto con la interfaz fluida, no aquí.

## Buenas prácticas {#best-practices}

- **Haz siempre `await next()`.** El modo fire-and-forget rompe el orden de ejecución y pierde la respuesta o el error.
- **Inicializa `ctx.request.headers` antes de escribir.** Ambos pueden ser `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Vuelve a lanzar el error en middleware de error** a menos que realmente te recuperes de él; silenciar el error oculta los fallos.
- **Nombra tus middleware.** `config.name` aparece en las métricas por middleware de la canalización (`getMetrics()`).
- **No registres cargas útiles en producción.** Mantén `logRequestPayload` desactivado o usa `skipServices` / `skipMethods` para llamadas sensibles.

## Véase también {#see-also}

- [Cliente de navegador](./browser.md) — opciones de `HttpClient`, incluidos `retry` / `maxRetries`
- [Autenticación](./auth.md) — `AuthenticationClient`, transportes de tokens y modo cookie
- [Manejo de errores](./errors.md) — tipos y códigos de error
- [Transportes](./transports.md) — lo que envuelve el middleware
