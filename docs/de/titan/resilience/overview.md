---
sidebar_position: 1
id: "de/titan/resilience/overview"
slug: "/de/docs/titan/resilience/overview"
title: "Resilienz"
description: "Schutz vor Teilausfällen — Retry, Circuit Breaker, Timeout, Backoff."
locale: "de"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Resilienz {#resilience}

Titan liefert eine kleine Sammlung von Resilienz-Primitiven in
`@omnitron-dev/titan/utils` mit. Es handelt sich um **Funktionen und Klassen**, nicht um
Decorators — konzipiert für die Komposition innerhalb Ihrer Service-Methoden an
der Aufrufgrenze.

| Primitiv       | Funktionsweise                                        | Seite                             |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Verzögerung zwischen Versuchen berechnen             | gemeinsam in [Retry](./retry.md)  |
| `retry()`       | Fehlgeschlagene Operation erneut ausführen            | [Retry](./retry.md)               |
| `CircuitBreaker`-Klasse | Aufrufe an ein Backend nach Fehlern stoppen   | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Zu lange dauernden Aufruf abbrechen (`raceWithDeadline` für Deadline-Races) | [Timeout](./timeout.md) |
| `FailureTracker` | Zustandsautomat für aufeinanderfolgende Fehlerserien zur Unterdrückung von Log-Spam (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | Quelle: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Geplante Hintergrund-Health-/-Zustandsprüfung mit begrenztem Lebenszyklus | Quelle: `utils/periodic-probe.ts` |
| `ResilientHandle` | Selbstheilender, zwischengespeicherter Handle für eine instabile externe Ressource (automatische Neuerstellung bei fatalem Fehler) | Quelle: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` exportiert außerdem zwei Methoden-Decorators: `@Retry`
für einfache Retries mit fester Verzögerung und `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
für exponentiellen Backoff mit Fehlerklassifizierer. Für komponierbare Retry- +
Circuit-Breaker- + Timeout-Ketten verwenden Sie die Primitive aus `@omnitron-dev/titan/utils`.

## Wann Sie welches Primitiv benötigen {#when-you-need-each}

- **Retry** — für vorübergehende Fehler: Netzwerkfehler, 503-Antworten,
  Timeouts. Verwenden Sie `isOperationalError(e)` zur Klassifizierung.
- **Circuit Breaker** — wenn das Wiederholen einer fehlerhaften Abhängigkeit das
  Problem verschlimmert. Öffnen Sie den Circuit und lassen Sie ihn abkühlen.
- **Timeout** — für jeden externen Aufruf. Ein Aufruf ohne Timeout kann
  endlos hängen bleiben und dabei einen Request-Slot blockieren.
- **FailureTracker** — wenn eine wiederkehrende Hintergrundoperation wiederholt
  fehlschlagen kann und Sie strukturierte Serienübergänge (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) benötigen, um Log-Spam zu verhindern.

Diese Primitive lassen sich kombinieren. Ein typisches Muster für „ausgehende Aufrufe“:

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- Timeout ganz außen — selbst Retries sollten die Deadline nicht verlängern.
- Circuit Breaker als Nächstes — wenn er offen ist, schlägt der Aufruf sofort fehl (keine Retries).
- Retry — erneuter Versuch bei vorübergehenden Fehlern.

Komponieren Sie die Primitive direkt (wie im Beispiel unten). Beachten Sie,
dass `ResilientHandle` **kein** Retry+Breaker+Timeout-Bündel ist —
es ist ein selbstheilender Cache für eine einzelne externe Ressource (einen Redis-Client,
den esbuild-Sidecar, einen gRPC-Channel), der die Instanz über eine `factory` neu erstellt,
wenn ein Aufruf einen fatalen Fehler auslöst. Informationen zur API finden Sie in
`utils/resilience.ts`.

## Das Minimalbeispiel {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Weiterführende Seiten {#read-on}

- [Retry](./retry.md) — Backoff-Strategien, die Funktion `retry()`,
  der `@Retry`-Decorator.
- [Circuit Breaker](./circuit-breaker.md) — Semantik der Klasse `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, Abort-Signale.
