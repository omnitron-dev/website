---
sidebar_position: 2
id: "de/titan/logging/transports"
slug: "/de/docs/titan/logging/transports"
title: "Log-Transports"
description: "Wohin Log-Einträge fließen – asynchrones stdout, zusätzliche Ziel-Streams und der asynchrone ITransport-Sink."
locale: "de"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Log-Transports {#log-transports}

Der Logger von Titan basiert auf Pino. Jede Log-Zeile geht an stdout (asynchron oder über `multistream`, wenn zusätzliche Sinks vorhanden sind). Darüber hinaus haben Sie **zwei** Möglichkeiten, Einträge weiterzuleiten:

- **`destinations`** – rohe Pino-Streams. Jeder empfängt die serialisierte JSON-Zeile als `Buffer`/Chunk und wird direkt in Pinos `multistream` eingehängt.
- **`transports`** (`ITransport`) – Objekte, deren `write(log)` jeden **vollständig serialisierten und wieder in ein Objekt geparsten Eintrag** erhält, **außerhalb** des Hot Paths von Pino ausgeliefert und durch try/catch **isoliert**. `flush()` wird von `LoggerService.flush()` abgewartet.

Beide Varianten sind einsatzbereit. Diese Seite behandelt zuerst den Schreibpfad, dann `destinations`, anschließend `transports` und schließlich die Frage, wann Sie welche Option einsetzen sollten.

## Der reale Schreibpfad: asynchrone Pino-Streams {#the-real-write-path-async-pino-streams}

Beim Start des Moduls (`LoggerModule.forRoot(...)`) erstellt `LoggerService` den Root-Pino-Logger in einer der folgenden Varianten:

- **Keine `destinations`, keine `transports`, JSON-Ausgabe** – Pino schreibt in eine **asynchrone stdout-Destination** (`pino.destination({ dest: 1, sync: false })`). Log-Aufrufe blockieren die Event-Loop nicht durch den `write()`-Syscall. Dies ist der Standard für nahezu jede Produktionsanwendung.
- **Pretty-Ausgabe, keine zusätzlichen Sinks** – Pino schreibt über einen `pino-pretty`-Stream direkt nach stdout (siehe [Ausgabeformat](./overview.md)).
- **`destinations` und/oder `transports` konfiguriert** – Pino schreibt über `multistream` an den stdout-Stream **plus** jeden `destinations`-Stream **plus** (sobald mindestens ein Transport registriert ist) einen einzelnen Fan-out-Stream, der die `ITransport`-Sinks speist. Jeder benutzerdefinierte `destinations`-Stream wird in **`LogSinkGuard`** (`packages/titan/src/modules/logger/sink-guard.ts`) gekapselt, der `delivery?: 'sync' | 'async'` unterstützt, ausstehende gepufferte Daten auf **1 MiB** (`MAX_PENDING_BYTES`) begrenzt, ein **30-s**-Timeout für die Schreibbestätigung erzwingt und Stream-Fehler isoliert, sodass ein langsamer oder fehlerhafter Sink den Wrapper niemals in den Fehlerzustand von `Writable` versetzt oder benachbarte Streams blockiert.

Quelle: der Stream-Auswahlzweig in `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) und `LogSinkGuard` (`packages/titan/src/modules/logger/sink-guard.ts`).

### Verteilung an zusätzliche Streams mit `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` ist der Weg über Roh-Streams, um dieselben JSON-Log-Zeilen neben stdout an ein weiteres Ziel zu senden – eine Datei, ein Socket oder einen zweiten Sink. Jeder Eintrag ist entweder ein roher `WritableStream` oder `{ stream, level?, delivery?: 'sync' | 'async' }` und empfängt von Pino formatiertes JSON als Chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Überprüfen Sie Pufferung, verworfene Einträge und Fehler pro Sink zur Laufzeit über `loggerService.getSinkHealth(): LogSinkHealth[]`.

Der stdout-Stream ist immer als erster Stream enthalten; Ihre Einträge werden parallel dazu hinzugefügt. Verwenden Sie `pino.destination()` oder `fs.createWriteStream()` für Datei-Ziele. Die Option ist in `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` in `logger.types.ts`) typisiert.

### Asynchrones stdout und Shutdown {#async-stdout-and-shutdown}

Wenn stdout die asynchrone Destination ist, können gepufferte Zeilen verloren gehen, falls der Prozess hart beendet wird. Um bei einem sauberen Beenden so viel wie möglich zu sichern, installiert `LoggerService` einen prozessweiten Flush-Hook auf `beforeExit`, `SIGTERM` und `SIGINT`, der `flushSync()` auf jeder registrierten asynchronen Destination aufruft (`LoggerService.installFlushOnExit`). Bei `SIGKILL` gehen ungeflushte Daten weiterhin verloren – dafür gibt es im User-Space keine Wiederherstellung.

Der Flush-Hook wird **einmal pro Prozess** installiert und verfolgt die Destination jeder `LoggerService`-Instanz in einem gemeinsamen `Set`, sodass wiederholte Initialisierungen (Tests, Hot-Reload) das Flushen weder überspringen noch doppelt ausführen.

## Das `ITransport`-Interface {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Nur `name` und `write` sind erforderlich; `flush` ist optional. Es gibt keine `dispose()`-Methode, keinen `filter`-Hook und keine Optionen für `bufferSize`/`flushEveryMs`. (Definition: das `ITransport`-Interface in `logger.types.ts`.)

### Wie `write()` aufgerufen wird {#how-write-is-driven}

Das `write()` eines registrierten Transports **wird für jede Log-Zeile aufgerufen**, mit folgenden Garantien (`LoggerService.createTransportFanout`):

- **Es empfängt den vollständig serialisierten Eintrag, wieder in ein Objekt geparst.** Der Fan-out-Stream sitzt in Pinos `multistream`, sodass er genau das erhält, was Pino ausgibt – JSON, das der Service per `JSON.parse` verarbeitet, bevor er `write(record)` aufruft. (Falls eine Zeile ausnahmsweise kein gültiges JSON ist, wird stattdessen der Roh-String übergeben.)
- **Nach Processor und Level-Filter.** Einträge treffen ein, nachdem die [Processor-Pipeline](./processors.md) sie transformiert oder verworfen hat, und nur für Logs, die den Level-Filter passiert haben.
- **Außerhalb des Hot Paths.** Die Zustellung wird um einen Macrotask (`setImmediate`) verzögert, sodass ein langsames oder synchrones `transport.write` niemals den Hot Path von Pino blockieren kann (das `setImmediate` in `createTransportFanout`).
- **Begrenzt und fehlerisoliert.** Jeder Transport läuft über `deliverTransport()` in seinem eigenen try/catch mit einem **5-s**-Bestätigungs-Timeout (wobei Schreibvorgänge während In-Flight-/Backoff-Fenstern verworfen werden, statt unbegrenzte Queues wachsen zu lassen); abgewiesene Promises werden im Sink-Health-Status erfasst, ohne das Logging zum Absturz zu bringen oder benachbarte Transports zu beeinträchtigen.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` bestätigt alle abgesicherten `destinations` und wartet auf `flush()` bei jedem registrierten Transport, der diese Methode definiert (`LoggerService.flush`). Falls eine Destination oder ein Transport unbestätigte Bytes, verworfene Bytes oder erfasste Zustellfehler aufweist, **wirft `flush()` ein `AggregateError`**, anstatt stillschweigend Erfolg zu melden. Sie können die Sink-Zähler jederzeit über `loggerService.getSinkHealth(): LogSinkHealth[]` einsehen.

### Hinweis: Transports bei `forRoot` konfigurieren {#caveat-configure-transports-at-forroot}

Der Fan-out-Stream, der Transports speist, wird **bei der Initialisierung** erstellt, und zwar nur dann, wenn zu diesem Zeitpunkt mindestens ein Transport registriert wurde – es ist der `multistream`-Zweig, der ihn einbindet (der `multistream`-Zweig von `LoggerService.initialize`). Konsequenzen:

- **Konfigurieren Sie Transports bei `forRoot`** (oder über den Konstruktor), um eine garantierte Zustellung sicherzustellen. Die aktuelle `this.transports`-Liste wird bei jedem Schreibvorgang gelesen, sodass alle bei der Initialisierung hinzugefügten Transports Einträge empfangen.
- **`addTransport()` nach der Initialisierung** wird **nur dann berücksichtigt, wenn der Logger mit mindestens einem Transport initialisiert wurde** (dadurch wurde der Fan-out-Stream erstellt; die aktuelle Liste, die er liest, enthält dann auch den neuen Transport). Wenn der Logger mit **null** Transports gestartet wurde, existiert kein Fan-out-Stream: Ein späteres `addTransport()` nimmt den Transport zwar auf (und sein `flush()` wird weiterhin ausgeführt), aber sein `write()` erhält keine Einträge. Registrieren Sie Transports im Zweifel vorab.

## Integrierter Transport {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Der einzige mitgelieferte Beispiel-Transport. Sein Konstruktor nimmt ein **optionales** `ILogger` entgegen (positional – es gibt kein Options-Objekt und keine Option für `pretty`/`stderr`/`filter`), und `write(log)` leitet an `logger?.info({ log }, 'Console transport log')` weiter. Ohne Logger ist er ein No-op. (Quelle: `ConsoleTransport` in `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Er ist eher eine Referenzimplementierung als ein Produktions-Sink – für die reguläre Ausgabe benötigen Sie überhaupt keinen Transport (stdout ist der Standard und `destinations` deckt zusätzliche Roh-Streams ab). Es gibt **keinen `FileTransport`** und keine integrierte Rotation: Verwenden Sie `destinations` mit einem rotierenden Write-Stream oder (die übliche Wahl in der Produktion) schreiben Sie JSON nach stdout und überlassen Sie Dateien sowie Rotation einem Shipper auf Betriebssystemebene.

## `destinations` vs. `transports`: Wann verwenden? {#destinations-vs-transports-which-to-use}

Beide verteilen Einträge weiter; sie unterscheiden sich darin, was sie empfangen und wie sie ausgeführt werden:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Empfängt | rohen serialisierten JSON-Chunk (`Buffer`) | geparstes Eintrag-**Objekt** |
| Einbindung | ein Pino-`multistream`-Zweig | ein Fan-out-Stream → `write(record)` |
| Scheduling | Pinos `multistream`, gekapselt in `LogSinkGuard` (`delivery?: 'sync' \| 'async'`, 1-MiB-Limit, 30-s-Ack-Timeout) | Verzögerter Macrotask mit 5-s-Ack-Timeout und Verwerfen bei In-Flight/Backoff |
| Fehlerbehandlung | Isoliert durch `LogSinkGuard` (gerät nie in den `Writable`-Fehlerzustand; erfasst in `getSinkHealth()`) | Isoliert per try/catch pro Transport (erfasst in `getSinkHealth()`) |
| Lifecycle | `flushSync()` beim Beenden (asynchrones stdout) + bestätigt durch `LoggerService.flush()` (wirft `AggregateError` bei Drops/Fehlern) | `flush()` wird von `LoggerService.flush()` abgewartet (wirft `AggregateError` bei Drops/Fehlern) |
| Dynamisches Hinzufügen | k. A. (gesetzt bei `forRoot`) | `addTransport()` funktioniert **genau dann, wenn** ≥ 1 Transport bei Init |
| Ideal für | Roh-Byte-Sinks mit hohem Durchsatz (Dateien, Sockets) | strukturierte Sinks, die das geparste Objekt + Fehlerisolation benötigen |

Faustregel: Greifen Sie zu **`destinations`**, wenn Sie die rohen JSON-Bytes auf einem Stream benötigen (Dateirotation, ein Socket, ein OS-Shipper); greifen Sie zu **`transports`**, wenn Sie das geparste Eintrag-Objekt möchten, eine vom Hot Path und von benachbarten Sinks isolierte Zustellung wünschen oder einen `flush()`-Lifecycle-Hook brauchen.

## Anti-Patterns {#anti-patterns}

- **Den ersten Transport erst nach der Initialisierung hinzufügen.** Bei null Transports in `forRoot` existiert kein Fan-out-Stream, sodass ein späteres `addTransport()` kein `write()` ausliefert. Registrieren Sie mindestens einen Transport vorab.
- **Schwere synchrone Arbeit in `write()`.** Die Zustellung liegt zwar außerhalb des Hot Paths, aber ein blockierender Transport hält die Event-Loop dennoch in seinem Macrotask fest. Bündeln und versenden Sie asynchron (siehe `flush()`).
- **Synchrone Dateischreibvorgänge in einem `destinations`-Stream.** Sie blockieren die Event-Loop. Bevorzugen Sie einen asynchronen Stream plus einen Log-Shipper auf Betriebssystemebene.
- **Strukturierte Einträge als Text schreiben.** Ein Sink, der `String(log)` ausführt, macht strukturiertes Logging zunichte. Lassen Sie JSON bzw. das Objekt intakt.
- **Auf einen integrierten `FileTransport` / integrierte Rotation verlassen.** Einen solchen gibt es nicht. Verwenden Sie `destinations` mit einem rotierenden Stream oder leiten Sie stdout weiter.
