---
sidebar_position: 3
id: "es/titan/netron/middleware"
slug: "/es/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Envoltura por llamada para aspectos transversales."
locale: "es"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Middleware RPC {#rpc-middleware}

El middleware RPC envuelve las llamadas de Netron sobre HTTP. Se ejecuta en el lado del servidor, alrededor del despacho. Úselo para aspectos transversales que se aplican de manera uniforme: comprobaciones de autenticación, limitación de tasa, trazabilidad, registro de logs y métricas.

El middleware es **una característica del transporte HTTP**. La canalización reside en `netron/transport/http/middleware/`, y la interfaz real es la clase `MiddlewarePipeline` (`MiddlewarePipeline` en `netron/transport/http/middleware/pipeline.ts`); no existe una interfaz `INetronMiddleware` ni un método `netron.use()`. Los transportes persistentes (WebSocket / TCP / Unix) **no** instancian esta canalización. Llaman a la misma función de autorización de invocación durante el despacho de paquetes que utiliza el middleware de autenticación HTTP: ACL registradas, requisitos de método declarados y denegación predeterminada opcional. El envoltorio de invocación recibe el contexto de autoridad resultante. Por lo tanto, los patrones de esta página se aplican cuando se sirve sobre HTTP. (El tipo de *contexto* agnóstico al transporte utilizado a continuación, `NetronMiddlewareContext`, se define una sola vez como `NetronMiddlewareContext` en `netron/transport/http/middleware/types.ts` y es reutilizado por la extensión específica de HTTP.)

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
- `serviceName` / `methodName` — lo que se está invocando.
- `input` — la entrada de la llamada; `result` — el valor de retorno (establecido alrededor de `next()`).
- `error` — se establece si el despacho lanzó una excepción.
- `metadata` — un `Map<string, unknown>` para datos por llamada; el contexto de autenticación y la cabecera de autorización residen aquí (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — establézcalo en `true` para cortocircuitar el resto de la etapa.

El tipo específico de HTTP `HttpMiddlewareContext` extiende esto con `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca al siguiente middleware (o al despacho). Devuelve `Promise<void>`: no hay ningún resultado que retornar; en su lugar, lea y escriba en `ctx.result`.

## Registro de middleware {#registering-middleware}

El middleware se registra en el `MiddlewarePipeline` del servidor HTTP, no en `Netron`. La canalización expone:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Cada registro acepta una configuración opcional `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) y un `MiddlewareStage`. En la práctica, el servidor HTTP conecta sus propios valores predeterminados (ID de solicitud, extracción de token, `NetronAuthMiddleware`); el código de arranque de la aplicación añade middleware personalizado donde construye el transporte.

## Etapas y orden {#stages-and-order}

La canalización se ejecuta en cinco **etapas** (`MiddlewareStage`), y dentro de una etapa los middlewares se ordenan por `priority` (un valor menor se ejecuta primero; el valor predeterminado es `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — la más temprana; el servidor HTTP registra aquí el ID de solicitud y la extracción de tokens.
- **`PRE_INVOKE`** — antes de que se ejecute el método; la autenticación/autorización (`NetronAuthMiddleware`), la limitación de tasa y la validación pertenecen aquí.
- **`POST_INVOKE` / `POST_PROCESS`** — después del despacho; formateo de la respuesta, compresión y registro de logs.
- **`ERROR`** — se ejecuta cuando una etapa lanza una excepción.

Coloque las comprobaciones más ligeras antes que las costosas (por ejemplo, la consulta de límite de tasa antes de un análisis pesado) asignándoles un valor de `priority` menor.

## Un middleware personalizado: medición de tiempo {#a-custom-middleware--timing}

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

Titan también incluye fábricas listas para usar en `NetronBuiltinMiddleware` (métricas, registro de logs, disyuntor, reintentos, caché, …) y en `HttpBuiltinMiddleware` (CORS, compresión, análisis del cuerpo, cabeceras de seguridad).

## Política por método mediante decoradores {#per-method-policy-via-decorators}

Los decoradores de método (`@Auth`, `@RateLimit`, `@Cache`) **no** son clases de middleware; aplican `reflect-metadata` sobre el método (el decorador `Auth` en `decorators/core.ts`, `:805`, `:822`, que almacena `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). El middleware de autenticación (y, en WS/TCP, la ruta de despacho en línea) lee esos metadatos y los aplica:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

La misma política se puede expresar en línea en el propio `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); los decoradores independientes simplemente mantienen los aspectos separados visualmente.

De cualquier modo, la aplicación de la política se ejecuta *dentro* del paso de autenticación/limitación de tasa de la canalización (o en línea en WS/TCP); no existe una instancia de middleware separada por método. El paso global realiza el trabajo pesado (validar el token, resolver el usuario) y los metadatos del decorador proporcionan la política específica.

## Limitación del middleware a métodos específicos {#scoping-middleware-to-specific-methods}

No existe un decorador `@Skip`. Para limitar (o excluir) un middleware, utilice los filtros de registro en `MiddlewareConfig`: `services` / `methods` (lista de cadenas o `RegExp`) y `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

El middleware de autenticación integrado (`createAuthMiddleware` / `NetronAuthMiddleware`) también acepta las opciones `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), y cualquier middleware puede establecer `ctx.skipRemaining` para cortocircuitar el resto de su etapa (respetado por la canalización mediante `ctx.skipRemaining` en `MiddlewarePipeline`).

## Modificación de la solicitud {#modifying-the-request}

Un middleware puede mutar `ctx.input` antes de llamar a `next()`; por ejemplo, para normalizar la entrada o inyectar datos derivados:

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

Útil para envoltorios de respuesta, marcado de versiones y ocultación de datos sensibles.

## Interceptación de errores {#error-interception}

Los errores de despacho se manifiestan como una excepción lanzada desde `next()` (y también se establecen en `ctx.error`). Patrón común:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Evite silenciar errores. Los errores que el middleware suprime se convierten en fallos silenciosos; el cliente ve una respuesta exitosa sin un resultado real.

## Antipatrones {#anti-patterns}

- **Llamar a `next()` más de una vez.** El resultado es indefinido. Algunos middlewares de la cadena se ejecutarán dos veces; el cliente podría recibir dos respuestas o una respuesta malformada.
- **Omitir `next()` según una condición.** Si omite el método, debe generar un valor de retorno. La omisión es el patrón adecuado para un middleware de caché (devolver un valor almacenado en caché); para los guardias, lance un error en su lugar.
- **Trabajo asíncrono de larga duración.** Cada middleware alarga la duración de la llamada. Mantenga los middlewares rápidos o ejecútelos de forma asíncrona después de que `next()` retorne (por ejemplo, registro de logs asíncrono).
- **Compartir estado entre middlewares mediante variables globales.** Utilice `ctx.metadata`, que es por llamada y está aislado.
