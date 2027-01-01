---
sidebar_position: 1
id: "pt-br/titan/resilience/overview"
slug: "/pt-br/docs/titan/resilience/overview"
title: "Resiliência"
description: "Proteção contra falhas parciais — retry, circuit breaker, timeout e backoff."
locale: "pt-br"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Resiliência {#resilience}

O Titan inclui um pequeno conjunto de primitivas de resiliência em
`@omnitron-dev/titan/utils`. Elas são **funções e classes**, não
decorators — projetadas para serem compostas dentro dos métodos do seu serviço
na fronteira de chamada.

| Primitiva       | O que faz                                             | Página                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calcula o atraso entre tentativas                     | compartilhado em [Retry](./retry.md) |
| `retry()`       | Tenta novamente uma operação que falhou               | [Retry](./retry.md)               |
| Classe `CircuitBreaker` | Para de chamar um backend após falhas          | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Abandona uma chamada que demora demais | [Timeout](./timeout.md) |
| `FailureTracker` | Máquina de estados de sequências de falhas consecutivas para supressão de spam de logs (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | fonte: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sonda agendada em segundo plano de integridade / estado com ciclo de vida limitado | fonte: `utils/periodic-probe.ts` |
| `ResilientHandle` | Handle em cache autorregenerativo para um recurso externo instável (recria automaticamente em caso de erro fatal) | fonte: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` também exporta dois decorators de método: `@Retry`
para novas tentativas simples com atraso fixo e `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
para backoff exponencial com um classificador de erros. Para cadeias compostas de
retry + circuit breaker + timeout, use as primitivas de `@omnitron-dev/titan/utils`.

> **Outras exportações de `@omnitron-dev/titan/utils`:** Além das primitivas de resiliência,
> o mesmo subcaminho exporta `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` e `fallbackLog`.

## Quando usar cada um {#when-you-need-each}

- **Retry** — para falhas transitórias: erros de rede, respostas 503,
  timeouts. Use `isOperationalError(e)` para classificar.
- **Circuit breaker** — quando tentar novamente uma dependência com falha piora
  o problema. Abra o circuito e deixe-o esfriar.
- **Timeout** — para qualquer chamada externa. Uma chamada sem timeout pode
  ficar travada para sempre, ocupando um slot de requisição consigo.
- **FailureTracker** — quando uma operação recorrente em segundo plano pode falhar
  repetidamente e você quer transições estruturadas de sequência (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) para evitar spam de logs.

Essas primitivas podem ser compostas. Um padrão típico de "chamada de saída":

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

- Timeout por fora — nem mesmo as novas tentativas devem estender o prazo limite.
- Circuit breaker em seguida — se estiver aberto, falha rápido (sem novas tentativas).
- Retry — tenta novamente em caso de falhas transitórias.

Componha as primitivas diretamente (como no exemplo abaixo). Observe
que `ResilientHandle` **não** é um pacote de retry+breaker+timeout —
ele é um cache autorregenerativo para um único recurso externo (um cliente
Redis, o sidecar esbuild, um canal gRPC) que recria a
instância por meio de uma `factory` quando uma chamada lança um erro fatal. Consulte
`utils/resilience.ts` para ver sua API.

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

- [Retry](./retry.md) — estratégias de backoff, a função `retry()`,
  o decorator `@Retry`.
- [Circuit Breaker](./circuit-breaker.md) — semântica da classe
  `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, sinais de cancelamento (abort signals).
