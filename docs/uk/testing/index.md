---
sidebar_position: 1
id: "uk/testing/index"
slug: "/uk/docs/testing"
title: "Огляд"
description: "Як тестувати застосунки на цьому стеку — юніт-, інтеграційне, кросрантаймне та E2E-тестування."
locale: "uk"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# Тестування {#testing}

Прагматичний посібник із тестування на цьому стеку. Охоплює чотири
рівні — від юніт-тестів окремого класу до E2E-тестів, що керують
реальним React-застосунком через реальний клієнт Netron.

## Піраміда {#the-pyramid}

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
| **Модульний** | DI-граф + моки | Vitest + `Container` / `createTestModule` | мс | Взаємодія сервісів |
| **Інтеграційний** | Реальний застосунок, інфраструктура в пам'яті | Vitest + утиліти тестування Titan | десятки мс | Міжмодульний потік |
| **E2E** | Реальний демон, реальний клієнт | Vitest / Playwright | секунди | Повна система |

## Інструментарій {#tooling}

| Пакет | Роль |
| ----- | ---- |
| [`vitest`](https://vitest.dev/) | Тест-раннер. Нативний ESM, TypeScript, висока швидкість. |
| [`@omnitron-dev/testing`](./testing-package.md) | Кросрантаймні хелпери + асинхронні примітиви + тестові зв'язки для Titan |
| [`@playwright/test`](https://playwright.dev/) | E2E-автоматизація браузера. Використовується у вебзастосунку. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` для React-компонентів, які викликають Netron |
| Бази даних для тестових фікстур | Окремі бази даних PostgreSQL із реальними міграціями застосунку; ніколи не використовується база даних запущеного демона |

SQL-інтеграційні набори тестів Omnitron створюють окрему базу даних для кожного набору на тестовому сервері PostgreSQL і видаляють її після завершення. Команда `pnpm test:ci` керує тестовими сервісами для повного прогону робочої області. Відсутність тестового сервера позначається як пропуск (skip) із поясненням причини; це не є підтвердженням коректної роботи SQL-логіки.

## Що де розташоване {#what-lives-where}

- **Юніт- та модульні тести** розташовуються поруч із кодом: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Інтеграційні тести** розташовуються в `<package>/test/` або `<app>/test/`.
- **E2E-тести** розташовуються в `<app>/e2e/` (за домовленістю використовується Playwright).
- **Тести продуктивності та навантаження** — у `<package>/benchmark/`.

## Чотири основні сторінки {#the-four-pages}

| Сторінка | Що охоплює |
| -------- | ---------- |
| [Довідник пакета тестування](./testing-package.md) | API `@omnitron-dev/testing` — асинхронні хелпери, адаптери середовищ виконання, примітиви мокування |
| [Патерни інтеграційного тестування](./integration.md) | `createTestModule` + `createApplication()`, БД у пам'яті, фіктивні таймери, очищення баз даних |
| [Кросрантаймне тестування](./cross-runtime.md) | Запуск одного й того самого вихідного коду тестів у Node + Bun + Deno |
| [Тестування React-компонентів](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, межі помилок (error boundaries) |

А також довідник із тестування окремих модулів:
[Titan / Тестування / Модулі](../titan/testing/modules.md) —
рецепти моків для модулів, розглянутих на тій сторінці.

## Швидкий довідник — по одному тесту на рівень {#quick-reference--one-test-per-level}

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

Без DI, без асинхронності, без моків — лише функції та
очікування щодо їхньої роботи.

### Модульний {#module}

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

DI-контейнер реальний; залежності підміняються моками через
механізм перевизначення.

### Інтеграційний {#integration}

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

Реальний `Application`, реальний DI, реальний міжмодульний потік — імітується лише
найзовнішня інтеграція (поштовий сервіс).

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

Реальний демон, реальний React-застосунок, реальний браузер. Найповільніший рівень; запускайте
вибірково.

## Мокування окремих модулів {#per-module-mocking}

Для кожного із 17 автономних модулів Titan найдешевший шлях до моку
наведено у [Titan / Тестування / Модулі](../titan/testing/modules.md).
Кілька швидких посилань:

| Модуль | Патерн |
| ------ | ------ |
| `ConfigModule` | `useValue` для ConfigService із `get: () => ...` |
| `LoggerModule` | `createNullLogger()` з `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite у пам'яті або Postgres із відкатом транзакцій |
| `TitanCacheModule` | Лише рівень L1 у пам'яті |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` для JWT-сервісу, що повертає заздалегідь визначені клейми |
| `TitanMetricsModule` | Сховище `'memory'`; перевірка через шпигун на `recordTyped` |
| `TitanHealthModule` | Один індикатор, що повертає `'healthy'` |

Для кожного модуля на відповідній сторінці наведено фрагмент «Найменший мок».

## Найкращі практики {#best-practices}

- **Тестуйте на найнижчому рівні, який доводить потрібну поведінку.** Юніт-тест
  кращий за модульний тест, а модульний — за інтеграційний для тієї самої
  перевірки — при швидкості, вищій у 1000×.
- **Одна перевірка на один поведінковий намір.** Кілька викликів `expect` — це
  нормально; кілька різних намірів в одному тесті ускладнюють читання звітів про помилки.
- **Реальний DI для модульних тестів.** Мокування контейнера маскує
  помилки зв'язування залежностей, які проявляться у продакшені.
- **Реальний Application для інтеграційних тестів.** Мокування
  життєвого циклу приховує помилки порядку ініціалізації.
- **Відкат транзакцій для тестів БД.** Швидше та ізольовано. Жодного
  шаблонного коду для очищення.
- **`disableGracefulShutdown: true`** при виклику `Application.create` у тестах,
  щоб пропустити реєстрацію обробників сигналів.
- **Запускайте тести паралельно.** Vitest робить це за замовчуванням — зберігайте
  тести незалежними (без спільного стану модулів і без спільних рядків у БД).

## Антипатерни {#anti-patterns}

- **Мокування фреймворку.** Мокування `Application` або
  `Container` означає, що ви тестуєте не свій код, а
  власний мок.
- **Затримки для очікування асинхронності.** Використовуйте фіктивні таймери Vitest або
  `await someEvent` — `await delay(100)` породжує нестабільні тести.
- **Тільки E2E.** E2E виявляє інтеграційні баги, але сповільнює
  цикл розробки. Переносьте перевірки нижче по піраміді.
- **Тестові файли поруч із `dist/`.** Тести мають запускатися з
  вихідного коду; скомпільовані тести втрачають актуальність.

## Див. також {#see-also}

- [Довідник пакета тестування](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Тестування](../titan/testing/overview.md) — посібник на рівні фреймворку
- [Titan / Тестування / Модулі](../titan/testing/modules.md) — рецепти моків для окремих модулів
- [Тестування Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
