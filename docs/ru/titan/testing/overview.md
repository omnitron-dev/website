---
sidebar_position: 1
id: "ru/titan/testing/overview"
slug: "/ru/docs/titan/testing/overview"
title: "Тестирование"
description: "Модульное, интеграционное и сквозное тестирование — масштабируемые паттерны."
locale: "ru"
canonicalId: "titan/testing/overview"
canonicalSha256: "f0078e4972846d42"
---

# Тестирование {#testing}

Titan спроектирован так, чтобы его можно было тестировать на трёх уровнях, каждый из которых решает свою задачу:

| Уровень        | Что тестирует                                                | Скорость      |
| -------------- | ------------------------------------------------------------ | ------------- |
| Модульный      | Один класс с мокированными зависимостями                     | <1 мс / тест  |
| Интеграционный | Несколько классов через контейнер, реальные фейки            | 10 мс / тест  |
| Сквозной (E2E) | Всё приложение целиком поверх реального транспорта и бэкенда | 100 мс / тест |

Классическая пирамида: много модульных тестов, меньше интеграционных и ещё меньше сквозных.

Эта страница — отправная точка. Подробнее:

- [Переопределения DI](./di-overrides.md) — паттерны мокирования через контейнер.
- [Интеграционное тестирование](./integration.md) — частичный запуск приложения с реальными `ConfigModule` и `LoggerModule` и фейками для всего остального.

## Паттерн модульного тестирования {#the-unit-test-pattern}

`@Service` — это обычный класс. Тестируйте его соответствующим образом:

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

Никакого контейнера, никакого приложения, никакого Netron. Только сам класс и его зависимости.

Это оптимальный уровень для тестов **бизнес-логики**. Они выполняются за микросекунды — вы можете иметь их тысячи.

## Когда использовать контейнер {#when-to-use-the-container}

Используйте контейнер (и реальный экземпляр `Application`), когда нужно проверить:

- **связывание зависимостей** — действительно ли модуль экспортирует нужные провайдеры;
- **жизненный цикл** — выполняется ли ваш метод `onInit` после подключения к базе данных;
- **декораторы** — действительно ли `@Cache` возвращает результат сразу при попадании в кэш.

Все эти сценарии описаны в разделах [Переопределения DI](./di-overrides.md) и [Интеграционное тестирование](./integration.md).

## Когда переходить к сквозному тестированию {#when-to-go-end-to-end}

Сквозные (end-to-end) тесты запускают реальное приложение `Application`, поднимают реальный транспорт и взаимодействуют с ним через второй экземпляр `Netron` в роли клиента. Используйте их экономно: они выявляют ошибки формата передачи данных и транспорта, которые упускают модульные тесты, но работают медленно.

(`NetronClient` из `@omnitron-dev/netron-browser` — это *браузерный* клиент. Он работает с тем же сервером, но в тестах под Node он не нужен и лишь добавит лишнюю зависимость.)

Паттерн:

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

Два нюанса, о которых стоит знать до начала отладки:

- **`transportServers.get('http')!.port`** возвращает привязанный порт — при `port: 0` это порт, выбранный ОС. У сервера также есть свойство `address`, но это **строка с именем хоста**, а не метод `address()` в стиле `net.Server`; попытка вызвать его как функцию приведёт к исключению.
- **Порядок регистрации критически важен.** Вызов `app.start()` запускает Netron, поэтому транспорт, зарегистрированный позже, никогда не будет привязан, а `netron.start()` выдаст ошибку `Netron already started`.

## Правильное соотношение {#the-right-ratio}

Типичное соотношение тестов для сервиса Titan:

- **80% модульных тестов** — быстрые, сфокусированные, только для бизнес-логики.
- **15% интеграционных тестов** — связывание, жизненный цикл, композиция модулей.
- **5% сквозных (e2e) тестов** — основные сценарии (happy paths) поверх сети.

Если вы замечаете, что пишете слишком много интеграционных тестов для одного сервиса, значит, сервис делает слишком много. Разделите его.

[Интеграционные тесты](./integration.md) проверяют работу запущенного приложения поверх реального транспорта.
