---
sidebar_position: 4
id: "de/titan/resilience/timeout"
slug: "/de/docs/titan/resilience/timeout"
title: "Zeitüberschreitung (Timeout)"
description: "Begrenzte Aufrufe – jede externe Abhängigkeit braucht ein Zeitlimit."
locale: "de"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Zeitüberschreitung (Timeout) {#timeout}

Jeder Aufruf einer externen Abhängigkeit sollte über ein Timeout verfügen.
Ein Aufruf ohne Timeout kann ewig hängen bleiben und dabei einen Request-Slot,
eine Verbindung oder einen Worker-Thread blockieren.

## `withTimeout()` — die Funktion {#withtimeout--the-function}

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

`TimeoutOptions` hat die Struktur `{ timeout: number; errorMessage?: string }`
(siehe `utils/resilience.ts`). Bei einer Zeitüberschreitung wird `withTimeout`
mit einem `Error` abgelehnt, dessen `name` `'TimeoutError'` lautet (zur Prüfung
`isTimeoutError(e)` verwenden). Der interne Deadline-Timer wird sofort gelöscht,
sobald das Eingabe-Promise aufgelöst oder abgelehnt wird, sodass schnelle Aufrufe
keine aktiven Timer hinterlassen.

Die zugrunde liegende Operation wird **nicht** automatisch abgebrochen – siehe
„Abbruch (Cancellation)“ weiter unten.

## `@Timeout` — der Decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exportiert einen `Timeout`-Methoden-Interceptor:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Umschließt den Methodenrumpf mit einem Timeout. Bricht wie `withTimeout` die
zugrunde liegende Operation nicht ab.

## Abbruch (Cancellation) {#cancellation}

Ein Timeout, das die zugrunde liegende Operation nicht abbricht, *ignoriert*
lediglich das Ergebnis – die Operation läuft weiter und belegt Ressourcen.
Für einen kooperativen Abbruch übergeben Sie ein `AbortSignal`:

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

Bei Bibliotheken ohne Abbruch-Unterstützung läuft die Operation im Hintergrund
bis zum Ende weiter. Ihre Methode gibt dennoch den Timeout-Fehler zurück.

## Timeout wählen {#choosing-a-timeout}

Ein Timeout sollte länger sein als die höchste erwartete reguläre Latenz
zuzüglich eines Puffers:

| Operation            | Angemessener Bereich |
| -------------------- | -------------------- |
| Cache-Lookup         | 100 ms               |
| In-Cluster-RPC       | 1–5 s                |
| Externe HTTP-API     | 5–30 s               |
| Langlebiger Upstream | 60 s+                |

Zu kurz → unnötige Timeouts bei regulär langsamen Pfaden.
Zu lang → Erschöpfung von Ressourcen, wenn die Abhängigkeit hängt.

Messen Sie zuerst; wählen Sie ein Timeout bei p99.9 × 2.

## Kaskadierende Timeouts {#cascading-timeouts}

Ein Timeout in einer Aufrufkette (Ihr Dienst → A → B → C) entspricht dem
*Minimum* entlang der Kette. Wenn der innere Dienst C ein Timeout von 30 s hat
und Ihr Dienst ein Timeout von 10 s, sieht der Benutzer 10 s und C läuft im
Hintergrund weiter.

Muster: Deadlines nach unten weiterreichen. Wählen Sie die inneren Timeouts
mit etwas Abstand kürzer als die äußeren.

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
- **Überall dasselbe Timeout.** Ein 30-s-Timeout für einen Cache-Lookup ist
  sinnlos; ein 5-s-Timeout für einen großen Upload ist fehlerhaft. Passen Sie
  es an die Operation an.
- **Timeout ohne Abbruch.** Das Framework kehrt zurück; die Operation läuft
  weiter. Ressourcen stauen sich an. Verwenden Sie `AbortSignal`.
- **`TimeoutError` abfangen und fortfahren.** Eine abgelaufene Operation kann
  im Hintergrund dennoch abgeschlossen werden. Das Abfangen kann zu doppelten
  Nebeneffekten führen, wenn beide Pfade ausgeführt werden.

→ Zurück zur [Resilienz-Übersicht](./overview.md).
