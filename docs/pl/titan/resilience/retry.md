---
sidebar_position: 2
id: "pl/titan/resilience/retry"
slug: "/pl/docs/titan/resilience/retry"
title: "Ponawianie prób"
description: "Funkcja retry(), dekorator @Retry oraz funkcje pomocnicze backoff."
locale: "pl"
canonicalId: "titan/resilience/retry"
canonicalSha256: "54a398a445cda470"
---

# Ponawianie prób {#retry}

Trzy mechanizmy ponawiania prób — od najprostszego do najbardziej elastycznego.

## Dekorator `@Retry` (najprostszy) {#the-retry-decorator-simplest}

Ponawianie metody ze stałym opóźnieniem. Domyślnie trzy próby z przerwą
1000 ms między nimi.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opcja      | Domyślna wartość | Efekt                                         |
| ---------- | ---------------- | --------------------------------------------- |
| `attempts` | `3`              | Łączna liczba prób (wliczając pierwszą próbę) |
| `delay`    | `1000`           | Opóźnienie między próbami (w ms)              |

`@Retry` ponawia wykonanie przy **każdym** rzuconym błędzie ze stałym opóźnieniem.
Aby uzyskać wykładniczy backoff i filtrowanie błędów za pomocą dekoratora, użyj
`@Retryable` z tej samej podścieżki `@omnitron-dev/titan/decorators`:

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

Jeśli potrzebujesz kontroli na poziomie pojedynczego wywołania, kompozycji z
wyłącznikiem obwodu (circuit breaker) lub wywołań zwrotnych ponowienia, opakuj
operację opisaną poniżej funkcją `retry()`.

## Funkcja `retry()` (elastyczna) {#the-retry-function-flexible}

Z modułu `@omnitron-dev/titan/utils`:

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

Rzeczywisty kształt `RetryOptions` znajduje się w `utils/resilience.ts`. Typowe
opcje konfiguracyjne (zwróć uwagę na dokładne nazwy pól):

- `maxRetries` — maksymalna liczba ponownych prób (poza pierwszą próbą). Domyślnie `3`.
- `initialDelay` / `maxDelay` — zakres opóźnień (w ms). Domyślnie `100` / `30_000`.
- `backoffMultiplier` — mnożnik dla wykładniczego backoffu. Domyślnie `2`.
- `jitterFactor` — losowe rozproszenie w zakresie `0..1` stosowane do opóźnienia. Domyślnie `0.1`
  (zatem `BackoffStrategy.Exponential` domyślnie stosuje już ±10% jittera, o ile nie ustawisz
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Domyślnie `.Exponential`.
- `shouldRetry(error, attempt)` — predykat klasyfikujący; domyślnie ponawia dla każdego błędu.
- `onRetry(error, attempt, delay)` — funkcja zwrotna wywoływana przy każdej próbie.

## Funkcja pomocnicza `computeBackoff` {#the-computebackoff-helper}

Do własnych pętli ponawiania, w których `retry()` się nie sprawdza:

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

`IBackoffOptions` akceptuje także `jitterMode` (`'additive' | 'centered'`),
`minMs` oraz `random` (do deterministycznego testowania).

`computeBackoff` udostępnia również ujednolicone drugie przeciążenie współdzielone z
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(parametr `attempt` indeksowany od 1, zwracający całkowitą liczbę milisekund; `BackoffConfig`
przyjmuje `type: 'fixed' | 'linear' | 'exponential'` [domyślnie `'exponential'`],
`initial` [domyślnie `300` ms], `max` [domyślnie `30_000` ms], `factor` [domyślnie `2`
dla strategii wykładniczej, `1` dla liniowej] oraz symetryczny `jitter` [domyślnie `0`]).

## Rejestr strategii ponawiania {#retry-strategies-registry}

Plik `utils/retry.ts` udostępnia rodzinę nazwanych fabryk strategii:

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

`RetryStrategies` dostarcza nazwane metody fabrykujące (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`), które zwracają
obiekty `RetryStrategyConfig` — przekaż zwróconą konfigurację do
`createRetryDelayFn()` lub `calculateStrategyDelay()`.

## Kiedy NIE ponawiać {#when-not-to-retry}

- **Błędy walidacji.** Przy kolejnej próbie zakończą się tym samym błędem.
- **Błędy uwierzytelniania i autoryzacji (401, 403).** Ponowienie próby nie zmieni ich wyniku.
- **Operacje nieidempotentne.** Żądanie POST tworzące zasób nie powinno być
  ponawiane, chyba że używasz klucza idempotencji.

Domyślnie `retry()` ustawia `shouldRetry = () => true`, więc ponawia **każdy**
rzucony błąd, dopóki nie przekażesz własnego predykatu. Zawsze przekazuj
`shouldRetry: isOperationalError` (z `@omnitron-dev/titan/utils`), aby natychmiast
przerywać przy błędach walidacji i autoryzacji, a zapisy wrażliwe na idempotencję
zabezpieczaj kluczem idempotencji respektowanym przez backend.

## Kompozycja z wyłącznikiem obwodu (circuit breaker) {#compose-with-a-circuit-breaker}

Ponawianie prób bez wyłącznika obwodu może dodatkowo obciążać zawodzący backend:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Gdy obwód jest otwarty, ponowne próby kończą się natychmiastowym błędem (fail fast) —
w ogóle nie wywołują backendu, dzięki czemu nie dochodzi do wykładniczego spiętrzenia żądań.

## Antywzorce {#anti-patterns}

- **Nielimitowane ponawianie.** Zawsze ograniczaj liczbę prób za pomocą `maxRetries`.
- **Ponawianie przy każdym błędzie.** Zawsze podawaj predykat `shouldRetry`
  (zalecanym wyborem jest `isOperationalError`, ponieważ wbudowana wartość domyślna
  ponawia wszystkie błędy).
- **Brak backoffu.** Natychmiastowe ponawianie wywołuje efekt stada (thundering herd). Użyj
  jednej z nazwanych strategii.
- **Brak jittera.** Zsynchronizowane ponowne próby z wielu klientów powodują
  skoki obciążenia. Ustaw niezerową wartość `jitterFactor` (np. `0.3`) lub użyj
  `BackoffStrategy.ExponentialWithJitter`.
