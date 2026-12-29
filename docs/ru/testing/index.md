---
sidebar_position: 1
id: "ru/testing/index"
slug: "/ru/docs/testing"
title: "Обзор"
description: "Как тестировать приложения на этом стеке — модульные, интеграционные, кросс-рантаймные и E2E-тесты."
locale: "ru"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# Тестирование {#testing}

Прагматичное руководство по тестированию на этом стеке. Охватывает четыре
уровня — от модульных тестов отдельного класса до E2E-тестов,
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

| Уровень | Что тестируется | Инструмент | Скорость | Когда |
| ------- | --------------- | ---------- | -------- | ----- |
| **Unit** | Отдельный класс / функция | Vitest | мкс–мс | Чистая логика |
| **Module** | Граф DI + моки | Vitest + `Container` / `createTestModule` | мс | Взаимодействие сервисов |
| **Integration** | Реальное приложение, инфраструктура в памяти | Vitest + утилиты тестирования Titan | десятки мс | Межмодульный поток |
| **E2E** | Реальный демон, реальный клиент | Vitest / Playwright | секунды | Вся система целиком |

## Инструментарий {#tooling}

| Пакет | Назначение |
| ----- | ---------- |
| [`vitest`](https://vitest.dev/) | Тест-раннер. Нативный ESM, TypeScript, высокая скорость. |
| [`@omnitron-dev/testing`](./testing-package.md) | Кросс-рантаймные хелперы + асинхронные примитивы + тестовые утилиты для Titan |
| [`@playwright/test`](https://playwright.dev/) | E2E-автоматизация браузера. Используется веб-приложением. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` для React-компонентов, вызывающих Netron |
| Тестовые базы данных с фикстурами | Выделенные базы данных PostgreSQL с реальными миграциями приложения; никогда не база работающего демона |

SQL-интеграционные наборы тестов Omnitron создают отдельную базу данных для каждого набора на тестовом
сервере PostgreSQL и удаляют её после завершения. `pnpm test:ci` управляет тестовыми
сервисами для полного прогона по всему workspace. Отсутствие тестового сервера фиксируется как
пропуск (skip) с указанием причины; это не является подтверждением того, что SQL-поведение работает корректно.

## Что и где находится {#what-lives-where}

- **Unit- и module-тесты** располагаются рядом с кодом: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Интеграционные тесты** располагаются в `<package>/test/` или `<app>/test/`.
- **E2E-тесты** располагаются в `<app>/e2e/` (по соглашению — Playwright).
- **Тесты производительности и нагрузочные тесты** — в `<package>/benchmark/`.

## Четыре раздела {#the-four-pages}

| Раздел | Что охватывает |
| ------ | -------------- |
| [Справочник пакета тестирования](./testing-package.md) | API `@omnitron-dev/testing` — асинхронные хелперы, адаптеры рантаймов, примитивы моков |
| [Паттерны интеграции](./integration.md) | `createTestModule`, `Application.create()`, БД в памяти, фиктивные таймеры, очистка базы данных |
| [Кросс-рантаймное тестирование](./cross-runtime.md) | Один и тот же исходный код тестов, запускаемый в Node + Bun + Deno |
| [Тестирование React-компонентов](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, предохранители (error boundaries) |

Плюс справочник по тестированию отдельных модулей:
[Titan / Тестирование / Модули](../titan/testing/modules.md) —
рецепты моков для модулей, рассмотренных на этой странице.

## Краткий справочник — по одному тесту на уровень {#quick-reference--one-test-per-level}

### Unit {#unit}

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

Без DI, без асинхронности, без моков — только функции и ожидаемые
результаты.

### Module {#module}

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

DI-контейнер настоящий; зависимости подменяются моками через механизм
переопределения.

### Integration {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:                 [AppModule],
      providers:               [[MAILER_TOKEN, { useClass: FakeMailer }]],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    try {
      const users  = app.resolve(UsersService);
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

Настоящий `Application`, настоящий DI, настоящий межмодульный поток — замокана только
внешняя интеграция (почтовый клиент). (`app.resolve()` синхронен; используйте
`await app.resolveAsync()` для асинхронных провайдеров-фабрик.)

### E2E {#e2e}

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

Настоящий демон, настоящее React-приложение, настоящий браузер. Самый медленный слой; запускайте
умеренно.

## Мокирование по модулям {#per-module-mocking}

Для каждого из 17 автономных модулей Titan самый дешёвый способ создать мок
описан в разделе [Titan / Тестирование / Модули](../titan/testing/modules.md).
Несколько быстрых ссылок:

| Модуль | Паттерн |
| ------ | ------- |
| `ConfigModule` | `useValue` для ConfigService с `get: () => ...` |
| `LoggerModule` | `createNullLogger()` из `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite в памяти или Postgres с откатом транзакций |
| `TitanCacheModule` | Только L1 в памяти |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` для JWT-сервиса, возвращающего заготовленные claims |
| `TitanMetricsModule` | хранилище `'memory'`; проверки через шпион (spy) на `recordTyped` |
| `TitanHealthModule` | Один индикатор, возвращающий `'healthy'` |

На странице каждого модуля приведён фрагмент кода «Минимальный мок».

## Лучшие практики {#best-practices}

- **Тестируйте на самом низком уровне, который доказывает нужное поведение.** Unit-тест
  предпочтительнее модульного теста, а модульный тест предпочтительнее интеграционного для
  одной и той же проверки — при скорости в 1000× выше.
- **Одна проверка на одно поведенческое намерение.** Несколько `expect`
  допустимы; однако несколько намерений в одном тесте затрудняют разбор падений.
- **Настоящий DI для модульных тестов.** Мокирование контейнера скрывает
  ошибки связывания, которые проявятся в продакшене.
- **Настоящий Application для интеграционных тестов.** Мокирование
  жизненного цикла скрывает ошибки порядка инициализации.
- **Откат транзакций для тестов БД.** Быстрее и изолированно. Никакого
  шаблонного кода очистки.
- **`processHandlers: false`** (опционально вместе с `disableGracefulShutdown: true`) в тестовом `Application.create`,
  чтобы пропустить установку обработчиков сигналов `SIGINT`/`SIGTERM`.
- **Запускайте тесты параллельно.** Vitest делает это по умолчанию — сохраняйте
  тесты независимыми (без общего состояния модулей, без общих строк в БД).

## Антипаттерны {#anti-patterns}

- **Мокирование фреймворка.** Если вы мокируете `Application` или
  `Container`, вы тестируете не свой код — вы тестируете
  мок.
- **Использование задержек (sleep) для асинхронности.** Используйте фиктивные таймеры Vitest или
  `await someEvent` — `await delay(100)` порождает нестабильные тесты.
- **Только сквозные (E2E) тесты.** E2E выявляет интеграционные ошибки, но замедляет
  цикл разработки. Спускайте проверки ниже по пирамиде.
- **Тестовые файлы рядом с `dist/`.** Тесты должны запускаться из
  исходников; скомпилированные тесты со временем расходятся с кодом.

## Смотрите также {#see-also}

- [Справочник пакета тестирования](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Тестирование](../titan/testing/overview.md) — руководство на уровне фреймворка
- [Titan / Тестирование / Модули](../titan/testing/modules.md) — рецепты моков по модулям
- [Тестирование Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
