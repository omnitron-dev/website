---
sidebar_position: 3
id: "es/titan/netron/middleware"
slug: "/es/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Envoltorio por llamada para aspectos transversales."
locale: "es"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# Middleware RPC {#rpc-middleware}

El middleware RPC envuelve las llamadas de Netron sobre HTTP. Se ejecuta en el lado del servidor, alrededor del despacho. Úselo para aspectos transversales que se aplican de manera uniforme: comprobaciones de autenticación, limitación de tasa, trazado, registro y métricas.

El middleware es **una funcionalidad del transporte HTTP**. El pipeline reside en `netron/transport/http/middleware/`, y la superficie real es la clase `MiddlewarePipeline` (`MiddlewarePipeline` en `netron/transport/http/middleware/pipeline.ts`); no existe una interfaz `INetronMiddleware` ni un método `netron.use()`. Los transportes persistentes (WebSocket / TCP / Unix) **no** instancian este pipeline. En su lugar, invocan en el despacho de paquetes la misma función de autorización de invocación que utiliza el middleware de autenticación HTTP: ACL registradas, requisitos de método declarados y denegación predeterminada opcional. El envoltorio de invocación recibe el contexto de autoridad resultante. Por lo tanto, los patrones de esta página se aplican cuando se sirve sobre HTTP. (El tipo de *contexto* independiente del transporte utilizado a continuación, `NetronMiddlewareContext`, se define una sola vez en `NetronMiddlewareContext` en `netron/transport/http/middleware/types.ts` y es reutilizado por la extensión específica de HTTP).

> No lo confunda con el **middleware de DI**, que envuelve la resolución del contenedor. Consulte [Middleware de DI](../di/middleware.md) para conocer la diferencia.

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
- `serviceName` / `methodName` — qué se está invocando.
- `input` — la entrada de la llamada; `result` — el valor de retorno (establecido alrededor de `next()`).
- `error` — se establece si el despacho lanzó un error.
- `metadata` — un `Map<string, unknown>` para datos por llamada; el contexto de autenticación y la cabecera de autorización residen aquí (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — establézcalo en `true` para cortocircuitar el resto de la etapa.

El tipo específico de HTTP `HttpMiddlewareContext` amplía esto con `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca al siguiente middleware (o al despacho). Devuelve `Promise<void>`: no hay ningún resultado que devolver; en su lugar, lea y escriba `ctx.result`.

## Registro de middleware {#registering-middleware}

El middleware se registra en el `MiddlewarePipeline` del servidor HTTP, no en `Netron`. El pipeline expone:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Cada registro acepta un `MiddlewareConfig` opcional (`{ name, priority?, condition?, onError?, services?, methods? }`) y un `MiddlewareStage`. En la práctica, el servidor HTTP conecta sus propios valores predeterminados (ID de solicitud, extracción de token y `NetronAuthMiddleware`); el código de arranque de la aplicación añade middleware personalizado donde construye el transporte.

## Etapas y orden {#stages-and-order}

El pipeline se ejecuta en cinco **etapas** (`MiddlewareStage`), y dentro de cada etapa los middlewares se ordenan por `priority` (los valores menores se ejecutan primero; el valor predeterminado es `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — la más temprana; el servidor HTTP registra aquí el ID de solicitud y la extracción de token.
- **`PRE_INVOKE`** — antes de que se ejecute el método; aquí pertenecen la autenticación/autorización (`NetronAuthMiddleware`), la limitación de tasa y la validación.
- **`POST_INVOKE` / `POST_PROCESS`** — después del despacho; formateo de la respuesta, compresión y registro.
- **`ERROR`** — se ejecuta cuando una etapa lanza un error.

Coloque las comprobaciones menos costosas antes que las más costosas (por ejemplo, la consulta de limitación de tasa antes de un análisis pesado) asignándoles una `priority` menor.

## Un middleware personalizado: medición de tiempos {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan también incluye fábricas de middleware listas para usar en `NetronBuiltinMiddleware` y `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Espacio de nombres | Asistentes de middleware listos para usar |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Política por método mediante decoradores {#per-method-policy-via-decorators}

Los decoradores de método (`@Auth`, `@RateLimit`, `@Cache`) **no** son clases de middleware: adjuntan `reflect-metadata` al método (el decorador `Auth` en `decorators/core.ts`, `:805`, `:822`, almacenando `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). El middleware de autenticación (y, en WS/TCP, la ruta de despacho en línea) lee esos metadatos y los aplica:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

La misma política puede expresarse en línea en el propio `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); los decoradores independientes simplemente mantienen los aspectos separados visualmente.

De cualquier manera, la aplicación de la política se ejecuta *dentro* del paso de autenticación/limitación de tasa del pipeline (o en línea en WS/TCP): no hay una instancia de middleware independiente por método. El paso global realiza el trabajo pesado (validar el token, resolver el usuario); los metadatos del decorador proporcionan la política específica.

## Limitación del alcance del middleware a métodos específicos {#scoping-middleware-to-specific-methods}

No existe un decorador `@Skip`. Para limitar (o excluir) un middleware, utilice los filtros de registro en `MiddlewareConfig`: `services` / `methods` (lista de cadenas o `RegExp`) y `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

El middleware de autenticación integrado (`createAuthMiddleware` / `NetronAuthMiddleware`) también acepta las opciones `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), y cualquier middleware puede establecer `ctx.skipRemaining` para cortocircuitar el resto de su etapa (respetado por el pipeline en `ctx.skipRemaining` dentro de `MiddlewarePipeline`).

## Modificación de la solicitud {#modifying-the-request}

Un middleware puede mutar `ctx.input` antes de llamar a `next()` — por ejemplo, para normalizar la entrada o inyectar datos derivados:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Mute con moderación. La validación por método es más adecuada para reglas de contenido; el middleware debe encargarse de transformaciones transversales (normalización, recorte de espacios, conversión a forma canónica).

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

Útil para envoltorios de respuesta, sellado de versión y ocultación de datos sensibles.

## Interceptación de errores {#error-interception}

Los errores del despacho se manifiestan como una excepción lanzada por `next()` (y también se establecen en `ctx.error`). Patrón común:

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

Evite silenciar errores. Los errores que un middleware suprime se convierten en fallos silenciosos; el cliente recibe una respuesta exitosa que no tiene un resultado real.

## Antipatrones {#anti-patterns}

- **Llamar a `next()` más de una vez.** El resultado es indefinido. Parte del middleware en la cadena se ejecutará dos veces; el cliente podría recibir dos respuestas o una respuesta malformada.
- **Omitir `next()` según una condición.** Si omite la ejecución del método, debe producir un valor de retorno. Omitirlo es el patrón adecuado para middleware de caché (devolver un valor en caché); para guardias, lance un error en su lugar.
- **Trabajo asíncrono de larga duración.** Cada middleware extiende la duración de la llamada. Mantenga el middleware rápido o ejecútelo de forma asíncrona después de que `next()` retorne (p. ej., registro asíncrono).
- **Compartir estado entre middlewares mediante variables globales.** Utilice `ctx.metadata`: es por llamada y está aislado.
