---
sidebar_position: 1
id: "pl/titan/logging/overview"
slug: "/pl/docs/titan/logging/overview"
title: "Logowanie"
description: "Strukturalne logowanie oparte na Pino z loggerami potomnymi, transportami i procesorami."
locale: "pl"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# Logowanie {#logging}

`LoggerModule` to jeden z dwóch modułów bazowych ładowanych automatycznie w każdej
aplikacji Titan (drugim jest `ConfigModule`). Możesz go wyłączyć za pomocą
`disableCoreModules: true`, jeśli chcesz dostarczyć własny moduł.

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

> **Sygnatury z obiektem na początku.** Zgodnie z konwencją Pino v9 najpierw przekazuj dane
> strukturalne, a potem komunikat: `logger.info({ userId }, 'login')`.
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

Wyjście (JSON z formatowaniem Pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Dlaczego logger strukturalny {#why-a-structured-logger}

Trzy powody:

1. **Możliwość przeszukiwania.** Linia logu jest obiektem JSON z nazwanymi
   polami. Wyrażenie `level=error service=users method=findById userId=u_42`
   można łatwo odpytać; zwykłego tekstu nie.
2. **Propagacja kontekstu.** Logger potomny dziedziczy kontekst po swoim
   rodzicu. Logger o zasięgu żądania automatycznie oznacza każdy log
   identyfikatorem śladu, identyfikatorem użytkownika oraz identyfikatorem wywołania.
3. **Wydajność.** Pino działa asynchronicznie i unika serializacji JSON
   na krytycznej ścieżce wykonania.

## Ustawianie poziomu logowania {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Nadpisywanie poziomu dla konkretnego kontekstu odbywa się przez loggery potomne (`child` przyjmuje
obiekt opcji, który w Pino obejmuje także `level`).

## Format wyjścia (JSON lub czytelny w trybie deweloperskim) {#output-format-json-or-pretty-in-dev}

Domyślnie logger zapisuje **strukturalny JSON**, jeden rekord na linię —
czyli dokładnie to, czego oczekują agenty zbierające logi (Loki, ELK, Datadog). Zachowaj ten tryb na produkcji.

Aby uzyskać czytelny dla człowieka format lokalnie, ustaw `prettyPrint` (lub alias `pretty`,
albo klucz `logger.prettyPrint` w `ConfigService`). Logger użyje wtedy
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — zadeklarowanej
zależności — jako wyjścia na stdout, generując kolorowe,
czytelne linie. pino-pretty zapisuje bezpośrednio na deskryptor fd 1:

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

`LoggerService` wybiera czytelne formatowanie, gdy `prettyPrint === true`, gdy
alias `pretty` ma wartość `true` lub gdy środowisko to `development` i
żadna z flag nie jest jawnie ustawiona na `false`; w przeciwnym razie pozostaje przy strukturalnym
JSON-ie (gałąź `prettyPrint` w `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`).
Na produkcji pozostaw tę opcję wyłączoną (JSON), aby agenty zbierające logi mogły parsować każdą linię.

Nadal możesz przekierować wyjście JSON przez `pino-pretty` zewnętrznie, jeśli
wolisz (`node dist/main.js | npx pino-pretty`), ponieważ JSON generowany przez logger
jest zgodny z `pino-pretty`.

## Dekoratory {#decorators}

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

## Integracja ze śledzeniem {#integration-with-tracing}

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

Koreluj logi między usługami po `traceId` w swoim agregatorze logów.

## Funkcje pomocnicze {#helpers}

- `createNullLogger()` — zwraca instancję `ILogger`, która odrzuca
  wszystkie logi. Przydatne w testach.
- `isLogger(value)` — strażnik typu.

## Tokeny {#tokens}

| Token                          | Przeznaczenie                         |
| ------------------------------ | ------------------------------------- |
| `LOGGER_TOKEN`                 | Domyślna instancja `ILogger`          |
| `LOGGER_SERVICE_TOKEN`         | Wrapper `LoggerService`               |
| `LOGGER_OPTIONS_TOKEN`         | Rozwiązany zestaw opcji               |
| `LOGGER_TRANSPORTS_TOKEN`      | Zarejestrowane transporty             |
| `LOGGER_PROCESSORS_TOKEN`      | Zarejestrowane procesory              |

## Czytaj dalej {#read-on}

- [Transporty](./transports.md) — podłączane miejsca docelowe.
- [Procesory](./processors.md) — potok transformacji i filtrowania.
- [Loggery potomne](./child-loggers.md) — powiązany kontekst.
