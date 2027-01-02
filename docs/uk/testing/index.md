---
sidebar_position: 1
id: "uk/testing/index"
slug: "/uk/docs/testing"
title: "Огляд"
description: "Як тестувати застосунки на цьому стеку — юніт-, інтеграційні, кросрантаймні та E2E-тести."
locale: "uk"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# Тестування {#testing}

Прагматичний посібник із тестування на цьому стеку. Охоплює чотири рівні — від юніт-тестів окремого класу до E2E-тестів, які керують реальним React-застосунком через реальний клієнт Netron.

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
| ----- | ---- | ---- | ----- | ---- |
| **Юніт** | Окремий клас / функція | Vitest | мкс–мс | Чиста логіка |
| **Модульний** | Граф DI + моки | Vitest + `Container` / `createTestModule` | мс | Взаємодія сервісів |
| **Інтеграційний** | Реальний застосунок, інфраструктура в пам'яті | Vitest + утиліти тестування Titan | десятки мс | Міжмодульні сценарії |
| **E2E** | Реальний демон, реальний клієнт | Vitest / Playwright | секунди | Уся система загалом |

## Інструментарій {#tooling}

| Пакет | Призначення |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | Засіб запуску тестів. Нативний ESM, TypeScript, висока швидкість. |
| [`@omnitron-dev/testing`](./testing-package.md) | Кросрантаймні хелпери + асинхронні примітиви + допоміжні засоби тестування для Titan |
| [`@playwright/test`](https://playwright.dev/) | Автоматизація браузера для E2E-тестів. Використовується вебзастосунком. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` для React-компонентів, що викликають Netron |
| Бази даних тестових фікстур | Виділені бази даних PostgreSQL із реальними міграціями застосунку; у жодному разі не база даних запущеного демона |

Інтеграційні набори SQL-тестів Omnitron створюють окрему базу даних для кожного набору на тестовому сервері PostgreSQL і видаляють її після завершення. Команда `pnpm test:ci` керує тестовими сервісами під час повного прогону робочої області. Відсутність тестового сервера позначається як пропуск тесту (skip) із зазначенням причини; це не свідчить про те, що SQL-поведінка пройшла перевірку.

## Де що розташовано {#what-lives-where}

- **Юніт- і модульні тести** розташовуються поруч із кодом: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Інтеграційні тести** розташовуються в `<package>/test/` або `<app>/test/`.
- **E2E-тести** розташовуються в `<app>/e2e/` (за домовленістю використовується Playwright).
- **Тести продуктивності та навантаження** розташовуються в `<package>/benchmark/`.

## Чотири основні сторінки {#the-four-pages}

| Сторінка | Що охоплює |
| ---- | -------------- |
| [Довідник пакета тестування](./testing-package.md) | API `@omnitron-dev/testing` — асинхронні хелпери, адаптери середовища виконання, примітиви для моків |
| [Патерни інтеграційного тестування](./integration.md) | `createTestModule`, `Application.create()`, БД у пам'яті, фіктивні таймери, очищення бази даних |
| [Кросрантаймне тестування](./cross-runtime.md) | Запуск одного й того самого коду тестів на Node + Bun + Deno |
| [Тестування React-компонентів](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, межі помилок (error boundaries) |

А також довідник із тестування окремих модулів:
[Titan / Тестування / Модулі](../titan/testing/modules.md) —
рецепти створення моків для модулів, описаних на цій сторінці.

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

Жодного DI, асинхронності чи моків — лише функції та очікувані результати.

### Модульний {#module}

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

Контейнер DI реальний; залежності замінено моками через механізм перевизначення.

### Інтеграційний {#integration}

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

Реальний `Application`, реальний DI, реальний міжмодульний сценарій — підмінено лише найзовнішнішу інтеграцію (поштовий сервіс). (`app.resolve()` є синхронним; для асинхронних фабричних провайдерів використовуйте `await app.resolveAsync()`.)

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

Реальний демон, реальний React-застосунок, реальний браузер. Найповільніший рівень; запускайте вибірково.

## Мокінг окремих модулів {#per-module-mocking}

Для кожного зі 17 автономних модулів Titan найпростіший спосіб створити мок описано на сторінці [Titan / Тестування / Модулі](../titan/testing/modules.md).
Кілька швидких орієнтирів:

| Модуль | Патерн |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService із `get: () => ...` |
| `LoggerModule` | `createNullLogger()` із `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite у пам'яті або Postgres із відкатом транзакцій |
| `TitanCacheModule` | Лише L1 у пам'яті |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT-сервіс, що повертає заздалегідь підготовлені claims |
| `TitanMetricsModule` | Сховище `'memory'`; перевірка через spy-обгортку на `recordTyped` |
| `TitanHealthModule` | Один індикатор, що повертає `'healthy'` |

На сторінці кожного модуля наведено фрагмент «Найменший мок».

## Найкращі практики {#best-practices}

- **Тестуйте на найнижчому рівні, який доводить потрібну поведінку.** Для тієї самої перевірки юніт-тест кращий за модульний, а модульний кращий за інтеграційний — і виконується у 1000 разів швидше.
- **Одне твердження на один поведінковий намір.** Кілька викликів `expect` — це нормально; кілька різних намірів в одному тесті ускладнюють аналіз збоїв.
- **Реальний DI для модульних тестів.** Мокінг контейнера приховує помилки зв'язування залежностей, які проявляться в продакшені.
- **Реальний Application для інтеграційних тестів.** Мокінг життєвого циклу приховує помилки порядку ініціалізації.
- **Відкат транзакцій для тестів БД.** Швидше та ізольовано. Жодного шаблонного коду для очищення.
- **`processHandlers: false`** (опціонально разом із `disableGracefulShutdown: true`) у тестовому `Application.create`, щоб пропустити встановлення обробників сигналів `SIGINT`/`SIGTERM`.
- **Запускайте тести паралельно.** Vitest робить це за замовчуванням — зберігайте тести незалежними (без спільного стану модулів, без спільних рядків у БД).

## Антипатерни {#anti-patterns}

- **Мокінг фреймворку.** Якщо ви мокаєте `Application` або `Container`, то тестуєте не власний код, а мок.
- **Очікування через таймер для асинхронного коду.** Використовуйте фіктивні таймери Vitest або `await someEvent` — `await delay(100)` є джерелом нестабільних (flaky) тестів.
- **Лише E2E-тести.** E2E виявляє інтеграційні помилки, але сповільнює цикл розробки. Переносьте перевірки нижче по піраміді.
- **Файли тестів поруч із `dist/`.** Тести мають запускатися з вихідного коду; скомпільовані тести з часом розсинхронізуються.

## Див. також {#see-also}

- [Довідник пакета тестування](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Тестування](../titan/testing/overview.md) — посібник на рівні фреймворку
- [Titan / Тестування / Модулі](../titan/testing/modules.md) — рецепти моків для окремих модулів
- [Тестування Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
