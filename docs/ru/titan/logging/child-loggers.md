---
sidebar_position: 4
id: "ru/titan/logging/child-loggers"
slug: "/ru/docs/titan/logging/child-loggers"
title: "Дочерние логгеры"
description: "Привязка контекста к экземпляру логгера — сервис, запрос, трассировка."
locale: "ru"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Дочерние логгеры {#child-loggers}

Дочерний логгер — это логгер с привязанным к нему дополнительным контекстом.
Каждая строка лога, записанная через него, автоматически содержит
привязанные поля.

Это правильный способ добавлять поля уровня вызова или запроса, не
повторяя их в каждой точке вызова.

## Создание дочернего логгера {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Дочерний логгер сохраняет привязанные поля навсегда. Передавайте его
во вспомогательные функции, в другие сервисы, в обработчики очередей —
каждая строка лога через него будет иметь тот же контекст.

## Привязка на уровне сервиса {#per-service-binding-automatic}

Внедряйте `ILogger` через `LOGGER_TOKEN` (а не `LoggerService`, который
является фабрикой `ILoggerModule`, предоставляющей `create`, `child`,
`setLevel` и `logger`) и привязывайте дочерний логгер сервиса один раз
в конструкторе — автоматической привязки имени класса нет:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Привязка на уровне вызова через контекст вызова и трассировки {#per-call-binding-via-context}

Внутри любого обработчика Netron с декоратором `@Public()` читайте активный
контекст вызова из `getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`)
и активный спан из `currentTrace()` (`@omnitron-dev/titan/tracing`), чтобы
создать дочерний логгер для конкретного запроса:

| Поле            | Источник                                |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## Передача через асинхронные границы {#across-async-boundaries}

Дочерние логгеры пересекают фоновые асинхронные границы *путём передачи
ссылки*. Если вы запускаете фоновую задачу вне жизненного цикла запроса,
захватите привязанный дочерний логгер и передайте его внутрь:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Для цепочек вызовов в рамках одного запроса, выглядящих как синхронные,
`currentTrace()` и `getCurrentInvocationContext()` распространяются
автоматически через `AsyncLocalStorage`.

## Не используйте непривязанный корневой логгер {#dont-pass-the-parent-logger}

Распространённая ошибка — логирование напрямую через корневой `ILogger`
без привязки полей сервиса или запроса: в итоговых записях отсутствуют
`service`, `requestId` и `userId`, что замедляет разбор инцидентов.
Привязывайте дочерний логгер сервиса в конструкторе и создавайте дочерний
логгер запроса через `getCurrentInvocationContext()` и `currentTrace()`
в точке входа.

## Производительность {#performance}

Создание дочернего логгера — дешёвая операция (это поверхностное копирование
привязанных полей родителя). Логирование через дочерний логгер стоит столько же,
сколько и через родительский.

Типичный шаблон в плотных циклах:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Дочерний логгер создаётся один раз; каждая запись в лог имеет обычную стоимость.

## Антипаттерны {#anti-patterns}

- **Повторное создание одного и того же статического дочернего логгера при
  каждом вызове.** Привязывайте `this.log = logger.child({ service: 'X' })`
  один раз в конструкторе, а не пересоздавайте его при каждом вызове метода.
- **Изменение привязанных полей после привязки.** Поля дочернего логгера
  замораживаются при создании. Чтобы изменить контекст, создайте новый
  дочерний логгер.
- **Логирование через `console.log`.** Обходит фреймворк — без контекста,
  без уровня логирования и без маршрутизации транспортов. Всегда используйте
  внедрённый логгер.

→ Назад к [обзору логирования](./overview.md).
