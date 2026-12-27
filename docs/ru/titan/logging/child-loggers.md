---
sidebar_position: 4
id: "ru/titan/logging/child-loggers"
slug: "/ru/docs/titan/logging/child-loggers"
title: "Дочерние логгеры"
description: "Привязка контекста к экземпляру логгера — сервис, запрос, трассировка."
locale: "ru"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Дочерние логгеры {#child-loggers}

Дочерний логгер — это логгер с привязанным к нему дополнительным контекстом. Каждая строка лога, записанная через дочерний логгер, автоматически содержит привязанные поля.

Это правильный способ добавлять поля уровня вызова или запроса без их повторения в каждом месте вызова.

## Создание дочернего логгера {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Дочерний логгер сохраняет привязанные поля навсегда. Передавайте его во вспомогательные функции, другие сервисы или обработчики очередей — каждая строка лога через него будет содержать тот же контекст.

## Привязка на уровне сервиса (автоматически) {#per-service-binding-automatic}

Каждый `LoggerService`, внедрённый в класс `@Service`, автоматически является дочерним логгером с привязкой `service: <ClassName>`:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Вам не нужно настраивать это вручную — фреймворк связывает всё сам.

## Привязка на уровне вызова через контекст {#per-call-binding-via-context}

Для вызовов Netron логгер уровня запроса доступен в `NetronContext`. К нему уже привязаны:

| Поле            | Источник                                         |
| --------------- | ------------------------------------------------ |
| `service`       | Идентификатор сервиса                            |
| `method`        | Вызываемый метод                                 |
| `traceId`       | Контекст трассировки                             |
| `spanId`        | Контекст трассировки                             |
| `requestId`     | Генерируется для каждого вызова                  |
| `userId`        | Контекст аутентификации (если аутентифицирован)  |

Используйте его через `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Каждая строка лога из этого метода содержит контекст запроса — без ручной передачи.

## Передача через асинхронные границы {#across-async-boundaries}

Дочерние логгеры пересекают асинхронные границы путём *передачи ссылки*. Они не распространяются автоматически через `AsyncLocalStorage` (в отличие от контекста трассировки). Если вы запускаете фоновую задачу, передайте ей логгер:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Для распространения через глубокие цепочки вызовов, где явная передача неудобна, используйте интеграцию трассировки — строки логов автоматически получают `traceId` и `spanId` из активного контекста трассировки.

## Не передавайте родительский логгер {#dont-pass-the-parent-logger}

Распространённая ошибка:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Вместо этого внедрите `@Context()` и используйте `ctx.logger`. У родительского `this.logger` нет контекста конкретного вызова.

## Производительность {#performance}

Создание дочернего логгера обходится дёшево (это поверхностное клонирование привязанных полей родителя). Запись логов через дочерний логгер имеет ту же стоимость, что и через родительский.

Типичный паттерн в плотных циклах:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Дочерний логгер создаётся один раз; каждая запись лога стоит как обычно.

## Антипаттерны {#anti-patterns}

- **Повторное создание одного и того же дочернего логгера при каждом вызове.** Если вы замечаете, что везде пишете `this.logger.child({ service: 'X' })`, помните, что `@Context()` уже предоставляет это.
- **Изменение привязанных полей после привязки.** Поля дочерних логгеров фиксируются при создании. Чтобы изменить контекст, создайте новый дочерний логгер.
- **Логирование через `console.log`.** Обходит фреймворк — нет контекста, уровня логирования и маршрутизации по транспортам. Всегда используйте внедрённый логгер.

→ Назад к [Обзору логирования](./overview.md).
