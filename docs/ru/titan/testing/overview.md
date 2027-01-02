---
sidebar_position: 1
id: "ru/titan/testing/overview"
slug: "/ru/docs/titan/testing/overview"
title: "Тестирование"
description: "Модульные, интеграционные и сквозные тесты — масштабируемые паттерны."
locale: "ru"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Тестирование {#testing}

Titan спроектирован так, чтобы его можно было тестировать на трёх уровнях, каждый из которых решает свою задачу:

| Уровень        | Что проверяет                                          | Скорость       |
| -------------- | ------------------------------------------------------ | -------------- |
| Модульный      | Один класс с замоканными зависимостями                 | <1 мс / тест   |
| Интеграционный | Несколько классов через контейнер, рабочие заглушки    | 10 мс / тест   |
| Сквозной       | Всё приложение через реальный транспорт и бэкенд       | 100 мс / тест  |

Пирамида тестирования: много модульных тестов, меньше интеграционных и ещё меньше сквозных (e2e).

Эта страница — отправная точка. Подробности смотрите в разделах:

- [Переопределения DI](./di-overrides.md) — паттерны мокирования через
  контейнер.
- [Интеграционное тестирование](./integration.md) — частичный запуск приложения:
  реальные ConfigModule и LoggerModule, всё остальное — заглушки.

## Паттерн модульного тестирования {#the-unit-test-pattern}

`@Service` — это обычный класс. Тестируйте его соответственно:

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

Никакого контейнера, никакого приложения, никакого Netron. Только класс и его
зависимости.

Это оптимальный уровень для тестирования **бизнес-логики**. Такие тесты выполняются за
микросекунды, и их могут быть тысячи.

## Когда использовать контейнер {#when-to-use-the-container}

Используйте контейнер (и настоящее `Application`), когда:

- Вы тестируете **связывание (wiring)** — действительно ли этот модуль экспортирует
  нужных провайдеров?
- Вы тестируете **жизненный цикл** — выполняется ли `onInit` после
  подключения к базе данных?
- Вы тестируете **декораторы** — действительно ли `@Cacheable` (из
  `@omnitron-dev/titan-cache`) возвращает закешированный результат при попадании?

Для всех этих сценариев смотрите [Переопределения DI](./di-overrides.md) и
[Интеграционное тестирование](./integration.md).

## Когда переходить к сквозным тестам {#when-to-go-end-to-end}

Сквозные (end-to-end) тесты запускают настоящее `Application`, привязывают реальный транспорт и
взаимодействуют с ним через второй экземпляр `Netron` в роли клиента. Используйте их
умеренно — они выявляют ошибки сетевого формата и транспорта, которые упускают модульные тесты,
но работают медленно.

(`NetronClient` из `@omnitron-dev/netron-browser` — это *браузерный*
клиент. Он работает с тем же сервером, но тесту в Node он не
нужен и лишь добавит лишнюю зависимость.)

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

Две детали, которые стоит знать до начала отладки:

- **`transportServers.get('http')!.port`** — это привязанный порт; при
  `port: 0` это порт, выбранный ОС. У сервера также есть
  свойство `address`, но это **строка с именем хоста**, а не
  метод `address()` в стиле `net.Server` — попытка вызвать его как функцию приведёт к ошибке.
- **Порядок регистрации имеет решающее значение.** `app.start()` запускает
  Netron, поэтому транспорт, зарегистрированный позже, не будет привязан, а
  `netron.start()` сообщит `Netron already started`.

## Оптимальное соотношение {#the-right-ratio}

Типичный сервис Titan в итоге имеет:

- **80% модульных тестов** — быстрых, сфокусированных исключительно на бизнес-логике.
- **15% интеграционных тестов** — проверка связывания, жизненного цикла и
  композиции модулей.
- **5% сквозных (e2e) тестов** — проверка основных сценариев по сети.

Если вы замечаете, что пишете слишком много интеграционных тестов для одного сервиса,
значит, сервис делает слишком много. Разделите его.

[Интеграционные тесты](./integration.md) запускают настоящее `Application` с поддельной инфраструктурой и проверяют сервисы через контейнер.
