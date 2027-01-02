---
sidebar_position: 3
id: "de/titan/resilience/circuit-breaker"
slug: "/de/docs/titan/resilience/circuit-breaker"
title: "Schutzschalter (Circuit Breaker)"
description: "Fehlerhafte Abhängigkeiten nicht weiter aufrufen. Abkühlen lassen. Schrittweise wieder aufnehmen."
locale: "de"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# Schutzschalter (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` ist eine Klasse aus `@omnitron-dev/titan/utils`. Es gibt
keinen `@CircuitBreaker`-Decorator – instanziieren Sie die Klasse und
umschließen Sie die abzusichernde Operation mit `.execute()`.

## Zustände {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Zustand      | Verhalten                                                                  |
| ------------ | -------------------------------------------------------------------------- |
| **Closed**   | Aufrufe werden durchgeleitet. Fehler zählen gegen den Schwellenwert.       |
| **Open**     | Aufrufe schlagen sofort fehl. Keine Anfrage an das Backend.                |
| **HalfOpen** | Ein Testaufruf wird durchgeleitet. Erfolg → Closed. Fehler → Open.         |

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
`utils/resilience.ts`. Häufig genutzte Optionen (die vollständige Liste
entnehmen Sie bitte dem Quellcode):

- `name` — optionaler Bezeichner, der in Fehlermeldungen enthalten ist.
- `failureThreshold` — aufeinanderfolgende Fehler vor dem Öffnen
  (Standardwert `5`; jeder einzelne Erfolg setzt `failureCount` auf `0` zurück).
- `resetTimeout` — Zeit in ms im Zustand `Open` vor dem Übergang zu
  `HalfOpen` (Standardwert `30000`).
- `successThreshold` — erfolgreiche Testaufrufe im Zustand `HalfOpen` vor
  der Rückkehr zu `Closed` (Standardwert `1`). In `HalfOpen` wird jeweils nur
  ein Testaufruf gleichzeitig ausgeführt; parallele Aufrufer schlagen sofort
  fehl (`'... is testing recovery'`).
- `volumeThreshold` — Mindestanzahl an Gesamtaufrufen im gleitenden Zeitfenster
  (Standardwert `10`), die vor der Auswertung der Fehleranzahl geprüft wird –
  bleibt dieser Wert ungesetzt, sind mindestens 10 Aufrufe erforderlich, bevor
  5 Fehler den Circuit-Breaker öffnen können.
- `slidingWindowSize` — Größe des gleitenden Aufruffensters (Standardwert `100`).
- `failureRateThreshold` — öffnet, wenn die *Fehlerquote* (0–100)
  über das gleitende Fenster diesen Wert überschreitet, statt einer
  absoluten Fehleranzahl.
- `requestTimeout` — optionales Timeout pro Aufruf (ms), das innerhalb von
  `execute()` angewendet wird (der zugehörige Frist-Timer wird bei Erfolg oder
  Ablehnung sofort gelöscht).

## Zustand pro Instanz {#per-instance-state}

Jede `CircuitBreaker`-Instanz verwaltet ihren eigenen Zustand. Verwenden Sie
pro abzusichernder Abhängigkeit eine eigene Instanz:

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

Ein Fehler in `chargeStripe` öffnet *nur* den Circuit-Breaker für Stripe;
PayPal bleibt weiterhin verfügbar.

## Observability {#observability}

`CircuitBreaker` erbt von `EventEmitter`. Die ausgegebenen Ereignisse sind
`stateChange`, `success`, `failure`, `rejected` und `reset` — es gibt
keine separaten `open`- / `close`- / `halfOpen`-Ereignisse. Überwachen Sie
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

Für imperitives Gating und manuelle Eingriffe im Betrieb stellt der
Circuit-Breaker außerdem `isOpen()`, `recordSuccess()`, `recordFailure()`,
`forceOpen()`, `forceClosed()` und `reset()` bereit.

## Kombination mit Retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Circuit-Breaker außen, Retry innen. Wenn der Schaltkreis geöffnet ist,
werden keine Retries ausgeführt — der Circuit-Breaker lehnt den Aufruf ab,
bevor `retry()` aufgerufen wird.

## Anti-Patterns {#anti-patterns}

- **Zu niedriger Schwellenwert.** Ein Circuit-Breaker, der bereits beim
  ersten Fehler öffnet, wechselt ständig hin und her. Kombinieren Sie
  `failureThreshold` mit `volumeThreshold` (oder Werten pro Zeitfenster).
- **Zu kurzes `resetTimeout`.** Die Abhängigkeit hat sich noch nicht erholt;
  der Testaufruf schlägt fehl; der Schaltkreis öffnet sich erneut. Eine
  tatsächliche Erholung dauert Sekunden bis Minuten.
- **Derselbe Circuit-Breaker für unabhängige Abhängigkeiten.** Ein Fehler in
  einem Service öffnet den Schaltkreis für einen anderen. Verwenden Sie einen
  eigenen Circuit-Breaker pro Abhängigkeit.
- **Kein Fallback.** Jeder Circuit-Breaker sollte einen Plan für den Fall
  „Was tun wir, wenn der Schaltkreis geöffnet ist?“ haben. Ein
  zwischengespeicherter Wert? Ein Standardwert? Eine Fehlermeldung an den
  Benutzer? Treffen Sie diese Entscheidung bewusst.
