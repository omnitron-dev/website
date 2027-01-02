---
sidebar_position: 1
id: "pl/titan/logging/overview"
slug: "/pl/docs/titan/logging/overview"
title: "Logowanie"
description: "Strukturalne logowanie oparte na pino z loggerami podrzędnymi, transportami i procesorami."
locale: "pl"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# Logowanie {#logging}

`LoggerModule` jest jedną z podstawowych usług ładowanych automatycznie wraz z każdą
aplikacją Titan (obok `ConfigModule` oraz singletona `Netron` pod tokenem `NETRON_TOKEN`).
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

> **Sześć poziomów.** `ILogger` udostępnia pełny zestaw Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` to
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Sygnatury z obiektem jako pierwszym argumentem.** Zgodnie z Pino v9, przekaż
> dane strukturalne **jako pierwsze**, a następnie komunikat: `logger.info({ userId }, 'login')`.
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

Wyjście (JSON z formatowaniem pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Dlaczego logger strukturalny {#why-a-structured-logger}

Trzy powody:

1. **Możliwość wyszukiwania.** Wiersz logu to obiekt JSON z nazwanymi
   polami. `level=error service=users method=findById userId=u_42`
   można łatwo przeszukiwać za pomocą zapytań; zwykły tekst nie daje takiej możliwości.
2. **Propagacja kontekstu.** Logger podrzędny dziedziczy kontekst swojego
   rodzica. Logger o zasięgu żądania automatycznie oznacza każdy log
   identyfikatorem śledzenia (trace ID), identyfikatorem użytkownika (user ID) i identyfikatorem wywołania (call ID).
3. **Wydajność.** Pino działa asynchronicznie i unika serializacji
   JSON na ścieżce krytycznej.

## Ustawianie poziomu {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Nadpisywanie poziomu dla konkretnego kontekstu za pomocą loggerów podrzędnych — `ILogger.child(bindings)`
przyjmuje pojedynczy obiekt powiązań, a następnie wywołuje się `child.setLevel('debug')` na
zwróconym loggerze podrzędnym.

## Format wyjścia (JSON lub format pretty w dev) {#output-format-json-or-pretty-in-dev}

Domyślnie logger zapisuje **strukturalny JSON**, jeden rekord w wierszu —
czyli dokładnie to, czego oczekują systemy zbierania logów (Loki, ELK, Datadog). Zachowaj to ustawienie na produkcji.

Aby uzyskać czytelne wyjście lokalne, ustaw `prettyPrint: true` w
`LoggerModule.forRoot(...)` (lub klucze `logger.prettyPrint` / `logger.pretty`
w `ConfigService`). Logger używa wtedy
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — zadeklarowanej
zależności — jako docelowego strumienia stdout, generując kolorowe,
czytelne dla człowieka wiersze. pino-pretty zapisuje bezpośrednio do fd 1:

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

`LoggerService` wybiera czytelne wyjście (`prettyDecision()`) **tylko wtedy, gdy stdout
jest terminalem TTY (`process.stdout.isTTY === true`)** oraz spełniony jest jeden z warunków: `prettyPrint === true`,
`pretty === true` lub `environment === 'development'` (przy czym żadna z flag nie jest ustawiona na
`false`). Gdy stdout **nie** jest TTY (potoki, demony, kontenery Docker
bez TTY), `LoggerService` zawsze odmawia użycia formatowania pretty i pozostaje przy
strukturalnym JSON-ie (zapisując jednorazowe powiadomienie, jeśli formatowanie pretty zostało jawnie
zażądane). Znaczniki czasu w trybie pretty używają strefy UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Pozostaw formatowanie pretty wyłączone na produkcji, aby narzędzia zbierające logi mogły parsować każdy wiersz.

Nadal możesz przekierować wyjście JSON przez `pino-pretty` zewnętrznie, jeśli
wolisz (`node dist/main.js | npx pino-pretty`), ponieważ JSON generowany przez logger
jest zgodny z `pino-pretty`.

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

`@Logger(name?)` rozwiązuje `LOGGER_SERVICE_TOKEN` **leniwie** poprzez referencję zwrotną
kontenera przy pierwszym odczycie właściwości i wiąże `name || this.constructor.name`.
Jeśli właściwość zostanie odczytana wewnątrz konstruktora *zanim* kontener podepnie się
do instancji, zwraca niebuforowany logger zerowy (kolejne odczyty po zakończeniu
konstrukcji rozwiązują i buforują właściwy logger podrzędny).

## Integracja ze śledzeniem {#integration-with-tracing}

Jeśli kontekst śledzenia jest aktywny, każdy wiersz logu w tym samym zasięgu
asynchronicznym może zawierać `traceId` i `spanId`. Skonfiguruj to za pomocą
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
  wszystko. Przydatne w testach.
- `isLogger(value)` — strażnik typu.

## Tokeny {#tokens}

| Token                          | Przeznaczenie                        |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Domyślny `ILogger`                   |
| `LOGGER_SERVICE_TOKEN`         | Wrapper `LoggerService`              |
| `LOGGER_OPTIONS_TOKEN`         | Rozwiązany pakiet opcji              |
| `LOGGER_TRANSPORTS_TOKEN`      | Zarejestrowane transporty            |
| `LOGGER_PROCESSORS_TOKEN`      | Zarejestrowane procesory             |

## Czytaj dalej {#read-on}

- [Transporty](./transports.md) — wymienne miejsca docelowe.
- [Procesory](./processors.md) — potok transformacji i filtrowania.
- [Loggery podrzędne](./child-loggers.md) — powiązany kontekst.
