---
sidebar_position: 1
id: "it/titan/logging/overview"
slug: "/it/docs/titan/logging/overview"
title: "Sistema di logging"
description: "Logging strutturato basato su pino con child logger, transport e processor."
locale: "it"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# Sistema di logging {#logging}

`LoggerModule` è uno dei servizi core caricati automaticamente con ogni
applicazione Titan (insieme a `ConfigModule` e al singleton `Netron` `NETRON_TOKEN`).
Disabilitalo con `disableCoreModules: true` se hai bisogno di fornire un'implementazione personalizzata.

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

## L'interfaccia `ILogger` {#the-ilogger-interface}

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

> **Sei livelli.** `ILogger` espone l'intero set di Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` è
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Firme object-first.** Seguendo Pino v9, passa **prima** i dati
> strutturati e poi il messaggio: `logger.info({ userId }, 'login')`.
> Funziona anche una chiamata con sola stringa: `logger.info('login')`.

## L'utilizzo minimale {#the-minimal-usage}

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

Output (JSON, con formattazione pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Perché usare un logger strutturato {#why-a-structured-logger}

Tre motivi:

1. **Ricercabilità.** Una riga di log è un oggetto JSON con campi
   nominati. `level=error service=users method=findById userId=u_42`
   è interrogabile tramite query; una stringa di testo libero no.
2. **Propagazione del contesto.** Un child logger eredita il contesto
   del genitore. Un logger con scope di richiesta etichetta automaticamente
   ogni log con il trace ID, lo user ID e il call ID.
3. **Prestazioni.** Pino è asincrono ed evita la serializzazione JSON
   nel percorso critico.

## Impostazione del livello {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Sovrascritture del livello per singolo contesto tramite child logger (`child` accetta
un oggetto di opzioni che in pino include `level`).

## Formato di output (JSON o pretty in sviluppo) {#output-format-json-or-pretty-in-dev}

Per impostazione predefinita il logger scrive **JSON strutturato**, un record per riga —
esattamente ciò che si aspettano i log shipper (Loki, ELK, Datadog). Mantieni questa impostazione in produzione.

Per un output locale più leggibile, imposta `prettyPrint` (o l'alias `pretty`,
oppure la chiave `logger.prettyPrint` di ConfigService). Il logger utilizzerà quindi
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — una dipendenza
dichiarata — come destinazione su stdout, producendo righe colorate e
leggibili. pino-pretty scrive direttamente su fd 1:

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

`LoggerService` sceglie l'output pretty (`prettyDecision()`) **solo quando stdout
è un TTY (`process.stdout.isTTY === true`)** e `prettyPrint === true`,
`pretty === true` oppure `environment === 'development'` (con nessuno dei due flag impostato a
`false`). Quando stdout **non** è un TTY (pipe, daemon, container Docker
senza TTY), `LoggerService` rifiuta sempre l'output pretty e mantiene il
JSON strutturato (registrando un avviso una tantum se l'output pretty era stato richiesto
esplicitamente). I timestamp in modalità pretty usano UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Lascia disattivato l'output pretty in produzione affinché i log shipper possano analizzare ogni riga.

Se preferisci, puoi comunque reindirizzare l'output JSON attraverso `pino-pretty` esternamente
(`node dist/main.js | npx pino-pretty`), poiché il JSON prodotto dal logger
è compatibile con `pino-pretty`.

## Decoratori {#decorators}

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

`@Logger(name?)` risolve `LOGGER_SERVICE_TOKEN` **in modo lazy** tramite il riferimento inverso
al container al primo accesso alla proprietà e associa `name || this.constructor.name`.
Se la proprietà viene letta all'interno del costruttore *prima* che il container venga associato
all'istanza, restituisce un null logger non memorizzato nella cache (le letture successive alla costruzione
risolvono e memorizzano nella cache il vero child logger).

## Integrazione con il tracing {#integration-with-tracing}

Se è attivo un contesto di trace, ogni riga di log nello stesso scope
asincrono può includere `traceId` e `spanId`. Collega questa funzionalità tramite un
`ILogProcessor` che legge `currentTrace()`:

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

Correla i log tra i diversi servizi tramite `traceId` nel tuo aggregatore di log.

## Helper {#helpers}

- `createNullLogger()` — restituisce un `ILogger` che scarta
  tutto. Utile nei test.
- `isLogger(value)` — type guard.

## Token {#tokens}

| Token                          | Scopo                                |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | L'`ILogger` predefinito              |
| `LOGGER_SERVICE_TOKEN`         | Il wrapper `LoggerService`           |
| `LOGGER_OPTIONS_TOKEN`         | Il bundle di opzioni risolte         |
| `LOGGER_TRANSPORTS_TOKEN`      | I transport registrati               |
| `LOGGER_PROCESSORS_TOKEN`      | I processor registrati               |

## Approfondimenti {#read-on}

- [Transport](./transports.md) — destinazioni collegabili.
- [Processor](./processors.md) — pipeline di trasformazione / filtro.
- [Child Logger](./child-loggers.md) — contesto associato.
