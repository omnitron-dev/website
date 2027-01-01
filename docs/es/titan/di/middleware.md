---
sidebar_position: 7
id: "es/titan/di/middleware"
slug: "/es/docs/titan/di/middleware"
title: "Middleware de DI"
description: "Envuelve la propia resolución del contenedor: reintentos, caché, límite de tasa, disyuntor, registro, validación y transacciones."
locale: "es"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# Middleware de DI {#di-middleware}

El middleware de DI envuelve la **resolución del contenedor**. Se ejecuta en tiempo
de construcción, no en tiempo de llamada. Úselo para añadir comportamiento transversal
a cómo se construyen los proveedores, no a cómo se llaman sus métodos.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **Middleware de DI ≠ middleware de Netron.** Esta página cubre la envoltura
> de la resolución de proveedores. Para envolver el despacho RPC por llamada,
> consulte [Middleware de Netron](../netron/middleware.md).

## La interfaz `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` contiene:

- `token` — el token que se está resolviendo.
- `scope` — el ámbito de resolución actual.
- `parent` — la resolución que originó esta (seguimiento de profundidad y
  ciclos).

`next()` resuelve el proveedor; llámelo exactamente una vez y devuelva el
valor.

## Middleware integrado {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Propósito                                                 |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Reintentar la construcción si lanza una excepción         |
| `LoggingMiddleware`        | Registrar cada resolución con su duración (usa `createNullLogger()` — silencioso a menos que se reemplace por middleware de registro personalizado) |
| `CachingMiddleware`        | Almacenar en caché las instancias resueltas por nombre de token cuando se adjunta un `Map` a `(container as any).__middlewareCache` (de lo contrario, no hace nada) |
| `RateLimitMiddleware`      | Rechazar resoluciones que superen un umbral (**asíncrono** — requiere `resolveAsync()`) |
| `ValidationMiddleware`     | Validar la instancia resuelta frente a un esquema         |
| `TransactionMiddleware`    | Envolver la resolución en una transacción (contextos con soporte de base de datos) |
| `CircuitBreakerMiddleware` | Abrir un circuito tras fallos consecutivos de resolución  |

Estos se presentan en dos modalidades. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` y `TransactionMiddleware`
son **objetos de middleware preconstruidos** (`export const … = createMiddleware(…)`)
— añádalos directamente. `CircuitBreakerMiddleware` y
`RateLimitMiddleware` son **clases** que se instancian con `new`
(p. ej., `new RateLimitMiddleware(100, 60000)`).

## Aplicar middleware {#applying-middleware}

El middleware se añade de uno en uno mediante `container.addMiddleware()`,
que devuelve el contenedor para encadenar llamadas:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Middleware síncrono frente a asíncrono:** Cualquier middleware cuya función `execute` devuelva
> una `Promise` (incluidos `RateLimitMiddleware` y cualquier middleware personalizado `async`)
> solo puede ejecutarse bajo `await container.resolveAsync(token)`. Llamar de forma
> síncrona a `container.resolve(token)` mientras hay middleware asíncrono registrado
> lanza `TitanError('Middleware async/sync mismatch: ...')`. Escriba
> funciones `execute` síncronas cuando los llamadores usen `container.resolve()`.

El orden de ejecución se rige por el campo `priority` de cada middleware
(la mayor prioridad se ejecuta primero); el contenedor ordena al insertar. No
hay ordenación por posición en un arreglo — establezca `priority` explícitamente cuando el orden
importe.

## Middleware personalizado mediante `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Composición de middleware {#composing-middleware}

`composeMiddleware(...middlewares)` recibe middleware como argumentos rest
y produce un único middleware que los encadena. Resulta útil para agrupar
middleware relacionado como una sola unidad y añadir luego el compuesto con una única
llamada a `addMiddleware()`. Tenga en cuenta que `composeMiddleware` siempre devuelve un
middleware **`async`**: una vez añadido a un contenedor, los llamadores deben resolver
los tokens mediante `await container.resolveAsync(token)` (`container.resolve()` síncrono
lanza `Middleware async/sync mismatch`).

`MiddlewarePipeline` es la clase que dirige la ejecución; el
contenedor crea una internamente, pero puede construir una
usted mismo si necesita probar middleware de forma aislada.

## Ejecución condicional {#conditional-execution}

El middleware puede omitirse por resolución mediante `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Cuando `condition(ctx)` devuelve false, el middleware se omite para esa
resolución y `next()` se ejecuta directamente.

## Middleware por token {#per-token-middleware}

Nexus no tiene un filtro integrado `tokens` en los constructores de middleware ni un
campo `middleware:` en las definiciones de proveedores. Limite un middleware a tokens
específicos usando `condition: (ctx) => ctx.token === MY_TOKEN` (o
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) como se muestra arriba.

## Cuándo escribir middleware de DI {#when-to-write-di-middleware}

El middleware de DI personalizado es *poco frecuente*. Los integrados cubren la mayoría de los casos.
Escriba el suyo propio cuando necesite:

- **Telemetría específica del proyecto** — emitir a un backend de métricas que
  los integrados no conocen.
- **Validación transversal** — verificar que cada proveedor
  resuelto cumple con un esquema.
- **Instrumentación de trazas** — adjuntar un span a cada resolución.
- **Middleware solo para pruebas** — capturar el grafo de resolución para una
  aserción de prueba.

La mayor parte del código de aplicación no necesita middleware de DI en absoluto.

## Antipatrones {#anti-patterns}

- **Poner lógica de negocio en el middleware de DI.** Se ejecuta en
  tiempo de construcción, no por llamada. Las responsabilidades de llamada a métodos pertenecen al
  middleware de Netron.
- **Efectos secundarios en el middleware.** El middleware debe observar y
  decorar, no mutar la aplicación. Un middleware que
  registra más proveedores es una mala señal.
- **Trabajo asíncrono que debería estar en `onStart`.** La configuración pesada pertenece
  a los hooks del ciclo de vida, donde el framework puede secuenciarla.
