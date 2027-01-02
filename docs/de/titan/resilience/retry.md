---
sidebar_position: 2
id: "de/titan/resilience/retry"
slug: "/de/docs/titan/resilience/retry"
title: "Wiederholungsversuche"
description: "Die Funktion retry(), der Dekorator @Retry und die Backoff-Hilfsfunktionen."
locale: "de"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# Wiederholungsversuche {#retry}

Drei Möglichkeiten für Wiederholungsversuche, von der einfachsten bis zur flexibelsten.

## Der Dekorator `@Retry` (am einfachsten) {#the-retry-decorator-simplest}

Wiederholungsversuche mit fester Verzögerung für eine Methode. Standardmäßig drei Versuche mit 1000 ms Pause dazwischen.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Option     | Standardwert | Wirkung                                             |
| ---------- | ------------ | --------------------------------------------------- |
| `attempts` | `3`          | Gesamtanzahl der Versuche (einschließlich des ersten) |
| `delay`    | `1000`       | ms zwischen den Versuchen                           |

`@Retry` wiederholt bei **jedem** ausgelösten Fehler mit einer festen Verzögerung. Für dekoratorbasiertes exponentielles Backoff und Fehlerfilterung verwenden Sie `@Retryable` aus demselben Subpfad `@omnitron-dev/titan/decorators`:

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

Wenn Sie Kontrolle pro Aufruf, eine Kombination mit einem Circuit Breaker oder Retry-Callbacks benötigen, umschließen Sie die Ausführung mit der unten beschriebenen Funktion `retry()`.

## Die Funktion `retry()` (flexibel) {#the-retry-function-flexible}

Aus `@omnitron-dev/titan/utils`:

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

Die vollständige Definition von `RetryOptions` befindet sich in `utils/resilience.ts`. Häufig genutzte Stellschrauben (beachten Sie die exakten Feldnamen):

- `maxRetries` — maximale Anzahl an Wiederholungsversuchen (zusätzlich zum ersten Versuch). Standardwert `3`.
- `initialDelay` / `maxDelay` — Unter- und Obergrenzen (ms). Standardwerte `100` / `30_000`.
- `backoffMultiplier` — Multiplikator für das exponentielle Backoff. Standardwert `2`.
- `jitterFactor` — zufällige Streuung im Bereich `0..1`, die auf die Verzögerung angewendet wird. Standardwert `0.1`
  (daher wendet `BackoffStrategy.Exponential` bereits ±10 % Jitter an, sofern Sie nicht
  `jitterFactor: 0` setzen).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Standardwert `.Exponential`.
- `shouldRetry(error, attempt)` — Klassifizierungs-Prädikat; standardmäßig wird bei jedem Fehler wiederholt.
- `onRetry(error, attempt, delay)` — Callback pro Wiederholungsversuch.

## Die Hilfsfunktion `computeBackoff` {#the-computebackoff-helper}

Für eigene Retry-Schleifen, bei denen `retry()` nicht passt:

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

`IBackoffOptions` akzeptiert außerdem `jitterMode` (`'additive' | 'centered'`),
`minMs` und `random` (für deterministische Tests).

`computeBackoff` bietet zudem eine vereinheitlichte zweite Überladung, die mit
`@omnitron-dev/titan-pm` geteilt wird: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(`attempt` 1-basiert, Rückgabe in ganzen Millisekunden; `BackoffConfig` akzeptiert
`type: 'fixed' | 'linear' | 'exponential'` [Standard `'exponential'`],
`initial` [Standard `300` ms], `max` [Standard `30_000` ms], `factor` [Standard `2`
für exponentiell, `1` für linear] und symmetrischen `jitter` [Standard `0`]).

## Registry für Retry-Strategien {#retry-strategies-registry}

`utils/retry.ts` stellt eine Reihe benannter Strategie-Factories bereit:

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

`RetryStrategies` stellt benannte Factory-Methoden (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`) bereit, die
`RetryStrategyConfig`-Objekte zurückgeben — übergeben Sie die zurückgegebene Konfiguration an
`createRetryDelayFn()` oder `calculateStrategyDelay()`.

## Wann Sie NICHT wiederholen sollten {#when-not-to-retry}

- **Validierungsfehler.** Sie werden beim nächsten Versuch erneut fehlschlagen.
- **Authentifizierungs- und Autorisierungsfehler (401, 403).** Daran ändert ein erneuter Versuch nichts.
- **Nicht idempotente Operationen.** Ein POST, der eine Ressource erstellt,
  sollte nicht wiederholt werden, es sei denn, Sie verwenden einen Idempotenzschlüssel.

Standardmäßig setzt `retry()` `shouldRetry = () => true`, sodass **jeder**
ausgelöste Fehler wiederholt wird, sofern Sie kein Prädikat übergeben. Übergeben Sie stets
`shouldRetry: isOperationalError` (aus `@omnitron-dev/titan/utils`), um bei
Validierungs- und Authentifizierungsfehlern sofort abzubrechen, und sichern Sie
idempotenzkritische Schreibvorgänge mit einem Idempotenzschlüssel ab, den Ihr Backend auswertet.

## Kombination mit einem Circuit Breaker {#compose-with-a-circuit-breaker}

Wiederholungsversuche ohne einen Circuit Breaker können ein angeschlagenes Backend überlasten:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Ist der Circuit geöffnet, schlagen Wiederholungsversuche sofort fehl (Fail-Fast) — das
Backend wird gar nicht erst aufgerufen, sodass sich keine exponentielle Last aufstaut.

## Anti-Patterns {#anti-patterns}

- **Unbegrenzte Wiederholungsversuche.** Begrenzen Sie die Anzahl immer mit `maxRetries`.
- **Wiederholung bei jedem Fehler.** Geben Sie immer ein `shouldRetry`-Prädikat an
  (`isOperationalError` ist die empfohlene Wahl, da der integrierte Standardwert
  alle Fehler wiederholt).
- **Kein Backoff.** Sofortige Wiederholungsversuche führen zu einer Thundering Herd. Verwenden Sie eine der
  benannten Strategien.
- **Kein Jitter.** Synchronisierte Wiederholungsversuche vieler Clients erzeugen
  Lastspitzen. Setzen Sie einen `jitterFactor` ungleich null (z. B. `0.3`) oder verwenden Sie
  `BackoffStrategy.ExponentialWithJitter`.
