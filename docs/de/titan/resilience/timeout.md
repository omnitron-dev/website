---
sidebar_position: 4
id: "de/titan/resilience/timeout"
slug: "/de/docs/titan/resilience/timeout"
title: "Zeitüberschreitung"
description: "Begrenzte Aufrufe – jede externe Abhängigkeit benötigt ein Zeitlimit."
locale: "de"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Zeitüberschreitung {#timeout}

Jeder Aufruf einer externen Abhängigkeit sollte über ein Timeout verfügen. Ein Aufruf
ohne Zeitlimit kann für immer hängen bleiben und dabei einen Anfrage-Slot, eine
Verbindung oder einen Worker-Thread blockieren.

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

`TimeoutOptions` hat die Struktur `{ timeout: number; errorMessage?: string }`
(siehe `utils/resilience.ts`; verwenden Sie `createTimeoutError(operation, timeoutMs)`,
um einen passenden Timeout-Fehler manuell zu erstellen). Bei einer Zeitüberschreitung
wird `withTimeout` mit einem `Error` abgelehnt, dessen `name` `'TimeoutError'` lautet
(prüfen Sie mit `e instanceof Error && isTimeoutError(e)`). Sein interner Frist-Timer
wird sofort gelöscht, sobald das Eingabe-Promise erfüllt oder abgelehnt wird, sodass
schnelle Aufrufe keine ausstehenden Timer aktiv lassen.

Die zugrunde liegende Operation wird **nicht** automatisch abgebrochen – siehe
„Abbruch“ weiter unten.

## `@Timeout` – der Dekorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exportiert einen `Timeout`-Methoden-Interceptor
(Standardwert `ms: 5_000`, der bei Ablauf die Klasse `TimeoutError` aus
`@omnitron-dev/titan/decorators` auslöst):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Umschließt den Methodenrumpf mit einem Timeout. Wie `withTimeout` wird die
zugrunde liegende Operation dadurch nicht abgebrochen.

## Abbruch {#cancellation}

Ein Timeout, das die zugrunde liegende Operation nicht abbricht, *ignoriert* lediglich
das Ergebnis – die Operation läuft weiter und belegt Ressourcen. Für einen kooperativen
Abbruch übergeben Sie ein `AbortSignal`:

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

Bei Bibliotheken ohne Abbruchunterstützung läuft die Operation im Hintergrund bis zum
Abschluss weiter. Ihre Methode gibt trotzdem den Timeout-Fehler zurück.

## Wahl des passenden Timeouts {#choosing-a-timeout}

Ein Timeout sollte länger sein als die höchste erwartete legitime Latenz, zuzüglich
einer Sicherheitsmarge:

| Operation                                  | Sinnvoller Bereich |
| ------------------------------------------ | ------------------ |
| Cache-Abfrage                              | 100 ms             |
| Cluster-interner RPC                       | 1–5 s              |
| Externe HTTP-API                           | 5–30 s             |
| Langlaufender Upstream                     | 60 s+              |

Zu kurz → unnötige Timeouts auf legitimen langsamen Pfaden.
Zu lang → Ressourcenerschöpfung, wenn die Abhängigkeit hängt.

Messen Sie zuerst; wählen Sie ein Timeout bei p99.9 × 2.

## Kaskadierende Timeouts {#cascading-timeouts}

Das Timeout einer Aufrufkette (Ihr Service → A → B → C) ist das *Minimum*
entlang der Kette. Wenn das innere C ein Timeout von 30 s und Ihr Service eines von
10 s hat, erlebt der Benutzer 10 s, während C bei Ihnen im Hintergrund weiterläuft.

Muster: Geben Sie Fristen nach unten weiter. Wählen Sie die inneren Timeouts mit
einem gewissen Abstand kürzer als die äußeren.

## Timeouts erkennen {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-Patterns {#anti-patterns}

- **Kein Timeout bei ausgehenden Aufrufen.** Der häufigste Produktionsfehler
  in verteilten Systemen.
- **Überall dasselbe Timeout.** Ein 30-s-Timeout bei einer Cache-Abfrage ist
  sinnlos; ein 5-s-Timeout bei einem langen Upload ist fehlerhaft. Passen Sie es
  an die Operation an.
- **Timeout ohne Abbruch.** Das Framework kehrt zurück; die Operation läuft weiter.
  Ressourcen stauen sich an. Verwenden Sie Abort-Signale.
- **Abfangen von `TimeoutError` und Fortsetzen der Ausführung.** Eine abgelaufene
  Operation kann im Hintergrund dennoch abgeschlossen werden. Das Abfangen kann zu
  doppelten Seiteneffekten führen, wenn beide Pfade ausgeführt werden.

→ Zurück zur [Resilience-Übersicht](./overview.md).
