---
sidebar_position: 7
id: "es/titan/di/middleware"
slug: "/es/docs/titan/di/middleware"
title: "Middleware de DI"
description: "Envuelve la propia resolución del contenedor: reintentos, caché, limitación de tasa, circuit breaker, registro, validación y transacciones."
locale: "es"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Middleware de DI {#di-middleware}

El middleware de DI envuelve la **resolución del contenedor**. Se ejecuta en el momento de la construcción, no en el momento de la llamada. Úsalo para añadir comportamiento transversal a cómo se construyen los proveedores, no a cómo se invocan sus métodos.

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
> de la resolución de proveedores. Para envolver el despacho de RPC por llamada,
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

- `token`: el token que se está resolviendo.
- `scope`: el ámbito de resolución actual.
- `parent`: la resolución que desencadenó esta (seguimiento de profundidad
  y ciclos).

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

| Middleware                 | Propósito                                                        |
| -------------------------- | ---------------------------------------------------------------- |
| `RetryMiddleware`          | Reintentar la construcción si lanza una excepción                |
| `LoggingMiddleware`        | Registrar cada resolución con medición de tiempo                 |
| `CachingMiddleware`        | Almacenar en caché las instancias resueltas por token + contexto |
| `RateLimitMiddleware`      | Rechazar resoluciones que superen un umbral                      |
| `ValidationMiddleware`     | Validar la instancia resuelta frente a un esquema                |
| `TransactionMiddleware`    | Envolver la resolución en una transacción (contextos con BD)     |
| `CircuitBreakerMiddleware` | Abrir un circuito tras fallos consecutivos de resolución         |

Se presentan en dos variantes. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` y `TransactionMiddleware`
son **objetos de middleware preconstruidos** (`export const … = createMiddleware(…)`);
añádelos directamente. `CircuitBreakerMiddleware` y
`RateLimitMiddleware` son **clases** que instancias con `new`
(p. ej., `new RateLimitMiddleware(100, 60000)`).

## Aplicación de middleware {#applying-middleware}

El middleware se añade de uno en uno mediante `container.addMiddleware()`,
que devuelve el contenedor para encadenar llamadas:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

El orden de ejecución se rige por el campo `priority` de cada middleware
(la prioridad más alta se ejecuta primero); el contenedor ordena al insertar. No
hay ordenación por posición en el arreglo: establece `priority` explícitamente cuando el orden
importe.

## Middleware personalizado mediante `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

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
middlewares relacionados en una sola unidad y luego añadir el compuesto con una única
llamada a `addMiddleware()`.

`MiddlewarePipeline` es la clase que controla la ejecución; el
contenedor crea una internamente, pero puedes construir una
tú mismo si necesitas probar el middleware de forma aislada.

## Ejecución condicional {#conditional-execution}

El middleware puede excluirse por resolución mediante `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Cuando `condition(ctx)` devuelve false, se omite el middleware para esa
resolución y `next()` se ejecuta directamente.

## Middleware por token {#per-token-middleware}

Algunas suites de middleware admiten la aplicación por token. Consulta el
middleware integrado específico para saber si acepta un filtro `tokens` y la
definición del proveedor para ver si admite un campo `middleware:`. La superficie exacta
varía y está documentada en el código fuente de cada middleware.

## Cuándo escribir middleware de DI {#when-to-write-di-middleware}

El middleware de DI personalizado es *poco común*. Los integrados cubren la mayoría de los casos.
Escribe el tuyo propio cuando necesites:

- **Telemetría específica del proyecto**: emitir hacia un backend de métricas que
  los integrados no conocen.
- **Validación transversal**: verificar que cada proveedor
  resuelto cumple con un esquema.
- **Instrumentación de trazado**: adjuntar un span a cada resolución.
- **Middleware solo para pruebas**: capturar el grafo de resolución para una
  aserción de prueba.

La mayor parte del código de aplicación no necesita middleware de DI en absoluto.

## Antipatrones {#anti-patterns}

- **Poner lógica de negocio en el middleware de DI.** Se ejecuta en el
  momento de la construcción, no por llamada. Las responsabilidades de las llamadas a métodos pertenecen al
  middleware de Netron.
- **Efectos secundarios en el middleware.** El middleware debe observar y
  decorar, no mutar la aplicación. Un middleware que
  registra más proveedores es una mala señal.
- **Trabajo asíncrono que debería estar en `onStart`.** La configuración pesada pertenece
  a los hooks del ciclo de vida donde el framework puede secuenciarla.
