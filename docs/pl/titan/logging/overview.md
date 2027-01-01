---
sidebar_position: 1
id: "pl/titan/logging/overview"
slug: "/pl/docs/titan/logging/overview"
title: "Logowanie"
description: "Strukturalne logowanie oparte na Pino z podrzędnymi loggerami, transportami i procesorami."
locale: "pl"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# Logowanie {#logging}

`LoggerModule` to jedna z podstawowych usług ładowanych automatycznie w każdej
aplikacji Titan (obok `ConfigModule` i singletona `Netron` pod tokenem `NETRON_TOKEN`).
Wyłącz ją za pomocą `disableCoreModules: true`, jeśli musisz dostarczyć własną implementację.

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

## Interfejs `ILogger` {#the-ilogger-interface}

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

> **Sześć poziomów.** `ILogger` udostępnia pełny zestaw poziomów Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. Typ `LogLevel` to
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Sygnatury z obiektem na pierwszym miejscu.** Zgodnie z konwencją Pino v9 przekaż dane
> strukturalne **jako pierwsze**, a następnie komunikat: `logger.info({ userId }, 'login')`.
> Wywołanie z samym ciągiem znaków również działa: `logger.info('login')`.

## Minimalne użycie {#the-minimal-usage}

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

Wyjście (JSON, z formatowaniem pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Dlaczego logger strukturalny {#why-a-structured-logger}

Trzy powody:

1. **Możliwość przeszukiwania.** Linia logu to obiekt JSON z nazwanymi
   polami. Po wyrażeniu `level=error service=users method=findById userId=u_42`
   można wyszukiwać; w przypadku zwykłego tekstu nie jest to możliwe.
2. **Propagacja kontekstu.** Podrzędny logger dziedziczy kontekst swojego
   rodzica. Logger przypisany do zakresu żądania automatycznie oznacza każdy log
   identyfikatorem śladu (`traceId`), identyfikatorem użytkownika (`userId`) i identyfikatorem wywołania (`callId`).
3. **Wydajność.** Pino działa asynchronicznie i unika serializacji
   JSON na gorącej ścieżce wykonania.

## Ustawianie poziomu logowania {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Nadpisywanie poziomu dla konkretnego kontekstu odbywa się przez podrzędne loggery (`child` przyjmuje
obiekt opcji, który w pino zawiera m.in. `level`).

## Format wyjścia (JSON lub czytelny w trybie dev) {#output-format-json-or-pretty-in-dev}

Domyślnie logger zapisuje **strukturalny JSON**, jeden rekord na linię —
dokładnie to, czego oczekują narzędzia do zbierania logów (Loki, ELK, Datadog). Zachowaj ten format na produkcji.

Aby uzyskać czytelne dla człowieka wyjście lokalnie, ustaw `prettyPrint` (lub alias
`pretty`, albo klucz `logger.prettyPrint` w `ConfigService`). Logger użyje wtedy
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — zadeklarowanej
zależności — jako docelowego strumienia dla stdout, generując kolorowe,
czytelne linie. pino-pretty zapisuje bezpośrednio do deskryptora fd 1:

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

`LoggerService` wybiera czytelne formatowanie (`prettyDecision()`) **tylko wtedy, gdy stdout
jest terminalem TTY (`process.stdout.isTTY === true`)** oraz gdy ustawiono `prettyPrint === true`,
`pretty === true` lub `environment === 'development'` (przy czym żadna z flag nie jest ustawiona na
`false`). Gdy stdout **nie** jest TTY (potoki, demony, kontenery Docker
bez TTY), `LoggerService` zawsze odmawia czytelnego formatowania i zachowuje
strukturalny JSON (zapisując jednorazową informację, jeśli jawnie zażądano czytelnego
wyjścia). Czytelne znaczniki czasu używają UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Pozostaw czytelne formatowanie wyłączone na produkcji, aby narzędzia zbierające logi mogły parsować każdą linię.

Możesz też przekazać wyjście JSON przez potok do `pino-pretty` zewnętrznie
(`node dist/main.js | npx pino-pretty`), ponieważ JSON generowany przez logger
jest kompatybilny z `pino-pretty`.

## Dekoratory {#decorators}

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

`@Logger(name?)` rozwiązuje `LOGGER_SERVICE_TOKEN` **leniwie** poprzez referencję
zwrotną do kontenera przy pierwszym dostępie do właściwości i wiąże nazwę `name || this.constructor.name`.
Jeśli właściwość zostanie odczytana wewnątrz konstruktora *zanim* kontener podepnie się
do instancji, zwracany jest niebuforowany logger zerowy (kolejne odczyty po zakończeniu
konstrukcji rozwiązują i buforują właściwy logger podrzędny).

## Integracja ze śledzeniem (tracing) {#integration-with-tracing}

Jeśli aktywny jest kontekst śledzenia, każda linia logu w tym samym zakresie
asynchronicznym może zawierać `traceId` oraz `spanId`. Podłącz to za pomocą
`ILogProcessor`, który odczytuje `currentTrace()`:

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

Koreluj logi między usługami według `traceId` w swoim agregatorze logów.

## Funkcje pomocnicze {#helpers}

- `createNullLogger()` — zwraca `ILogger`, który odrzuca
  wszystkie komunikaty. Przydatne w testach.
- `isLogger(value)` — strażnik typu (type guard).

## Tokeny {#tokens}

| Token                          | Przeznaczenie                        |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Domyślny `ILogger`                   |
| `LOGGER_SERVICE_TOKEN`         | Wrapper `LoggerService`              |
| `LOGGER_OPTIONS_TOKEN`         | Rozwiązany pakiet opcji              |
| `LOGGER_TRANSPORTS_TOKEN`      | Zarejestrowane transporty            |
| `LOGGER_PROCESSORS_TOKEN`      | Zarejestrowane procesory             |

## Czytaj dalej {#read-on}

- [Transporty](./transports.md) — podłączane miejsca docelowe.
- [Procesory](./processors.md) — potok transformacji i filtrowania.
- [Podrzędne loggery](./child-loggers.md) — powiązany kontekst.
