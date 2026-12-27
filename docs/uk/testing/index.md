---
sidebar_position: 1
id: "uk/testing/index"
slug: "/uk/docs/testing"
title: "Огляд"
description: "Як тестувати застосунки, побудовані на цьому стеку — юніт-, інтеграційне, міжсередовищне та E2E-тестування."
locale: "uk"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Тестування {#testing}

Прагматичний посібник із тестування на цьому стеку. Охоплює чотири рівні — від юніт-тестів окремого класу до E2E-тестів, які керують реальним застосунком React через реальний клієнт Netron.

## Піраміда тестування {#the-pyramid}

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

| Рівень | Що тестується | Інструмент | Швидкість | Коли застосовувати |
| ------ | ------------- | ---------- | --------- | ------------------ |
| **Юніт** | Окремий клас / функція | Vitest | мкс–мс | Чиста логіка |
| **Модульне** | Граф DI + моки | Vitest + `Application.create({ overrides })` | мс | Взаємодія сервісів |
| **Інтеграційне** | Реальний застосунок, інфраструктура в пам'яті | Vitest + утиліти тестування Titan | десятки мс | Міжмодульний потік |
| **E2E** | Реальний демон, реальний клієнт | Vitest / Playwright | секунди | Уся система |

## Інструментарій {#tooling}

| Пакет | Роль |
| ----- | ---- |
| [`vitest`](https://vitest.dev/) | Виконавець тестів. Нативний ESM, TypeScript, висока швидкість. |
| [`@omnitron-dev/testing`](./testing-package.md) | Міжсередовищні хелпери + асинхронні примітиви + зв'язка для тестування Titan |
| [`@playwright/test`](https://playwright.dev/) | Автоматизація браузера для E2E. Використовується вебзастосунком. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` для компонентів React, що викликають Netron |
| Бази даних тестових фікстур | Виділені бази даних PostgreSQL із реальними міграціями застосунку; ніколи не використовуйте базу даних запущеного демона |

Набори SQL-інтеграційних тестів Omnitron створюють окрему базу даних для кожного набору на тестовому сервері PostgreSQL і видаляють її після завершення. Команда `pnpm test:ci` керує тестовими сервісами під час повного запуску робочої області. Відсутній тестовий сервер позначається як пропуск із зазначенням причини; це не є підтвердженням того, що поведінка SQL працює коректно.

## Де що розміщено {#what-lives-where}

- **Юніт- і модульні тести** розміщуються поруч із кодом: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Інтеграційні тести** розміщуються в `<package>/test/` або `<app>/test/`.
- **E2E-тести** розміщуються в `<app>/e2e/` (за домовленістю використовується Playwright).
- **Тести продуктивності та навантаження** — у `<package>/benchmark/`.

## Чотири сторінки {#the-four-pages}

| Сторінка | Що охоплює |
| -------- | ---------- |
| [Довідник пакета тестування](./testing-package.md) | API `@omnitron-dev/testing` — асинхронні хелпери, адаптери середовищ виконання, мок-примітиви |
| [Патерни інтеграційного тестування](./integration.md) | `Application.create({ overrides })`, БД у пам'яті, фіктивні таймери, відкат транзакцій |
| [Міжсередовищне тестування](./cross-runtime.md) | Запуск одного й того ж вихідного коду тестів на Node + Bun + Deno |
| [Тестування компонентів React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, межі помилок (error boundaries) |

Плюс довідник із тестування для окремих модулів:
[Titan / Тестування / Модулі](../titan/testing/modules.md) —
рецепти моків для модулів, розглянутих на цій сторінці.

## Короткий довідник — по одному тесту на кожен рівень {#quick-reference--one-test-per-level}

### Юніт {#unit}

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

Жодного DI, жодної асинхронності, жодних моків — лише функції та перевірки очікуваних результатів.

### Модульне {#module}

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

Контейнер DI реальний; залежності замінені моками через механізм перевизначення (override).

### Інтеграційне {#integration}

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

Реальний `Application`, реальний DI, реальний міжмодульний потік — імітується лише найзовнішніша інтеграція (поштовий сервіс).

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

Реальний демон, реальний застосунок React, реальний браузер. Найповільніший рівень; запускайте його помірно.

## Мокування окремих модулів {#per-module-mocking}

Для кожного з 14 модулів Titan найдешевший спосіб створити мок описано на сторінці [Titan / Тестування / Модулі](../titan/testing/modules.md).
Кілька швидких посилань:

| Модуль | Патерн |
| ------ | ------ |
| `ConfigModule` | `useValue` ConfigService із `get: () => ...` |
| `LoggerModule` | `createNullLogger()` із `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite у пам'яті або Postgres із відкатом транзакцій |
| `TitanCacheModule` | Лише L1-кеш у пам'яті |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT-сервіс, що повертає заздалегідь підготовлені claims |
| `TitanMetricsModule` | Сховище `'memory'`; перевірка через шпигуна (spy) на `recordTyped` |
| `TitanHealthModule` | Один індикатор, що повертає `'healthy'` |

Кожен модуль на своїй сторінці містить фрагмент «Найменший мок».

## Найкращі практики {#best-practices}

- **Тестуйте на найнижчому рівні, який доводить поведінку.** Для однієї й тієї самої перевірки юніт-тест кращий за модульний, а модульний — за інтеграційний, причому зі швидкістю в 1000× вище.
- **Одна перевірка на один поведінковий намір.** Кілька `expect` — це нормально; кілька різних намірів в одному тесті ускладнюють аналіз помилок.
- **Використовуйте реальний DI у модульних тестах.** Мокування контейнера приховує помилки зв'язування залежностей, які проявляться в продакшені.
- **Використовуйте реальний Application в інтеграційних тестах.** Мокування життєвого циклу приховує помилки порядку ініціалізації.
- **Використовуйте відкат транзакцій для тестів БД.** Це швидше й ізольовано — без шаблонного коду очищення.
- **`disableGracefulShutdown: true`** у тестовому `Application.create`, щоб пропустити встановлення обробників сигналів.
- **Запускайте тести паралельно.** Vitest робить це за замовчуванням — зберігайте тести незалежними (без спільного стану модулів і без спільних рядків у БД).

## Антипатерни {#anti-patterns}

- **Мокування фреймворку.** Мокування `Application` або `Container` означає, що ви тестуєте не свій код, а мок.
- **Очікування через sleep для асинхронного коду.** Використовуйте фіктивні таймери Vitest або `await someEvent` — `await delay(100)` є джерелом нестабільних тестів.
- **Лише end-to-end тести.** E2E виявляє інтеграційні помилки, але сповільнює цикл розробки. Опускайте перевірки вниз по піраміді.
- **Тестові файли поруч із `dist/`.** Тести мають запускатися з вихідного коду; скомпільовані тести з часом розходяться з ним.

## Дивіться також {#see-also}

- [Довідник пакета тестування](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Тестування](../titan/testing/overview.md) — посібник рівня фреймворку
- [Titan / Тестування / Модулі](../titan/testing/modules.md) — рецепти моків для кожного модуля
- [Тестування Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
