---
sidebar_position: 1
id: "uk/titan/logging/overview"
slug: "/uk/docs/titan/logging/overview"
title: "Логування"
description: "Структуроване логування на основі pino з дочірніми логерами, транспортами та процесорами."
locale: "uk"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# Логування {#logging}

`LoggerModule` — один із базових сервісів, що автоматично завантажуються разом із кожним
застосунком Titan (поряд із `ConfigModule` та синглтоном `Netron` із токеном `NETRON_TOKEN`).
Вимкніть його за допомогою `disableCoreModules: true`, якщо вам потрібно надати власну реалізацію.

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
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. Тип `LogLevel` — це
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Сигнатури з об'єктом на першому місці.** Дотримуючись Pino v9, передавайте структуровані
> дані **першими**, а потім повідомлення: `logger.info({ userId }, 'login')`.
> Виклик лише з рядком також працює: `logger.info('login')`.

## Мінімальний приклад використання {#the-minimal-usage}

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

1. **Зручність пошуку.** Рядок логу — це JSON-об'єкт з іменованими
   полями. За запитом `level=error service=users method=findById userId=u_42`
   можна здійснювати пошук, тоді як за довільним текстовим рядком — ні.
2. **Поширення контексту.** Дочірній логер успадковує контекст свого
   батьківського логера. Логер в області запиту автоматично позначає кожен запис
   ідентифікатором трасування (trace ID), ідентифікатором користувача та ідентифікатором виклику.
3. **Продуктивність.** Pino працює асинхронно та уникає JSON-серіалізації
   на критичному шляху виконання.

## Налаштування рівня логування {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Перевизначення рівня для окремого контексту здійснюється через дочірні логери — `ILogger.child(bindings)`
приймає один об'єкт прив'язок, після чого ви можете викликати `child.setLevel('debug')` на
повернутому дочірньому логері.

## Формат виводу (JSON або форматований вивід у режимі розробки) {#output-format-json-or-pretty-in-dev}

Типово логер записує **структурований JSON**, по одному запису на рядок —
саме те, що очікують збирачі логів (Loki, ELK, Datadog). Залишайте цей формат у продакшені.

Для зручного читання локального виводу встановіть `prettyPrint: true` у
`LoggerModule.forRoot(...)` (або ключі `ConfigService` `logger.prettyPrint` / `logger.pretty`). Тоді логер
використовує [`pino-pretty`](https://github.com/pinojs/pino-pretty) — оголошену
залежність — як призначення для stdout, формуючи кольорові,
зручні для читання рядки. pino-pretty записує безпосередньо у fd 1:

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

`LoggerService` обирає форматований вивід (`prettyDecision()`) **лише тоді, коли stdout
є TTY (`process.stdout.isTTY === true`)** і при цьому `prettyPrint === true`,
`pretty === true` або `environment === 'development'` (і жоден із прапорців не встановлений у
`false`). Коли stdout **не** є TTY (конвеєри, демони, Docker-контейнери
без TTY), `LoggerService` завжди відхиляє форматований вивід і зберігає
структурований JSON (одноразово логуючи повідомлення, якщо форматований вивід був явно
запитаний). Форматовані часові мітки використовують UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Залишайте форматований вивід вимкненим у продакшені, щоб збирачі логів могли розбирати кожен рядок.

Ви все ще можете передавати JSON-вивід через конвеєр у `pino-pretty` ззовні, якщо
бажаєте (`node dist/main.js | npx pino-pretty`), оскільки JSON цього логера
сумісний із `pino-pretty`.

## Декоратори {#decorators}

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

`@Logger(name?)` розв'язує `LOGGER_SERVICE_TOKEN` **ліниво** через зворотне посилання контейнера
при першому зверненні до властивості та прив'язує `name || this.constructor.name`.
Якщо властивість зчитується всередині конструктора *до* того, як контейнер приєднається
до екземпляра, повертається некешований порожній (null) логер (наступні звернення після
завершення конструювання розв'язують та кешують справжній дочірній логер).

## Інтеграція з трасуванням {#integration-with-tracing}

Якщо контекст трасування активний, кожен рядок логу в тій самій асинхронній
області може містити `traceId` і `spanId`. Підключіть це через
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

Співставляйте логи між сервісами за `traceId` у вашому агрегаторі логів.

## Допоміжні функції {#helpers}

- `createNullLogger()` — повертає `ILogger`, який відкидає
  усі повідомлення. Корисно в тестах.
- `isLogger(value)` — захисник типу (type guard).

## Токени {#tokens}

| Токен                          | Призначення                          |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Типовий `ILogger`                    |
| `LOGGER_SERVICE_TOKEN`         | Обгортка `LoggerService`             |
| `LOGGER_OPTIONS_TOKEN`         | Розв'язаний набір опцій              |
| `LOGGER_TRANSPORTS_TOKEN`      | Зареєстровані транспорти             |
| `LOGGER_PROCESSORS_TOKEN`      | Зареєстровані процесори              |

## Читайте далі {#read-on}

- [Транспорти](./transports.md) — підключувані призначення виводу.
- [Процесори](./processors.md) — конвеєр перетворення та фільтрації.
- [Дочірні логери](./child-loggers.md) — прив'язаний контекст.
