---
sidebar_position: 1
id: "ru/testing/index"
slug: "/ru/docs/testing"
title: "Обзор"
description: "Как тестировать приложения на этом стеке — юнит-, интеграционные, кросс-рантайм и E2E-тесты."
locale: "ru"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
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
| **Юнит (Unit)** | Отдельный класс / функция | Vitest | мкс–мс | Чистая логика |
| **Модуль (Module)** | Граф DI + моки | Vitest + `Application.create({ overrides })` | мс | Взаимодействие сервисов |
| **Интеграция (Integration)** | Реальное приложение, инфраструктура в памяти | Vitest + утилиты тестирования Titan | десятки мс | Межмодульный поток |
| **E2E** | Реальный демон, реальный клиент | Vitest / Playwright | секунды | Вся система целиком |

## Инструменты {#tooling}

| Пакет | Назначение |
| ----- | ---------- |
| [`vitest`](https://vitest.dev/) | Тест-раннер. Нативный ESM, TypeScript, высокая скорость. |
| [`@omnitron-dev/testing`](./testing-package.md) | Кросс-рантайм хелперы + асинхронные примитивы + тестовые связки для Titan |
| [`@playwright/test`](https://playwright.dev/) | E2E-автоматизация браузера. Используется веб-приложением. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` для React-компонентов, вызывающих Netron |
| Базы данных для тестовых фикстур | Выделенные базы данных PostgreSQL с реальными миграциями приложения; никогда не база работающего демона |

Наборы SQL-интеграционных тестов Omnitron создают отдельную базу данных для каждого набора
на тестовом сервере PostgreSQL и удаляют её после завершения. `pnpm test:ci` управляет
тестовыми сервисами для полного прогона по всему воркспейсу. Отсутствующий тестовый сервер
отображается как пропуск теста с указанием причины; это не является подтверждением того, что SQL-поведение работает корректно.

## Где что находится {#what-lives-where}

- **Юнит- и модульные тесты** располагаются рядом с кодом: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Интеграционные тесты** находятся в `<package>/test/` или `<app>/test/`.
- **E2E-тесты** находятся в `<app>/e2e/` (по соглашению для Playwright).
- **Тесты производительности и нагрузочные тесты** — в `<package>/benchmark/`.

## Четыре страницы {#the-four-pages}

| Страница | Что охватывает |
| -------- | -------------- |
| [Справочник по пакету тестирования](./testing-package.md) | API `@omnitron-dev/testing` — асинхронные хелперы, адаптеры рантаймов, примитивы для моков |
| [Паттерны интеграционного тестирования](./integration.md) | `Application.create({ overrides })`, БД в памяти, фиктивные таймеры, откат транзакций |
| [Кросс-рантайм тестирование](./cross-runtime.md) | Запуск одного и того же исходного кода тестов в Node + Bun + Deno |
| [Тестирование React-компонентов](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, предохранители (error boundaries) |

А также справочник по тестированию отдельных модулей:
[Titan / Тестирование / Модули](../titan/testing/modules.md) —
рецепты моков для модулей, рассмотренных на этой странице.

## Краткая шпаргалка — по одному тесту на уровень {#quick-reference--one-test-per-level}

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

Контейнер DI настоящий; зависимости заменены моками через механизм
переопределений.

### Интеграционные тесты {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:   [AppModule],
      overrides: [{ provide: MAILER_TOKEN, useClass: FakeMailer }],
      disableGracefulShutdown: true,
    });
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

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

Настоящее `Application`, настоящий DI, настоящий межмодульный сценарий — подменяется только
самая внешняя интеграция (почтовый сервис).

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

Реальный демон, реальное React-приложение, реальный браузер. Самый медленный уровень; запускайте
его экономно.

## Моки для отдельных модулей {#per-module-mocking}

Для каждого из 14 модулей Titan самый простой способ создать мок
описан в разделе [Titan / Тестирование / Модули](../titan/testing/modules.md).
Несколько быстрых ссылок:

| Модуль | Паттерн |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService с `get: () => ...` |
| `LoggerModule` | `createNullLogger()` из `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite в памяти или Postgres с откатом транзакций |
| `TitanCacheModule` | Только кэш L1 в памяти |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT-сервис, возвращающий заранее заданные claims |
| `TitanMetricsModule` | Хранилище `'memory'`; проверка через spy на `recordTyped` |
| `TitanHealthModule` | Один индикатор, возвращающий `'healthy'` |

Для каждого модуля на соответствующей странице приведён фрагмент кода «Минимальный мок».

## Лучшие практики {#best-practices}

- **Тестируйте на самом низком уровне, который доказывает корректность поведения.** Юнит-тест
  лучше модульного, а модульный лучше интеграционного для одной и той же
  проверки — при скорости в 1000 раз выше.
- **Одна проверка поведения на тест.** Несколько `expect`
  допустимы, но проверка нескольких сценариев поведения в одном тесте затрудняет анализ падений.
- **Настоящий DI для модульных тестов.** Мокирование контейнера скрывает
  ошибки связывания зависимостей, которые проявятся в продакшене.
- **Настоящее `Application` для интеграционных тестов.** Мокирование
  жизненного цикла скрывает ошибки порядка инициализации.
- **Откат транзакций для тестов БД.** Быстрее и изолированнее. Без
  шаблонного кода очистки.
- **`disableGracefulShutdown: true`** в тестовом `Application.create`,
  чтобы пропустить установку обработчиков сигналов.
- **Запускайте тесты параллельно.** Vitest делает это по умолчанию — поддерживайте
  независимость тестов (никакого общего состояния модулей и никаких общих строк в БД).

## Антипаттерны {#anti-patterns}

- **Мокирование фреймворка.** Мокируя `Application` или
  `Container`, вы тестируете не свой код — вы
  тестируете мок.
- **Ожидание через sleep для асинхронного кода.** Используйте фиктивные таймеры Vitest или
  `await someEvent` — `await delay(100)` создаёт нестабильные тесты.
- **Только end-to-end тесты.** E2E выявляет интеграционные ошибки, но замедляет
  цикл разработки. Спускайте проверки ниже по пирамиде.
- **Тестовые файлы рядом с `dist/`.** Тесты должны запускаться из
  исходников; скомпилированные тесты со временем расходятся с актуальным кодом.

## Смотрите также {#see-also}

- [Справочник по пакету тестирования](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Тестирование](../titan/testing/overview.md) — руководство на уровне фреймворка
- [Titan / Тестирование / Модули](../titan/testing/modules.md) — рецепты моков для каждого модуля
- [Тестирование Netron в React](../frontend/netron/testing.md) — `TestNetronProvider`
