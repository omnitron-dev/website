---
sidebar_position: 3
id: "es/titan/netron/middleware"
slug: "/es/docs/titan/netron/middleware"
title: "Middleware de RPC"
description: "Envoltorio por llamada para aspectos transversales."
locale: "es"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a079a8ed4c3b3a72"
---

# Middleware de RPC {#rpc-middleware}

El middleware de RPC envuelve las llamadas de Netron sobre HTTP. Se ejecuta en el lado
del servidor, alrededor del despacho (`dispatch`). Úselo para aspectos transversales que se
aplican de manera uniforme: comprobaciones de autenticación, limitación de tasa, trazado, registro (logging) y métricas.

El middleware es **una característica del transporte HTTP**. La tubería (pipeline) reside en
`netron/transport/http/middleware/`, y la superficie real es la clase
`MiddlewarePipeline` (`MiddlewarePipeline` en `netron/transport/http/middleware/pipeline.ts`); no existe ninguna
interfaz `INetronMiddleware` ni ningún método `netron.use()`. Los
transportes persistentes (WebSocket / TCP / Unix) **no** instancian
esta tubería. En su lugar, llaman a la misma función de autorización de invocación en el despacho de paquetes
que utiliza el middleware de autenticación HTTP: ACL registradas, requisitos de método
declarados y denegación por defecto opcional. El envoltorio de invocación recibe
el contexto de autoridad resultante. Por lo tanto, los patrones de esta página se aplican cuando se sirve
sobre HTTP. (El tipo de *contexto* independiente del transporte que se utiliza más abajo,
`NetronMiddlewareContext`, se define una sola vez en
`NetronMiddlewareContext` en `netron/transport/http/middleware/types.ts` y es reutilizado por la extensión específica de HTTP.)

> No lo confunda con el **middleware de DI**, que envuelve la resolución del
> contenedor. Consulte [Middleware de DI](../di/middleware.md) para conocer la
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

`ctx` (`NetronMiddlewareContext`) transporta:

- `peer` — el `LocalPeer | RemotePeer` que gestiona la llamada.
- `serviceName` / `methodName` — lo que se está invocando.
- `input` — la entrada de la llamada; `result` — el valor de retorno (establecido alrededor de `next()`).
- `error` — se establece si el despacho lanzó una excepción.
- `metadata` — un `Map<string, unknown>` para datos por llamada; el contexto de
  autenticación y el encabezado de autorización residen aquí
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` opcional y fecha límite de invocación local en
  `performance.now()` compartida con `getCurrentInvocationContext()`.
- `skipRemaining` — establézcalo en `true` para cortocircuitar el resto de la etapa.

El contexto específico de HTTP `HttpMiddlewareContext` extiende esto con `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca al siguiente middleware (o al despacho). Devuelve
`Promise<void>` — no hay ningún resultado que devolver; lea o escriba `ctx.result`
en su lugar.

## Registro de middleware {#registering-middleware}

El middleware se registra en la `MiddlewarePipeline` del servidor HTTP
(`httpServer.globalPipeline`), no en `Netron`. La tubería expone:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Cada registro acepta un `MiddlewareConfig` opcional
(`{ name, priority?, condition?, onError?, services?, methods? }`) y
una `MiddlewareStage`. En la práctica, el servidor HTTP conecta sus propios
valores predeterminados (request-id, extracción de tokens, el `NetronAuthMiddleware`);
el código de arranque de la aplicación añade middleware personalizado donde construye el
transporte.

## Etapas y orden {#stages-and-order}

La tubería se ejecuta en cinco **etapas** (`MiddlewareStage`), y dentro de una
etapa los middlewares se ordenan por `priority` (los valores menores se ejecutan primero; el valor predeterminado
es `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — la más temprana; el servidor HTTP registra aquí el request-id
  y la extracción de tokens.
- **`PRE_INVOKE`** — antes de que se ejecute el método; aquí pertenecen la autenticación/autorización
  (`NetronAuthMiddleware`), la limitación de tasa y la validación.
- **`POST_INVOKE` / `POST_PROCESS`** — después del despacho; formateo de la
  respuesta, compresión y registro (logging).
- **`ERROR`** — se ejecuta cuando una etapa lanza una excepción.

Coloque las comprobaciones más económicas antes que las costosas (consulta de límite de tasa antes de un
análisis pesado) asignándoles una `priority` menor.

## Un middleware personalizado: medición de tiempos {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan también incluye fábricas de middleware listas para usar en `NetronBuiltinMiddleware`
y `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Espacio de nombres | Ayudantes de middleware listos para usar |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (además de los alias `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Políticas por método mediante decoradores {#per-method-policy-via-decorators}

Los decoradores de método (`@Auth`, `@RateLimit`, `@Cache`) de
`@omnitron-dev/titan/decorators` **no** son clases de middleware: estampan
metadatos de `reflect-metadata` en el método (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (y `@Public({ auth })`)** SÍ es aplicado automáticamente por el
  middleware de autenticación HTTP de Netron y por la ruta de despacho en línea en WebSocket / TCP / Unix.
- **`@RateLimit` y `@Cache` de `@omnitron-dev/titan/decorators`** solo
  adjuntan metadatos en `v0.4.45`; el despachador de Netron **no**
  los aplica automáticamente. Para la limitación de tasa por método, use `@RateLimit`
  de [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) o
  `BuiltInPolicies.rateLimit` dentro de `@Auth({ policies })`; para presupuestos de
  solicitudes a nivel de listener, configure `TransportRequestLimiter` / `options.rateLimit` en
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

## Limitación del alcance de un middleware a métodos específicos {#scoping-middleware-to-specific-methods}

No existe ningún decorador `@Skip`. Para limitar (o excluir) un middleware, utilice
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
etapa (respetado por la tubería en `ctx.skipRemaining` dentro de `MiddlewarePipeline`).

## Modificación de la solicitud {#modifying-the-request}

Un middleware puede mutar `ctx.input` antes de llamar a `next()` — por
ejemplo, para normalizar la entrada o inyectar datos derivados:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Mute con moderación. La validación por método es más adecuada para las
reglas de contenido; el middleware debe encargarse de transformaciones transversales
(normalización, recorte de espacios, conversión a forma canónica).

## Modificación de la respuesta {#modifying-the-response}

`next()` ejecuta el despacho y rellena `ctx.result`; transfórmelo después:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Útil para envoltorios de respuesta, estampado de versiones y censura de datos (redaction).

## Intercepción de errores {#error-interception}

Los errores del despacho emergen como una excepción lanzada por `next()` (y también se establecen en
`ctx.error`). Patrón habitual:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Evite silenciar errores. Los errores que el middleware suprime se convierten en fallos
silenciosos; el cliente ve una respuesta exitosa que no contiene ningún resultado
real.

## Antipatrones {#anti-patterns}

- **Llamar a `next()` más de una vez.** El resultado es indefinido.
  Algún middleware de la cadena se ejecutará dos veces; el cliente podría recibir
  dos respuestas o una respuesta malformada.
- **Omitir `next()` en función de una condición.** Si omite el
  método, debe producir un valor de retorno. Omitirlo es el patrón
  adecuado para el middleware de caché (devolver un valor almacenado en caché); para
  guardas (guards), lance un error en su lugar.
- **Trabajo asíncrono de larga duración.** Cada middleware extiende la duración
  de la llamada. Mantenga el middleware rápido o ejecútelo de forma asíncrona después de que
  `next()` retorne (p. ej., registro asíncrono).
- **Compartir estado entre middlewares mediante variables globales.** Utilice
  `ctx.metadata` — es por llamada y está aislado.
