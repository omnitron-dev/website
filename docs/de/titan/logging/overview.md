---
sidebar_position: 1
id: "de/titan/logging/overview"
slug: "/de/docs/titan/logging/overview"
title: "Protokollierung"
description: "Strukturierte Pino-basierte Protokollierung mit Child-Loggern, Transports und Prozessoren."
locale: "de"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# Protokollierung {#logging}

`LoggerModule` ist einer der Core-Services, die automatisch mit jeder
Titan-Anwendung geladen werden (neben `ConfigModule` und dem `NETRON_TOKEN`-`Netron`-Singleton).
Deaktivieren Sie dies mit `disableCoreModules: true`, falls Sie eine eigene Implementierung bereitstellen müssen.

```typescript
import {
  LoggerModule,
  LoggerService,
  ConsoleTransport,
  RedactionProcessor,
  Logger,
  Log,
  Monitor,
  LOGGER_TOKEN,
  LOGGER_SERVICE_TOKEN,
  type ILogger,
  type ILoggerOptions,
  type ILoggerModuleOptions,
  type ITransport,
  type ILogProcessor,
} from '@omnitron-dev/titan/module/logger';
```

## Das Interface `ILogger` {#the-ilogger-interface}

```typescript
interface ILogger {
  // Six levels (Pino-compatible). Each is overloaded: object-first
  // (Pino v9 style) or message-first.
  trace(obj: object, msg?: string, ...args: any[]): void;
  trace(msg: string, ...args: any[]): void;
  debug(obj: object, msg?: string, ...args: any[]): void;
  debug(msg: string, ...args: any[]): void;
  info(obj: object, msg?: string, ...args: any[]): void;
  info(msg: string, ...args: any[]): void;
  warn(obj: object, msg?: string, ...args: any[]): void;
  warn(msg: string, ...args: any[]): void;
  error(obj: object, msg?: string, ...args: any[]): void;
  error(msg: string, ...args: any[]): void;
  fatal(obj: object, msg?: string, ...args: any[]): void;
  fatal(msg: string, ...args: any[]): void;

  // Child logger with bound context
  child(bindings: object): ILogger;

  // Timing + level control
  time(label?: string): () => void;       // returns a stop() that logs elapsed ms
  isLevelEnabled(level: LogLevel): boolean;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
}
```

> **Sechs Level.** `ILogger` stellt den vollständigen Pino-Satz bereit —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` ist
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Objekt-zuerst-Signaturen.** Gemäß Pino v9 übergeben Sie die strukturierten
> Daten **zuerst** und danach die Nachricht: `logger.info({ userId }, 'login')`.
> Ein Aufruf nur mit einem String funktioniert ebenfalls: `logger.info('login')`.

## Die minimale Verwendung {#the-minimal-usage}

```typescript
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  // LOGGER_TOKEN yields an ILogger — the thing with the level methods.
  // `LoggerService` is the module facade and has no `.info()`; from it you
  // reach a logger through `.logger` or `.child({ … })`.
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');   // object first, message second
    return this.repo.findById(id);
  }
}
```

Ausgabe (JSON, mit Pino-Formatierung):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Warum ein strukturierter Logger {#why-a-structured-logger}

Drei Gründe:

1. **Durchsuchbarkeit.** Eine Logzeile ist ein JSON-Objekt mit benannten
   Feldern. `level=error service=users method=findById userId=u_42`
   lässt sich abfragen; ein Freitext-String hingegen nicht.
2. **Kontextweitergabe.** Ein Child-Logger erbt den Kontext seines
   Parents. Ein Request-bezogener Logger versieht jedes Log automatisch
   mit der Trace-ID, der User-ID und der Call-ID.
3. **Performance.** Pino arbeitet asynchron und vermeidet
   JSON-Serialisierung im Hot Path.

## Das Level festlegen {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Kontextbezogene Level-Überschreibungen über Child-Logger — `ILogger.child(bindings)`
nimmt ein einzelnes Bindings-Objekt entgegen; rufen Sie anschließend `child.setLevel('debug')` auf dem
zurückgegebenen Child-Logger auf.

## Ausgabeformat (JSON oder Pretty im Dev-Modus) {#output-format-json-or-pretty-in-dev}

Standardmäßig schreibt der Logger **strukturiertes JSON**, einen Datensatz pro Zeile —
genau das, was Log-Shipper (Loki, ELK, Datadog) erwarten. Behalten Sie dies in der Produktion bei.

Für eine menschenfreundliche lokale Ausgabe setzen Sie `prettyPrint: true` in
`LoggerModule.forRoot(...)` (oder die `ConfigService`-Keys `logger.prettyPrint` / `logger.pretty`).
Der Logger verwendet dann
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — eine deklarierte
Abhängigkeit — als sein stdout-Ziel und erzeugt farblich hervorgehobene,
gut lesbare Zeilen. pino-pretty schreibt direkt auf fd 1:

```typescript
LoggerModule.forRoot({
  prettyPrint: true,   // colorised human-readable output for dev
})
```

```yaml
# or via ConfigService
logger:
  prettyPrint: true
```

`LoggerService` wählt die Pretty-Ausgabe (`prettyDecision()`) **nur dann, wenn stdout
ein TTY ist (`process.stdout.isTTY === true`)** und entweder `prettyPrint === true`,
`pretty === true` oder `environment === 'development'` gilt (ohne dass eines der Flags auf
`false` gesetzt ist). Wenn stdout **kein** TTY ist (Pipes, Daemons, Docker-Container
ohne TTY), lehnt `LoggerService` die Pretty-Ausgabe immer ab und behält
strukturiertes JSON bei (wobei ein einmaliger Hinweis protokolliert wird, falls die Pretty-Ausgabe ausdrücklich
angefordert wurde). Pretty-Zeitstempel verwenden UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Lassen Sie die Pretty-Ausgabe in der Produktion deaktiviert, damit Log-Shipper jede Zeile parsen können.

Sie können die JSON-Ausgabe bei Bedarf weiterhin extern durch `pino-pretty` leiten
(`node dist/main.js | npx pino-pretty`), da das JSON des Loggers
mit `pino-pretty` kompatibel ist.

## Decorators {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // lazy property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

`@Logger(name?)` löst `LOGGER_SERVICE_TOKEN` beim ersten Property-Zugriff **lazy**
über die Container-Rückreferenz auf und bindet `name || this.constructor.name`.
Wird die Property im Konstruktor gelesen, *bevor* der Container an die Instanz
angehängt wird, gibt sie einen nicht gecachten Null-Logger zurück (nachfolgende Zugriffe nach der Konstruktion
lösen den echten Child-Logger auf und cachen ihn).

## Integration mit Tracing {#integration-with-tracing}

Wenn ein Trace-Kontext aktiv ist, kann jede Logzeile im selben asynchronen
Scope `traceId` und `spanId` mitführen. Binden Sie dies über einen
`ILogProcessor` ein, der `currentTrace()` ausliest:

```typescript
import { currentTrace } from '@omnitron-dev/titan/tracing';
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

const TraceContextProcessor: ILogProcessor = {
  process(record) {
    const trace = currentTrace();
    if (trace) {
      record.traceId = trace.traceId;
      record.spanId  = trace.spanId;
    }
    return record;
  },
};

LoggerModule.forRoot({ processors: [TraceContextProcessor] });
```

Korrelieren Sie Logs über Services hinweg anhand von `traceId` in Ihrem Log-Aggregator.

## Hilfsfunktionen {#helpers}

- `createNullLogger()` — gibt einen `ILogger` zurück, der alles
  verwirft. Nützlich in Tests.
- `isLogger(value)` — Type Guard.

## Tokens {#tokens}

| Token                          | Zweck                                |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Der Standard-`ILogger`               |
| `LOGGER_SERVICE_TOKEN`         | Der `LoggerService`-Wrapper          |
| `LOGGER_OPTIONS_TOKEN`         | Aufgelöstes Options-Bundle           |
| `LOGGER_TRANSPORTS_TOKEN`      | Registrierte Transports              |
| `LOGGER_PROCESSORS_TOKEN`      | Registrierte Prozessoren             |

## Weiterlesen {#read-on}

- [Transports](./transports.md) — austauschbare Ziele.
- [Prozessoren](./processors.md) — Transformations- / Filter-Pipeline.
- [Child-Logger](./child-loggers.md) — gebundener Kontext.
