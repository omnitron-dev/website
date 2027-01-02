---
sidebar_position: 1
id: "ru/testing/index"
slug: "/ru/docs/testing"
title: "Обзор"
description: "Как тестировать приложения, построенные на этом стеке — юнит-, интеграционное, кросс-рантайм и E2E-тестирование."
locale: "ru"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# Тестирование {#testing}

Прагматичное руководство по тестированию на этом стеке. Охватывает четыре
уровня — от юнит-тестов отдельного класса до E2E-тестов,
управляющих реальным React-приложением через реальный клиент Netron.

## Пирамида тестирования {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| Уровень | Что тестируется | Инструмент | Скорость | Когда применять |
| ------- | --------------- | ---------- | -------- | --------------- |
| **Юнит** | Отдельный класс / функция | Vitest | мкс–мс | Чистая логика |
| **Модуль** | Граф DI + моки | Vitest + `Container` / `createTestModule` | мс | Взаимодействие сервисов |
| **Интеграция** | Реальное приложение, инфраструктура в памяти | Vitest + утилиты тестирования Titan | десятки мс | Межмодульные сценарии |
| **E2E** | Реальный демон, реальный клиент | Vitest / Playwright | секунды | Вся система целиком |

## Инструментарий {#tooling}

| Пакет | Назначение |
| ----- | ---------- |
| [`vitest`](https://vitest.dev/) | Исполнитель тестов. Нативный ESM, TypeScript, высокая скорость. |
| [`@omnitron-dev/testing`](./testing-package.md) | Кросс-рантайм хелперы + примитивы асинхронности + связующий код для тестирования Titan |
| [`@playwright/test`](https://playwright.dev/) | E2E-автоматизация браузера. Используется веб-приложением. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` для React-компонентов, вызывающих Netron |
| Базы данных тестовых фикстур | Выделенные базы данных PostgreSQL с реальными миграциями приложения; никогда не используйте базу работающего демона |

Наборы SQL-интеграционных тестов Omnitron создают отдельную базу данных для каждого
набора на тестовом сервере PostgreSQL и удаляют её после завершения. Команда `pnpm test:ci`
управляет тестовыми сервисами для полного запуска по всему рабочему пространству. Отсутствие
тестового сервера отражается в отчёте как пропуск (skip) с указанием причины; это не является
подтверждением корректной работы SQL.

## Что где находится {#what-lives-where}

- **Юнит- и модульные тесты** располагаются рядом с кодом: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Интеграционные тесты** располагаются в `<package>/test/` или `<app>/test/`.
- **E2E-тесты** располагаются в `<app>/e2e/` (по соглашению используется Playwright).
- **Тесты производительности и нагрузки** располагаются в `<package>/benchmark/`.

## Четыре страницы {#the-four-pages}

| Страница | Что охватывает |
| -------- | -------------- |
| [Справочник по пакету тестирования](./testing-package.md) | API `@omnitron-dev/testing` — асинхронные хелперы, адаптеры рантайма, примитивы мокирования |
| [Паттерны интеграции](./integration.md) | `createTestModule`, `Application.create()`, БД в памяти, фиктивные таймеры, очистка базы данных |
| [Кросс-рантайм тестирование](./cross-runtime.md) | Один и тот же исходный код тестов, выполняемый в Node + Bun + Deno |
| [Тестирование React-компонентов](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, предохранители (error boundaries) |

А также справочник по тестированию отдельных модулей:
[Titan / Тестирование / Модули](../titan/testing/modules.md) —
рецепты создания моков для модулей, рассмотренных на этой странице.

## Краткий справочник — по одному тесту для каждого уровня {#quick-reference--one-test-per-level}

### Юнит-тесты {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

Никакого DI, никакой асинхронности, никаких моков — только функции и ожидаемые
результаты.

### Модульные тесты {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

DI-контейнер настоящий; зависимости заменяются моками через
механизм переопределения.

### Интеграционные тесты {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = new Application({
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    await app.start();

    try {
      const users  = app.container.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

Настоящий `Application`, настоящий DI, настоящий межмодульный поток — замокана
только самая внешняя интеграция (отправитель писем). (Метод `app.resolve()` синхронен;
для асинхронных фабричных провайдеров используйте `await app.resolveAsync()`.)

### E2E-тесты {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Настоящий демон, настоящее React-приложение, настоящий браузер. Самый медленный слой;
запускайте его экономно.

## Мокирование отдельных модулей {#per-module-mocking}

Для каждого из 17 автономных модулей Titan самый простой способ создать мок
описан в разделе [Titan / Тестирование / Модули](../titan/testing/modules.md).
Несколько быстрых ссылок:

| Модуль | Паттерн |
| ------ | ------- |
| `ConfigModule` | `useValue` для ConfigService с `get: () => ...` |
| `LoggerModule` | `createNullLogger()` из `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite в памяти или Postgres с откатом транзакций |
| `TitanCacheModule` | Только L1-кэш в памяти |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` для JWT-сервиса, возвращающего заранее заданные claims |
| `TitanMetricsModule` | Хранилище `'memory'`; проверка через spy на `recordTyped` |
| `TitanHealthModule` | Один индикатор, возвращающий `'healthy'` |

На странице каждого модуля приведён фрагмент «Smallest mock» («Минимальный мок»).

## Лучшие практики {#best-practices}

- **Тестируйте на самом низком уровне, который доказывает корректность поведения.** Для одной и той же
  проверки юнит-тест лучше модульного теста, а модульный тест лучше интеграционного —
  и работает в 1000 раз быстрее.
- **Одна проверка на одно поведенческое намерение.** Несколько `expect`
  допустимы; несколько разных намерений в одном тесте затрудняют разбор падений.
- **Настоящий DI для модульных тестов.** Мокирование контейнера скрывает
  ошибки связывания зависимостей, которые проявятся в продакшене.
- **Настоящий Application для интеграционных тестов.** Мокирование
  жизненного цикла скрывает ошибки порядка инициализации.
- **Откат транзакций для тестов БД.** Быстрее и с полной изоляцией. Никакого
  шаблонного кода для очистки.
- **`processHandlers: false`** (при необходимости вместе с `disableGracefulShutdown: true`) в тестовом `Application.create`,
  чтобы пропустить установку обработчиков сигналов `SIGINT`/`SIGTERM`.
- **Запускайте тесты параллельно.** Vitest делает это по умолчанию — сохраняйте
  тесты независимыми (без общего состояния модулей и без общих строк в БД).

## Антипаттерны {#anti-patterns}

- **Мокирование фреймворка.** Мокирование `Application` или
  `Container` означает, что вы тестируете не свой код — вы
  тестируете мок.
- **Ожидание через sleep при работе с асинхронностью.** Используйте фиктивные таймеры Vitest или
  `await someEvent` — `await delay(100)` является источником нестабильных (flaky) тестов.
- **Опора только на E2E.** E2E отлавливает ошибки интеграции, но замедляет
  цикл разработки. Спускайте проверки ниже по пирамиде.
- **Тестовые файлы рядом с `dist/`.** Тесты должны запускаться из
  исходного кода; скомпилированные тесты со временем расходятся с исходниками.

## Смотрите также {#see-also}

- [Справочник по пакету тестирования](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Тестирование](../titan/testing/overview.md) — руководство на уровне фреймворка
- [Titan / Тестирование / Модули](../titan/testing/modules.md) — рецепты мокирования для каждого модуля
- [Тестирование Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
