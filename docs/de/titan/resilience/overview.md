---
sidebar_position: 1
id: "de/titan/resilience/overview"
slug: "/de/docs/titan/resilience/overview"
title: "Resilienz"
description: "Absicherung gegen Teilausfälle — Retry, Circuit Breaker, Timeout und Backoff."
locale: "de"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Resilienz {#resilience}

Titan stellt in `@omnitron-dev/titan/utils` eine kleine Sammlung von Resilienz-Primitiven bereit. Dabei handelt es sich um **Funktionen und Klassen**, nicht um Decorators — konzipiert für die Komposition direkt in Ihren Service-Methoden an der Aufrufgrenze.

| Primitiv | Funktion | Seite |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Verzögerung zwischen Versuchen berechnen | beschrieben unter [Retry](./retry.md) |
| `retry()` | Fehlgeschlagene Operation erneut versuchen | [Retry](./retry.md) |
| `CircuitBreaker`-Klasse | Aufrufe an ein Backend nach Fehlern stoppen | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Zu lange dauernden Aufruf abbrechen | [Timeout](./timeout.md) |
| `FailureTracker` | Fehlerzählung über ein gleitendes Zeitfenster | Quellcode: `utils/failure-tracker.ts` |
| `ResilientHandle` | Selbstheilendes, gecachtes Handle für eine instabile externe Ressource (automatische Neuerstellung bei fatalem Fehler) | Quellcode: `utils/resilience.ts` |

Es gibt außerdem einen `@Retry`-Decorator in `@omnitron-dev/titan/decorators` für einfache Wiederholungsversuche mit fester Verzögerung an einer Methode — dieser ist jedoch bewusst minimal gehalten (kein exponentielles Backoff, kein Klassifikator). Für anspruchsvolle Resilienz verwenden Sie die Primitive aus `utils/`.

## Wann Sie welches Primitiv benötigen {#when-you-need-each}

- **Retry** — für vorübergehende Fehler: Netzwerkfehler, 503-Antworten, Timeouts. Nutzen Sie `isOperationalError(e)` zur Klassifizierung.
- **Circuit Breaker** — wenn das erneute Aufrufen einer fehlerhaften Abhängigkeit das Problem verschlimmert. Öffnen Sie den Circuit und lassen Sie sie abkühlen.
- **Timeout** — für jeden externen Aufruf. Ein Aufruf ohne Timeout kann ewig hängen und dabei einen Request-Slot blockieren.
- **FailureTracker** — wenn Sie eine Fehlerzählung über ein gleitendes Zeitfenster für eigene Logik benötigen (z. B. dynamisches Throttling basierend auf der aktuellen Fehlerrate).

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

- Timeout ganz außen — selbst Wiederholungsversuche dürfen die Frist nicht überschreiten.
- Circuit Breaker als Nächstes — ist er offen, schlägt der Aufruf sofort fehl (keine Retries).
- Retry — wiederholt den Versuch bei vorübergehenden Fehlern.

Komponieren Sie die Primitive direkt (wie im folgenden Beispiel). Beachten Sie, dass `ResilientHandle` **kein** Bündel aus Retry, Breaker und Timeout ist — es handelt sich um einen selbstheilenden Cache für eine einzelne externe Ressource (einen Redis-Client, den esbuild-Sidecar, einen gRPC-Channel), der die Instanz über eine `factory` neu erstellt, wenn ein Aufruf einen fatalen Fehler auslöst. Die API finden Sie in `utils/resilience.ts`.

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

- [Retry](./retry.md) — Backoff-Strategien, die Funktion `retry()`, der `@Retry`-Decorator.
- [Circuit Breaker](./circuit-breaker.md) — Semantik der `CircuitBreaker`-Klasse.
- [Timeout](./timeout.md) — `withTimeout()`, Abbruchsignale.
