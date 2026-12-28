---
sidebar_position: 2
id: "es/titan/resilience/retry"
slug: "/es/docs/titan/resilience/retry"
title: "Reintentos"
description: "La función retry(), el decorador @Retry y los helpers de backoff."
locale: "es"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Reintentos {#retry}

Tres interfaces de reintento, de la más sencilla a la más flexible.

## El decorador `@Retry` (la opción más sencilla) {#the-retry-decorator-simplest}

Reintento con retardo fijo en un método. Tres intentos por defecto, con 1000 ms
entre ellos.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opción     | Por defecto | Efecto                                        |
| ---------- | ----------- | --------------------------------------------- |
| `attempts` | `3`         | Intentos totales (incluido el primer intento) |
| `delay`    | `1000`      | ms entre intentos                             |

`@Retry` reintenta ante **cualquier** error lanzado — no existe un clasificador
en el decorador. Si necesitas reintentar solo ante errores específicos
(transitorios), envuelve la operación tú mismo con la función `retry()`
descrita a continuación.

## La función `retry()` (flexible) {#the-retry-function-flexible}

Desde `@omnitron-dev/titan/utils`:

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

La estructura real de `RetryOptions` se encuentra en `utils/resilience.ts`. Opciones
habituales (ten en cuenta los nombres exactos de los campos):

- `maxRetries` — número máximo de reintentos (adicionales al primer intento). Por defecto `3`.
- `initialDelay` / `maxDelay` — límites (ms). Por defecto `100` / `30_000`.
- `backoffMultiplier` — multiplicador para el backoff exponencial. Por defecto `2`.
- `jitterFactor` — variación aleatoria `0..1` aplicada al retardo. Por defecto `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Por defecto `.Exponential`.
- `shouldRetry(error, attempt)` — predicado clasificador; por defecto lo reintenta todo.
- `onRetry(error, attempt, delay)` — callback ejecutado en cada intento.

## El helper `computeBackoff` {#the-computebackoff-helper}

Para bucles de reintento personalizados donde `retry()` no se adapta:

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions` cubre el backoff exponencial con jitter — la misma
fórmula matemática que `retry()` utiliza internamente.

## Registro de estrategias de reintento {#retry-strategies-registry}

`utils/retry.ts` expone una familia más amplia de estrategias con nombre:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` es un registro de funciones de retardo con nombre
(exponencial, lineal, fija, fibonacci, personalizada). Úsalo cuando quieras
conectar una estrategia por nombre desde la configuración.

## Cuándo NO reintentar {#when-not-to-retry}

- **Fallos de validación.** Volverán a fallar al reintentar.
- **Fallos de autenticación (401, 403).** No cambiarán al reintentar.
- **Operaciones no seguras respecto a la idempotencia.** Un POST que crea un recurso
  no debe reintentarse a menos que dispongas de una clave de idempotencia.

Por defecto, `retry()` establece `shouldRetry = () => true`, por lo que reintenta **todo**
error lanzado a menos que pases un predicado. Pasa siempre
`shouldRetry: isOperationalError` (desde `@omnitron-dev/titan/utils`) para detenerte
de inmediato ante fallos de validación y autenticación, y protege las escrituras
sensibles a la idempotencia con una clave de idempotencia que tu backend respete.

## Composición con un circuit breaker {#compose-with-a-circuit-breaker}

Un reintento sin un circuit breaker puede saturar un backend que está fallando:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Cuando el circuito está abierto, los reintentos fallan rápido — nunca llegan a llamar
al backend, evitando así una acumulación exponencial.

## Antipatrones {#anti-patterns}

- **Reintentos ilimitados.** Acota siempre con `maxRetries`.
- **Reintentar ante cualquier error.** Proporciona siempre un predicado `shouldRetry`
  (`isOperationalError` es la opción recomendada, ya que el comportamiento por defecto
  reintenta todos los errores).
- **Sin backoff.** El reintento inmediato provoca un efecto de estampida (thundering herd). Usa una
  de las estrategias con nombre.
- **Sin jitter.** Los reintentos sincronizados desde múltiples clientes crean
  ráfagas de tráfico. Establece un `jitterFactor` distinto de cero (por ejemplo, `0.3`), o usa
  `BackoffStrategy.ExponentialWithJitter`.
