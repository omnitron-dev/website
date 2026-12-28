---
sidebar_position: 4
id: "uk/titan/logging/child-loggers"
slug: "/uk/docs/titan/logging/child-loggers"
title: "Дочірні логери"
description: "Прив'язуйте контекст до екземпляра логера — сервіс, запит, трасування."
locale: "uk"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Дочірні логери {#child-loggers}

Дочірній логер — це логер із прив'язаним додатковим контекстом. Кожен рядок
логу, записаний через дочірній логер, автоматично містить прив'язані поля.

Це правильний спосіб додавати поля для окремого виклику чи запиту без
повторення їх у кожному місці логування.

## Створення дочірнього логера {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Дочірній логер зберігає прив'язані поля назавжди. Передавайте його далі у
допоміжні функції, інші сервіси чи обробники черг — кожен рядок логу через
нього матиме той самий контекст.

## Прив'язка на рівні сервісу {#per-service-binding-automatic}

Впровадьте `ILogger` через `LOGGER_TOKEN` (не `LoggerService`, який є фабрикою
`ILoggerModule`, що надає `create`, `child`, `setLevel` та `logger`) і прив'яжіть
дочірній логер сервісу один раз у конструкторі — автоматичної прив'язки за назвою
класу немає:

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

## Прив'язка на рівні виклику через контекст виклику та трасування {#per-call-binding-via-context}

Усередині будь-якого обробника Netron `@Public()` зчитуйте активний контекст виклику
з `getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) та активний span
з `currentTrace()` (`@omnitron-dev/titan/tracing`), щоб створити дочірній логер
для конкретного запиту:

| Поле            | Джерело                                 |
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

## Передача через асинхронні межі {#across-async-boundaries}

Дочірні логери долають фонові асинхронні межі шляхом *передачі посилання*.
Якщо ви запускаєте фонове завдання поза життєвим циклом запиту, захопіть
прив'язаний дочірній логер і передайте його всередину:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Для послідовностей викликів у межах одного запиту, які виглядають синхронними,
`currentTrace()` і `getCurrentInvocationContext()` поширюються автоматично через
`AsyncLocalStorage`.

## Не логуйте неприв'язаним кореневим логером {#dont-pass-the-parent-logger}

Поширена помилка — логувати безпосередньо через кореневий `ILogger` без прив'язки
полів сервісу чи запиту: отримані записи не містять `service`, `requestId` або
`userId`, що сповільнює розбір інцидентів. Прив'язуйте дочірній логер сервісу
в конструкторі та створюйте дочірній логер запиту через `getCurrentInvocationContext()`
і `currentTrace()` у точці входу.

## Продуктивність {#performance}

Створення дочірнього логера є дешевим (це поверхневе копіювання прив'язаних полів
батьківського логера). Логування через дочірній логер коштує стільки ж, скільки
й через батьківський.

Поширений патерн у щільних циклах:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Дочірній логер створюється один раз; кожен запис логу має звичайну вартість.

## Антипатерни {#anti-patterns}

- **Повторне створення того самого статичного дочірнього логера під час кожного виклику.**
  Прив'яжіть `this.log = logger.child({ service: 'X' })` один раз у конструкторі
  замість того, щоб створювати його наново в кожному виклику методу.
- **Зміна прив'язаних полів після прив'язки.** Поля дочірніх логерів заморожуються
  під час створення. Щоб змінити контекст, створіть новий дочірній логер.
- **Логування через `console.log`.** Обходить фреймворк — немає контексту,
  рівня логування та маршрутизації транспортів. Завжди використовуйте впроваджений
  логер.

→ Назад до [Огляду логування](./overview.md).
