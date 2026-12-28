---
sidebar_position: 2
id: "de/titan/resilience/retry"
slug: "/de/docs/titan/resilience/retry"
title: "Wiederholungsversuche"
description: "Die Funktion retry(), der Dekorator @Retry und die Backoff-Hilfsfunktionen."
locale: "de"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Wiederholungsversuche {#retry}

Drei Retry-Schnittstellen, von der einfachsten bis zur flexibelsten.

## Der `@Retry`-Dekorator (am einfachsten) {#the-retry-decorator-simplest}

Wiederholungsversuche mit fester Verzögerung für eine Methode. Standardmäßig
drei Versuche mit jeweils 1000 ms Abstand.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Option     | Standard | Wirkung                                              |
| ---------- | -------- | ---------------------------------------------------- |
| `attempts` | `3`      | Gesamtzahl der Versuche (einschließlich Erstversuch) |
| `delay`    | `1000`   | ms zwischen den Versuchen                            |

`@Retry` wiederholt bei **jedem** ausgelösten Fehler – der Dekorator verfügt
über keinen Klassifikator. Wenn Sie nur bei bestimmten (transienten) Fehlern
wiederholen möchten, kapseln Sie den Aufruf selbst mit der unten beschriebenen
Funktion `retry()`.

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

Die genaue Struktur von `RetryOptions` befindet sich in `utils/resilience.ts`.
Gängige Parameter (beachten Sie die exakten Feldnamen):

- `maxRetries` — maximale Anzahl an Wiederholungsversuchen (zusätzlich zum ersten Versuch). Standard `3`.
- `initialDelay` / `maxDelay` — Grenzwerte (ms). Standards `100` / `30_000`.
- `backoffMultiplier` — Multiplikator für exponentielles Backoff. Standard `2`.
- `jitterFactor` — zufällige Varianz von `0..1`, die auf die Verzögerung angewendet wird. Standard `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Standard `.Exponential`.
- `shouldRetry(error, attempt)` — Klassifikator-Prädikat; standardmäßig wird jeder Fehler wiederholt.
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

`IBackoffOptions` deckt exponentielles Backoff mit Jitter ab – dieselbe
Berechnung, die `retry()` intern verwendet.

## Registry für Retry-Strategien {#retry-strategies-registry}

`utils/retry.ts` stellt eine umfangreichere Familie benannter Strategien bereit:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` ist eine Registry benannter Verzögerungsfunktionen
(exponential, linear, fixed, fibonacci, custom). Verwenden Sie sie, wenn Sie
eine Strategie anhand ihres Namens aus der Konfiguration einbinden möchten.

## Wann Sie NICHT wiederholen sollten {#when-not-to-retry}

- **Validierungsfehler.** Sie werden bei einem erneuten Versuch wieder fehlschlagen.
- **Authentifizierungsfehler (401, 403).** Sie ändern sich durch eine Wiederholung nicht.
- **Nicht-idempotente Operationen.** Ein POST, das eine Ressource erstellt,
  sollte nicht wiederholt werden, sofern Sie keinen Idempotenz-Schlüssel verwenden.

Standardmäßig setzt `retry()` `shouldRetry = () => true`, sodass **jeder**
ausgelöste Fehler wiederholt wird, sofern Sie kein Prädikat übergeben. Übergeben
Sie immer `shouldRetry: isOperationalError` (aus `@omnitron-dev/titan/utils`),
um bei Validierungs- und Authentifizierungsfehlern sofort abzubrechen, und
sichern Sie idempotenzkritische Schreibvorgänge mit einem Idempotenz-Schlüssel
ab, den Ihr Backend unterstützt.

## Kombination mit einem Circuit Breaker {#compose-with-a-circuit-breaker}

Wiederholungsversuche ohne Circuit Breaker können ein ausfallendes Backend überlasten:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Wenn der Circuit geöffnet ist, schlagen Wiederholungsversuche sofort fehl
(Fail-Fast) – sie rufen das Backend gar nicht erst auf, sodass sich keine
exponentielle Last aufstaut.

## Anti-Patterns {#anti-patterns}

- **Unbegrenzte Wiederholungsversuche.** Begrenzen Sie diese immer mit `maxRetries`.
- **Wiederholung bei jedem Fehler.** Übergeben Sie immer ein `shouldRetry`-Prädikat
  (`isOperationalError` ist die empfohlene Wahl, da der integrierte Standardwert
  alle Fehler wiederholt).
- **Kein Backoff.** Sofortige Wiederholungsversuche führen zu einem Thundering Herd.
  Verwenden Sie eine der benannten Strategien.
- **Kein Jitter.** Synchronisierte Wiederholungsversuche vieler Clients erzeugen
  Lastspitzen. Setzen Sie einen `jitterFactor` ungleich null (z. B. `0.3`) oder
  verwenden Sie `BackoffStrategy.ExponentialWithJitter`.
