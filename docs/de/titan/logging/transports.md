---
sidebar_position: 2
id: "de/titan/logging/transports"
slug: "/de/docs/titan/logging/transports"
title: "Log-Transports"
description: "Wohin Log-Einträge gelangen – asynchrones stdout, zusätzliche Ziel-Streams und die asynchrone ITransport-Senke."
locale: "de"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Log-Transports {#log-transports}

Der Logger von Titan ist Pino. Jede Log-Zeile geht an stdout (asynchron oder über `multistream`, wenn zusätzliche Senken vorhanden sind). Darüber hinaus haben Sie **zwei** Möglichkeiten, Einträge an andere Ziele zu verteilen:

- **`destinations`** – rohe Pino-Streams. Jeder empfängt die serialisierte JSON-Zeile als `Buffer`/Chunk und wird direkt in Pinos `multistream` eingehängt.
- **`transports`** (`ITransport`) – Objekte, deren `write(log)` jeden **vollständig serialisierten und wieder in ein Objekt geparsten Eintrag** erhält, **außerhalb** des Hot Paths von Pino zugestellt und in einem try/catch **isoliert**. `flush()` wird von `LoggerService.flush()` abgewartet.

Beide Ansätze sind funktionsfähig. Diese Seite behandelt zunächst den Schreibpfad, danach `destinations`, anschließend `transports` und schließlich die Frage, wann welcher Ansatz geeignet ist.

## Der tatsächliche Schreibpfad: asynchrone Pino-Streams {#the-real-write-path-async-pino-streams}

Wenn das Modul startet (`LoggerModule.forRoot(...)`), erstellt `LoggerService` den Root-Pino-Logger in einer der folgenden Varianten:

- **Keine `destinations`, keine `transports`, JSON-Ausgabe** – Pino schreibt in ein **asynchrones stdout-Ziel** (`pino.destination({ dest: 1, sync: false })`). Log-Aufrufe blockieren die Event-Loop nicht durch den `write()`-Syscall. Dies ist der Standard für nahezu jede Produktionsanwendung.
- **Formatierte Ausgabe („Pretty“), keine zusätzlichen Senken** – Pino schreibt über einen `pino-pretty`-Stream direkt nach stdout (siehe [Ausgabeformat](./overview.md)).
- **`destinations` und/oder `transports` konfiguriert** – Pino schreibt über `multistream` in den stdout-Stream **plus** jeden `destinations`-Stream **plus** (sobald mindestens ein Transport registriert ist) einen einzelnen Fan-out-Stream, der die `ITransport`-Senken ansteuert. Jeder benutzerdefinierte `destinations`-Stream wird in einen asynchronen Forwarder verpackt, sodass ein langsamer oder vollständig synchroner Konsument weder den Hot Path von Pino noch seine Geschwister-Streams ausbremsen kann.

Quelle: die Stream-Auswahlverzweigung in `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) sowie der `wrapAsyncStream`-Forwarder in derselben Datei.

### Verteilung an zusätzliche Streams mit `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` ist der Weg über rohe Streams, um dieselben JSON-Log-Zeilen an ein anderes Ziel als stdout zu senden – etwa eine Datei, einen Socket oder eine zweite Senke. Jeder Eintrag ist entweder ein roher `WritableStream` oder `{ stream, level }` und empfängt von Pino formatiertes JSON als Chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

Der stdout-Stream ist immer als erster Stream enthalten; Ihre Einträge werden zusätzlich dazu hinzugefügt. Verwenden Sie `pino.destination()` oder `fs.createWriteStream()` für Datei-Ziele. Die Option ist in `ILoggerModuleOptions.destinations` typisiert (`ILoggerModuleOptions.destinations` in `logger.types.ts`).

### Asynchrones stdout und Herunterfahren {#async-stdout-and-shutdown}

Wenn stdout das asynchrone Ziel ist, können gepufferte Zeilen verloren gehen, falls der Prozess hart beendet wird. Um bei einem sauberen Beenden möglichst alles zu sichern, installiert `LoggerService` einen prozessweiten Flush-Hook für `beforeExit`, `SIGTERM` und `SIGINT`, der `flushSync()` auf jedem registrierten asynchronen Ziel aufruft (`LoggerService.installFlushOnExit`). Bei `SIGKILL` gehen ungeflushte Daten weiterhin verloren – dafür gibt es im User-Space keine Wiederherstellung.

Der Flush-Hook wird **einmal pro Prozess** installiert und verfolgt das Ziel jeder `LoggerService`-Instanz in einem gemeinsamen `Set`, sodass wiederholte Initialisierungen (Tests, Hot-Reload) das Flushen weder überspringen noch doppelt ausführen.

## Die `ITransport`-Schnittstelle {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Nur `name` und `write` sind erforderlich; `flush` ist optional. Es gibt keine `dispose()`-Methode, keinen `filter`-Hook und keine Optionen wie `bufferSize` oder `flushEveryMs`. (Definition: die `ITransport`-Schnittstelle in `logger.types.ts`.)

### Wie `write()` angesteuert wird {#how-write-is-driven}

Die `write()`-Methode eines registrierten Transports **wird für jede Log-Zeile aufgerufen**, mit folgenden Garantien (`LoggerService.createTransportFanout`):

- **Sie empfängt den vollständig serialisierten Eintrag, wieder in ein Objekt geparst.** Der Fan-out-Stream sitzt in Pinos `multistream` und erhält daher exakt das, was Pino ausgibt – JSON, das der Service mittels `JSON.parse` parst, bevor er `write(record)` aufruft. (Falls eine Zeile ausnahmsweise kein gültiges JSON ist, wird stattdessen der rohe String übergeben.)
- **Nach den Prozessoren, nach dem Level-Filter.** Einträge treffen ein, nachdem die [Prozessor-Pipeline](./processors.md) sie transformiert oder verworfen hat, und nur für Logs, die den Level-Filter passiert haben.
- **Außerhalb des Hot Paths.** Die Zustellung wird um einen Macrotask (`setImmediate`) verzögert, sodass ein langsames oder synchrones `transport.write` niemals den Hot Path von Pino blockieren kann (das `setImmediate` in `createTransportFanout`).
- **Fehlerisoliert.** Jeder Transport läuft in seinem eigenen try/catch, und abgelehnte Promises werden abgefangen – ein Transport, der eine Exception wirft oder ein Promise ablehnt, kann niemals das Logging unterbrechen oder Geschwister-Transports beeinträchtigen (das jeweilige try/catch pro Transport in `createTransportFanout`).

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

`LoggerService.flush()` wartet auf `flush()` bei jedem registrierten Transport, der diese Methode definiert (`LoggerService.flush`). Rufen Sie sie beim Herunterfahren auf, um alles zu leeren, was ein Transport gepuffert hat.

### Wichtiger Hinweis: Transports bei `forRoot` konfigurieren {#caveat-configure-transports-at-forroot}

Der Fan-out-Stream, der Transports ansteuert, wird **bei der Initialisierung** erstellt, und zwar nur dann, wenn zu diesem Zeitpunkt mindestens ein Transport registriert wurde – die `multistream`-Verzweigung bindet ihn dort ein (die `multistream`-Verzweigung von `LoggerService.initialize`). Konsequenzen:

- **Konfigurieren Sie Transports bei `forRoot`** (oder über den Konstruktor), um eine garantierte Zustellung sicherzustellen. Die aktuelle Liste `this.transports` wird bei jedem Schreibvorgang gelesen, sodass alle bei der Initialisierung hinzugefügten Transports Einträge empfangen.
- **`addTransport()` nach der Initialisierung** wird **nur dann berücksichtigt, wenn der Logger mit mindestens einem Transport initialisiert wurde** (nur dadurch wurde der Fan-out-Stream erzeugt; die aktuelle Liste, die er liest, enthält dann auch den neuen Transport). Wenn der Logger mit **null** Transports gestartet wurde, existiert kein Fan-out-Stream; ein späteres `addTransport()` nimmt den Transport zwar auf (und sein `flush()` läuft weiterhin), aber sein `write()` erhält keine Einträge. Registrieren Sie Transports im Zweifel von vornherein.

## Integrierter Transport {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Der einzige mitgelieferte Beispiel-Transport. Sein Konstruktor akzeptiert einen **optionalen** `ILogger` (positional – es gibt kein Options-Objekt und keine Optionen wie `pretty`, `stderr` oder `filter`), und `write(log)` leitet an `logger?.info({ log }, 'Console transport log')` weiter. Ohne Logger ist er ein No-op. (Quelle: `ConsoleTransport` in `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Er ist eher eine Referenzimplementierung als eine Produktionssenke – für die normale Ausgabe benötigen Sie überhaupt keinen Transport (stdout ist der Standard, und `destinations` deckt zusätzliche rohe Streams ab). Es gibt **keinen `FileTransport`** und keine integrierte Rotation: Verwenden Sie `destinations` mit einem rotierenden Schreib-Stream oder (die übliche Wahl in der Produktion) schreiben Sie JSON nach stdout und überlassen Sie Dateien sowie Rotation einem Shipper auf Betriebssystemebene.

## `destinations` vs. `transports`: Wann was verwenden {#destinations-vs-transports-which-to-use}

Beide verteilen Einträge; sie unterscheiden sich darin, was sie empfangen und wie sie ausgeführt werden:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Empfängt | rohen serialisierten JSON-Chunk (`Buffer`) | geparstes **Eintragsobjekt** |
| Einbindung | eine Pino-`multistream`-Verzweigung | ein Fan-out-Stream → `write(record)` |
| Scheduling | Pinos multistream (Benutzer-Streams asynchron verpackt) | immer um einen Macrotask verzögert |
| Fehlerbehandlung | ein werfendes `_write` tritt als Stream-Fehler auf | isoliertes try/catch pro Transport |
| Lebenszyklus | `flushSync()` beim Beenden (nur asynchrones stdout) | `flush()` wird von `LoggerService.flush()` abgewartet |
| Dynamisches Hinzufügen | n/v (bei `forRoot` gesetzt) | `addTransport()` funktioniert **genau dann, wenn** ≥1 Transport bei Init vorhanden ist |
| Am besten geeignet für | rohe Byte-Senken mit hohem Durchsatz (Dateien, Sockets) | strukturierte Senken, die das geparste Objekt + Fehlerisolation benötigen |

Faustregel: Greifen Sie zu **`destinations`**, wenn Sie die rohen JSON-Bytes auf einem Stream benötigen (Datei-Rotation, ein Socket, ein OS-Shipper); greifen Sie zu **`transports`**, wenn Sie das geparste Eintragsobjekt benötigen, die Zustellung vom Hot Path und von Geschwister-Senken isoliert sein soll oder Sie einen `flush()`-Lebenszyklus-Hook brauchen.

## Anti-Patterns {#anti-patterns}

- **Hinzufügen des ersten Transports nach der Initialisierung.** Bei null Transports in `forRoot` existiert kein Fan-out-Stream, sodass ein späteres `addTransport()` kein `write()` zustellt. Registrieren Sie mindestens einen Transport von vornherein.
- **Schwere synchrone Arbeit in `write()`.** Die Zustellung erfolgt außerhalb des Hot Paths, aber ein blockierender Transport hält dennoch die Event-Loop in seinem Macrotask auf. Bündeln und versenden Sie asynchron (siehe `flush()`).
- **Synchrone Dateischreibvorgänge in einem `destinations`-Stream.** Sie blockieren die Event-Loop. Bevorzugen Sie einen asynchronen Stream plus einen Log-Shipper auf Betriebssystemebene.
- **Schreiben strukturierter Einträge als Text.** Eine Senke, die `String(log)` ausführt, macht strukturiertes Logging zunichte. Belassen Sie das JSON / Objekt intakt.
- **Sich auf einen integrierten `FileTransport` / eine Rotation verlassen.** Es gibt keinen. Verwenden Sie `destinations` mit einem rotierenden Stream oder leiten Sie stdout weiter.
