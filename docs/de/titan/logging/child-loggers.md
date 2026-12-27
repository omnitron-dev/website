---
sidebar_position: 4
id: "de/titan/logging/child-loggers"
slug: "/de/docs/titan/logging/child-loggers"
title: "Child-Logger"
description: "Kontext an eine Logger-Instanz binden — Service, Request, Trace."
locale: "de"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Child-Logger {#child-loggers}

Ein Child-Logger ist ein Logger, an den zusätzlicher Kontext gebunden ist. Jede Log-Zeile, die über den Child-Logger geschrieben wird, enthält automatisch die gebundenen Felder.

Dies ist der richtige Weg, um Felder pro Aufruf oder pro Request hinzuzufügen, ohne sie an jeder Aufrufstelle wiederholen zu müssen.

## Einen Child-Logger erstellen {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Der Child-Logger behält die gebundenen Felder dauerhaft. Geben Sie ihn an Hilfsfunktionen, in andere Services oder in Queue-Handler weiter — jede darüber geschriebene Log-Zeile besitzt denselben Kontext.

## Bindung pro Service (automatisch) {#per-service-binding-automatic}

Jeder `LoggerService`, der in eine `@Service`-Klasse injiziert wird, ist automatisch ein Child-Logger, der an `service: <ClassName>` gebunden ist:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Sie müssen dies nicht selbst konfigurieren; das Framework verdrahtet dies automatisch.

## Bindung pro Aufruf über den Kontext {#per-call-binding-via-context}

Für Netron-Aufrufe steht ein Request-bezogener Logger im `NetronContext` zur Verfügung. Er ist bereits gebunden an:

| Feld            | Herkunft                                 |
| --------------- | ---------------------------------------- |
| `service`       | Der Service-Bezeichner                   |
| `method`        | Die aufgerufene Methode                  |
| `traceId`       | Der Trace-Kontext                        |
| `spanId`        | Der Trace-Kontext                        |
| `requestId`     | Pro Aufruf generiert                     |
| `userId`        | Der Auth-Kontext (falls authentifiziert) |

Verwenden Sie ihn über `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Jede Log-Zeile aus dieser Methode enthält den Request-Kontext — ohne manuelle Weitergabe.

## Über asynchrone Grenzen hinweg {#across-async-boundaries}

Child-Logger überqueren asynchrone Grenzen durch *Weitergabe der Referenz*. Sie werden nicht automatisch über `AsyncLocalStorage` propagiert (im Gegensatz zum Trace-Kontext). Wenn Sie eine Hintergrundaufgabe starten, übergeben Sie den Logger:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Für die Propagierung durch tiefe Aufrufketten, bei denen eine direkte Übergabe umständlich ist, nutzen Sie die Trace-Integration — Log-Zeilen enthalten dann automatisch `traceId` und `spanId` aus dem aktiven Trace-Kontext.

## Geben Sie nicht den Parent-Logger weiter {#dont-pass-the-parent-logger}

Ein häufiger Fehler:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Injizieren Sie stattdessen `@Context()` und verwenden Sie `ctx.logger`. Der übergeordnete `this.logger` verfügt über keinen Kontext pro Aufruf.

## Performance {#performance}

Das Erstellen eines Child-Loggers ist ressourcenschonend (es handelt sich um eine flache Kopie der gebundenen Felder des Parents). Das Logging über einen Child-Logger verursacht denselben Aufwand wie das Logging über den Parent.

Ein gängiges Muster in engen Schleifen:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Der Child-Logger wird einmalig erstellt; jeder Log-Aufruf verursacht den normalen Aufwand.

## Anti-Patterns {#anti-patterns}

- **Denselben Child-Logger bei jedem Aufruf neu erstellen.** Wenn Sie überall `this.logger.child({ service: 'X' })` schreiben, ist das genau das, was Ihnen `@Context()` bereits liefert.
- **Gebundene Felder nach der Bindung verändern.** Die Felder von Child-Loggern sind bei der Erstellung unveränderlich eingefroren. Um den Kontext zu ändern, erstellen Sie einen neuen Child-Logger.
- **Logging über `console.log`.** Umgeht das Framework — kein Kontext, kein Log-Level, kein Transport-Routing. Verwenden Sie immer den injizierten Logger.

→ Zurück zur [Logging-Übersicht](./overview.md).
