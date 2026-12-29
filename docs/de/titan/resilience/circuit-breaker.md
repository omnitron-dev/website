---
sidebar_position: 3
id: "de/titan/resilience/circuit-breaker"
slug: "/de/docs/titan/resilience/circuit-breaker"
title: "Schutzschalter (Circuit Breaker)"
description: "Rufen Sie eine fehlerhafte Abhängigkeit nicht weiter auf. Lassen Sie sie abkühlen. Nehmen Sie den Betrieb schrittweise wieder auf."
locale: "de"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Schutzschalter (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` ist eine Klasse aus `@omnitron-dev/titan/utils`. Es gibt
keinen `@CircuitBreaker`-Decorator – instanziieren Sie die Klasse und verwenden Sie
`.execute()` rund um die Vorgänge, die Sie schützen möchten.

## Zustände {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Zustand      | Verhalten                                                           |
| ------------ | ------------------------------------------------------------------- |
| **Closed**   | Aufrufe werden durchgeleitet. Fehler zählen zum Schwellenwert.      |
| **Open**     | Aufrufe schlagen sofort fehl. Das Backend wird nicht aufgerufen.    |
| **HalfOpen** | Ein Testaufruf wird durchgeleitet. Erfolg → Closed. Fehler → Open.  |

Übergänge:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Grundlegende Verwendung {#basic-usage}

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

Die vollständige Struktur von `CircuitBreakerConfig` befindet sich in
`utils/resilience.ts`. Gängige Konfigurationsoptionen (die kanonische Liste
finden Sie im Quellcode):

- `name` — optionaler Bezeichner, der in Fehlermeldungen enthalten ist.
- `failureThreshold` — aufeinanderfolgende Fehler vor dem Öffnen (Standard `5`; jeder
  einzelne Erfolg setzt `failureCount` auf `0` zurück).
- `resetTimeout` — Millisekunden im Zustand `Open`, bevor in `HalfOpen` gewechselt wird
  (Standard `30000`).
- `successThreshold` — erfolgreiche Testaufrufe in `HalfOpen`, bevor in den Zustand
  `Closed` zurückgekehrt wird (Standard `1`). In `HalfOpen` wird jeweils nur ein Testaufruf
  ausgeführt; gleichzeitige Aufrufer schlagen sofort fehl (`'... is testing recovery'`).
- `volumeThreshold` — Mindestanzahl der Gesamtaufrufe im gleitenden Fenster (Standard `10`),
  die vor der Auswertung der Fehleranzahl geprüft wird – bleibt diese Option ungesetzt, sind mindestens
  10 Aufrufe erforderlich, bevor 5 Fehler den Circuit öffnen können.
- `slidingWindowSize` — Größe des gleitenden Aufruffensters (Standard `100`).
- `failureRateThreshold` — öffnet den Schutzschalter, wenn die *Fehlerquote* (0–100)
  über das gleitende Fenster diesen Wert überschreitet, anstelle einer absoluten Anzahl.
- `requestTimeout` — optionales Timeout pro Aufruf (in ms), das innerhalb von
  `execute()` angewendet wird (der zugehörige Deadline-Timer wird bei Resolve oder Reject sofort gelöscht).

## Instanzspezifischer Zustand {#per-instance-state}

Jede `CircuitBreaker`-Instanz besitzt ihren eigenen Zustand. Verwenden Sie eine Instanz
pro Abhängigkeit, die Sie schützen möchten:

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
PayPal bleibt verfügbar.

## Observability {#observability}

`CircuitBreaker` erbt von `EventEmitter`. Die ausgelösten Events sind
`stateChange`, `success`, `failure`, `rejected` und `reset` – es gibt
keine separaten `open`- / `close`- / `halfOpen`-Events. Überwachen Sie
`stateChange` und verzweigen Sie anhand des neuen Zustands:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Zustand auslesen {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Für imperatives Gating und manuelle Eingriffe durch Operatoren stellt der Breaker außerdem
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()` und `reset()` bereit.

## Kombination mit Retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Breaker außen, Retry innen. Wenn der Circuit geöffnet ist, werden keine Retries
ausgeführt – der Breaker weist den Aufruf ab, bevor `retry()` aufgerufen wird.

## Anti-Patterns {#anti-patterns}

- **Zu niedriger Schwellenwert.** Ein Breaker, der bereits beim ersten Fehler öffnet,
  wechselt ständig den Zustand (Flapping). Kombinieren Sie `failureThreshold` mit `volumeThreshold`
  (oder fensterbasierten Zählungen).
- **Zu kurzes `timeout`.** Die Abhängigkeit hat sich noch nicht erholt; der
  Testaufruf schlägt fehl; der Circuit öffnet sich erneut. Eine tatsächliche Erholung dauert
  Sekunden bis Minuten.
- **Derselbe Breaker für unabhängige Abhängigkeiten.** Ein Fehler in einem
  Service öffnet den Circuit für einen anderen. Verwenden Sie einen Breaker pro
  Abhängigkeit.
- **Kein Fallback.** Jeder Breaker sollte einen Plan für den Fall haben, dass der
  Circuit geöffnet ist. Ein zwischengespeicherter Wert? Ein Standardwert? Eine Fehlermeldung an den
  Benutzer? Treffen Sie diese Entscheidung explizit.
