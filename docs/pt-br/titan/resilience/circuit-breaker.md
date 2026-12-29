---
sidebar_position: 3
id: "pt-br/titan/resilience/circuit-breaker"
slug: "/pt-br/docs/titan/resilience/circuit-breaker"
title: "Disjuntor (Circuit Breaker)"
description: "Pare de chamar uma dependência com falha. Deixe-a se recuperar. Retome gradualmente."
locale: "pt-br"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Disjuntor (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` é uma classe de `@omnitron-dev/titan/utils`. Não há
um decorador `@CircuitBreaker` — instancie a classe e use
`.execute()` envolvendo o trabalho que você deseja proteger.

## Estados {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Estado       | Comportamento                                                             |
| ------------ | ------------------------------------------------------------------------- |
| **Closed**   | As chamadas passam normalmente. As falhas contam para o limite.           |
| **Open**     | As chamadas falham imediatamente. Nenhuma requisição chega ao backend.     |
| **HalfOpen** | Uma chamada de teste passa. Sucesso → Closed. Falha → Open.               |

Transições:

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

A definição completa de `CircuitBreakerConfig` está em
`utils/resilience.ts`. Opções comuns (consulte o código-fonte para a
lista canônica):

- `failureThreshold` — falhas antes de abrir (padrão `5`).
- `resetTimeout` — ms em `Open` antes de transicionar para `HalfOpen`
  (padrão `30000`).
- `successThreshold` — testes bem-sucedidos em `HalfOpen` antes de
  retornar para `Closed` (padrão `1`).
- `volumeThreshold` — número mínimo de chamadas antes que o limite de
  falhas entre em vigor (padrão `10`; evita disparar com uma única
  amostra ruim).
- `failureRateThreshold` — abre quando a *taxa* de falhas (0–100)
  na janela deslizante excede esse valor, em vez de uma contagem absoluta.
- `requestTimeout` — tempo limite opcional por chamada (ms) aplicado dentro de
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
`stateChange`, `success`, `failure`, `rejected` e `reset` — não há
eventos separados `open` / `close` / `halfOpen`. Observe
`stateChange` e faça a ramificação com base no novo estado:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Leitura de estado {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Para controle imperativo sem `execute()`, o disjuntor também expõe
`isOpen()`, `recordSuccess()` e `recordFailure()`.

## Composição com retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Disjuntor por fora, retry por dentro. Quando o circuito está aberto, as
tentativas não são executadas — o disjuntor rejeita antes que `retry()` seja chamado.

## Antipadrões {#anti-patterns}

- **Limite muito baixo.** Um disjuntor que abre na primeira falha
  oscila constantemente. Combine `failureThreshold` com `volumeThreshold`
  (ou contagens por janela).
- **`timeout` muito curto.** A dependência não se recuperou; o
  teste falha; o circuito abre novamente. A recuperação real leva de
  segundos a minutos.
- **Mesmo disjuntor para dependências não relacionadas.** Uma falha em um
  serviço abre o circuito para outro. Use um disjuntor por
  dependência.
- **Sem fallback.** Todo disjuntor deve ter um plano para "o que fazemos quando
  o circuito está aberto". Valor em cache? Padrão? Erro para o
  usuário? Decida explicitamente.
