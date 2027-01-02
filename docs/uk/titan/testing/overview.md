---
sidebar_position: 1
id: "uk/titan/testing/overview"
slug: "/uk/docs/titan/testing/overview"
title: "Тестування"
description: "Модульне, інтеграційне та наскрізне тестування — патерни, що масштабуються."
locale: "uk"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Тестування {#testing}

Titan спроєктовано для тестування на трьох рівнях, кожен із яких має окреме призначення:

| Рівень        | Що тестується                                              | Швидкість     |
| ------------- | ---------------------------------------------------------- | ------------- |
| Модульний     | Один клас із замоканими залежностями                       | <1 мс / тест  |
| Інтеграційний | Кілька класів через контейнер, реалістичні фейки           | 10 мс / тест  |
| Наскрізний    | Весь застосунок через реальний транспорт, реальний бекенд  | 100 мс / тест |

Піраміда: багато модульних тестів, менше інтеграційних, іще менше наскрізних (e2e).

Ця сторінка є вхідною точкою. Детальніше у розділах:

- [Перевизначення DI](./di-overrides.md) — патерни для мокування через контейнер.
- [Інтеграційне тестування](./integration.md) — частковий запуск застосунку, реальні
  ConfigModule та LoggerModule, а все інше — фейки.

## Патерн модульного тестування {#the-unit-test-pattern}

Сервіс `@Service` — це звичайний клас. Тестуйте його відповідним чином:

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

Жодного контейнера, застосунку чи Netron. Лише клас і його залежності.

Це правильний рівень для тестів **бізнес-логіки**. Вони виконуються за
мікросекунди, і їх можуть бути тисячі.

## Коли використовувати контейнер {#when-to-use-the-container}

Використовуйте контейнер (і реальний `Application`), коли:

- Ви тестуєте **зв'язування залежностей (wiring)** — чи справді цей модуль
  експортує потрібні провайдери?
- Ви тестуєте **життєвий цикл** — чи запускається ваш `onInit` після
  підключення до бази даних?
- Ви тестуєте **декоратори** — чи справді `@Cacheable` (із
  `@omnitron-dev/titan-cache`) перериває виконання при влучанні в кеш?

Докладніше про все це дивіться в розділах [Перевизначення DI](./di-overrides.md) та
[Інтеграційне тестування](./integration.md).

## Коли переходити до наскрізних тестів {#when-to-go-end-to-end}

Наскрізні (end-to-end) тести запускають реальний `Application`, прив'язують
реальний транспорт і взаємодіють із ним через другий екземпляр `Netron` у ролі
клієнта. Використовуйте їх помірно — вони виявляють помилки мережевого формату
та транспорту, які пропускають модульні тести, але працюють повільно.

(`NetronClient` із `@omnitron-dev/netron-browser` — це *браузерний*
клієнт. Він працює з тим самим сервером, але тесту в Node він не потрібен
і додав би зайву залежність.)

Патерн:

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

Дві деталі, про які варто знати заздалегідь, щоб не витрачати час на налагодження:

- **`transportServers.get('http')!.port`** — це прив'язаний порт; за значення
  `port: 0` це порт, який обрала ОС. Сервер також має властивість `address`,
  але це **рядок із хостом**, а не метод `address()` у стилі `net.Server`;
  спроба викликати його призведе до винятку.
- **Порядок реєстрації є критично важливим.** `app.start()` запускає Netron,
  тому транспорт, зареєстрований після цього, ніколи не буде прив'язаний,
  а `netron.start()` повідомить про `Netron already started`.

## Правильне співвідношення {#the-right-ratio}

Типовий сервіс на Titan зазвичай має:

- **80% модульних тестів** — швидких, сфокусованих виключно на бізнес-логіці.
- **15% інтеграційних тестів** — зв'язування залежностей, життєвий цикл,
  композиція модулів.
- **5% наскрізних тестів (e2e)** — основні сценарії через мережу.

Якщо ви помічаєте, що пишете забагато інтеграційних тестів для одного сервісу,
імовірно, цей сервіс робить занадто багато. Розділіть його.

[Інтеграційні тести](./integration.md) запускають реальний `Application` із фейковою інфраструктурою та перевіряють роботу сервісів через контейнер.
