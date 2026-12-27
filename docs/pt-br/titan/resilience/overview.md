---
sidebar_position: 1
id: "pt-br/titan/resilience/overview"
slug: "/pt-br/docs/titan/resilience/overview"
title: "Resiliência"
description: "Defesa contra falhas parciais — retentativa, disjuntor, timeout e backoff."
locale: "pt-br"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Resiliência {#resilience}

O Titan fornece um pequeno conjunto de primitivas de resiliência em
`@omnitron-dev/titan/utils`. Elas são **funções e classes**, não
decorators — projetadas para serem compostas dentro dos métodos do seu
serviço no limite da chamada.

| Primitiva       | O que ela faz                                         | Página                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calcula o atraso entre tentativas                    | compartilhada em [Retentativas](./retry.md) |
| `retry()`       | Tenta novamente uma operação que falhou               | [Retentativas](./retry.md)        |
| `CircuitBreaker` class | Para de chamar um backend após falhas          | [Disjuntor (Circuit Breaker)](./circuit-breaker.md) |
| `withTimeout()` | Abandona uma chamada que demora demais                | [Timeout](./timeout.md)           |
| `FailureTracker` | Contagem de erros em janela deslizante               | fonte: `utils/failure-tracker.ts` |
| `ResilientHandle` | Handle em cache com autorrecuperação para um recurso externo instável (recria automaticamente em caso de erro fatal) | fonte: `utils/resilience.ts` |

Também existe um decorator `@Retry` em `@omnitron-dev/titan/decorators`
para retentativas simples com atraso fixo em um método — mas ele é
intencionalmente minimalista (sem backoff exponencial, sem
classificador). Para resiliência sofisticada, use as primitivas de
`utils/`.

## Quando usar cada uma {#when-you-need-each}

- **Retentativa (Retry)** — para falhas transitórias: erros de rede,
  503s, timeouts. Use `isOperationalError(e)` para classificar.
- **Disjuntor (Circuit breaker)** — quando tentar novamente uma
  dependência com falha piora o problema. Abra o circuito; deixe-o
  esfriar.
- **Timeout** — para qualquer chamada externa. Uma chamada sem timeout
  pode ficar travada para sempre, levando consigo um slot de
  requisição.
- **FailureTracker** — quando você precisa de uma contagem de erros em
  janela deslizante para lógica personalizada (por exemplo, limitação
  dinâmica baseada na taxa recente de erros).

Elas se compõem. Um padrão típico de "chamada de saída":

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

- Timeout mais externo — nem mesmo retentativas devem estender o prazo.
- Disjuntor em seguida — se aberto, falha rápido (sem retentativas).
- Retentativa — tenta novamente em falhas transitórias.

Componha as primitivas diretamente (como no exemplo abaixo). Observe que
`ResilientHandle` **não** é um pacote de retry+breaker+timeout — é um
cache com autorrecuperação para um único recurso externo (um cliente
Redis, o sidecar do esbuild, um canal gRPC) que recria a instância por
meio de uma `factory` quando uma chamada lança um erro fatal. Consulte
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

## Continue lendo {#read-on}

- [Retentativas](./retry.md) — estratégias de backoff, a função
  `retry()`, o decorator `@Retry`.
- [Disjuntor (Circuit Breaker)](./circuit-breaker.md) — semântica da
  classe `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, sinais de cancelamento.
