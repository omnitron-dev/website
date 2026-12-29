---
sidebar_position: 3
id: "pt-br/titan/resilience/circuit-breaker"
slug: "/pt-br/docs/titan/resilience/circuit-breaker"
title: "Disjuntor (Circuit Breaker)"
description: "Pare de chamar uma dependência com falhas. Deixe-a se recuperar. Retome gradualmente."
locale: "pt-br"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Disjuntor (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` é uma classe de `@omnitron-dev/titan/utils`. Não existe
um decorator `@CircuitBreaker` — instancie a classe e use
`.execute()` envolvendo o trabalho que você deseja proteger.

## Estados {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Estado       | Comportamento                                                        |
| ------------ | -------------------------------------------------------------------- |
| **Closed**   | As chamadas passam normalmente. Falhas contam para o limite.         |
| **Open**     | As chamadas falham imediatamente. Nenhuma requisição vai ao backend. |
| **HalfOpen** | Uma chamada de sondagem passa. Sucesso → Closed. Falha → Open.       |

Transições:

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

A estrutura completa de `CircuitBreakerConfig` fica em
`utils/resilience.ts`. Opções comuns (consulte o código-fonte para a
lista canônica):

- `name` — identificador opcional incluído nas mensagens de erro.
- `failureThreshold` — falhas consecutivas antes de abrir (padrão `5`; qualquer
  único sucesso redefine `failureCount` para `0`).
- `resetTimeout` — ms em `Open` antes de fazer a transição para `HalfOpen`
  (padrão `30000`).
- `successThreshold` — sondagens bem-sucedidas em `HalfOpen` antes de
  retornar para `Closed` (padrão `1`). Em `HalfOpen`, apenas uma sondagem é executada
  por vez; chamadores concorrentes falham rapidamente (`'... is testing recovery'`).
- `volumeThreshold` — total mínimo de chamadas na janela deslizante (padrão `10`),
  verificado antes de avaliar as contagens de falhas — deixá-lo indefinido exige pelo menos
  10 chamadas antes que 5 falhas possam abrir o circuito.
- `slidingWindowSize` — tamanho da janela móvel de chamadas (padrão `100`).
- `failureRateThreshold` — abre quando a *taxa* de falhas (0–100)
  na janela deslizante excede esse valor, em vez de uma contagem absoluta.
- `requestTimeout` — timeout opcional por chamada (ms) aplicado dentro de
  `execute()` (seu temporizador de prazo é limpo imediatamente ao resolver ou rejeitar).

## Estado por instância {#per-instance-state}

Cada instância de `CircuitBreaker` tem seu próprio estado. Use uma instância
por dependência que você deseja proteger:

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

Uma falha em `chargeStripe` abre *apenas* o circuito do Stripe;
o PayPal continua disponível.

## Observabilidade {#observability}

`CircuitBreaker` estende `EventEmitter`. Os eventos emitidos são
`stateChange`, `success`, `failure`, `rejected` e `reset` — não
existem eventos separados de `open` / `close` / `halfOpen`. Observe
`stateChange` e trate de acordo com o novo estado:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Lendo o estado {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Para controle imperativo e intervenções manuais de operadores, o disjuntor também expõe
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()` e `reset()`.

## Compondo com retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Disjuntor por fora, retry por dentro. Quando o circuito está aberto, as novas tentativas
não são executadas — o disjuntor rejeita antes que `retry()` seja chamado.

## Antipadrões {#anti-patterns}

- **Limite muito baixo.** Um disjuntor que abre na primeira falha
  oscila constantemente. Combine `failureThreshold` com `volumeThreshold`
  (ou contagens por janela).
- **`timeout` muito curto.** A dependência ainda não se recuperou; a
  sondagem falha; o circuito abre novamente. Uma recuperação real leva de segundos
  a minutos.
- **Mesmo disjuntor para dependências não relacionadas.** Uma falha em um
  serviço abre o circuito para outro. Use um disjuntor por
  dependência.
- **Sem fallback.** Todo disjuntor deve ter um plano para "o que fazemos quando
  o circuito está aberto". Valor em cache? Valor padrão? Erro para o
  usuário? Decida explicitamente.
