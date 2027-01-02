---
sidebar_position: 2
id: "pt-br/titan/resilience/retry"
slug: "/pt-br/docs/titan/resilience/retry"
title: "Retentativa"
description: "A função retry(), o decorador @Retry e os helpers de backoff."
locale: "pt-br"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# Retentativa {#retry}

Três superfícies de retentativa, da mais simples à mais flexível.

## O decorador `@Retry` (mais simples) {#the-retry-decorator-simplest}

Retentativa com atraso fixo em um método. Três tentativas por padrão, com 1000 ms
entre elas.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opção      | Padrão | Efeito                                     |
| ---------- | ------ | ------------------------------------------ |
| `attempts` | `3`    | Total de tentativas (incluindo a primeira) |
| `delay`    | `1000` | ms entre tentativas                        |

`@Retry` tenta novamente em **qualquer** erro lançado com um atraso fixo. Para
backoff exponencial baseado em decorador e filtragem de erros, use `@Retryable`
do mesmo subcaminho `@omnitron-dev/titan/decorators`:

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

Quando você precisar de controle por chamada, composição com um circuit breaker
ou callbacks de retentativa, envolva o trabalho com a função `retry()` descrita
abaixo.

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
    onRetry:          (error, attempt, delay) => log.warn({ attempt, delay }, 'retry'),
  },
);
```

A estrutura real de `RetryOptions` fica em `utils/resilience.ts`. Parâmetros
comuns (observe os nomes exatos dos campos):

- `maxRetries` — máximo de retentativas (além da primeira tentativa). Padrão `3`.
- `initialDelay` / `maxDelay` — limites (ms). Padrões `100` / `30_000`.
- `backoffMultiplier` — multiplicador para o backoff exponencial. Padrão `2`.
- `jitterFactor` — variância aleatória de `0..1` aplicada ao atraso. Padrão `0.1`
  (portanto, `BackoffStrategy.Exponential` já aplica ±10% de jitter, a menos que você defina
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Padrão `.Exponential`.
- `shouldRetry(error, attempt)` — predicado classificador; por padrão, tenta novamente em todos os erros.
- `onRetry(error, attempt, delay)` — callback por tentativa.

## O helper `computeBackoff` {#the-computebackoff-helper}

Para loops de retentativa personalizados onde `retry()` não se encaixa:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` também aceita `jitterMode` (`'additive' | 'centered'`),
`minMs` e `random` (para testes determinísticos).

`computeBackoff` também fornece uma segunda sobrecarga unificada compartilhada com
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(`attempt` indexado a partir de 1, retornando milissegundos inteiros; `BackoffConfig` aceita
`type: 'fixed' | 'linear' | 'exponential'` [padrão `'exponential'`],
`initial` [padrão `300` ms], `max` [padrão `30_000` ms], `factor` [padrão `2`
para exponencial, `1` para linear] e `jitter` simétrico [padrão `0`]).

## Registro de estratégias de retentativa {#retry-strategies-registry}

`utils/retry.ts` expõe uma família de fábricas de estratégias nomeadas:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies` fornece métodos de fábrica nomeados (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`) que retornam
objetos `RetryStrategyConfig` — passe a configuração retornada para
`createRetryDelayFn()` ou `calculateStrategyDelay()`.

## Quando NÃO tentar novamente {#when-not-to-retry}

- **Falhas de validação.** Elas falharão novamente na retentativa.
- **Falhas de autenticação (401, 403).** Elas não vão mudar com a retentativa.
- **Operações sem segurança de idempotência.** Um POST que cria um recurso
  não deve ser repetido, a menos que você tenha uma chave de idempotência.

Por padrão, `retry()` define `shouldRetry = () => true`, portanto ele repete **todo**
erro lançado, a menos que você passe um predicado. Sempre passe
`shouldRetry: isOperationalError` (de `@omnitron-dev/titan/utils`) para parar
imediatamente em falhas de validação e autenticação, e envolva escritas sensíveis
à idempotência com uma chave de idempotência respeitada pelo seu backend.

## Composição com um circuit breaker {#compose-with-a-circuit-breaker}

Uma retentativa sem um circuit breaker pode sobrecarregar um backend com falhas:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Quando o circuito está aberto, as retentativas falham rapidamente — elas nunca chamam o
backend, evitando assim um acúmulo exponencial.

## Antipadrões {#anti-patterns}

- **Retentativas ilimitadas.** Sempre limite com `maxRetries`.
- **Tentar novamente em todo erro.** Sempre forneça um predicado `shouldRetry`
  (`isOperationalError` é a escolha recomendada, já que o padrão integrado
  tenta novamente em todos os erros).
- **Sem backoff.** A retentativa imediata causa uma enxurrada de requisições (thundering herd). Use uma
  das estratégias nomeadas.
- **Sem jitter.** Retentativas sincronizadas de muitos clientes criam
  picos. Defina um `jitterFactor` diferente de zero (por exemplo, `0.3`) ou use
  `BackoffStrategy.ExponentialWithJitter`.
