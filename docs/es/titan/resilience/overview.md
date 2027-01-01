---
sidebar_position: 1
id: "es/titan/resilience/overview"
slug: "/es/docs/titan/resilience/overview"
title: "Resiliencia"
description: "Protección contra fallos parciales: reintento, disyuntor, tiempo de espera y retroceso."
locale: "es"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Resiliencia {#resilience}

Titan incluye un pequeño conjunto de primitivas de resiliencia en
`@omnitron-dev/titan/utils`. Son **funciones y clases**, no
decoradores, diseñadas para componerse dentro de los métodos de tu servicio en
la frontera de la llamada.

| Primitiva       | Qué hace                                              | Página                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calcula el retardo entre intentos                    | compartida en [Reintento](./retry.md) |
| `retry()`       | Vuelve a intentar una operación fallida               | [Reintento](./retry.md)           |
| Clase `CircuitBreaker` | Deja de llamar a un backend tras múltiples fallos | [Disyuntor](./circuit-breaker.md) |
| `withTimeout()` | Abandona una llamada que tarda demasiado              | [Tiempo de espera](./timeout.md)  |
| `FailureTracker` | Máquina de estados de racha de fallos consecutivos para suprimir el exceso de registros (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | código fuente: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sonda programada de salud o estado en segundo plano con ciclo de vida acotado | código fuente: `utils/periodic-probe.ts` |
| `ResilientHandle` | Manejador en caché autorreparable para un recurso externo inestable (se vuelve a crear automáticamente ante un error fatal) | código fuente: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` también exporta dos decoradores de método: `@Retry`
para reintentos simples con retardo fijo, y `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
para retroceso exponencial con un clasificador de errores. Para cadenas componibles de reintento +
disyuntor + tiempo de espera, utiliza las primitivas de `@omnitron-dev/titan/utils`.

> **Otras exportaciones de `@omnitron-dev/titan/utils`:** Más allá de las primitivas de resiliencia,
> la misma subruta exporta `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` y `fallbackLog`.

## Cuándo necesitas cada una {#when-you-need-each}

- **Reintento** — para fallos transitorios: errores de red, códigos 503,
  tiempos de espera agotados. Usa `isOperationalError(e)` para clasificarlos.
- **Disyuntor** — cuando reintentar una dependencia que falla empeora
  el problema. Abre el circuito y deja que se enfríe.
- **Tiempo de espera** — para cualquier llamada externa. Una llamada sin tiempo de espera puede
  quedarse colgada para siempre, reteniendo un espacio de solicitud consigo.
- **FailureTracker** — cuando una operación recurrente en segundo plano puede fallar
  repetidamente y quieres transiciones de racha estructuradas (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) para evitar la saturación de registros.

Estas primitivas se componen entre sí. Un patrón típico de «llamada saliente»:

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- Tiempo de espera en el nivel más externo: ni siquiera los reintentos deberían extender el plazo límite.
- Disyuntor a continuación: si está abierto, falla rápido (sin reintentos).
- Reintento: vuelve a intentar ante fallos transitorios.

Compón las primitivas directamente (como en el ejemplo de abajo). Ten en cuenta
que `ResilientHandle` **no** es un paquete de reintento + disyuntor + tiempo de espera:
es una caché autorreparable para un único recurso externo (un cliente de Redis,
el sidecar de esbuild, un canal gRPC) que vuelve a crear la
instancia mediante una `factory` cuando una llamada lanza un error fatal. Consulta
`utils/resilience.ts` para ver su API.

## El ejemplo mínimo {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Sigue leyendo {#read-on}

- [Reintento](./retry.md) — estrategias de retroceso (backoff), la función `retry()`,
  el decorador `@Retry`.
- [Disyuntor](./circuit-breaker.md) — semántica de la clase `CircuitBreaker`.
- [Tiempo de espera](./timeout.md) — `withTimeout()`, señales de cancelación.
