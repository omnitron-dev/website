---
sidebar_position: 4
id: "de/titan/resilience/timeout"
slug: "/de/docs/titan/resilience/timeout"
title: "Zeitlimits (Timeout)"
description: "Begrenzte Aufrufe – jede externe Abhängigkeit braucht ein Zeitlimit."
locale: "de"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Zeitlimits (Timeout) {#timeout}

Jeder Aufruf einer externen Abhängigkeit sollte ein Timeout haben. Ein Aufruf
ohne Timeout kann endlos hängen bleiben und dabei einen Request-Slot, eine Verbindung
oder einen Worker-Thread blockieren.

## `withTimeout()` – die Funktion {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` ist `{ timeout: number; errorMessage?: string }`
(siehe `utils/resilience.ts`). Bei einem Timeout wird `withTimeout` mit
einem `Error` abgelehnt, dessen `name` `'TimeoutError'` lautet (verwenden Sie `isTimeoutError(e)`
zur Überprüfung).

Die zugrunde liegende Operation wird **nicht** automatisch abgebrochen – siehe
„Abbruch (Cancellation)“ weiter unten.

## `@Timeout` – der Decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exportiert einen `Timeout`-Methoden-Interceptor:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Umschließt den Methodenrumpf mit einem Timeout. Wie `withTimeout` bricht er
die zugrunde liegende Operation nicht ab.

## Abbruch (Cancellation) {#cancellation}

Ein Timeout, das die zugrunde liegende Operation nicht abbricht, *ignoriert* lediglich
das Ergebnis – die Operation läuft weiter und belegt weiterhin
Ressourcen. Für einen kooperativen Abbruch übergeben Sie ein `AbortSignal`:

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

Bei Bibliotheken ohne Abort-Unterstützung läuft die Operation im Hintergrund
bis zum Ende weiter. Ihre Methode gibt trotzdem den Timeout-Fehler zurück.

## Wahl des richtigen Timeouts {#choosing-a-timeout}

Ein Timeout sollte länger sein als die längste legitime Latenz, die Sie
erwarten, zuzüglich eines Puffers:

| Operation                                  | Sinnvoller Bereich |
| ------------------------------------------ | ------------------ |
| Cache-Lookup                               | 100 ms             |
| In-Cluster-RPC                             | 1–5 s              |
| Externe HTTP-API                           | 5–30 s             |
| Lang laufender Upstream                    | 60 s+              |

Zu kurz → unnötige Timeouts auf legitimen langsamen Pfaden.
Zu lang → Ressourcenerschöpfung, wenn die Abhängigkeit hängt.

Messen Sie zuerst; wählen Sie ein Timeout bei p99.9 × 2.

## Kaskadierende Timeouts {#cascading-timeouts}

Ein Timeout in einer Aufrufkette (Ihr Service → A → B → C) entspricht dem *Minimum*
entlang der Kette. Wenn das innere C ein Timeout von 30 s hat und Ihr Service
ein Timeout von 10 s hat, sieht der Benutzer 10 s, während C bei Ihnen im Hintergrund
weiterläuft.

Muster: Geben Sie Deadlines nach unten weiter. Wählen Sie die inneren Timeouts
mit etwas Puffer kürzer als die äußeren.

## Timeouts erkennen {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-Patterns {#anti-patterns}

- **Kein Timeout bei ausgehenden Aufrufen.** Der häufigste Produktionsfehler
  in verteilten Systemen.
- **Überall dasselbe Timeout.** Ein 30-s-Timeout bei einem Cache-Lookup ist
  sinnlos; ein 5-s-Timeout bei einem großen Upload ist fehlerhaft. Passen Sie es an
  die jeweilige Operation an.
- **Timeout ohne Abbruch.** Das Framework kehrt zurück; die Operation läuft weiter.
  Ressourcen sammeln sich an. Verwenden Sie Abort-Signals.
- **`TimeoutError` abfangen und fortfahren.** Eine abgelaufene Operation kann
  im Hintergrund dennoch abgeschlossen werden. Das Abfangen kann zu doppelten
  Seiteneffekten führen, wenn beide Pfade ausgeführt werden.

→ Zurück zur [Resilience-Übersicht](./overview.md).
