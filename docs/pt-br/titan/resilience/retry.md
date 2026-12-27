---
sidebar_position: 2
id: "pt-br/titan/resilience/retry"
slug: "/pt-br/docs/titan/resilience/retry"
title: "Retentativas (Retry)"
description: "A função retry(), o decorator @Retry e os helpers de backoff."
locale: "pt-br"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Retentativas (Retry) {#retry}

Três superfícies de retentativa, da mais simples à mais flexível.

## O decorator `@Retry` (mais simples) {#the-retry-decorator-simplest}

Retentativa com atraso fixo em um método. Três tentativas por padrão,
com 1000 ms entre elas.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opção      | Padrão | Efeito                                         |
| ---------- | ------ | ---------------------------------------------- |
| `attempts` | `3`    | Total de tentativas (incluindo a primeira)     |
| `delay`    | `1000` | ms entre tentativas                            |

`@Retry` tenta novamente em **qualquer** erro lançado — não há
classificador no decorator. Se você precisar tentar novamente apenas em
erros específicos (transitórios), envolva o trabalho você mesmo com a
função `retry()` descrita abaixo.

## A função `retry()` (flexível) {#the-retry-function-flexible}

De `@omnitron-dev/titan/utils`:

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

A estrutura real de `RetryOptions` fica em `utils/resilience.ts`.
Opções comuns (observe os nomes exatos dos campos):

- `maxRetries` — número máximo de retentativas (além da primeira
  tentativa). Padrão `3`.
- `initialDelay` / `maxDelay` — limites (ms). Padrões `100` /
  `30_000`.
- `backoffMultiplier` — multiplicador para backoff exponencial. Padrão
  `2`.
- `jitterFactor` — variação aleatória `0..1` aplicada ao atraso. Padrão
  `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Padrão `.Exponential`.
- `shouldRetry(error, attempt)` — predicado classificador; o padrão
  tenta novamente em tudo.
- `onRetry(error, attempt, delay)` — callback por tentativa.

## O helper `computeBackoff` {#the-computebackoff-helper}

Para loops de retentativa personalizados onde `retry()` não se encaixa:

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions` cobre backoff exponencial com jitter — a mesma
matemática que `retry()` usa internamente.

## Registro de estratégias de retentativa {#retry-strategies-registry}

`utils/retry.ts` expõe uma família mais rica de estratégias nomeadas:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` é um registro de funções de atraso nomeadas
(exponential, linear, fixed, fibonacci, custom). Use quando quiser
conectar uma estratégia pelo nome a partir da configuração.

## Quando NÃO tentar novamente {#when-not-to-retry}

- **Falhas de validação.** Elas falharão novamente na retentativa.
- **Falhas de autenticação (401, 403).** Elas não mudarão com a
  retentativa.
- **Operações não idempotentes.** Um POST que cria um recurso não deve
  ser repetido, a menos que você tenha uma chave de idempotência.

O padrão `shouldRetry: (e) => isOperationalError(e)` lida com os dois
primeiros casos. O terceiro é sua responsabilidade — envolva chamadas
sensíveis à idempotência com uma chave de idempotência que seu backend
respeite.

## Compondo com um disjuntor {#compose-with-a-circuit-breaker}

Uma retentativa sem um disjuntor pode sobrecarregar um backend com
falha:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Quando o circuito está aberto, as retentativas falham rápido — elas
nunca chamam o backend, portanto não há acúmulo exponencial.

## Antipadrões {#anti-patterns}

- **Retentativas ilimitadas.** Sempre limite com `maxRetries`.
- **Tentar novamente em todo erro.** Use um predicado `shouldRetry`
  (`isOperationalError` é o padrão seguro).
- **Sem backoff.** A retentativa imediata gera efeito manada
  (thundering herd). Use uma das estratégias nomeadas.
- **Sem jitter.** Retentativas sincronizadas de muitos clientes criam
  picos de carga. Defina um `jitterFactor` diferente de zero (por
  exemplo, `0.3`), ou use `BackoffStrategy.ExponentialWithJitter`.
