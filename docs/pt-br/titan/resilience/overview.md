---
sidebar_position: 1
id: "pt-br/titan/resilience/overview"
slug: "/pt-br/docs/titan/resilience/overview"
title: "Resiliência"
description: "Defendendo-se contra falhas parciais — retentativa, circuit breaker, timeout e backoff."
locale: "pt-br"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Resiliência {#resilience}

O Titan fornece um pequeno conjunto de primitivas de resiliência em
`@omnitron-dev/titan/utils`. Elas são **funções e classes**, não
decoradores — projetadas para serem compostas dentro dos métodos do seu serviço
na fronteira da chamada.

| Primitiva       | O que faz                                             | Página                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calcula o atraso entre tentativas                    | compartilhado em [Retentativa](./retry.md) |
| `retry()`       | Tenta novamente uma operação que falhou               | [Retentativa](./retry.md)         |
| Classe `CircuitBreaker` | Para de chamar um backend após falhas         | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Abandona uma chamada que demora demais (`raceWithDeadline` para corridas por prazo limite) | [Timeout](./timeout.md) |
| `FailureTracker` | Máquina de estados de sequências de falhas consecutivas para supressão de spam em logs (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | fonte: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sonda periódica agendada em segundo plano para saúde / estado com ciclo de vida limitado | fonte: `utils/periodic-probe.ts` |
| `ResilientHandle` | Handle em cache com autorrecuperação para um recurso externo instável (recria automaticamente em erro fatal) | fonte: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` também exporta dois decoradores de método: `@Retry`
para retentativas simples com atraso fixo e `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
para backoff exponencial com um classificador de erros. Para cadeias compostas de
retry + circuit-breaker + timeout, use as primitivas de `@omnitron-dev/titan/utils`.

## Quando usar cada um {#when-you-need-each}

- **Retry** — para falhas transitórias: erros de rede, 503s,
  timeouts. Use `isOperationalError(e)` para classificar.
- **Circuit breaker** — quando insistir em uma dependência com falha agrava
  o problema. Abra o circuito; deixe-o esfriar.
- **Timeout** — para qualquer chamada externa. Uma chamada sem timeout pode
  travar para sempre, ocupando um slot de requisição consigo.
- **FailureTracker** — quando uma operação recorrente em segundo plano pode falhar
  repetidamente e você quer transições estruturadas de sequência (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) para evitar spam nos logs.

Eles se compõem. Um padrão típico de "chamada de saída":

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

- Timeout por fora — nem mesmo as retentativas devem estender o prazo limite.
- Circuit breaker em seguida — se estiver aberto, falha rápida (sem retentativas).
- Retry — tenta novamente em falhas transitórias.

Componha as primitivas diretamente (como no exemplo abaixo). Observe
que `ResilientHandle` **não** é um pacote de retry+breaker+timeout —
ele é um cache com autorrecuperação para um único recurso externo (um cliente
Redis, o sidecar do esbuild, um canal gRPC) que recria a instância
por meio de uma `factory` quando uma chamada lança um erro fatal. Veja
`utils/resilience.ts` para sua API.

## O exemplo mínimo {#the-minimal-example}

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

## Leia mais {#read-on}

- [Retentativa](./retry.md) — estratégias de backoff, a função `retry()`,
  o decorador `@Retry`.
- [Circuit Breaker](./circuit-breaker.md) — semântica da classe
  `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, sinais de abortamento.
