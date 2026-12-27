---
sidebar_position: 4
id: "uk/titan/logging/child-loggers"
slug: "/uk/docs/titan/logging/child-loggers"
title: "Дочірні логери"
description: "Прив’язування контексту до екземпляра логера — сервісу, запиту, трасування."
locale: "uk"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Дочірні логери {#child-loggers}

Дочірній логер — це логер із прив’язаним до нього додатковим контекстом. Кожен рядок журналу, записаний через дочірній логер, автоматично містить прив’язані поля.

Це правильний спосіб додавати поля для окремого виклику чи запиту без їх повторення в кожному місці виклику.

## Створення дочірнього логера {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Дочірній логер зберігає прив’язані поля назавжди. Передавайте його далі у допоміжні функції, в інші сервіси, в обробники черг — кожен рядок журналу через нього матиме той самий контекст.

## Прив’язування на рівні сервісу (автоматичне) {#per-service-binding-automatic}

Кожен `LoggerService`, впроваджений у клас `@Service`, автоматично є дочірнім логером, прив’язаним до `service: <ClassName>`:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Вам не потрібно це налаштовувати — фреймворк підключає все сам.

## Прив’язування на рівні виклику через контекст {#per-call-binding-via-context}

Для викликів Netron у `NetronContext` доступний логер з областю видимості запиту. Він уже прив’язаний до таких полів:

| Поле            | Джерело                                       |
| --------------- | --------------------------------------------- |
| `service`       | Ідентифікатор сервісу                         |
| `method`        | Метод, що викликається                        |
| `traceId`       | Контекст трасування                           |
| `spanId`        | Контекст трасування                           |
| `requestId`     | Генерується для кожного виклику               |
| `userId`        | Контекст автентифікації (якщо автентифіковано) |

Використовуйте його через `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Кожен рядок журналу з цього методу містить контекст запиту — жодної ручної передачі.

## Через асинхронні межі {#across-async-boundaries}

Дочірні логери перетинають асинхронні межі шляхом *передачі посилання*. Вони не поширюються автоматично через `AsyncLocalStorage` (на відміну від контексту трасування). Якщо ви запускаєте фонове завдання, передайте логер:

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

Для поширення через глибокі ланцюжки викликів, де передача незручна, використовуйте інтеграцію з трасуванням — рядки журналу автоматично містять `traceId` та `spanId` з активного контексту трасування.

## Не передавайте батьківський логер {#dont-pass-the-parent-logger}

Поширена помилка:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Натомість впровадьте `@Context()` і використовуйте `ctx.logger`. Батьківський `this.logger` не має контексту виклику.

## Продуктивність {#performance}

Створення дочірнього логера коштує дешево (це поверхневе клонування прив’язаних полів батьківського логера). Логування через дочірній логер має таку саму вартість, як і через батьківський.

Поширений патерн у тісних циклах:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Дочірній логер створюється один раз; кожен запис у журнал має звичайну вартість.

## Антипатерни {#anti-patterns}

- **Повторне створення того самого дочірнього логера на кожен виклик.** Якщо ви помічаєте, що всюди пишете `this.logger.child({ service: 'X' })`, це саме те, що `@Context()` уже надає вам.
- **Зміна прив’язаних полів після прив’язування.** Поля дочірніх логерів заморожуються під час створення. Щоб змінити контекст, створіть новий дочірній логер.
- **Логування через `console.log`.** Обходить фреймворк — немає контексту, немає рівня, немає маршрутизації транспортів. Завжди використовуйте впроваджений логер.

→ Назад до [Огляду логування](./overview.md).
