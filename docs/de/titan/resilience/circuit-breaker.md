---
sidebar_position: 3
id: "de/titan/resilience/circuit-breaker"
slug: "/de/docs/titan/resilience/circuit-breaker"
title: "Schutzschalter (Circuit Breaker)"
description: "Beenden Sie Aufrufe an fehlerhafte Abhängigkeiten. Lassen Sie sie abkühlen. Nehmen Sie den Betrieb schrittweise wieder auf."
locale: "de"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# Schutzschalter (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` ist eine Klasse aus `@omnitron-dev/titan/utils`. Es gibt keinen `@CircuitBreaker`-Decorator — instanziieren Sie die Klasse und verwenden Sie `.execute()` rund um die Arbeit, die Sie schützen möchten.

## Zustände {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Zustand      | Verhalten                                                                      |
| ------------ | ------------------------------------------------------------------------------ |
| **Closed**   | Aufrufe werden durchgeleitet. Fehler zählen zum Schwellenwert.                |
| **Open**     | Aufrufe schlagen sofort fehl. Kein Zugriff auf das Backend.                    |
| **HalfOpen** | Ein Testaufruf wird durchgeleitet. Erfolg → Closed. Fehler → Open.             |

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

Die vollständige Struktur von `CircuitBreakerConfig` befindet sich in `utils/resilience.ts`. Häufig verwendete Parameter (die kanonische Liste finden Sie im Quellcode):

- `failureThreshold` — Anzahl der Fehler vor dem Öffnen (Standard: `5`).
- `resetTimeout` — Zeit in ms im Zustand `Open`, bevor in `HalfOpen` gewechselt wird (Standard: `30000`).
- `successThreshold` — erfolgreiche Testaufrufe in `HalfOpen`, bevor in `Closed` zurückgekehrt wird (Standard: `1`).
- `volumeThreshold` — Mindestanzahl an Aufrufen, bevor der Fehlerschwellenwert greift (Standard: `10`; verhindert ein Auslösen bei einem einzelnen Ausreißer).
- `failureRateThreshold` — öffnet, wenn die *Fehlerrate* (0–100) über das gleitende Zeitfenster diesen Wert überschreitet, anstelle einer absoluten Anzahl.
- `requestTimeout` — optionales Timeout pro Aufruf (ms), das innerhalb von `execute()` angewendet wird.

## Zustand pro Instanz {#per-instance-state}

Jede `CircuitBreaker`-Instanz verfügt über ihren eigenen Zustand. Verwenden Sie eine Instanz pro Abhängigkeit, die Sie schützen möchten:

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

Ein Fehler in `chargeStripe` öffnet *nur* den Stripe-Circuit; PayPal bleibt weiterhin verfügbar.

## Observability {#observability}

`CircuitBreaker` erweitert `EventEmitter`. Die ausgelösten Events sind `stateChange`, `success`, `failure`, `rejected` und `reset` — es gibt keine separaten `open`- / `close`- / `halfOpen`-Events. Überwachen Sie `stateChange` und verzweigen Sie anhand des neuen Zustands:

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

Für eine imperative Steuerung ohne `execute()` stellt der Breaker außerdem `isOpen()`, `recordSuccess()` und `recordFailure()` bereit.

## Kombination mit Retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Der Breaker liegt außen, der Retry innen. Wenn der Circuit geöffnet ist, werden keine Retries ausgeführt — der Breaker lehnt den Aufruf ab, bevor `retry()` überhaupt aufgerufen wird.

## Anti-Patterns {#anti-patterns}

- **Zu niedriger Schwellenwert.** Ein Breaker, der bereits beim ersten Fehler öffnet, wechselt ständig hin und her. Kombinieren Sie `failureThreshold` mit `volumeThreshold` (oder Zählern pro Zeitfenster).
- **Zu kurzes `timeout`.** Die Abhängigkeit hat sich noch nicht erholt; der Testaufruf schlägt fehl; der Circuit öffnet erneut. Eine echte Erholung dauert Sekunden bis Minuten.
- **Derselbe Breaker für unabhängige Abhängigkeiten.** Ein Fehler in einem Dienst öffnet den Circuit für einen anderen. Verwenden Sie einen Breaker pro Abhängigkeit.
- **Kein Fallback.** Jeder Breaker sollte einen Plan dafür haben, was bei geöffnetem Circuit geschieht. Gecachter Wert? Standardwert? Fehlermeldung an den Benutzer? Entscheiden Sie dies explizit.
