---
sidebar_position: 1
id: "uk/titan/testing/overview"
slug: "/uk/docs/titan/testing/overview"
title: "Тестування"
description: "Модульне, інтеграційне, наскрізне — патерни, що масштабуються."
locale: "uk"
canonicalId: "titan/testing/overview"
canonicalSha256: "f0078e4972846d42"
---

# Тестування {#testing}

Titan спроєктовано для тестування на трьох рівнях, кожен із яких має
чітке призначення:

| Рівень        | Що тестує                                                  | Швидкість     |
| ------------- | ---------------------------------------------------------- | ------------- |
| Модульний     | Один клас із замоканими залежностями                       | <1 мс / тест  |
| Інтеграційний | Кілька класів через контейнер, реальні фіктивні реалізації | 10 мс / тест  |
| Наскрізний    | Увесь застосунок через реальний транспорт і реальний бекенд | 100 мс / тест |

Піраміда: багато модульних тестів, менше інтеграційних і ще менше
наскрізних (e2e).

Ця сторінка є точкою входу. Деталі дивіться в розділах:

- [Перевизначення DI](./di-overrides.md) — патерни мокування через
  контейнер.
- [Інтеграційні тести](./integration.md) — частковий запуск
  застосунку, реальні `ConfigModule` та `LoggerModule`, усе інше —
  фіктивні реалізації.

## Патерн модульного тесту {#the-unit-test-pattern}

`@Service` — це просто клас. Тестуйте його так само:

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

Жодного контейнера, жодного застосунку, жодного Netron. Лише клас і
його залежності.

Це правильний рівень для тестів **бізнес-логіки**. Вони виконуються за
мікросекунди. Їх можуть бути тисячі.

## Коли використовувати контейнер {#when-to-use-the-container}

Використовуйте контейнер (і реальний `Application`), коли:

- Ви тестуєте **зв'язування** — чи справді цей модуль експортує
  потрібних провайдерів?
- Ви тестуєте **життєвий цикл** — чи справді мій `onInit` виконується
  після підключення до бази даних?
- Ви тестуєте **декоратори** — чи справді `@Cache` повертає результат
  без виконання методу при влучанні в кеш?

Для всього цього див. [Перевизначення DI](./di-overrides.md) та
[Інтеграційні тести](./integration.md).

## Коли переходити до наскрізних тестів {#when-to-go-end-to-end}

Наскрізні тести запускають реальний `Application`, прив'язують реальний
транспорт і взаємодіють із ним за допомогою другого `Netron`, що
виступає клієнтом. Використовуйте їх помірно — вони виявляють помилки
мережевого формату та транспорту, які пропускають модульні тести, але
працюють повільно.

(`NetronClient` із `@omnitron-dev/netron-browser` — це *браузерний*
клієнт. Він працює з тим самим сервером, але тесту в Node він не
потрібен, і довелося б додавати зайву залежність.)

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

Дві деталі, які варто знати перед тим, як ви почнете їх налагоджувати:

- **`transportServers.get('http')!.port`** — це прив'язаний порт; із
  `port: 0` це порт, який вибрала ОС. Сервер також має властивість
  `address`, але це **рядок, що містить хост**, а не метод `address()` у
  стилі `net.Server`; його виклик спричинить помилку.
- **Порядок реєстрації є критичним.** `app.start()` запускає Netron,
  тому транспорт, зареєстрований після цього, ніколи не буде прив'язано,
  а `netron.start()` повідомить `Netron already started`.

## Правильне співвідношення {#the-right-ratio}

Типовий сервіс на Titan у підсумку має:

- **80% модульних тестів** — швидких, сфокусованих лише на
  бізнес-логіці.
- **15% інтеграційних тестів** — зв'язування, життєвий цикл,
  композиція модулів.
- **5% e2e-тестів** — основні сценарії (happy paths) через мережу.

Якщо ви помічаєте, що пишете забагато інтеграційних тестів для одного
сервісу, цей сервіс робить забагато. Розділіть його.

[Інтеграційні тести](./integration.md) перевіряють запущений застосунок
через реальний транспорт.
