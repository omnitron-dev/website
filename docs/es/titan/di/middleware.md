---
sidebar_position: 7
id: "es/titan/di/middleware"
slug: "/es/docs/titan/di/middleware"
title: "Middleware de DI"
description: "Envuelve la propia resolución del contenedor: reintentos, almacenamiento en caché, límite de tasa, disyuntor, registro, validación y transacciones."
locale: "es"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# Middleware de DI {#di-middleware}

El middleware de DI envuelve la **resolución del contenedor**. Se ejecuta en tiempo
de construcción, no en tiempo de llamada. Úsalo para añadir comportamiento transversal a cómo
se construyen los proveedores, no a cómo se llaman sus métodos.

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

> **Middleware de DI ≠ middleware de Netron.** Esta página trata sobre cómo envolver
> la resolución de proveedores. Para envolver el despacho RPC por llamada,
> consulta [Middleware de Netron](../netron/middleware.md).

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
- `parent` — la resolución que desencadenó esta (seguimiento de profundidad y
  ciclos).

`next()` resuelve el proveedor; llámala exactamente una vez y devuelve el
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
| `LoggingMiddleware`        | Registrar cada resolución con su temporización (usa `createNullLogger()` — silencioso salvo que se reemplace por middleware de registro personalizado) |
| `CachingMiddleware`        | Almacenar en caché las instancias resueltas por nombre de token cuando se adjunta un `Map` a `(container as any).__middlewareCache` (de lo contrario, no hace nada) |
| `RateLimitMiddleware`      | Rechazar resoluciones que superen un umbral (**asíncrono** — requiere `resolveAsync()`) |
| `ValidationMiddleware`     | Validar la instancia resuelta frente a un esquema         |
| `TransactionMiddleware`    | Envolver la resolución en una transacción (contextos con soporte de BD) |
| `CircuitBreakerMiddleware` | Abrir un circuito tras fallos consecutivos de resolución  |

Estos se presentan en dos variantes. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` y `TransactionMiddleware`
son **objetos de middleware preconstruidos** (`export const … = createMiddleware(…)`)
— añádelos directamente. `CircuitBreakerMiddleware` y
`RateLimitMiddleware` son **clases** que instancias con `new`
(por ejemplo, `new RateLimitMiddleware(100, 60000)`).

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

> **Middleware síncrono vs. asíncrono:** Cualquier middleware cuya función `execute` devuelva
> una `Promise` (incluyendo `RateLimitMiddleware` y cualquier middleware personalizado
> `async`) solo puede ejecutarse bajo `await container.resolveAsync(token)`. Llamar
> al método síncrono `container.resolve(token)` mientras hay middleware asíncrono registrado
> lanza `TitanError('Middleware async/sync mismatch: ...')`. Escribe
> funciones `execute` síncronas cuando los llamadores usen `container.resolve()`.

El orden de ejecución se rige por el campo `priority` de cada middleware
(la mayor prioridad se ejecuta primero); el contenedor ordena al insertar. No
existe un ordenamiento por posición en el array — establece `priority` explícitamente cuando el orden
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

`composeMiddleware(...middlewares)` toma middlewares como argumentos rest
y produce un único middleware que los encadena. Resulta útil para agrupar
middleware relacionado como una sola unidad y luego añadir el compuesto con una única
llamada a `addMiddleware()`.

`MiddlewarePipeline` es la clase que impulsa la ejecución; el
contenedor crea una internamente, pero puedes construir una
tú mismo si necesitas probar el middleware de forma aislada.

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

Nexus no tiene ni un filtro integrado `tokens` en los constructores de middleware ni un
campo `middleware:` en las definiciones de proveedores. Limita un middleware a tokens
específicos usando `condition: (ctx) => ctx.token === MY_TOKEN` (o
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) como se muestra arriba.

## Cuándo escribir middleware de DI {#when-to-write-di-middleware}

El middleware de DI personalizado es *poco frecuente*. Los integrados cubren la mayoría de los casos.
Escribe el tuyo propio cuando necesites:

- **Telemetría específica del proyecto** — emitir a un backend de métricas que
  los integrados no conocen.
- **Validación transversal** — afirmar que cada proveedor
  resuelto cumple con un esquema.
- **Instrumentación de trazas** — adjuntar un span a cada resolución.
- **Middleware solo para pruebas** — capturar el grafo de resolución para una
  aserción de prueba.

La mayoría del código de aplicación no necesita middleware de DI en absoluto.

## Antipatrones {#anti-patterns}

- **Poner lógica de negocio en el middleware de DI.** Se ejecuta en
  tiempo de construcción, no por llamada. Las responsabilidades por llamada de método pertenecen al
  middleware de Netron.
- **Efectos secundarios en el middleware.** El middleware debe observar y
  decorar, no mutar la aplicación. Un middleware que
  registra más proveedores es una mala señal.
- **Trabajo asíncrono que debería estar en `onStart`.** La configuración pesada pertenece
  a los hooks de ciclo de vida donde el framework puede secuenciarla.
