---
sidebar_position: 1
id: "es/titan/resilience/overview"
slug: "/es/docs/titan/resilience/overview"
title: "Resiliencia"
description: "Protección frente a fallos parciales: reintentos, disyuntor, tiempos de espera y retroceso exponencial."
locale: "es"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Resiliencia {#resilience}

Titan incluye un pequeño conjunto de primitivas de resiliencia en
`@omnitron-dev/titan/utils`. Son **funciones y clases**, no
decoradores, diseñadas para componerse dentro de los métodos de tu servicio en
el límite de la llamada.

| Primitiva       | Qué hace                                              | Página                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calcula el retardo entre intentos                    | compartida en [Reintentos](./retry.md) |
| `retry()`       | Vuelve a intentar una operación fallida               | [Reintentos](./retry.md)          |
| `CircuitBreaker` class | Deja de llamar a un backend tras fallos        | [Disyuntor](./circuit-breaker.md) |
| `withTimeout()` | Abandona una llamada que tarda demasiado (`raceWithDeadline` para carreras con fecha límite) | [Tiempo de espera](./timeout.md) |
| `FailureTracker` | Máquina de estados de rachas de fallos consecutivos para suprimir ruido en registros (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | fuente: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sonda programada de salud o estado en segundo plano con ciclo de vida acotado | fuente: `utils/periodic-probe.ts` |
| `ResilientHandle` | Manejador en caché autorreparable para un recurso externo inestable (se recrea automáticamente ante un error fatal) | fuente: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` también exporta dos decoradores de método: `@Retry`
para reintentos sencillos con retardo fijo, y `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
para retroceso exponencial con un clasificador de errores. Para cadenas componibles de reintento +
disyuntor + tiempo de espera, utiliza las primitivas de `@omnitron-dev/titan/utils`.

## Cuándo necesitas cada primitiva {#when-you-need-each}

- **Reintento** — para fallos transitorios: errores de red, respuestas 503,
  tiempos de espera agotados. Usa `isOperationalError(e)` para clasificarlos.
- **Disyuntor** — cuando reintentar contra una dependencia que falla empeora
  el problema. Abre el circuito y deja que se enfríe.
- **Tiempo de espera** — para cualquier llamada externa. Una llamada sin tiempo de espera puede
  quedarse colgada indefinidamente, ocupando un espacio de solicitud con ella.
- **FailureTracker** — cuando una operación recurrente en segundo plano puede fallar
  repetidamente y deseas transiciones de racha estructuradas (`first`, `continuing`,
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

- Tiempo de espera en el nivel más externo: ni siquiera los reintentos deberían ampliar el plazo límite.
- Disyuntor a continuación: si está abierto, falla rápido (sin reintentos).
- Reintento: vuelve a intentar ante fallos transitorios.

Compón las primitivas directamente (como en el ejemplo siguiente). Ten en cuenta
que `ResilientHandle` **no** es un paquete de reintento+disyuntor+tiempo de espera:
es una caché autorreparable para un único recurso externo (un cliente de Redis,
el sidecar de esbuild, un canal gRPC) que recrea la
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

- [Reintentos](./retry.md) — estrategias de retroceso, la función `retry()`,
  el decorador `@Retry`.
- [Disyuntor](./circuit-breaker.md) — semántica de la clase `CircuitBreaker`.
- [Tiempo de espera](./timeout.md) — `withTimeout()`, señales de cancelación.
