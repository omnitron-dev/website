---
sidebar_position: 2
id: "es/titan/resilience/retry"
slug: "/es/docs/titan/resilience/retry"
title: "Reintentos"
description: "La función retry(), el decorador @Retry y las funciones auxiliares de backoff."
locale: "es"
canonicalId: "titan/resilience/retry"
canonicalSha256: "54a398a445cda470"
---

# Reintentos {#retry}

Tres interfaces de reintento, de la más simple a la más flexible.

## El decorador `@Retry` (el más simple) {#the-retry-decorator-simplest}

Reintento con retardo fijo en un método. Tres intentos por defecto, con 1000 ms
entre ellos.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opción     | Valor por defecto | Efecto                                        |
| ---------- | ----------------- | --------------------------------------------- |
| `attempts` | `3`               | Intentos totales (incluido el primer intento) |
| `delay`    | `1000`            | ms entre intentos                             |

`@Retry` reintenta ante **cualquier** error lanzado con un retardo fijo. Para
usar backoff exponencial y filtrado de errores basados en decoradores, utiliza
`@Retryable` desde el mismo subpaquete `@omnitron-dev/titan/decorators`:

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

Cuando necesites control por llamada, composición con un circuit breaker o
callbacks de reintento, envuelve la operación con la función `retry()` que se
describe a continuación.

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

La estructura real de `RetryOptions` se encuentra en `utils/resilience.ts`.
Opciones habituales (ten en cuenta los nombres exactos de los campos):

- `maxRetries` — número máximo de reintentos (además del primer intento). Valor por defecto `3`.
- `initialDelay` / `maxDelay` — límites (ms). Valores por defecto `100` / `30_000`.
- `backoffMultiplier` — multiplicador para el backoff exponencial. Valor por defecto `2`.
- `jitterFactor` — variación aleatoria `0..1` aplicada al retardo. Valor por defecto `0.1`
  (por lo que `BackoffStrategy.Exponential` ya aplica un jitter de ±10 % salvo que establezcas
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Valor por defecto `.Exponential`.
- `shouldRetry(error, attempt)` — predicado clasificador; por defecto reintenta todo.
- `onRetry(error, attempt, delay)` — callback por intento.

## La función auxiliar `computeBackoff` {#the-computebackoff-helper}

Para bucles de reintento personalizados donde `retry()` no encaja:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` también acepta `jitterMode` (`'additive' | 'centered'`),
`minMs` y `random` (para pruebas deterministas).

`computeBackoff` también ofrece una segunda sobrecarga unificada compartida con
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(`attempt` basado en 1, que devuelve milisegundos enteros; `BackoffConfig` acepta
`type: 'fixed' | 'linear' | 'exponential'` [por defecto `'exponential'`],
`initial` [por defecto `300` ms], `max` [por defecto `30_000` ms], `factor` [por defecto `2`
para exponencial, `1` para lineal] y `jitter` simétrico [por defecto `0`]).

## Registro de estrategias de reintento {#retry-strategies-registry}

`utils/retry.ts` expone una familia de fábricas de estrategias con nombre:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies` proporciona métodos de fábrica con nombre (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`) que devuelven
objetos `RetryStrategyConfig`; pasa la configuración devuelta a
`createRetryDelayFn()` o `calculateStrategyDelay()`.

## Cuándo NO reintentar {#when-not-to-retry}

- **Fallos de validación.** Volverán a fallar al reintentar.
- **Fallos de autenticación (401, 403).** No cambiarán al reintentar.
- **Operaciones no seguras respecto a la idempotencia.** Una petición POST que crea un recurso
  no debe reintentarse a menos que dispongas de una clave de idempotencia.

Por defecto, `retry()` establece `shouldRetry = () => true`, por lo que reintenta **cada**
error lanzado a menos que pases un predicado. Pasa siempre
`shouldRetry: isOperationalError` (desde `@omnitron-dev/titan/utils`) para detenerte
de inmediato ante fallos de validación y autenticación, y protege las escrituras sensibles
a la idempotencia con una clave de idempotencia que tu backend respete.

## Composición con un circuit breaker {#compose-with-a-circuit-breaker}

Un reintento sin un circuit breaker puede saturar un backend que está fallando:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Cuando el circuito está abierto, los reintentos fallan rápidamente: nunca llaman al
backend, por lo que no se produce una acumulación exponencial.

## Antipatrones {#anti-patterns}

- **Reintentos ilimitados.** Limítalos siempre con `maxRetries`.
- **Reintentar ante cualquier error.** Proporciona siempre un predicado `shouldRetry`
  (`isOperationalError` es la opción recomendada, ya que el comportamiento por defecto
  reintenta todos los errores).
- **Sin backoff.** El reintento inmediato provoca un efecto de estampida (*thundering herd*). Usa una de
  las estrategias con nombre.
- **Sin jitter.** Los reintentos sincronizados desde muchos clientes crean
  ráfagas. Establece un `jitterFactor` distinto de cero (por ejemplo, `0.3`) o usa
  `BackoffStrategy.ExponentialWithJitter`.
