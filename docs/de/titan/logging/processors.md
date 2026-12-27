---
sidebar_position: 3
id: "de/titan/logging/processors"
slug: "/de/docs/titan/logging/processors"
title: "Log-Prozessoren"
description: "Die ILogProcessor-Pipeline (Transformation / Verwerfen, vererbt an Child-Logger) und ihr Zusammenspiel mit Pinos nativer Redact-Funktion."
locale: "de"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# Log-Prozessoren {#log-processors}

Lesen Sie dies zuerst: **Prozessoren sind eine funktionale Hot-Path-Pipeline.**
Jeder registrierte `ILogProcessor` läuft bei jeder Log-Zeile – über
Pinos `logMethod`-Hook, der sowohl vom Root-Logger **als auch** von
allen Child-Loggern geerbt wird. Jeder Prozessor **transformiert** entweder
den Datensatz (gibt das geänderte Objekt zurück) oder **verwirft** das Log
vollständig (gibt `null`/`undefined` zurück). Für Redaction (Schwärzung) gibt
es zwei funktionierende Wege: Pinos native Option `redact` (empfohlen für
einfache Pfadschwärzung) und ein `RedactionProcessor` (für beliebige
Transformations- oder Verwerfungslogik).

## Funktionsweise der Pipeline {#how-the-pipeline-runs}

`LoggerService` installiert die Pipeline als Pinos `logMethod`-Hook, wenn
er den Root-Logger erstellt
(der `logMethod`-Hook in `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Da
der Hook auf dem Root-Logger liegt, **erbt ihn jeder Child-Logger** –
Prozessoren greifen überall, nicht nur auf dem Root-Logger.

Für jeden Log-Aufruf erstellt der Service den Datensatz, den die
Prozessoren erhalten, führt jeden Prozessor der Reihe nach aus und
verwirft das Log anschließend entweder oder leitet die (gegebenenfalls
transformierten) Felder an Pino weiter
(`LoggerService.runProcessors`). Die Struktur des Datensatzes ist:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

Nach der Pipeline werden `level`/`time`/`msg` vor dem Aufruf entfernt,
da sie **von Pino verwaltet** werden – Pino gibt seine eigenen Werte erneut aus
(in `runProcessors`). Ein `Error` auf oberster Ebene bleibt als
Originalobjekt erhalten, sodass Pinos nativer Error-Serialisierer
weiterhin greift (ebenfalls in `runProcessors`).

**Fast Path.** Wenn keine Prozessoren registriert sind, besteht der Hook
lediglich aus einer Längenprüfung und einem Passthrough (der frühe Return
`processors.length === 0` im Hook), sodass im Normalfall nur Pinos nativer
Overhead anfällt – ohne zusätzliche Kosten.

**Dynamische Registrierung.** Die Prozessorliste wird **bei jedem Log
per Referenz** ausgelesen, sodass `LoggerService.addProcessor()` nach der
Initialisierung bereits bei der nächsten Log-Zeile wirksam wird
(`LoggerService.addProcessor`, wobei die Liste innerhalb von `runProcessors`
ausgewertet wird). Sie können Prozessoren auch beim Start über
`LoggerModule.forRoot({ processors })` registrieren.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## Das Interface `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Ein Prozessor ist eine einzelne Methode `process(log)`, die ein
transformiertes Log-Objekt zurückgibt oder `null`/`undefined`, um den
Datensatz zu verwerfen (das Interface `ILogProcessor` in `logger.types.ts`).
Prozessoren laufen in der Reihenfolge ihrer Registrierung; der erste, der
`null`/`undefined` zurückgibt, bricht die weitere Verarbeitung ab und
gibt nichts aus (`runProcessors`).

## Redaction (Schwärzung) {#redaction}

Für Redaction gibt es zwei funktionierende Wege – wählen Sie je nach Bedarf:

- **`redact`-Option (empfohlen für einfache Pfadschwärzung).** Pinos
  eigene Redaction-Funktion, konfiguriert über die Moduloption, läuft
  während Pinos Serialisierung auf dem Hot Path. Sie ist Pino-optimiert
  und unterstützt `*`-Wildcards sowie Bracket-Notation. Siehe unten.
- **Ein Prozessor (für beliebige Transformations-/Verwerfungslogik).**
  Nutzen Sie die `ILogProcessor`-Pipeline, wenn Sie bedingte Schwärzung,
  feldübergreifende Logik, berechnete Werte oder das Verwerfen von Logs
  benötigen. Der mitgelieferte `RedactionProcessor` (unten) deckt den
  einfachen Anwendungsfall ab.

### `redact` (Pino-nativ) {#redact-pino-native}

Setzen Sie die Moduloption `redact`. `LoggerService` leitet sie beim
Erstellen des Root-Loggers direkt an Pino weiter (`redact` in `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Dabei handelt es sich um Pinos eigene Redaction-Funktion, daher gilt:

- Sie verwendet die **Pino-Pfadsyntax**, einschließlich `*`-Wildcards und
  Bracket-Notation (`headers["x-api-key"]`).
- Passende Werte werden standardmäßig durch `[Redacted]` ersetzt; Pino
  unterstützt über die Objektform (`{ paths, censor, remove }`) auch
  benutzerdefinierte Ersatzwerte oder das vollständige Entfernen von Keys.
- Sie läuft innerhalb von Pinos Serialisierung direkt auf dem eigentlichen
  Hot Path für jede Log-Zeile – einschließlich Child-Loggern.

Sie können die Liste auch über `ConfigService` unter dem Key
`logger.redact` bereitstellen, den `LoggerService` beim Start ausliest
(in `LoggerService.getConfiguration`). **Legen Sie die Liste pro App fest** –
Titan schwärzt standardmäßig nichts (`redact: config.redact || []` in
`LoggerService.initialize`), da projektspezifisch ist, was als sensibel gilt.

> **Redaction ist Defense-in-Depth, keine primäre Sicherheitskontrolle.**
> Sie fängt ein Feld ab, das versehentlich durchrutscht; sie ist kein
> Freifahrtschein zum Loggen von Secrets. Geben Sie Zugangsdaten gar nicht
> erst in einen Log-Aufruf.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` wird exportiert und implementiert `ILogProcessor`. Sein
Konstruktor erwartet ein **positionales** `string[]` mit durch Punkte
getrennten Pfaden (kein Optionsobjekt), und `process()` durchläuft jeden
Pfad und ersetzt den gefundenen Endwert durch den Literal-String `'[REDACTED]'`.
Pfade bestehen ausschließlich aus literalen Punkt-Segmenten – **keine
`*`-Wildcard-Unterstützung** in dieser Klasse
(Quelle: `RedactionProcessor` in `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Über `forRoot({ processors })` registriert, schwärzt er Ihre Logs
**tatsächlich** – er läuft wie jeder Prozessor auf dem Hot Path.
Bevorzugen Sie Pinos `redact`-Option für reine Pfadschwärzung (sie ist
Pino-optimiert und unterstützt Wildcards sowie benutzerdefiniertes `censor`);
greifen Sie zum Prozessor, wenn Sie die erweiterten Möglichkeiten der
Prozessor-Pipeline benötigen (bedingte Logik, Verwerfen).

## Weitere Mechanismen zur Log-Anpassung {#other-shaping-mechanisms}

- **Zur Anreicherung** jeder Zeile mit statischen Feldern können Sie
  auch `base` (`forRoot({ base: { region, version } })`) oder `setContext(...)`
  verwenden; beides fließt in Pinos Bindings ein – mit weniger Aufwand als
  ein Prozessor, wenn das Feld konstant ist.
- **Um Context pro Request hinzuzufügen** (Trace-ID, User-ID), binden Sie
  einen **Child-Logger** – siehe [Child-Logger](./child-loggers.md). Dies
  ist der idiomatische Weg, um bereichsspezifische Felder anzuhängen.
- **Um nach Level zu filtern**, setzen Sie das Level (`forRoot({ level })`
  oder `setLevel`); Pino verwirft Einträge unterhalb des Schwellenwerts
  noch vor der Serialisierung – günstiger als ein verwerfender Prozessor
  bei reiner Level-Filterung.

## Formatierte Ausgabe (Pretty Output) {#pretty-output}

Menschenlesbare Dev-Ausgaben sind Aufgabe von Pino, nicht eines Prozessors.
Weitere Informationen zur Pretty-Print-Verarbeitung des Moduls (über
pino-pretty) und zur Auswahl zwischen JSON und formatierter Ausgabe finden
Sie in der [Logging-Übersicht](./overview.md).

## Anti-Patterns {#anti-patterns}

- **Ein verwerfender Prozessor, wo eine Level-Begrenzung ausreicht.** Um ein
  ganzes Level zu unterdrücken, setzen Sie `level` – Pino verwirft Einträge
  unterhalb des Schwellenwerts bereits vor der Serialisierung, was
  günstiger ist als die Ausführung eines Prozessors, der `null` zurückgibt.
- **Aufwendige Arbeit in `process()`.** Die Methode läuft bei jeder
  Log-Zeile (nach dem Level-Filter). Halten Sie sie schlank; lagern Sie
  teure Weiterleitungen in einen [Transport](./transports.md) aus, der
  außerhalb des Hot Path läuft.
- **Redaction als einziger Datenschutz-Schutz.** Sie dient als
  Defense-in-Depth. Loggen Sie Secrets erst gar nicht.
- **Ein Prozessor für ein konstantes Feld.** Ein statischer Wert gehört in
  `base` oder `setContext`; ein bereichsspezifischer Wert gehört in einen
  Child-Logger, nicht in eine globale Transformation.
