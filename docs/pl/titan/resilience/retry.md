---
sidebar_position: 2
id: "pl/titan/resilience/retry"
slug: "/pl/docs/titan/resilience/retry"
title: "Ponawianie prób"
description: "Funkcja retry(), dekorator @Retry oraz funkcje pomocnicze do obliczania opóźnień (backoff)."
locale: "pl"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# Ponawianie prób {#retry}

Trzy mechanizmy ponawiania prób — od najprostszego do najbardziej elastycznego.

## Dekorator `@Retry` (najprostszy) {#the-retry-decorator-simplest}

Ponawianie metody ze stałym opóźnieniem. Domyślnie trzy próby z przerwą 1000 ms
między nimi.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opcja      | Domyślnie | Działanie                                       |
| ---------- | --------- | ----------------------------------------------- |
| `attempts` | `3`       | Łączna liczba prób (wliczając pierwszą próbę)   |
| `delay`    | `1000`    | Liczba milisekund między próbami                |

`@Retry` ponawia wykonanie przy **każdym** rzuconym błędzie ze stałym opóźnieniem.
Aby użyć dekoratora z wykładniczym wzrostem opóźnienia (exponential backoff) i filtrowaniem
błędów, użyj `@Retryable` z tej samej podścieżki `@omnitron-dev/titan/decorators`:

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

Gdy potrzebujesz kontroli na poziomie pojedynczego wywołania, kompozycji z wyłącznikiem
obwodu (circuit breaker) lub wywołań zwrotnych przy ponowieniu, opakuj operację opisaną
poniżej funkcją `retry()`.

## Funkcja `retry()` (elastyczna) {#the-retry-function-flexible}

Z pakietu `@omnitron-dev/titan/utils`:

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

Rzeczywista definicja `RetryOptions` znajduje się w pliku `utils/resilience.ts`.
Najczęściej używane opcje (zwróć uwagę na dokładne nazwy pól):

- `maxRetries` — maksymalna liczba ponownych prób (poza pierwszą próbą). Domyślnie `3`.
- `initialDelay` / `maxDelay` — granice opóźnienia (ms). Domyślnie `100` / `30_000`.
- `backoffMultiplier` — mnożnik dla opóźnienia wykładniczego. Domyślnie `2`.
- `jitterFactor` — losowa wariancja z zakresu `0..1` nakładana na opóźnienie. Domyślnie `0.1`
  (co oznacza, że `BackoffStrategy.Exponential` domyślnie stosuje losowe odchylenie ±10%,
  chyba że ustawisz `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Domyślnie `.Exponential`.
- `shouldRetry(error, attempt)` — predykat klasyfikujący; domyślnie ponawia wszystkie błędy.
- `onRetry(error, attempt, delay)` — funkcja zwrotna wywoływana przy każdej próbie.

## Funkcja pomocnicza `computeBackoff` {#the-computebackoff-helper}

Dla własnych pętli ponawiania, w których `retry()` nie pasuje:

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

`IBackoffOptions` akceptuje również opcje `jitterMode` (`'additive' | 'centered'`),
`minMs` oraz `random` (do deterministycznego testowania).

`computeBackoff` udostępnia również ujednolicone drugie przeciążenie współdzielone z
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(`attempt` numerowany od 1, zwraca całkowitą liczbę milisekund; `BackoffConfig` przyjmuje
`type: 'fixed' | 'linear' | 'exponential'` [domyślnie `'exponential'`],
`initial` [domyślnie `300` ms], `max` [domyślnie `30_000` ms], `factor` [domyślnie `2`
dla wykładniczego, `1` dla liniowego] oraz symetryczny `jitter` [domyślnie `0`]).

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
`immediate`, `linear`, `fibonacci`, `none`, `exponential`), które zwracają obiekty
`RetryStrategyConfig` — przekaż zwróconą konfigurację do `createRetryDelayFn()`
lub `calculateStrategyDelay()`.

## Kiedy NIE ponawiać prób {#when-not-to-retry}

- **Błędy walidacji.** Przy ponownej próbie również zakończą się niepowodzeniem.
- **Błędy uwierzytelniania i autoryzacji (401, 403).** Ponowienie próby nie zmieni ich wyniku.
- **Operacje nieidempotentne.** Żądanie POST tworzące zasób nie powinno być ponawiane,
  chyba że używasz klucza idempotentności (idempotency key).

Domyślnie `retry()` ustawia `shouldRetry = () => true`, przez co ponawia **każdy**
rzucony błąd, dopóki nie przekażesz własnego predykatu. Zawsze przekazuj
`shouldRetry: isOperationalError` (z `@omnitron-dev/titan/utils`), aby natychmiast
przerwać przy błędach walidacji i autoryzacji, a zapisy wrażliwe na idempotentność
zabezpieczaj kluczem idempotentności obsługiwanym przez backend.

## Kompozycja z wyłącznikiem obwodu (circuit breaker) {#compose-with-a-circuit-breaker}

Ponawianie prób bez wyłącznika obwodu może przeciążyć zawodzący backend:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Gdy obwód jest otwarty, ponowienia kończą się błędem natychmiast (fail fast) — nie
wywołują backendu, więc nie dochodzi do wykładniczego spiętrzenia żądań.

## Antywzorce {#anti-patterns}

- **Nieograniczone ponawianie.** Zawsze określaj górny limit za pomocą `maxRetries`.
- **Ponawianie przy każdym błędzie.** Zawsze dostarczaj predykat `shouldRetry`
  (zalecanym wyborem jest `isOperationalError`, ponieważ domyślna konfiguracja
  ponawia wszystkie błędy).
- **Brak opóźnienia (backoff).** Natychmiastowe ponawianie wywołuje efekt stada
  (thundering herd). Użyj jednej z nazwanych strategii.
- **Brak losowego odchylenia (jitter).** Zsynchronizowane ponowienia z wielu klientów
  tworzą gwałtowne skoki ruchu. Ustaw niezerowy `jitterFactor` (np. `0.3`) lub użyj
  `BackoffStrategy.ExponentialWithJitter`.
