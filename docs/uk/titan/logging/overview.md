---
sidebar_position: 1
id: "uk/titan/logging/overview"
slug: "/uk/docs/titan/logging/overview"
title: "Логування"
description: "Структуроване логування на основі pino з дочірніми логерами, транспортами та процесорами."
locale: "uk"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# Логування {#logging}

`LoggerModule` — один із двох базових модулів, які автоматично завантажуються в кожному застосунку Titan (інший — `ConfigModule`). Вимкніть його за допомогою `disableCoreModules: true`, якщо вам потрібно надати власну реалізацію.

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

## Інтерфейс `ILogger` {#the-ilogger-interface}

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

> **Шість рівнів.** `ILogger` надає повний набір Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` має значення
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Сигнатури з об’єктом на першому місці.** Дотримуючись Pino v9, передавайте
> структуровані дані **першими**, а потім повідомлення: `logger.info({ userId }, 'login')`.
> Виклик лише з рядком також працює: `logger.info('login')`.

## Мінімальне використання {#the-minimal-usage}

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

Вивід (JSON із форматуванням pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Навіщо потрібен структурований логер {#why-a-structured-logger}

Три причини:

1. **Зручність пошуку.** Рядок логу — це JSON-об’єкт з іменованими
   полями. За `level=error service=users method=findById userId=u_42`
   можна виконувати запити; за довільним текстовим рядком — ні.
2. **Поширення контексту.** Дочірній логер успадковує контекст
   батьківського. Логер із областю дії запиту автоматично позначає
   кожен запис ідентифікатором трасування (trace ID), ідентифікатором користувача (user ID) та ідентифікатором виклику (call ID).
3. **Продуктивність.** Pino працює асинхронно й уникає серіалізації
   JSON у критичному шляху виконання.

## Налаштування рівня логування {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Перевизначення рівня для окремого контексту здійснюється через дочірні логери (`child` приймає об’єкт параметрів, який у pino містить `level`).

## Формат виводу (JSON або читабельний у dev-режимі) {#output-format-json-or-pretty-in-dev}

Типово логер записує **структурований JSON**, по одному запису на рядок —
саме те, чого очікують системи збору логів (Loki, ELK, Datadog). Залишайте цей формат у продакшені.

Для зручного для людини локального виводу встановіть `prettyPrint` (або псевдонім `pretty`,
або ключ ConfigService `logger.prettyPrint`). Тоді логер використовуватиме
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — оголошену
залежність — як призначення для stdout, формуючи кольорові,
зрозумілі людині рядки. pino-pretty пише безпосередньо у fd 1:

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

`LoggerService` обирає форматований вивід, коли `prettyPrint === true`, коли
псевдонім `pretty` має значення true, або коли середовище — `development` і
жоден із прапорців не встановлений явно в `false`; інакше він залишається на структурованому
JSON (гілка `prettyPrint` у `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`).
Вимикайте його (залишайте JSON) у продакшені, щоб системи збору логів могли розбирати кожен рядок.

Ви також можете передавати JSON-вивід у `pino-pretty` через конвеєр зовні, якщо
бажаєте (`node dist/main.js | npx pino-pretty`), оскільки JSON цього логера
сумісний із `pino-pretty`.

## Декоратори {#decorators}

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

## Інтеграція з трасуванням {#integration-with-tracing}

Якщо контекст трасування активний, кожен рядок логу в тій самій асинхронній
області дії може містити `traceId` та `spanId`. Підключіть це через
`ILogProcessor`, який зчитує `currentTrace()`:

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

Зіставляйте логи між сервісами за `traceId` у вашому агрегаторі логів.

## Допоміжні функції {#helpers}

- `createNullLogger()` — повертає `ILogger`, який ігнорує
  всі записи. Корисно в тестах.
- `isLogger(value)` — перевірка типу (type guard).

## Токени {#tokens}

| Токен                          | Призначення                          |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Типовий `ILogger`                    |
| `LOGGER_SERVICE_TOKEN`         | Обгортка `LoggerService`             |
| `LOGGER_OPTIONS_TOKEN`         | Розв’язаний набір параметрів         |
| `LOGGER_TRANSPORTS_TOKEN`      | Зареєстровані транспорти             |
| `LOGGER_PROCESSORS_TOKEN`      | Зареєстровані процесори              |

## Читайте далі {#read-on}

- [Транспорти](./transports.md) — змінні призначення виводу.
- [Процесори](./processors.md) — конвеєр перетворення та фільтрації.
- [Дочірні логери](./child-loggers.md) — прив’язаний контекст.
