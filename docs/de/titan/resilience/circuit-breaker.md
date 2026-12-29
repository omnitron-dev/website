---
sidebar_position: 3
id: "de/titan/resilience/circuit-breaker"
slug: "/de/docs/titan/resilience/circuit-breaker"
title: "Schutzschalter (Circuit Breaker)"
description: "Fehlerhafte Abhängigkeiten nicht weiter aufrufen. Abkühlen lassen. Schrittweise wieder aufnehmen."
locale: "de"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Schutzschalter (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` ist eine Klasse aus `@omnitron-dev/titan/utils`. Es gibt
keinen `@CircuitBreaker`-Decorator – instanziieren Sie die Klasse und
umschließen Sie die zu schützende Arbeit mit `.execute()`.

## Zustände {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Zustand      | Verhalten                                                                   |
| ------------ | --------------------------------------------------------------------------- |
| **Closed**   | Aufrufe werden durchgeleitet. Fehler zählen gegen den Schwellenwert.        |
| **Open**     | Aufrufe schlagen sofort fehl. Kein Zugriff auf das Backend.                 |
| **HalfOpen** | Ein Testaufruf wird durchgelassen. Erfolg → Closed. Fehler → Open.          |

Übergänge:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Grundlegende Verwendung {#basic-usage}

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

Die vollständige Struktur von `CircuitBreakerConfig` befindet sich in
`utils/resilience.ts`. Gängige Parameter (die kanonische Liste finden
Sie im Quellcode):

- `failureThreshold` — Fehler vor dem Öffnen (Standard `5`).
- `resetTimeout` — Millisekunden im Zustand `Open` vor dem Übergang zu `HalfOpen`
  (Standard `30000`).
- `successThreshold` — erfolgreiche Testaufrufe in `HalfOpen`, bevor der
  Zustand zu `Closed` zurückkehrt (Standard `1`).
- `volumeThreshold` — Mindestanzahl an Aufrufen, bevor der Fehlerschwellenwert
  greift (Standard `10`; verhindert ein Auslösen durch einen einzelnen
  Ausreißer).
- `failureRateThreshold` — öffnet, wenn die *Fehlerrate* (0–100)
  über das gleitende Zeitfenster diesen Wert überschreitet, anstatt eine
  absolute Anzahl zu verwenden.
- `requestTimeout` — optionaler Timeout pro Aufruf (ms) innerhalb von
  `execute()` (der zugehörige Deadline-Timer wird beim Auflösen oder
  Ablehnen sofort gelöscht).

## Zustand pro Instanz {#per-instance-state}

Jede `CircuitBreaker`-Instanz besitzt ihren eigenen Zustand. Verwenden Sie
eine Instanz pro Abhängigkeit, die Sie schützen möchten:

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

Ein Fehler in `chargeStripe` öffnet *nur* den Stripe-Circuit;
PayPal bleibt weiterhin verfügbar.

## Observability {#observability}

`CircuitBreaker` erbt von `EventEmitter`. Die ausgelösten Events sind
`stateChange`, `success`, `failure`, `rejected` und `reset` – es gibt
keine separaten `open`- / `close`- / `halfOpen`-Events. Überwachen Sie
`stateChange` und verzweigen Sie anhand des neuen Zustands:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Zustand auslesen {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Für eine imperative Steuerung ohne `execute()` stellt der Schutzschalter
außerdem `isOpen()`, `recordSuccess()` und `recordFailure()` bereit.

## Kombination mit Retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Breaker außen, Retry innen. Wenn der Schaltkreis offen ist, werden keine
Retries ausgeführt – der Schutzschalter lehnt ab, bevor `retry()` aufgerufen wird.

## Anti-Patterns {#anti-patterns}

- **Schwellenwert zu niedrig.** Ein Schutzschalter, der beim ersten Fehler
  öffnet, wechselt ständig hin und her. Kombinieren Sie `failureThreshold`
  mit `volumeThreshold` (oder Werten pro Zeitfenster).
- **`timeout` zu kurz.** Die Abhängigkeit hat sich noch nicht erholt; der
  Testaufruf schlägt fehl; der Schaltkreis öffnet sich erneut. Eine echte
  Erholung dauert Sekunden bis Minuten.
- **Derselbe Schutzschalter für unabhängige Abhängigkeiten.** Ein Fehler in
  einem Dienst öffnet den Schaltkreis für einen anderen. Verwenden Sie einen
  Schutzschalter pro Abhängigkeit.
- **Kein Fallback.** Jeder Schutzschalter sollte einen Plan für den Fall
  „Was tun, wenn der Schaltkreis offen ist?“ haben. Gecachter Wert?
  Standardwert? Fehlermeldung an den Benutzer? Entscheiden Sie dies explizit.
