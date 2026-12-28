---
sidebar_position: 1
id: "ru/testing/index"
slug: "/ru/docs/testing"
title: "Обзор"
description: "Как тестировать приложения на этом стеке — модульное, интеграционное, кросс-рантаймное и E2E-тестирование."
locale: "ru"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# Тестирование {#testing}

Прагматичное руководство по тестированию на этом стеке. Охватывает четыре
уровня — от юнит-тестов отдельного класса до E2E-тестов,
управляющих реальным приложением React через реальный клиент Netron.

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
| ----- | ---- | ---- | ----- | ---- |
| **Unit** | Отдельный класс / функция | Vitest | мкс–мс | Чистая логика |
| **Module** | Граф DI + моки | Vitest + `Container` / `createTestModule` | мс | Взаимодействие сервисов |
| **Integration** | Реальное приложение, инфраструктура в памяти | Vitest + утилиты тестирования Titan | десятки мс | Межмодульный сценарий |
| **E2E** | Реальный демон, реальный клиент | Vitest / Playwright | секунды | Система целиком |

## Инструменты {#tooling}

| Пакет | Назначение |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | Раннер тестов. Нативный ESM, TypeScript, высокая скорость. |
| [`@omnitron-dev/testing`](./testing-package.md) | Кросс-рантаймные хелперы + асинхронные примитивы + связующий код для тестов Titan |
| [`@playwright/test`](https://playwright.dev/) | Автоматизация браузера для E2E-тестов. Используется веб-приложением. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` для React-компонентов, вызывающих Netron |
| Базы данных для тестовых фикстур | Выделенные базы данных PostgreSQL с реальными миграциями приложения; никогда не используйте базу запущенного демона |

Наборы SQL-интеграционных тестов Omnitron создают отдельную базу данных для каждого набора
на тестовом сервере PostgreSQL и удаляют её после завершения. Команда `pnpm test:ci` управляет
тестовыми сервисами при полном прогоне воркспейса. Отсутствие тестового сервера фиксируется
как пропуск теста (skip) с указанием причины — это не является подтверждением корректности работы с SQL.

## Где что находится {#what-lives-where}

- **Юнит- и модульные тесты** располагаются рядом с кодом: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Интеграционные тесты** располагаются в `<package>/test/` или `<app>/test/`.
- **E2E-тесты** располагаются в `<app>/e2e/` (по соглашению используется Playwright).
- **Тесты производительности и нагрузочные тесты** — в `<package>/benchmark/`.

## Четыре раздела {#the-four-pages}

| Страница | Что охватывает |
| ---- | -------------- |
| [Справочник пакета тестирования](./testing-package.md) | API `@omnitron-dev/testing` — асинхронные хелперы, адаптеры рантайма, примитивы мокирования |
| [Паттерны интеграционного тестирования](./integration.md) | `createTestModule` + `createApplication()`, БД в памяти, фиктивные таймеры, очистка баз данных |
| [Кросс-рантаймное тестирование](./cross-runtime.md) | Запуск одного и того же исходного кода тестов в Node + Bun + Deno |
| [Тестирование React-компонентов](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, предохранители (error boundaries) |

А также справочник по тестированию отдельных модулей:
[Titan / Тестирование / Модули](../titan/testing/modules.md) —
рецепты моков для модулей, рассмотренных на этой странице.

## Краткий справочник — по одному тесту для каждого уровня {#quick-reference--one-test-per-level}

### Юнит-тест {#unit}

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

Никакого DI, никакой асинхронности, никаких моков — только функции и
ожидаемые результаты.

### Модульный тест {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container, Scope } from '@omnitron-dev/titan/nexus';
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

Контейнер DI настоящий; зависимости заменены моками через
механизм переопределения.

### Интеграционный тест {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    // Application.create() has no `overrides` option — use createTestModule()
    // with `providers` overrides and build the Application from it.
    const mod = createTestModule({
      modules:   [new AppModule()],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
    });
    const app = await mod.createApplication();
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await mod.cleanup();
    }
  });
});
```

Настоящий `Application`, настоящий DI, настоящий межмодульный сценарий —
подменяется только самая внешняя интеграция (почтовый сервис).

### E2E-тест {#e2e}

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

Настоящий демон, настоящее React-приложение, настоящий браузер. Самый медленный уровень;
запускайте его экономно.

## Мокирование по модулям {#per-module-mocking}

Для каждого из 17 автономных модулей Titan самый простой способ создать мок
описан в разделе [Titan / Тестирование / Модули](../titan/testing/modules.md).
Несколько быстрых ссылок:

| Модуль | Паттерн |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService с `get: () => ...` |
| `LoggerModule` | `createNullLogger()` из `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite в памяти или Postgres с откатом транзакций |
| `TitanCacheModule` | Только L1 в памяти |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT-сервис, возвращающий заранее заданные claims |
| `TitanMetricsModule` | Хранилище `'memory'`; проверки через spy на `recordTyped` |
| `TitanHealthModule` | Один индикатор, возвращающий `'healthy'` |

На странице каждого модуля приведён фрагмент кода с минимальным моком («Smallest mock»).

## Лучшие практики {#best-practices}

- **Тестируйте на самом низком уровне, который доказывает нужное поведение.** Для одной и той же
  проверки юнит-тест лучше модульного, а модульный лучше интеграционного —
  и работает в 1000 раз быстрее.
- **Одна проверка на одно поведенческое намерение.** Несколько вызовов `expect`
  допустимы, но смешивание нескольких сценариев в одном тесте затрудняет разбор падений.
- **Реальный DI для модульных тестов.** Мокирование контейнера скрывает
  ошибки связывания зависимостей, которые обязательно проявятся в продакшене.
- **Реальный Application для интеграционных тестов.** Мокирование
  жизненного цикла скрывает ошибки порядка инициализации.
- **Откат транзакций для тестов БД.** Быстрее и с полной изоляцией. Без
  шаблонного кода очистки.
- **`disableGracefulShutdown: true`** в тестовом вызове `Application.create`,
  чтобы пропустить регистрацию обработчиков сигналов.
- **Запускайте тесты параллельно.** Vitest делает это по умолчанию — сохраняйте
  тесты независимыми (без общего состояния модулей и без общих строк в БД).

## Антипаттерны {#anti-patterns}

- **Мокирование фреймворка.** Мокируя `Application` или
  `Container`, вы тестируете не свой код — вы тестируете
  сам мок.
- **Ожидание через sleep в асинхронном коде.** Используйте фиктивные таймеры Vitest или
  `await someEvent` — конструкция `await delay(100)` порождает нестабильные (flaky) тесты.
- **Только E2E-тесты.** E2E отлавливают интеграционные ошибки, но замедляют
  цикл разработки. Опускайте проверки ниже по пирамиде.
- **Тестовые файлы рядом с `dist/`.** Тесты должны запускаться из
  исходного кода; скомпилированные тесты со временем расходятся с исходниками.

## Смотрите также {#see-also}

- [Справочник пакета тестирования](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Тестирование](../titan/testing/overview.md) — руководство на уровне фреймворка
- [Titan / Тестирование / Модули](../titan/testing/modules.md) — рецепты моков по модулям
- [Тестирование Netron в React](../frontend/netron/testing.md) — `TestNetronProvider`
