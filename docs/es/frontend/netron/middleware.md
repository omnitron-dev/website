---
sidebar_position: 5
id: "es/frontend/netron/middleware"
slug: "/es/docs/frontend/netron/middleware"
title: "Sistema de middleware"
description: "Pipeline de middleware de tres etapas, utilidades integradas y middleware personalizado."
locale: "es"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Sistema de middleware {#middleware}

El pipeline de middleware se ejecuta alrededor de cada invocación RPC:
autenticación, registro (logging), medición de tiempo, transformación de errores, CSRF y hooks personalizados.
Tres etapas, priorizadas dentro de cada una.

El middleware en `@omnitron-dev/netron-browser` consiste en **funciones
fábrica que devuelven una `MiddlewareFunction`**; no existen clases de
middleware. Se registran en un `HttpClient` o
`WebSocketClient` (no en `NetronClient`; consulta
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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Antes de la llamada al transporte | Adjuntar el encabezado de autenticación, adjuntar el token CSRF, iniciar la medición de tiempo |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Después de una llamada exitosa al transporte | Registrar o medir la respuesta, leer encabezados de respuesta |
| `error` | `MiddlewareStage.ERROR` | Después de que el transporte lanza una excepción | Renovar token y reintentar (autenticación), transformar errores |

Dentro de una etapa, una `priority` menor se ejecuta primero (valor predeterminado `100`). `HttpClient` y
`WebSocketClient` ejecutan `PRE_REQUEST`, la llamada al transporte, `POST_RESPONSE`
y `ERROR` como pasadas **separadas** del pipeline: un middleware `PRE_REQUEST` no
envuelve la solicitud de red en `try { await next(); } catch`, y en la etapa
`ERROR`, `ctx.error` ya está poblado mientras que `next()` no lanza excepciones
(las excepciones lanzadas dentro de un middleware `ERROR` son capturadas por `HttpClient` para
preservar el error original del transporte). En el transporte HTTP, un middleware en etapa `ERROR` que indica un reintento de autenticación
activa como máximo **un** reenvío de la solicitud cuando la sesión `auth:revision`
no ha cambiado **y** el servidor devolvió un sobre Titan 401 explícito previo al RPC (sin `id`, `success` ni `data`) o la llamada se marcó con
`idempotent: true`. Un HTTP 401 vacío o un fallo de RPC requiere
`idempotent: true`, y un error lanzado en un middleware `POST_RESPONSE` nunca
vuelve a ejecutar un RPC exitoso (consulta
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Los reintentos, el almacenamiento en caché y los disyuntores (circuit-breaking) **no** son middleware en
> este paquete; consulta [Qué no es middleware](#not-middleware).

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
`WebSocketClient`. `stage` toma por defecto el valor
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

También puedes construir un pipeline por adelantado y pasarlo al cliente. La opción `middleware`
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

**`createClient()` / `NetronClient` no tiene opción de middleware.** La
API de alto nivel `createClient()` / `NetronClient` **no** expone ninguna
opción de middleware. Para registrar middleware, construye directamente un
`HttpClient` o `WebSocketClient` y utiliza `.use(...)` (o
la opción de pipeline `middleware` anterior).

## Middleware integrado {#built-in-middleware}

La mayoría de las fábricas se pueden importar desde la raíz del paquete
(`@omnitron-dev/netron-browser`). Los dos helpers de **error** de autenticación
viven únicamente en la subruta `/middleware`, lo cual se indica en cada sección.

### `createAuthMiddleware` {#createauthmiddleware}

Adjunta el token de autenticación a las solicitudes salientes en la etapa **pre-request**.
`tokenProvider` es obligatorio; todo lo demás es opcional.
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

| Opción | Valor predeterminado | Notas |
| ------ | -------------------- | ----- |
| `tokenProvider` | — | **Obligatoria.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (sintetizado) | Estrategia `IClientTokenTransport`; cookie/hybrid establecen `credentials: 'include'` |
| `headerName` | `'Authorization'` | Solo para modo bearer heredado; se ignora cuando se proporciona `transport` |
| `tokenPrefix` | `'Bearer '` | Solo para modo bearer heredado; se ignora cuando se proporciona `transport` |
| `skipServices` | `[]` | Nombres de servicio que se omitirán |
| `skipMethods` | `[]` | Pares `service.method` que se omitirán |

Helpers proveedores de tokens:

- `SimpleTokenProvider(token | () => string | null)` — envuelve una
  cadena estática o una función getter.
- `StorageTokenProvider(storage, key)` — lee desde
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importar desde la **subruta `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Estos dos helpers
> no se reexportan desde la raíz del paquete.

Un middleware en etapa **error** que maneja fallos de autenticación: ante un 401
verifica que `auth:revision` siga coincidiendo con `authClient.getSessionRevision()`
tanto antes como después de `refreshToken()` (de modo que un 401 obsoleto de una sesión anterior
nunca limpie ni reintente sobre una sesión más reciente) e indica un reintento. El transporte HTTP
reenvía una sola vez únicamente cuando el fallo fue un sobre Titan 401 explícito previo al RPC
o la invocación incluye `idempotent: true` (las respuestas HTTP 401 vacías
y los errores de RPC requieren `idempotent: true`, y los fallos de `POST_RESPONSE` nunca
vuelven a ejecutar una llamada confirmada). Los códigos 403 y 429 se notifican mediante callbacks (usando la
ventana analizada `retryAfterMs` / `Retry-After` en 429/503). Regístralo en la etapa
`ERROR`.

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

| Opción | Valor predeterminado | Notas |
| ------ | -------------------- | ----- |
| `authClient` | — | **Obligatoria.** `AuthenticationClient` utilizado para la renovación |
| `onSessionExpired` | — | Se invoca en un 401 cuando falla la renovación |
| `onAccessDenied` | — | Se invoca en un 403 con `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Se invoca en un 429 con `retryAfter` en segundos |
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

La subruta `/middleware` también exporta los helpers de clasificación
`errorStatus(error)` (que inspecciona `TitanError.responseStatus` antes del
`httpStatus` mapeado), `isAuthError(error)` e `isRateLimitError(error)`
(`errorStatus` e `isAuthError` también se reexportan desde
`@omnitron-dev/prism/netron`), además de las constantes de nombres de eventos `AuthErrorEvents`
emitidas cuando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra metadatos de solicitud, respuestas o errores según la etapa en la que
esté registrado. Dado que `PRE_REQUEST`, el despacho del transporte, `POST_RESPONSE` y
`ERROR` se ejecutan como pasadas separadas del pipeline, registrarlo en `PRE_REQUEST` escribe el registro
antes de la transmisión (y no abarca la latencia del transporte); registra manejadores
separados o pásalo a `POST_RESPONSE` / `ERROR` según sea necesario.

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

| Opción | Valor predeterminado | Notas |
| ------ | -------------------- | ----- |
| `logger` | `new ConsoleLogger()` | Cualquier `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Incluir `ctx.args` — evitar en producción |
| `logResponsePayload` | `false` | Incluir `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: la interfaz `Logger`, la clase `ConsoleLogger` y el
tipo `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mide la ejecución de la etapa de middleware mediante la API `performance`, registra los datos en un
recolector y puede marcar duraciones lentas. Dado que la ejecución del transporte ocurre entre
las pasadas `PRE_REQUEST` y `POST_RESPONSE` en lugar de hacerlo dentro del `next()` de
`PRE_REQUEST`, usa `ctx.timing.start` en un manejador `POST_RESPONSE` cuando midas
la latencia de extremo a extremo del transporte.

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

| Opción | Valor predeterminado | Notas |
| ------ | -------------------- | ----- |
| `collector` | — | `MetricsCollector`; se proporciona `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` por cada llamada |
| `slowThreshold` | — | Umbral en ms para el callback de llamadas lentas |
| `onSlowRequest` | console.warn | Se invoca cuando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: los tipos `MetricsCollector` / `PerformanceMetrics` y
`InMemoryMetricsCollector` (raíz del paquete). Para observar las entradas
`performance.measure` emitidas también existe `createPerformanceObserver(cb)`,
que se exporta únicamente desde la subruta `/middleware`
(`@omnitron-dev/netron-browser/middleware`), no desde la raíz del paquete.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Un helper en etapa **error** que normaliza los errores en una estructura
`NormalizedError` consistente y (opcionalmente) asigna códigos a mensajes visibles para el usuario.
Regístralo en `MiddlewareStage.ERROR` (ten en cuenta que `HttpClient` y
`WebSocketClient` ejecutan `ERROR` como una pasada separada con `ctx.error` ya asignado
en lugar de lanzar una excepción desde `next()`, por lo que debes inspeccionar `ctx.error` directamente al
escribir middleware personalizado para la etapa de error):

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

| Opción | Valor predeterminado | Notas |
| ------ | -------------------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Se invoca con el error normalizado |
| `includeStack` | `true` | Incluir `error.stack` |
| `includeContext` | `true` | Incluir `service` / `method` |
| `errorMessages` | `{}` | Mapa de código de error → mensaje |
| `skipServices` / `skipMethods` | `[]` | Listas de exclusión |

También se exportan: `defaultErrorTransformer`, `CommonErrorMessages`,
y las guardas `isRetryableError`, `isClientError` e
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pre-request para autenticación en modo cookie (T#176). Lee la
cookie CSRF y la reenvía en el encabezado `X-CSRF-Token`
(double-submit). No realiza ninguna acción fuera del navegador ni antes de que la cookie
esté establecida.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opción | Valor predeterminado | Notas |
| ------ | -------------------- | ----- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF que se debe leer |
| `headerName` | `'X-CSRF-Token'` | Encabezado en el que se reenvía |
| `skipMethods` | `[]` | Pares `service.method` que el servidor ha eximido |

Regístralo junto con `createAuthMiddleware` cuando uses el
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
puebla `ctx.response`):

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
`ctx.error` directamente: los errores del transporte se entregan mediante `ctx.error`, no los
lanza `next()`):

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

**Restringir a servicios o métodos específicos** mediante configuración (`methods` coincide con el
nombre simple del método `ctx.method`, no con `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Reglas de ordenamiento {#ordering-rules}

Dentro de una etapa, una `priority` menor se ejecuta primero (valor predeterminado `100`).
El middleware con alcance de servicio y de método se combina con el middleware
global y todo el conjunto se reordena por prioridad. Un ordenamiento
típico:

| Etapa | Prioridad | Middleware | Motivo |
| ----- | --------- | ---------- | ------ |
| pre-request | 10 | Autenticación | Adjuntar el token antes del transporte |
| pre-request | 20 | CSRF | Adjuntar el encabezado CSRF (modo cookie) |
| pre-request | 30 | Medición de tiempo (inicio) | Delimitar la llamada |
| pre-request | 50 | Inquilino / contexto | Otros atributos de la solicitud |
| post-response | 30 | Registro (logging) | Registro final |
| post-response | 50 | Medición de tiempo (registro) | Registrar la latencia |
| error | 10 | Manejador de errores de autenticación | Renovar + reintentar en 401 |
| error | 100 | Transformación de errores | Normalizar el error lanzado |
| error | 200 | Sentry | Reportar y luego volver a lanzar |

## Lo que no es middleware {#not-middleware}

Algunas capacidades que *parecen* middleware se configuran en
otra parte de este paquete — no busques fábricas de middleware
para ellas.

### Reintentos — una opción de `HttpClient` {#retry--an-httpclient-option}

El reintento de solicitudes **no** es middleware. Es una opción
integrada de `HttpClient`: establece `retry: true` y `maxRetries`, y marca cada
llamada reintentable con `{ idempotent: true }` (`HttpClient` nunca reintenta una
invocación no idempotente de forma automática). El retroceso (*backoff*) es exponencial
(`2^n × 1000ms`), respeta el encabezado HTTP `429` / `503` `Retry-After` (`retryAfterMs`)
y se aplica **únicamente al transporte HTTP**.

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

### Disyuntor (*circuit-breaking*) y caché — la interfaz HTTP fluida {#circuit-breaking--caching--the-fluent-http-interface}

El disyuntor (*circuit-breaking*) y el almacenamiento en caché de respuestas residen en la **interfaz
HTTP fluida avanzada** (`HttpRemotePeer` / `FluentInterface`,
la misma superficie que `@omnitron-dev/netron-http-core`), no en el
pipeline de middleware:

- **Caché** — `HttpCacheManager`, `CacheOptions` (y el
  constructor fluido por llamada `.cache({ ... })`).
- **Disyuntor (*circuit breaking*)** — `CircuitBreakerOptions`.
- **Reintentos fluidos** — `RetryOptions` con un campo `attempts`
  (p. ej., `.retry({ attempts: 3 })`). Ten en cuenta que este campo `attempts` es
  la opción de reintento *fluida* — no guarda relación con las opciones
  `retry`/`maxRetries` de `HttpClient` mencionadas arriba, y no existe
  un middleware de reintentos.

Estos elementos se exportan desde la raíz del paquete para uso avanzado
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Se
documentan junto con la interfaz fluida, no aquí.

## Buenas prácticas {#best-practices}

- **Usa siempre `await next()`.** El patrón *fire-and-forget* rompe el orden de ejecución y
  pierde la respuesta o el error.
- **Inicializa `ctx.request.headers` antes de escribir.** Ambos pueden ser
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Relanza el error en el middleware de errores** a menos que te recuperes realmente —
  silenciar el error oculta los fallos.
- **Nombra tu middleware.** `config.name` aparece en las métricas
  por middleware del pipeline (`getMetrics()`).
- **No registres cargas útiles (*payloads*) en producción.** Mantén `logRequestPayload`
  desactivado, o usa `skipServices` / `skipMethods` para las llamadas sensibles.

## Véase también {#see-also}

- [Cliente de navegador](./browser.md) — opciones de `HttpClient`, incluidos `retry` / `maxRetries`
- [Autenticación](./auth.md) — `AuthenticationClient`, transportes de tokens, modo cookie
- [Manejo de errores](./errors.md) — tipos y códigos de error
- [Transportes](./transports.md) — lo que envuelve el middleware
