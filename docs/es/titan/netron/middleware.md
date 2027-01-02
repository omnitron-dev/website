---
sidebar_position: 3
id: "es/titan/netron/middleware"
slug: "/es/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Envoltorio por llamada para aspectos transversales."
locale: "es"
canonicalId: "titan/netron/middleware"
canonicalSha256: "e85bbfabd38ec128"
---

# Middleware RPC {#rpc-middleware}

El middleware RPC envuelve las llamadas de Netron sobre HTTP. Se ejecuta en el lado
del servidor, alrededor del despacho. Úsalo para aspectos transversales que se aplican
de manera uniforme: comprobaciones de autenticación, limitación de tasa, trazado, registro y métricas.

El middleware es **una característica del transporte HTTP**. El pipeline reside en
`netron/transport/http/middleware/`, y la superficie real es la clase
`MiddlewarePipeline` (`MiddlewarePipeline` en `netron/transport/http/middleware/pipeline.ts`); no existe una interfaz
`INetronMiddleware` ni un método `netron.use()`. Los transportes persistentes
(WebSocket / TCP / Unix) **no** instancian este pipeline. Llaman a la misma función de autorización
de invocación al despachar paquetes que utiliza el middleware de autenticación HTTP: ACL registradas,
requisitos de método declarados y denegación por defecto opcional. El envoltorio de invocación recibe
el contexto de autoridad resultante. Por lo tanto, los patrones de esta página se aplican cuando sirves
sobre HTTP. (El tipo de *contexto* agnóstico del transporte usado a continuación,
`NetronMiddlewareContext`, se define una sola vez en
`NetronMiddlewareContext` en `netron/transport/http/middleware/types.ts` y se reutiliza en la extensión específica de HTTP.)

> No confundir con el **middleware de DI**, que envuelve la resolución del
> contenedor. Consulta [Middleware de DI](../di/middleware.md) para ver la
> distinción.

## La función de middleware {#the-middleware-function}

Un middleware es una función simple, no una clase con `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) contiene:

- `peer` — el `LocalPeer | RemotePeer` que gestiona la llamada.
- `serviceName` / `methodName` — lo que se está invocando.
- `input` — la entrada de la llamada; `result` — el valor de retorno (establecido alrededor de `next()`).
- `error` — establecido si el despacho lanzó una excepción.
- `metadata` — un `Map<string, unknown>` para datos por llamada; el contexto de
  autenticación y la cabecera de autorización residen aquí
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` opcional y fecha límite de invocación local de
  `performance.now()` compartida con `getCurrentInvocationContext()`.
- `skipRemaining` — establécelo en `true` para cortocircuitar el resto de la etapa.

El `HttpMiddlewareContext` específico de HTTP extiende esto con `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca al siguiente middleware únicamente dentro de la **misma etapa** —
`HttpServer` ejecuta `PRE_PROCESS`, `PRE_INVOKE`, el despacho del método,
`POST_INVOKE`, `POST_PROCESS` y `ERROR` como pasadas independientes del pipeline, por lo que
`next()` nunca envuelve el despacho del método. Devuelve `Promise<void>` (para las cargas útiles
de respuesta HTTP, `HttpServer` serializa `(ctx as { output?: unknown }).output`,
no `ctx.result`).

## Registro de middleware {#registering-middleware}

El middleware se registra en el `MiddlewarePipeline` del servidor HTTP
(`httpServer.globalPipeline`), no en `Netron`. El pipeline expone:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Cada registro acepta un `MiddlewareConfig` opcional
(`{ name, priority?, condition?, onError?, services?, methods? }`) y
un `MiddlewareStage`. En la práctica, el servidor HTTP conecta sus propios
valores predeterminados (identificador de solicitud, extracción de token, `NetronAuthMiddleware`);
el código de arranque de la aplicación añade middleware personalizado donde construye el
transporte.

## Etapas y orden {#stages-and-order}

El pipeline se ejecuta en cinco **etapas** (`MiddlewareStage`), y dentro de una
etapa el middleware se ordena por `priority` (los valores más bajos se ejecutan primero, por defecto
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — la más temprana; el servidor HTTP registra aquí el identificador de solicitud
  y la extracción de token.
- **`PRE_INVOKE`** — antes de que se ejecute el método; aquí pertenecen la autenticación/autorización
  (`NetronAuthMiddleware`), la limitación de tasa y la validación.
- **`POST_INVOKE` / `POST_PROCESS`** — después del despacho; moldeado de respuesta,
  compresión, registro.
- **`ERROR`** — se ejecuta cuando una etapa lanza una excepción.

Coloca las comprobaciones más ligeras antes que las más costosas (búsqueda de límite de tasa antes de un
análisis pesado) asignándoles una `priority` más baja.

## Un middleware personalizado: medición de tiempos {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan también incluye fábricas de middleware listas para usar en `NetronBuiltinMiddleware`
y `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Espacio de nombres | Ayudantes de middleware listos para usar |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (además de los alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Política por método mediante decoradores {#per-method-policy-via-decorators}

Los decoradores de método (`@Auth`, `@RateLimit`, `@Cache`) de
`@omnitron-dev/titan/decorators` **no** son clases de middleware: estampan
`reflect-metadata` en el método (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (y `@Public({ auth })`)** SÍ se aplican automáticamente por el middleware
  de autenticación HTTP de Netron y por la ruta de despacho en línea en WebSocket / TCP / Unix.
- **`@RateLimit` y `@Cache` de `@omnitron-dev/titan/decorators`** solo
  adjuntan metadatos en `v0.4.48` — el despachador de Netron **no** los aplica
  automáticamente. Para la limitación de tasa por método, usa `@RateLimit`
  de [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) o
  `BuiltInPolicies.rateLimit` dentro de `@Auth({ policies })`; para presupuestos de solicitudes
  a nivel de listener, configura `TransportRequestLimiter` / `options.rateLimit` en
  el servidor de transporte.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

La política de autorización también puede expresarse en línea en el propio `@Public`
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Limitación del middleware a métodos específicos {#scoping-middleware-to-specific-methods}

No existe un decorador `@Skip`. Para limitar (o excluir) un middleware, usa
los filtros de registro en `MiddlewareConfig` — `services` /
`methods` (lista de cadenas o `RegExp`) y `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

El middleware de autenticación integrado (`createAuthMiddleware` /
`NetronAuthMiddleware`) también acepta las opciones
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), y cualquier
middleware puede establecer `ctx.skipRemaining` para cortocircuitar el resto de su
etapa (respetado por el pipeline en `ctx.skipRemaining` dentro de `MiddlewarePipeline`).

## Modificación de la solicitud {#modifying-the-request}

En `v0.4.48`, `HttpServer.invokeMethod` valida `message.input` después de
`PRE_PROCESS` y `PRE_INVOKE`, sobrescribe `ctx.input` y pasa la carga útil validada
al manejador del servicio — por lo que mutar `ctx.input` en el middleware
**no** llega al método del servicio. Para pasar datos derivados por solicitud a través del
pipeline, adjúntalos a `ctx.metadata`; para normalizar o recortar argumentos RPC,
aplica un esquema Zod `.transform(...)` en el contrato o normaliza dentro del
manejador:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Modificación de la respuesta {#modifying-the-response}

Registra middleware de moldeado de respuesta en `MiddlewareStage.POST_INVOKE` (o
`POST_PROCESS`). `HttpServer` serializa `(ctx as { output?: unknown }).output`
en la respuesta HTTP (no `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Útil para envoltorios de respuesta, sellado de versión y censura de datos.

## Interceptación de errores {#error-interception}

Dado que `PRE_INVOKE` finaliza antes del despacho, `try { await next(); } catch`
en `PRE_INVOKE` no captura las excepciones lanzadas por el manejador. En su lugar, `HttpServer` asigna
el `TitanError` capturado a `ctx.error` y ejecuta `MiddlewareStage.ERROR` para
registro, métricas y alertas (la respuesta HTTP sigue formateándose a partir del
`TitanError` original capturado, por lo que `MiddlewareStage.ERROR` observa errores en lugar
de reasignar el cuerpo de la respuesta en `v0.4.48`):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Antipatrones {#anti-patterns}

- **Llamar a `next()` más de una vez.** El resultado es indefinido.
  Algún middleware en la cadena se ejecutará dos veces; el cliente puede recibir
  dos respuestas o una malformada.
- **Omitir `next()` según una condición.** Si omites el
  método, debes producir un valor de retorno. Omitirlo es el patrón
  adecuado para un middleware de caché (devolver un valor en caché); para
  guardias, lanza un error en su lugar.
- **Trabajo asíncrono de larga duración.** Cada middleware extiende la duración
  de la llamada. Mantén el middleware rápido o ejecútalo de forma asíncrona después de que
  `next()` retorne (p. ej., registro asíncrono).
- **Compartir estado entre middlewares mediante variables globales.** Usa
  `ctx.metadata` — es por llamada y está aislado.
