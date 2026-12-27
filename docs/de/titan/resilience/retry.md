---
sidebar_position: 2
id: "de/titan/resilience/retry"
slug: "/de/docs/titan/resilience/retry"
title: "Wiederholungsversuche (Retry)"
description: "Die Funktion retry(), der @Retry-Decorator und die Backoff-Hilfsfunktionen."
locale: "de"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Wiederholungsversuche (Retry) {#retry}

Drei Schnittstellen für Wiederholungsversuche, von der einfachsten bis zur flexibelsten Variante.

## Der `@Retry`-Decorator (am einfachsten) {#the-retry-decorator-simplest}

Wiederholungsversuche mit fester Verzögerung an einer Methode. Standardmäßig drei Versuche mit 1000 ms Abstand dazwischen.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Option     | Standard | Wirkung                                                      |
| ---------- | -------- | ------------------------------------------------------------ |
| `attempts` | `3`      | Gesamtanzahl der Versuche (einschließlich des ersten Versuchs) |
| `delay`    | `1000`   | ms zwischen den Versuchen                                    |

`@Retry` wiederholt den Aufruf bei **jedem** ausgelösten Fehler — der Decorator enthält keinen Klassifikator. Wenn Sie nur bei bestimmten (vorübergehenden) Fehlern wiederholen möchten, umschließen Sie die Ausführung selbst mit der unten beschriebenen Funktion `retry()`.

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
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

Die vollständige Struktur von `RetryOptions` befindet sich in `utils/resilience.ts`. Häufig verwendete Parameter (achten Sie auf die exakten Feldnamen):

- `maxRetries` — maximale Anzahl an Wiederholungsversuchen (zusätzlich zum ersten Versuch). Standard: `3`.
- `initialDelay` / `maxDelay` — Grenzen (ms). Standardwerte: `100` / `30_000`.
- `backoffMultiplier` — Multiplikator für exponentielles Backoff. Standard: `2`.
- `jitterFactor` — zufällige Streuung (`0..1`), die auf die Verzögerung angewendet wird. Standard: `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. Standard: `.Exponential`.
- `shouldRetry(error, attempt)` — Klassifikator-Prädikat; standardmäßig werden alle Fehler wiederholt.
- `onRetry(error, attempt, delay)` — Callback pro Versuch.

## Die Hilfsfunktion `computeBackoff` {#the-computebackoff-helper}

Für eigene Retry-Schleifen, bei denen `retry()` nicht passt:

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

`IBackoffOptions` deckt exponentielles Backoff mit Jitter ab — dieselbe Berechnung, die `retry()` intern verwendet.

## Registry für Retry-Strategien {#retry-strategies-registry}

`utils/retry.ts` stellt eine umfangreichere Auswahl benannter Strategien bereit:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` ist eine Registry benannter Verzögerungsfunktionen (exponential, linear, fixed, fibonacci, custom). Verwenden Sie sie, wenn Sie eine Strategie anhand ihres Namens aus der Konfiguration einbinden möchten.

## Wann NICHT wiederholt werden sollte {#when-not-to-retry}

- **Validierungsfehler.** Sie schlagen beim erneuten Versuch wieder fehl.
- **Authentifizierungsfehler (401, 403).** Sie ändern sich durch eine Wiederholung nicht.
- **Nicht idempotente Operationen.** Ein POST, der eine Ressource erstellt, sollte nicht wiederholt werden, sofern Sie keinen Idempotenzschlüssel verwenden.

Der Standard `shouldRetry: (e) => isOperationalError(e)` deckt die ersten beiden Punkte ab. Der dritte liegt in Ihrer Verantwortung — versehen Sie idempotenzkritische Aufrufe mit einem Idempotenzschlüssel, den Ihr Backend auswertet.

## Mit einem Circuit Breaker kombinieren {#compose-with-a-circuit-breaker}

Ein Retry ohne Circuit Breaker kann ein fehlerhaftes Backend überlasten:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Wenn der Circuit geöffnet ist, schlagen Retries sofort fehl — sie rufen das Backend gar nicht erst auf, sodass sich keine exponentielle Lastspitze aufbaut.

## Anti-Patterns {#anti-patterns}

- **Unbegrenzte Retries.** Begrenzen Sie sie immer mit `maxRetries`.
- **Bei jedem Fehler wiederholen.** Verwenden Sie ein `shouldRetry`-Prädikat (`isOperationalError` ist der sichere Standard).
- **Kein Backoff.** Sofortige Wiederholungsversuche führen zu einem Thundering-Herd-Effekt. Verwenden Sie eine der benannten Strategien.
- **Kein Jitter.** Synchronisierte Wiederholungsversuche vieler Clients erzeugen Lastspitzen. Setzen Sie einen `jitterFactor` ungleich null (z. B. `0.3`) oder verwenden Sie `BackoffStrategy.ExponentialWithJitter`.
