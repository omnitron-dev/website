---
sidebar_position: 4
id: "de/titan/logging/child-loggers"
slug: "/de/docs/titan/logging/child-loggers"
title: "Child-Logger"
description: "Kontext an eine Logger-Instanz binden – Service, Request, Trace."
locale: "de"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Child-Logger {#child-loggers}

Ein Child-Logger ist ein Logger mit zusätzlich gebundenem Kontext. Jede über den Child-Logger geschriebene Logzeile enthält die gebundenen Felder automatisch.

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

Der Child-Logger behält die gebundenen Felder dauerhaft bei. Reichen Sie ihn an Hilfsfunktionen, an andere Services oder an Queue-Handler weiter – jede darüber geschriebene Logzeile besitzt denselben Kontext.

## Bindung pro Service {#per-service-binding-automatic}

Injizieren Sie `ILogger` über `LOGGER_TOKEN` (nicht `LoggerService`, die `ILoggerModule`-Factory mit `create`, `child`, `setLevel` und `logger`) und binden Sie einen Service-Child-Logger einmalig in Ihrem Konstruktor – es gibt keine automatische Bindung an den Klassennamen:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Bindung pro Aufruf über Invocation- und Trace-Kontext {#per-call-binding-via-context}

Lesen Sie innerhalb jedes Netron-`@Public()`-Handlers den aktiven Aufrufkontext über `getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) und den aktiven Span über `currentTrace()` (`@omnitron-dev/titan/tracing`) aus, um einen Child-Logger pro Request zu erstellen:

| Feld            | Quelle                                  |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## Über asynchrone Grenzen hinweg {#across-async-boundaries}

Child-Logger überqueren asynchrone Hintergrundgrenzen durch *Weitergabe der Referenz*. Wenn Sie außerhalb des Request-Lebenszyklus eine Hintergrundaufgabe starten, erfassen Sie den gebundenen Child-Logger und übergeben Sie ihn:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Bei synchron wirkenden Aufrufketten innerhalb eines Requests propagieren `currentTrace()` und `getCurrentInvocationContext()` automatisch über `AsyncLocalStorage`.

## Nicht mit dem ungebundenen Root-Logger protokollieren {#dont-pass-the-parent-logger}

Ein häufiger Fehler besteht darin, direkt über den Root-`ILogger` zu protokollieren, ohne Service- oder Request-Felder zu binden – die resultierenden Einträge enthalten weder `service`, `requestId` noch `userId`, was die Störungsanalyse verlangsamt. Binden Sie im Konstruktor einen Service-Child-Logger und leiten Sie am Einstiegspunkt über `getCurrentInvocationContext()` und `currentTrace()` einen Request-Child-Logger ab.

## Performance {#performance}

Das Erstellen eines Child-Loggers ist kostengünstig (es ist ein flacher Klon der gebundenen Felder des übergeordneten Loggers). Das Protokollieren über einen Child-Logger verursacht dieselben Kosten wie das Protokollieren über den übergeordneten Logger.

Ein gängiges Muster in engen Schleifen:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Der Child-Logger wird einmalig erstellt; jeder Log-Eintrag verursacht die normalen Kosten.

## Anti-Patterns {#anti-patterns}

- **Denselben statischen Child-Logger bei jedem Aufruf neu erstellen.** Binden Sie `this.log = logger.child({ service: 'X' })` einmalig im Konstruktor, statt ihn bei jedem Methodenaufruf neu zu erzeugen.
- **Gebundene Felder nach dem Binden verändern.** Die Felder von Child-Loggern sind bei der Erstellung eingefroren. Um den Kontext zu ändern, erstellen Sie einen neuen Child-Logger.
- **Über `console.log` protokollieren.** Umgeht das Framework – kein Kontext, kein Log-Level, kein Transport-Routing. Verwenden Sie immer den injizierten Logger.

→ Zurück zur [Logging-Übersicht](./overview.md).
