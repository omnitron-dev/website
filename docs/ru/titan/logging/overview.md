---
sidebar_position: 1
id: "ru/titan/logging/overview"
slug: "/ru/docs/titan/logging/overview"
title: "Логирование"
description: "Структурированное логирование на основе pino с дочерними логгерами, транспортами и процессорами."
locale: "ru"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# Логирование {#logging}

`LoggerModule` — один из двух базовых модулей, автоматически загружаемых в каждом
приложении Titan (второй — `ConfigModule`). Отключите их с помощью
`disableCoreModules: true`, если вам нужно предоставить собственный модуль.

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

> **Шесть уровней.** `ILogger` предоставляет полный набор Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. Тип `LogLevel` — это
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Сигнатуры с объектом на первом месте.** Следуя Pino v9, передавайте структурированные
> данные **сначала**, а затем сообщение: `logger.info({ userId }, 'login')`.
> Вызов только со строкой также работает: `logger.info('login')`.

## Минимальный пример использования {#the-minimal-usage}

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

Вывод (JSON с форматированием pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Зачем нужен структурированный логгер {#why-a-structured-logger}

Три причины:

1. **Удобство поиска.** Строка лога представляет собой JSON-объект с именованными
   полями. Запись `level=error service=users method=findById userId=u_42`
   легко фильтровать запросами; произвольную текстовую строку — нет.
2. **Распространение контекста.** Дочерний логгер наследует контекст
   родителя. Логгер уровня запроса автоматически помечает каждую запись
   идентификатором трассировки, идентификатором пользователя и идентификатором вызова.
3. **Производительность.** Pino работает асинхронно и избегает JSON-сериализации
   на горячем пути.

## Настройка уровня логирования {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Переопределение уровня для конкретного контекста выполняется через дочерние логгеры (`child` принимает
объект параметров, включающий `level` в pino).

## Формат вывода (JSON или читаемый вывод в dev-режиме) {#output-format-json-or-pretty-in-dev}

По умолчанию логгер записывает **структурированный JSON**, по одной записи на строку —
именно этого ожидают системы сбора логов (Loki, ELK, Datadog). Оставьте такой формат в продакшене.

Для удобного локального чтения задайте `prettyPrint` (или псевдоним `pretty`,
либо ключ `logger.prettyPrint` в ConfigService). Тогда логгер
использует [`pino-pretty`](https://github.com/pinojs/pino-pretty) — объявленную
зависимость — в качестве потока вывода stdout, формируя цветные,
читаемые человеком строки. pino-pretty пишет напрямую в fd 1:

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

`LoggerService` выбирает читаемый вывод, когда `prettyPrint === true`, когда
псевдоним `pretty` имеет значение true, или когда окружение — `development` и
ни один из флагов не задан явно как `false`; в противном случае остаётся структурированный
JSON (ветка `prettyPrint` в `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`).
Отключайте его (оставляя JSON) в продакшене, чтобы системы сбора логов могли разбирать каждую строку.

При желании вы всё равно можете перенаправить JSON-вывод во внешний `pino-pretty`
(`node dist/main.js | npx pino-pretty`), так как JSON-формат логгера
совместим с `pino-pretty`.

## Декораторы {#decorators}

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

## Интеграция с трассировкой {#integration-with-tracing}

Если активен контекст трассировки, каждая строка лога в той же асинхронной
области видимости может содержать `traceId` и `spanId`. Подключите это через
`ILogProcessor`, который читает `currentTrace()`:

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

Связывайте логи между сервисами по `traceId` в вашем агрегаторе логов.

## Вспомогательные функции {#helpers}

- `createNullLogger()` — возвращает `ILogger`, который отбрасывает
  все сообщения. Полезно в тестах.
- `isLogger(value)` — защитник типа (type guard).

## Токены {#tokens}

| Токен                          | Назначение                           |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Экземпляр `ILogger` по умолчанию     |
| `LOGGER_SERVICE_TOKEN`         | Обёртка `LoggerService`              |
| `LOGGER_OPTIONS_TOKEN`         | Итоговый набор параметров            |
| `LOGGER_TRANSPORTS_TOKEN`      | Зарегистрированные транспорты        |
| `LOGGER_PROCESSORS_TOKEN`      | Зарегистрированные процессоры        |

## Читайте далее {#read-on}

- [Транспорты](./transports.md) — подключаемые назначения вывода.
- [Процессоры](./processors.md) — конвейер преобразования и фильтрации.
- [Дочерние логгеры](./child-loggers.md) — привязанный контекст.
