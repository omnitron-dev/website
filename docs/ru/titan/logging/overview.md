---
sidebar_position: 1
id: "ru/titan/logging/overview"
slug: "/ru/docs/titan/logging/overview"
title: "Логирование"
description: "Структурированное логирование на базе Pino с дочерними логгерами, транспортами и процессорами."
locale: "ru"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# Логирование {#logging}

`LoggerModule` — один из базовых сервисов, автоматически загружаемых в каждом
приложении Titan (наряду с `ConfigModule` и синглтоном `Netron` с токеном `NETRON_TOKEN`).
Если вам нужно предоставить собственный логгер, отключите его с помощью `disableCoreModules: true`.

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

## Интерфейс `ILogger` {#the-ilogger-interface}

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

> **Шесть уровней.** `ILogger` предоставляет полный набор уровней Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. Тип `LogLevel` —
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Сигнатуры с объектом на первом месте.** Следуя Pino v9, передавайте структурированные
> данные **сначала**, а затем сообщение: `logger.info({ userId }, 'login')`.
> Вызов только со строкой тоже работает: `logger.info('login')`.

## Минимальное использование {#the-minimal-usage}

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

Вывод (JSON, с форматированием pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Зачем нужен структурированный логгер {#why-a-structured-logger}

Три причины:

1. **Удобство поиска.** Строка лога — это JSON-объект с именованными
   полями. По записи `level=error service=users method=findById userId=u_42`
   можно выполнять запросы; по произвольной текстовой строке — нет.
2. **Распространение контекста.** Дочерний логгер наследует контекст своего
   родителя. Логгер с областью видимости запроса автоматически помечает каждый лог
   идентификатором трассировки, идентификатором пользователя и идентификатором вызова.
3. **Производительность.** Pino работает асинхронно и избегает сериализации
   JSON на горячем пути.

## Настройка уровня {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Переопределение уровня для конкретного контекста выполняется через дочерние логгеры (`child` принимает
объект параметров, который в pino включает `level`).

## Формат вывода (JSON или форматированный вывод при разработке) {#output-format-json-or-pretty-in-dev}

По умолчанию логгер записывает **структурированный JSON**, по одной записи на строку —
именно то, что ожидают сборщики логов (Loki, ELK, Datadog). Сохраняйте такой режим в продакшене.

Для удобного чтения при локальной работе задайте `prettyPrint` (или псевдоним `pretty`,
либо ключ ConfigService `logger.prettyPrint`). В этом случае логгер
использует [`pino-pretty`](https://github.com/pinojs/pino-pretty) — объявленную
зависимость — в качестве потока назначения stdout, формируя цветные,
удобочитаемые строки. pino-pretty пишет напрямую в fd 1:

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

`LoggerService` выбирает форматированный вывод (`prettyDecision()`) **только когда stdout
является TTY (`process.stdout.isTTY === true`)** и выполняется `prettyPrint === true`,
`pretty === true` или `environment === 'development'` (причём ни один из флагов не установлен
в `false`). Когда stdout **не** является TTY (конвейеры, демоны, Docker-контейнеры
без TTY), `LoggerService` всегда отказывается от форматированного вывода и сохраняет
структурированный JSON (записывая однократное уведомление, если форматированный вывод был
запрошен явно). Временные метки при форматированном выводе используют UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Оставляйте форматированный вывод отключённым в продакшене, чтобы сборщики логов могли разбирать каждую строку.

При желании вы всё равно можете пропускать JSON-вывод через `pino-pretty` извне
(`node dist/main.js | npx pino-pretty`), поскольку JSON этого логгера
совместим с `pino-pretty`.

## Декораторы {#decorators}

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

`@Logger(name?)` разрешает `LOGGER_SERVICE_TOKEN` **лениво** через обратную ссылку
на контейнер при первом обращении к свойству и привязывает `name || this.constructor.name`.
Если свойство считывается внутри конструктора *до* того, как контейнер прикрепится
к экземпляру, возвращается некэшируемый null-логгер (последующие чтения после
создания экземпляра разрешают и кэшируют настоящий дочерний логгер).

## Интеграция с трассировкой {#integration-with-tracing}

Если контекст трассировки активен, каждая строка лога в той же асинхронной
области видимости может содержать `traceId` и `spanId`. Подключите это через
`ILogProcessor`, который считывает `currentTrace()`:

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

Сопоставляйте логи между сервисами по `traceId` в вашем агрегаторе логов.

## Вспомогательные функции {#helpers}

- `createNullLogger()` — возвращает `ILogger`, который отбрасывает
  все сообщения. Полезно в тестах.
- `isLogger(value)` — защитник типа.

## Токены {#tokens}

| Токен                          | Назначение                           |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | `ILogger` по умолчанию               |
| `LOGGER_SERVICE_TOKEN`         | Обёртка `LoggerService`              |
| `LOGGER_OPTIONS_TOKEN`         | Разрешённый набор параметров         |
| `LOGGER_TRANSPORTS_TOKEN`      | Зарегистрированные транспорты        |
| `LOGGER_PROCESSORS_TOKEN`      | Зарегистрированные процессоры        |

## Читайте далее {#read-on}

- [Транспорты](./transports.md) — подключаемые приёмники логов.
- [Процессоры](./processors.md) — конвейер преобразования и фильтрации.
- [Дочерние логгеры](./child-loggers.md) — привязанный контекст.
