---
sidebar_position: 1
id: "de/titan/logging/overview"
slug: "/de/docs/titan/logging/overview"
title: "Protokollierung"
description: "Strukturiertes Pino-basiertes Logging mit Child-Loggern, Transports und Prozessoren."
locale: "de"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# Protokollierung {#logging}

`LoggerModule` ist eines der beiden Kernmodule, die automatisch mit jeder
Titan-App geladen werden (das andere ist `ConfigModule`). Deaktivieren Sie es mit
`disableCoreModules: true`, falls Sie eine eigene Implementierung bereitstellen müssen.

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

## Das `ILogger`-Interface {#the-ilogger-interface}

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

> **Sechs Level.** `ILogger` stellt den vollständigen Pino-Umfang bereit —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` ist
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Objekt-zuerst-Signaturen.** Gemäß Pino v9 übergeben Sie die strukturierten
> Daten **zuerst**, danach die Nachricht: `logger.info({ userId }, 'login')`.
> Ein Aufruf mit einem einfachen String funktioniert ebenfalls: `logger.info('login')`.

## Minimale Verwendung {#the-minimal-usage}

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
   lässt sich gezielt abfragen; ein Freitext-String hingegen nicht.
2. **Kontextweitergabe.** Ein Child-Logger erbt den Kontext seines
   Parent-Loggers. Ein Request-bezogener Logger versieht jeden Logeintrag
   automatisch mit der Trace-ID, der User-ID und der Call-ID.
3. **Performance.** Pino arbeitet asynchron und vermeidet JSON-Serialisierung
   im Hot Path.

## Das Log-Level festlegen {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Kontextspezifische Level-Überschreibungen sind über Child-Logger möglich (`child` akzeptiert
ein Options-Objekt, das in Pino auch `level` umfasst).

## Ausgabeformat (JSON oder formatiert in der Entwicklung) {#output-format-json-or-pretty-in-dev}

Standardmäßig schreibt der Logger **strukturiertes JSON**, einen Datensatz pro Zeile —
genau das, was Log-Shipper (Loki, ELK, Datadog) erwarten. Behalten Sie dies in der Produktion bei.

Für eine menschenlesbare lokale Ausgabe setzen Sie `prettyPrint` (oder den Alias
`pretty` beziehungsweise den ConfigService-Schlüssel `logger.prettyPrint`). Der Logger nutzt dann
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — eine deklarierte
Abhängigkeit — als stdout-Ziel und erzeugt farbig hervorgehobene,
gut lesbare Zeilen. pino-pretty schreibt direkt nach fd 1:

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

`LoggerService` wählt die formatierte Ausgabe, wenn `prettyPrint === true` ist, wenn
der Alias `pretty` auf true gesetzt ist oder wenn die Umgebung `development` ist und
keines der beiden Flags explizit `false` ist; andernfalls bleibt es bei strukturiertem
JSON (der `prettyPrint`-Zweig von `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`).
Lassen Sie diese Option in der Produktion deaktiviert (JSON), damit Log-Shipper jede Zeile parsen können.

Sie können die JSON-Ausgabe bei Bedarf weiterhin extern durch `pino-pretty` leiten
(`node dist/main.js | npx pino-pretty`), da das JSON des Loggers
mit `pino-pretty` kompatibel ist.

## Dekoratoren {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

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

Korrelieren Sie Logs über Services hinweg anhand der `traceId` in Ihrem Log-Aggregator.

## Hilfsfunktionen {#helpers}

- `createNullLogger()` — gibt einen `ILogger` zurück, der alles
  verwirft. Nützlich in Tests.
- `isLogger(value)` — Type-Guard.

## Tokens {#tokens}

| Token                          | Zweck                                |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Der Standard-`ILogger`               |
| `LOGGER_SERVICE_TOKEN`         | Der `LoggerService`-Wrapper          |
| `LOGGER_OPTIONS_TOKEN`         | Aufgelöstes Options-Bundle           |
| `LOGGER_TRANSPORTS_TOKEN`      | Registrierte Transports              |
| `LOGGER_PROCESSORS_TOKEN`      | Registrierte Prozessoren             |

## Weiterlesen {#read-on}

- [Transports](./transports.md) — austauschbare Zielausgaben.
- [Prozessoren](./processors.md) — Transformations- und Filter-Pipeline.
- [Child-Logger](./child-loggers.md) — gebundener Kontext.
