---
sidebar_position: 5
id: "es/frontend/netron/middleware"
slug: "/es/docs/frontend/netron/middleware"
title: "Sistema de middleware"
description: "Pipeline de middleware en tres etapas, middleware integrado y middleware personalizado."
locale: "es"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# Sistema de middleware {#middleware}

El pipeline de middleware se ejecuta alrededor de cada invocación RPC: autenticación, registro de logs, medición de tiempos, transformación de errores, CSRF y hooks personalizados. Consta de tres etapas, con prioridad configurable dentro de cada una.

En `@omnitron-dev/netron-browser`, los middleware son **funciones fábrica que devuelven una `MiddlewareFunction`** — no existen clases de middleware. Se registran en un `HttpClient` o `WebSocketClient` (no en `NetronClient`; consulta [Registro de middleware](#registering-middleware)).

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
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Antes de la llamada de transporte | Adjuntar la cabecera de autenticación, adjuntar el token CSRF, iniciar la medición de tiempo |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Después de una llamada de transporte exitosa | Registrar o medir la respuesta, leer cabeceras de respuesta |
| `error` | `MiddlewareStage.ERROR` | Después de que el transporte lance un error | Renovar token y reintentar (autenticación), transformar errores |

Dentro de una etapa, un valor menor de `priority` se ejecuta primero (por defecto `100`). La etapa de error ejecuta tu middleware de errores; en el transporte HTTP, un middleware que señala un reintento de autenticación activa exactamente **un** reenvío de la petición (consulta [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Los reintentos, el almacenamiento en caché y los disyuntores **no** son middleware en este paquete — consulta [Qué no es middleware](#not-middleware).

## Estructura de un middleware {#middleware-shape}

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

`client.use(middleware, config?, stage?)` registra un middleware y devuelve `this` (encadenable). Disponible en `HttpClient` y `WebSocketClient`. `stage` toma por defecto el valor `MiddlewareStage.PRE_REQUEST`.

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

O bien construye un pipeline por adelantado y pásalo como opción. La opción `middleware` es un **único** `IMiddlewareManager` (una instancia de `MiddlewarePipeline`) — **no un array**:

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

**`createClient()` / `NetronClient` no tiene opción de middleware.** La API de alto nivel `createClient()` / `NetronClient` **no** expone ninguna opción de middleware. Para registrar middleware, instancia directamente un `HttpClient` o `WebSocketClient` y usa `.use(...)` (o la opción `middleware` del pipeline mostrada arriba).

## Middleware integrado {#built-in-middleware}

La mayoría de las fábricas pueden importarse desde la raíz del paquete (`@omnitron-dev/netron-browser`). Los dos helpers de **error** de autenticación viven únicamente en el subpaquete `/middleware`, lo cual se indica en cada caso.

### `createAuthMiddleware` {#createauthmiddleware}

Adjunta el token de autenticación a las peticiones salientes en la etapa **pre-request**. `tokenProvider` es obligatorio; todo lo demás es opcional. Se puede proporcionar una estrategia `transport` (bearer / cookie / hybrid) para el modo de cookies T#176; si se omite, se sintetiza un transporte bearer a partir de las opciones heredadas `headerName` / `tokenPrefix`.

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
| `headerName` | `'Authorization'` | Solo para bearer heredado; se ignora cuando se pasa `transport` |
| `tokenPrefix` | `'Bearer '` | Solo para bearer heredado; se ignora cuando se pasa `transport` |
| `skipServices` | `[]` | Nombres de servicios que se deben omitir |
| `skipMethods` | `[]` | Pares `service.method` que se deben omitir |

Helpers de proveedor de tokens:

- `SimpleTokenProvider(token | () => string | null)` — envuelve una cadena estática o una función getter.
- `StorageTokenProvider(storage, key)` — lee desde `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importar desde el **subpaquete `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Estos dos helpers no se reexportan desde la raíz del paquete.

Es un middleware de etapa **error** que gestiona fallos de autenticación: ante un 401 renueva el token mediante `AuthenticationClient` y señala un reintento (el transporte HTTP reenvía la petición una vez); los códigos 403 y 429 se exponen a través de callbacks. Regístralo en la etapa `ERROR`.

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
| `authClient` | — | **Obligatorio.** `AuthenticationClient` usado para la renovación |
| `onSessionExpired` | — | Se invoca en 401 cuando la renovación falla |
| `onAccessDenied` | — | Se invoca en 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Se invoca en 429 con `retryAfter` en segundos |
| `maxRetries` | `1` | Número máximo de intentos de renovación y reintento |
| `retryStatusCodes` | `[401]` | Códigos que activan renovación y reintento |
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

El subpaquete `/middleware` también exporta los helpers de clasificación `isAuthError(error)` y `isRateLimitError(error)`, además de las constantes de nombres de eventos `AuthErrorEvents` emitidas cuando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra peticiones, respuestas y errores. Envuelve las tres etapas alrededor de `next()`.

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

También se exportan: la interfaz `Logger`, la clase `ConsoleLogger` y el tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mide la duración de las llamadas mediante la API `performance`, la registra en un recolector y puede marcar llamadas lentas.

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
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: los tipos `MetricsCollector` / `PerformanceMetrics` e `InMemoryMetricsCollector` (raíz del paquete). Para observar las entradas `performance.measure` emitidas existe además `createPerformanceObserver(cb)`, que se exporta únicamente desde el subpaquete `/middleware` (`@omnitron-dev/netron-browser/middleware`), no desde la raíz del paquete.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un middleware de etapa **error** que normaliza los errores lanzados en una estructura uniforme `NormalizedError` y (opcionalmente) asigna códigos a mensajes orientados al usuario.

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

También se exportan: `defaultErrorTransformer`, `CommonErrorMessages` y las guardas `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware de etapa pre-request para autenticación en modo cookie (T#176). Lee la cookie CSRF y la reenvía en la cabecera `X-CSRF-Token` (doble envío). No realiza ninguna acción fuera del navegador o antes de que se establezca la cookie.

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
| `headerName` | `'X-CSRF-Token'` | Cabecera en la que reenviarla |
| `skipMethods` | `[]` | Pares `service.method` exentos por el servidor |

Registra este middleware junto con `createAuthMiddleware` al usar el transporte de tokens por cookie; el modo bearer no lo necesita.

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

**Omitir el transporte ante un acierto de caché** (establece `skipRemaining` y rellena `ctx.response`):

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

**Restringir a servicios/métodos específicos** mediante la configuración:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Reglas de ordenación {#ordering-rules}

Dentro de una etapa, un valor menor de `priority` se ejecuta primero (por defecto `100`). Los middleware con ámbito de servicio y de método se combinan con los middleware globales y todo el conjunto se vuelve a ordenar por prioridad. Una ordenación típica:

| Etapa | Prioridad | Middleware | Motivo |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Adjuntar el token antes del transporte |
| pre-request | 20 | CSRF | Adjuntar la cabecera CSRF (modo cookie) |
| pre-request | 30 | Timing (inicio) | Delimitar la llamada |
| pre-request | 50 | Tenant / contexto | Otros atributos de la petición |
| post-response | 30 | Logging | Registro final |
| post-response | 50 | Timing (registro) | Registrar la latencia |
| error | 10 | Manejador de errores de Auth | Renovar y reintentar ante 401 |
| error | 100 | Transformación de errores | Normalizar el error lanzado |
| error | 200 | Sentry | Reportar y luego volver a lanzar |

## Qué no es middleware {#not-middleware}

Algunas capacidades que *parecen* middleware se configuran en otro lugar de este paquete — no busques fábricas de middleware para ellas.

### Reintentos — una opción de `HttpClient` {#retry--an-httpclient-option}

El reintento de peticiones **no** es un middleware. Es una opción integrada de `HttpClient`: establece `retry: true` y `maxRetries`. El retroceso (backoff) es exponencial (`2^n × 1000ms`) y se aplica **únicamente al transporte HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Consulta [Cliente de navegador](./browser.md) para ver todas las opciones del cliente.

### Disyuntor y caché — la interfaz HTTP fluida {#circuit-breaking--caching--the-fluent-http-interface}

Los disyuntores y el almacenamiento en caché de respuestas residen en la **interfaz HTTP fluida avanzada** (`HttpRemotePeer` / `FluentInterface`, la misma superficie que `@omnitron-dev/netron-http-core`), no en el pipeline de middleware:

- **Caché** — `HttpCacheManager`, `CacheOptions` (y el constructor fluido por llamada `.cache({ ... })`).
- **Disyuntor** — `CircuitBreakerOptions`.
- **Reintentos fluidos** — `RetryOptions` con un campo `attempts` (por ejemplo, `.retry({ attempts: 3 })`). Ten en cuenta que este campo `attempts` pertenece a la opción de reintento *fluida* — no guarda relación con las opciones `retry`/`maxRetries` de `HttpClient` mostradas arriba, y no existe ningún middleware de reintentos.

Estos se exportan desde la raíz del paquete para uso avanzado (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Se documentan junto con la interfaz fluida, no aquí.

## Buenas prácticas {#best-practices}

- **Usa siempre `await next()`.** Invocarlo sin esperar rompe el orden de ejecución y pierde la respuesta o el error.
- **Inicializa `ctx.request.headers` antes de escribir.** Ambos pueden ser `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Vuelve a lanzar el error en el middleware de errores** salvo que realmente te recuperes de él — ocultar el error enmascara los fallos.
- **Nombra tus middleware.** `config.name` aparece en las métricas por middleware del pipeline (`getMetrics()`).
- **No registres payloads en producción.** Mantén `logRequestPayload` desactivado o usa `skipServices` / `skipMethods` para llamadas sensibles.

## Véase también {#see-also}

- [Cliente de navegador](./browser.md) — opciones de `HttpClient`, incluidos `retry` / `maxRetries`
- [Autenticación](./auth.md) — `AuthenticationClient`, transportes de tokens, modo cookie
- [Gestión de errores](./errors.md) — tipos y códigos de error
- [Transportes](./transports.md) — lo que envuelve el middleware
