---
sidebar_position: 1
id: "de/titan/resilience/overview"
slug: "/de/docs/titan/resilience/overview"
title: "Resilienz"
description: "Schutz vor Teilausfällen – Retry, Circuit Breaker, Timeout und Backoff."
locale: "de"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Resilienz {#resilience}

Titan liefert ein kompaktes Set an Resilienz-Primitiven in
`@omnitron-dev/titan/utils` mit. Dabei handelt es sich um **Funktionen und Klassen**,
nicht um Dekoratoren – sie sind darauf ausgelegt, direkt in Ihren
Service-Methoden an der Aufrufgrenze komponiert zu werden.

| Primitiv | Funktion | Seite |
| -------- | -------- | ----- |
| `computeBackoff` | Berechnet die Verzögerung zwischen Versuchen | gemeinsam unter [Retry](./retry.md) |
| `retry()` | Wiederholt eine fehlgeschlagene Operation | [Retry](./retry.md) |
| `CircuitBreaker`-Klasse | Stoppt Aufrufe an ein Backend nach wiederholten Fehlern | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Bricht einen Aufruf ab, der zu lange dauert | [Timeout](./timeout.md) |
| `FailureTracker` | Zustandsautomat für aufeinanderfolgende Fehler zur Unterdrückung von Log-Spam (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | Quelle: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Geplante Health- bzw. Status-Prüfung im Hintergrund mit begrenztem Lebenszyklus | Quelle: `utils/periodic-probe.ts` |
| `ResilientHandle` | Selbstheilendes, zwischengespeichertes Handle für eine instabile externe Ressource (automatische Neuerstellung bei fatalen Fehlern) | Quelle: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` exportiert zudem zwei Methoden-Dekoratoren:
`@Retry` für einfache Wiederholungen mit fester Verzögerung und
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` für
exponentielles Backoff mit einem Fehlerklassifikator. Für komponierbare
Retry-, Circuit-Breaker- und Timeout-Ketten verwenden Sie die Primitive aus
`@omnitron-dev/titan/utils`.

> **Weitere Exporte aus `@omnitron-dev/titan/utils`:** Über die
> Resilienz-Primitive hinaus exportiert derselbe Subpfad `LRUCache`,
> `WheelTimer` / `HierarchicalWheelTimer` / `createCacheWheelTimer`,
> `dependencyBatches` / `DependencyGraphError`, `getAvailablePort` /
> `isPortAvailable` / `waitForPort`, `safeJsonParse*` / `tryJsonParse` /
> `safeJsonStringify*`, `isProcessAlive` sowie `fallbackLog`.

## Wann Sie welches Primitiv benötigen {#when-you-need-each}

- **Retry** — für transiente Fehler: Netzwerkfehler, 503-Antworten,
  Timeouts. Nutzen Sie `isOperationalError(e)` zur Klassifizierung.
- **Circuit Breaker** — wenn das erneute Versuchen einer fehlerhaften
  Abhängigkeit das Problem verschärft. Öffnen Sie den Circuit und lassen
  Sie ihn abkühlen.
- **Timeout** — für jeden externen Aufruf. Ein Aufruf ohne Timeout kann
  endlos hängen bleiben und blockiert dabei dauerhaft einen Request-Slot.
- **FailureTracker** — wenn ein wiederkehrender Hintergrundvorgang mehrfach
  fehlschlagen kann und Sie strukturierte Zustandsübergänge für Fehlerfolgen
  (`first`, `continuing`, `persistent`, `suppress`, `recovery`) benötigen, um
  Log-Spam zu verhindern.

Diese Primitive lassen sich kombinieren. Ein typisches Muster für ausgehende Aufrufe:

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

- Timeout ganz außen – selbst Wiederholungsversuche dürfen die Frist nicht verlängern.
- Circuit Breaker als Nächstes – ist er offen, schlägt der Aufruf sofort fehl (keine Retries).
- Retry – wiederholt den Aufruf bei transienten Fehlern.

Komponieren Sie die Primitive direkt (wie im folgenden Beispiel). Beachten
Sie, dass `ResilientHandle` **kein** kombiniertes Paket aus Retry, Circuit
Breaker und Timeout ist – es handelt sich um einen selbstheilenden Cache für
eine einzelne externe Ressource (einen Redis-Client, den esbuild-Sidecar
oder einen gRPC-Channel), der die Instanz über eine `factory` neu erstellt,
sobald ein Aufruf einen fatalen Fehler auslöst. Die zugehörige API finden Sie in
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

## Weiterlesen {#read-on}

- [Retry](./retry.md) — Backoff-Strategien, die Funktion `retry()`,
  der `@Retry`-Dekorator.
- [Circuit Breaker](./circuit-breaker.md) — Semantik der
  `CircuitBreaker`-Klasse.
- [Timeout](./timeout.md) — `withTimeout()`, Abort-Signale.
