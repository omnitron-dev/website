---
sidebar_position: 3
id: "es/titan/resilience/circuit-breaker"
slug: "/es/docs/titan/resilience/circuit-breaker"
title: "Interruptor de circuito"
description: "Deja de llamar a una dependencia que falla. Déjala enfriar. Reanuda gradualmente."
locale: "es"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Interruptor de circuito {#circuit-breaker}

`CircuitBreaker` es una clase de `@omnitron-dev/titan/utils`. No existe
ningún decorador `@CircuitBreaker`: instancia la clase y usa
`.execute()` alrededor del trabajo que quieres proteger.

## Estados {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Estado       | Comportamiento                                                          |
| ------------ | ----------------------------------------------------------------------- |
| **Closed**   | Las llamadas pasan. Los fallos cuentan hacia el umbral.                 |
| **Open**     | Las llamadas fallan de inmediato. No se llega al backend.               |
| **HalfOpen** | Pasa una llamada de prueba. Éxito → Closed. Fallo → Open.               |

Transiciones:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Uso básico {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

La forma completa de `CircuitBreakerConfig` se encuentra en
`utils/resilience.ts`. Opciones comunes (consulta el código fuente para ver
la lista canónica):

- `failureThreshold` — fallos antes de abrir el circuito (por defecto `5`).
- `resetTimeout` — ms en estado `Open` antes de pasar a `HalfOpen`
  (por defecto `30000`).
- `successThreshold` — pruebas exitosas en `HalfOpen` antes de
  volver a `Closed` (por defecto `1`).
- `volumeThreshold` — número mínimo de llamadas antes de que el umbral
  de fallos surta efecto (por defecto `10`; evita dispararse con una sola
  muestra defectuosa).
- `failureRateThreshold` — abre el circuito cuando la *tasa* de fallos (0–100)
  en la ventana deslizante supera este valor, en lugar de usar un conteo absoluto.
- `requestTimeout` — tiempo de espera opcional por llamada (ms) aplicado dentro de
  `execute()` (su temporizador límite se limpia de inmediato al resolverse o rechazarse).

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
`stateChange`, `success`, `failure`, `rejected` y `reset` — no existen
eventos separados de `open` / `close` / `halfOpen`. Observa
`stateChange` y ramifica según el nuevo estado:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Lectura del estado {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Para control imperativo sin `execute()`, el interruptor también expone
`isOpen()`, `recordSuccess()` y `recordFailure()`.

## Composición con reintentos {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

El interruptor por fuera, el reintento por dentro. Cuando el circuito está abierto,
los reintentos no se ejecutan — el interruptor rechaza antes de llamar a `retry()`.

## Antipatrones {#anti-patterns}

- **Umbral demasiado bajo.** Un interruptor que se abre en el primer fallo
  oscila constantemente. Combina `failureThreshold` con `volumeThreshold`
  (o conteos por ventana).
- **`timeout` demasiado corto.** La dependencia aún no se ha recuperado; la
  prueba falla; el circuito vuelve a abrirse. Una recuperación real toma de segundos
  a minutos.
- **El mismo interruptor para dependencias no relacionadas.** Un fallo en un
  servicio abre el circuito para otro. Usa un interruptor por cada
  dependencia.
- **Sin alternativa (fallback).** Todo interruptor debe tener un plan de «qué hacer
  cuando el circuito está abierto». ¿Valor en caché? ¿Valor por defecto? ¿Error al
  usuario? Decídelo explícitamente.
