---
sidebar_position: 3
id: "de/titan/logging/processors"
slug: "/de/docs/titan/logging/processors"
title: "Log-Prozessoren"
description: "Die ILogProcessor-Pipeline (Transformation / Verwerfen, vererbt an Child-Logger) und ihr Verhältnis zur nativen redact-Option von Pino."
locale: "de"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Log-Prozessoren {#log-processors}

Lesen Sie dies zuerst: **Prozessoren bilden eine funktionale Pipeline auf dem Hot Path.**
Jeder registrierte `ILogProcessor` läuft bei jeder Log-Zeile – über
Pinos `logMethod`-Hook, der sowohl vom Root-Logger **als auch** von
allen Child-Loggern geerbt wird. Jeder Prozessor **transformiert**
entweder den Datensatz (gibt das geänderte Objekt zurück) oder
**verwirft** das Log vollständig (gibt `null`/`undefined` zurück). Für
die Schwärzung gibt es zwei funktionierende Wege: Pinos native Option
`redact` (empfohlen für einfache Pfad-Schwärzung) und einen
`RedactionProcessor` (für beliebige Transformations-/Verwerfungslogik).

## Wie die Pipeline ausgeführt wird {#how-the-pipeline-runs}

`LoggerService` installiert die Pipeline als Pinos `logMethod`-Hook, wenn
er den Root-Logger erstellt
(der `logMethod`-Hook in `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Da der Hook
auf dem Root-Logger sitzt, **erbt ihn jeder Child-Logger** –
Prozessoren greifen überall, nicht nur beim Root-Logger.

Für jeden Log-Aufruf erstellt der Service den Datensatz, den die Prozessoren
sehen, führt jeden Prozessor der Reihe nach aus und verwirft dann entweder
das Log oder leitet die (möglicherweise transformierten) Felder an Pino
weiter (`LoggerService.runProcessors`). Die Struktur des Datensatzes ist:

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
(in `runProcessors`). Ein Top-Level-`Error` bleibt als Originalobjekt
erhalten, sodass Pinos nativer Error-Serialisierer weiterhin greift
(ebenfalls in `runProcessors`).

**Fast Path.** Wenn keine Prozessoren registriert sind, besteht der Hook
lediglich aus einer Längenprüfung und einem Durchreichen (der frühe Rücksprung `processors.length === 0` im Hook), sodass der
Regelfall den nativen Overhead von Pino beibehält – ohne zusätzliche Kosten.

**Dynamische Registrierung.** Die Prozessorliste wird **bei jedem Log
per Referenz** gelesen, sodass `LoggerService.addProcessor()` nach der
Initialisierung bei der nächsten Log-Zeile wirksam wird (`LoggerService.addProcessor`, wobei die Liste in
`runProcessors` verarbeitet wird). Sie können Prozessoren auch beim Start über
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

## Die Schnittstelle `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Ein Prozessor ist eine einzelne `process(log)`-Methode, die ein
transformiertes Log-Objekt zurückgibt oder `null`/`undefined`, um den
Datensatz zu verwerfen (die Schnittstelle `ILogProcessor` in `logger.types.ts`). Prozessoren laufen in Registrierungsreihenfolge; der
erste, der `null`/`undefined` zurückgibt, bricht die weitere Verarbeitung ab und
gibt nichts aus (`runProcessors`).

## Schwärzung (Redaction) {#redaction}

Für die Schwärzung gibt es zwei funktionierende Wege – wählen Sie je nach Bedarf:

- **`redact`-Option (empfohlen für einfache Pfad-Schwärzung).** Pinos
  eigene Schwärzung, konfiguriert über die Modul-Option, läuft innerhalb
  von Pinos Serialisierung auf dem Hot Path. Sie ist für Pino optimiert und unterstützt
  `*`-Wildcards sowie Bracket-Notation. Siehe unten.
- **Ein Prozessor (für beliebige Transformations-/Verwerfungslogik).** Nutzen Sie die
  `ILogProcessor`-Pipeline, wenn Sie bedingte Schwärzung,
  feldübergreifende Logik, berechnete Werte oder das Verwerfen von Logs benötigen. Der mitgelieferte
  `RedactionProcessor` (unten) deckt den einfachen Fall ab.

### `redact` (Pino-nativ) {#redact-pino-native}

Setzen Sie die Modul-Option `redact`. `LoggerService` reicht sie direkt an
Pino weiter, wenn der Root-Logger erstellt wird (`redact` in `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Dies ist Pinos eigene Schwärzung, daher gilt:

- Sie verwendet die **Pino-Pfadsyntax**, einschließlich `*`-Wildcards und
  Bracket-Notation (`headers["x-api-key"]`).
- Gefundene Werte werden standardmäßig durch `[Redacted]` ersetzt. In
  `ILoggerModuleOptions` ist `redact` als `string[]` typisiert – verwenden Sie einen eigenen
  `ILogProcessor`, wenn Sie benutzerdefinierte Zensur oder das Entfernen von Schlüsseln benötigen (die Übergabe von Pinos
  Objektform `{ paths, censor, remove }` erfordert einen expliziten Type-Cast).
- Sie läuft innerhalb von Pinos Serialisierung, direkt auf dem Hot Path, für
  jede Log-Zeile – einschließlich Child-Loggern.

Sie können die Liste auch über `ConfigService` unter dem Schlüssel
`logger.redact` bereitstellen, den `LoggerService` beim Start ausliest
(in `LoggerService.getConfiguration`). **Legen Sie die Liste pro App fest** – Titan schwärzt
standardmäßig nichts (`redact: config.redact || []` in
`LoggerService.initialize`), da projektspezifisch ist, was als sensibel gilt.

> **Schwärzung ist Defense-in-Depth, keine primäre Schutzmaßnahme.** Sie fängt
> ein Feld ab, das versehentlich durchrutscht; sie ist kein Freifahrtschein, Geheimnisse zu loggen.
> Geben Sie Zugangsdaten gar nicht erst in einen Log-Aufruf.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` wird exportiert und implementiert `ILogProcessor`. Sein
Konstruktor erwartet ein **positionelles** `string[]` aus punktgetrennten Pfaden (kein
Options-Objekt), und `process()` durchläuft jeden Pfad und ersetzt den
gefundenen Endwert durch den literalen String `'[REDACTED]'`. Pfade bestehen nur aus literalen
punktgetrennten Segmenten – **keine `*`-Wildcard-Unterstützung** in dieser Klasse
(Quelle: `RedactionProcessor` in `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Über `forRoot({ processors })` registriert, schwärzt er Ihre Logs **tatsächlich** –
er läuft wie jeder Prozessor auf dem Hot Path. Bevorzugen Sie Pinos
`redact`-Option für reine Pfad-Schwärzung (sie ist für Pino optimiert und unterstützt
Wildcards / benutzerdefiniertes Zensieren); greifen Sie zum Prozessor, wenn Sie die
zusätzlichen Möglichkeiten der Prozessor-Pipeline benötigen (bedingte Logik, Verwerfen).

## Weitere Mechanismen zur Log-Gestaltung {#other-shaping-mechanisms}

- **Um jede Zeile mit statischen Feldern anzureichern**, können Sie auch `base`
  (`forRoot({ base: { region, version } })`) oder `setContext(...)` verwenden;
  beide fließen in Pinos Bindings ein – mit weniger Aufwand als ein
  Prozessor, wenn das Feld konstant ist.
- **Um pro Request Kontext hinzuzufügen** (Trace-ID, User-ID), binden Sie einen **Child-Logger** –
  siehe [Child-Logger](./child-loggers.md). Dies ist der
  idiomatische Weg, bereichsspezifische Felder anzuhängen.
- **Um nach Log-Level zu filtern**, setzen Sie das Level (`forRoot({ level })` oder
  `setLevel`); Pino verwirft Einträge unterhalb des Schwellenwerts noch vor der Serialisierung –
  günstiger als ein verwerfender Prozessor für eine reine Level-Begrenzung.

## Formatierte Ausgabe {#pretty-output}

Menschenlesbare Entwicklungsausgaben sind Aufgabe von Pino, nicht eines Prozessors. Siehe
[Logging-Übersicht](./overview.md) für das Pretty-Print-Handling des Moduls
(über pino-pretty) und wie zwischen JSON und formatierter Ausgabe gewählt wird.

## Anti-Patterns {#anti-patterns}

- **Ein verwerfender Prozessor, wo eine Level-Begrenzung ausreicht.** Um ein
  ganzes Level zu unterdrücken, setzen Sie `level` – Pino verwirft Einträge unterhalb des Schwellenwerts vor
  der Serialisierung, was günstiger ist, als einen Prozessor auszuführen, der `null` zurückgibt.
- **Aufwendige Arbeit in `process()`.** Die Methode läuft bei jeder Log-Zeile (nach dem
  Level-Filter). Halten Sie sie schlank; lagern Sie teuren Versand in einen
  [Transport](./transports.md) aus, der außerhalb des Hot Paths läuft.
- **Schwärzung als einziger Datenschutz-Mechanismus.** Sie dient als Defense-in-Depth.
  Loggen Sie Geheimnisse gar nicht erst.
- **Ein Prozessor für ein konstantes Feld.** Ein statischer Wert gehört in
  `base` oder `setContext`; ein bereichsspezifischer Wert gehört in einen Child-Logger,
  nicht in eine globale Transformation.
