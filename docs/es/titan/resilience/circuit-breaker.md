---
sidebar_position: 3
id: "es/titan/resilience/circuit-breaker"
slug: "/es/docs/titan/resilience/circuit-breaker"
title: "Interruptor de circuito"
description: "Deja de llamar a una dependencia que falla. Deja que se enfríe. Reanuda gradualmente."
locale: "es"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Interruptor de circuito {#circuit-breaker}

`CircuitBreaker` es una clase de `@omnitron-dev/titan/utils`. No existe
ningún decorador `@CircuitBreaker`: instancia la clase y usa
`.execute()` alrededor del trabajo que quieras proteger.

## Estados {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Estado       | Comportamiento                                                        |
| ------------ | --------------------------------------------------------------------- |
| **Closed**   | Las llamadas pasan. Los fallos se contabilizan para el umbral.        |
| **Open**     | Las llamadas fallan de inmediato. No se llega al backend.             |
| **HalfOpen** | Pasa una llamada de prueba. Éxito → Closed. Fallo → Open.             |

Transiciones:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Uso básico {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

La estructura completa de `CircuitBreakerConfig` se encuentra en
`utils/resilience.ts`. Opciones comunes (consulta el código fuente para
ver la lista canónica):

- `name` — identificador opcional incluido en los mensajes de error.
- `failureThreshold` — fallos consecutivos antes de abrirse (por defecto `5`; cualquier
  éxito único restablece `failureCount` a `0`).
- `resetTimeout` — milisegundos en `Open` antes de pasar a `HalfOpen`
  (por defecto `30000`).
- `successThreshold` — pruebas exitosas en `HalfOpen` antes de
  volver a `Closed` (por defecto `1`). En `HalfOpen`, solo se ejecuta una prueba
  a la vez; las llamadas concurrentes fallan rápido (`'... is testing recovery'`).
- `volumeThreshold` — número mínimo total de llamadas en la ventana deslizante (por defecto `10`),
  verificado antes de evaluar el recuento de fallos; si no se establece, se requieren al menos
  10 llamadas antes de que 5 fallos puedan abrir el circuito.
- `slidingWindowSize` — tamaño de la ventana móvil de llamadas (por defecto `100`).
- `failureRateThreshold` — se abre cuando la *tasa* de fallos (0–100)
  en la ventana deslizante supera este valor, en lugar de usar un recuento absoluto.
- `requestTimeout` — tiempo de espera opcional por llamada (ms) aplicado dentro de
  `execute()` (su temporizador límite se cancela inmediatamente al resolverse o rechazarse).

## Estado por instancia {#per-instance-state}

Cada instancia de `CircuitBreaker` tiene su propio estado. Usa una instancia
por cada dependencia que quieras proteger:

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

Un fallo en `chargeStripe` abre *únicamente* el circuito de Stripe;
PayPal sigue disponible.

## Observabilidad {#observability}

`CircuitBreaker` extiende `EventEmitter`. Los eventos emitidos son
`stateChange`, `success`, `failure`, `rejected` y `reset` — no
hay eventos separados de `open` / `close` / `halfOpen`. Observa
`stateChange` y ramifica según el nuevo estado:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Lectura de estado {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Para el control imperativo y las anulaciones manuales por parte del operador, el interruptor también expone
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()` y `reset()`.

## Composición con reintentos {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

El interruptor por fuera, los reintentos por dentro. Cuando el circuito está abierto, los reintentos
no se ejecutan: el interruptor rechaza la llamada antes de invocar `retry()`.

## Antipatrones {#anti-patterns}

- **Umbral demasiado bajo.** Un interruptor que se abre en el primer fallo
  oscila constantemente. Combina `failureThreshold` con `volumeThreshold`
  (o con recuentos por ventana).
- **`timeout` demasiado corto.** La dependencia aún no se ha recuperado; la
  prueba falla; el circuito vuelve a abrirse. La recuperación real tarda de segundos
  a minutos.
- **Mismo interruptor para dependencias no relacionadas.** Un fallo en un
  servicio abre el circuito para otro. Usa un interruptor por
  dependencia.
- **Sin respaldo (fallback).** Cada interruptor debe tener un plan para saber «qué hacemos cuando
  el circuito está abierto». ¿Valor en caché? ¿Valor predeterminado? ¿Error para el
  usuario? Decídelo explícitamente.
