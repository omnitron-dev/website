---
sidebar_position: 1
id: "es/titan/resilience/overview"
slug: "/es/docs/titan/resilience/overview"
title: "Resiliencia"
description: "Protección contra fallos parciales: reintentos, interruptor de circuito, tiempo de espera y backoff."
locale: "es"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Resiliencia {#resilience}

Titan incluye un pequeño conjunto de primitivas de resiliencia en
`@omnitron-dev/titan/utils`. Son **funciones y clases**, no
decoradores, diseñadas para componerse dentro de los métodos de tu servicio en
el límite de la llamada.

| Primitiva              | Qué hace                                                                                                           | Página                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| `computeBackoff`       | Calcula el retardo entre intentos                                                                                  | compartido en [Reintentos](./retry.md)          |
| `retry()`              | Vuelve a intentar una operación fallida                                                                            | [Reintentos](./retry.md)                        |
| Clase `CircuitBreaker` | Deja de llamar a un backend después de fallos                                                                      | [Interruptor de circuito](./circuit-breaker.md) |
| `withTimeout()`        | Abandona una llamada que tarda demasiado                                                                           | [Tiempo de espera](./timeout.md)                |
| `FailureTracker`       | Conteo de errores en ventana deslizante                                                                            | código fuente: `utils/failure-tracker.ts`       |
| `ResilientHandle`      | Manejador en caché autorrecuperable para un recurso externo inestable (se recrea automáticamente ante un error fatal) | código fuente: `utils/resilience.ts`            |

También existe un decorador `@Retry` en
`@omnitron-dev/titan/decorators` para reintentos simples con retardo fijo en un
método, pero es intencionalmente minimalista (sin backoff exponencial ni
clasificador). Para una resiliencia sofisticada, usa las primitivas de
`utils/`.

## Cuándo necesitas cada una {#when-you-need-each}

- **Reintentos** — para fallos transitorios: errores de red, 503,
  tiempos de espera agotados. Usa `isOperationalError(e)` para clasificarlos.
- **Interruptor de circuito** — cuando reintentar contra una dependencia que falla empeora
  el problema. Abre el circuito; déjala enfriar.
- **Tiempo de espera** — para cualquier llamada externa. Una llamada sin tiempo de espera puede
  quedar colgada para siempre, reteniendo un espacio de solicitud.
- **FailureTracker** — cuando necesitas un conteo de errores en ventana deslizante
  para lógica personalizada (p. ej., limitación dinámica basada en la tasa de errores
  reciente).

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

- Tiempo de espera en el nivel más externo — ni siquiera los reintentos deben extender la fecha límite.
- Interruptor de circuito a continuación — si está abierto, falla rápido (sin reintentos).
- Reintentos — vuelve a intentar ante fallos transitorios.

Compón las primitivas directamente (como en el ejemplo de abajo). Ten en cuenta
que `ResilientHandle` **no** es un paquete de reintento+interruptor+tiempo de espera:
es una caché autorrecuperable para un único recurso externo (un cliente de
Redis, el sidecar de esbuild, un canal de gRPC) que recrea la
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

- [Reintentos](./retry.md) — estrategias de backoff, la función `retry()`,
  el decorador `@Retry`.
- [Interruptor de circuito](./circuit-breaker.md) — semántica de la clase
  `CircuitBreaker`.
- [Tiempo de espera](./timeout.md) — `withTimeout()`, señales de aborto.
