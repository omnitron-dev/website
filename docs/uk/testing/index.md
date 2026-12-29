---
sidebar_position: 1
id: "uk/testing/index"
slug: "/uk/docs/testing"
title: "Огляд"
description: "Як тестувати застосунки, побудовані на цьому стеку — юніт-, інтеграційне, кросрантаймове та E2E-тестування."
locale: "uk"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# Тестування {#testing}

Прагматичний посібник із тестування на цьому стеку. Охоплює чотири
рівні — від юніт-тестів окремого класу до E2E-тестів,
які керують реальним React-застосунком через реальний клієнт Netron.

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

| Рівень | Що тестується | Інструмент | Швидкість | Коли використовувати |
| ------ | ------------- | ---------- | --------- | -------------------- |
| **Юніт (Unit)** | Окремий клас / функція | Vitest | мкс–мс | Чиста логіка |
| **Модульний (Module)** | Граф DI + моки | Vitest + `Container` / `createTestModule` | мс | Взаємодія сервісів |
| **Інтеграційний (Integration)** | Реальний застосунок, інфраструктура в пам'яті | Vitest + утиліти тестування Titan | десятки мс | Міжмодульний потік |
| **E2E** | Реальний демон, реальний клієнт | Vitest / Playwright | секунди | Повна система |

## Інструментарій {#tooling}

| Пакет | Роль |
| ----- | ---- |
| [`vitest`](https://vitest.dev/) | Запускач тестів. Нативний ESM, TypeScript, висока швидкість. |
| [`@omnitron-dev/testing`](./testing-package.md) | Кросрантаймові хелпери + асинхронні примітиви + тестова інтеграція для Titan |
| [`@playwright/test`](https://playwright.dev/) | Браузерна автоматизація E2E. Використовується вебзастосунком. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` для React-компонентів, які викликають Netron |
| Бази даних для тестових фікстур | Окремі бази даних PostgreSQL із реальними міграціями застосунку; ніколи не база запущеного демона |

Інтеграційні набори тестів Omnitron SQL створюють окрему базу даних для кожного набору на тестовому
сервері PostgreSQL і видаляють її після завершення. Команда `pnpm test:ci` керує тестовими
сервісами під час повного прогону робочого простору. Відсутній тестовий сервер позначається як
пропущений тест із зазначенням причини; це не свідчить про успішну перевірку SQL-поведінки.

## Де що розміщено {#what-lives-where}

- **Юніт- та модульні тести** розміщуються поруч із кодом: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Інтеграційні тести** розміщуються в `<package>/test/` або `<app>/test/`.
- **E2E-тести** розміщуються в `<app>/e2e/` (за домовленістю використовується Playwright).
- **Тести продуктивності та навантаження** — у `<package>/benchmark/`.

## Чотири основні розділи {#the-four-pages}

| Сторінка | Що охоплює |
| -------- | ---------- |
| [Довідник пакета тестування](./testing-package.md) | API `@omnitron-dev/testing` — асинхронні хелпери, адаптери середовищ виконання, примітиви моків |
| [Патерни інтеграційного тестування](./integration.md) | `createTestModule`, `Application.create()`, БД у пам'яті, фіктивні таймери, очищення бази даних |
| [Кросрантаймове тестування](./cross-runtime.md) | Запуск одного й того самого коду тестів у Node + Bun + Deno |
| [Тестування React-компонентів](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, межі помилок (error boundaries) |

А також довідник із тестування окремих модулів:
[Titan / Тестування / Модулі](../titan/testing/modules.md) —
рецепти моків для модулів, розглянутих на тій сторінці.

## Швидка довідка — по одному тесту на кожен рівень {#quick-reference--one-test-per-level}

### Юніт-тест {#unit}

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

Жодного DI, асинхронності чи моків — лише функції та їхні
очікування.

### Модульний тест {#module}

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

Контейнер DI справжній; залежності замінюються моками через
механізм перевизначення.

### Інтеграційний тест {#integration}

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

Реальний `Application`, реальний DI, реальний міжмодульний потік — імітується лише
найзовнішніша інтеграція (поштовий сервіс). (`app.resolve()` є синхронним; використовуйте
`await app.resolveAsync()` для асинхронних фабричних провайдерів.)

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

Реальний демон, реальний React-застосунок, реальний браузер. Найповільніший рівень; запускайте
вибірково.

## Мокінг окремих модулів {#per-module-mocking}

Для кожного з 17 автономних модулів Titan найпростіший спосіб створити мок
наведено в [Titan / Тестування / Модулі](../titan/testing/modules.md).
Кілька швидких посилань:

| Модуль | Патерн |
| ------ | ------ |
| `ConfigModule` | `useValue` ConfigService із `get: () => ...` |
| `LoggerModule` | `createNullLogger()` з `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite у пам'яті або Postgres із відкотом транзакцій |
| `TitanCacheModule` | Лише L1-кеш у пам'яті |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT-сервіс, що повертає заздалегідь підготовлені claims |
| `TitanMetricsModule` | Сховище `'memory'`; перевірка через spy-функцію `recordTyped` |
| `TitanHealthModule` | Один індикатор, що повертає `'healthy'` |

Кожен модуль має фрагмент «Найменший мок» на своїй сторінці.

## Найкращі практики {#best-practices}

- **Тестуйте на найнижчому рівні, який підтверджує поведінку.** Для однієї
  і тієї самої перевірки юніт-тест кращий за модульний, а модульний кращий за
  інтеграційний — і працює у 1000 разів швидше.
- **Одна перевірка на один поведінковий намір.** Кілька `expect`
  допустимі; кілька різних намірів в одному тесті ускладнюють аналіз збоїв.
- **Реальний DI для модульних тестів.** Мокінг контейнера приховує
  помилки зв'язування, які проявляться у продакшені.
- **Реальний Application для інтеграційних тестів.** Мокінг
  життєвого циклу приховує помилки порядку ініціалізації.
- **Відкіт транзакцій для тестів БД.** Швидше та ізольовано. Жодного
  шаблонного коду для очищення.
- **`processHandlers: false`** (за потреби разом із `disableGracefulShutdown: true`) у тестовому виклику `Application.create`,
  щоб пропустити встановлення обробників сигналів `SIGINT`/`SIGTERM`.
- **Запускайте тести паралельно.** Vitest робить це типово — підтримуйте
  незалежність тестів (жодного спільного стану модулів, жодних спільних рядків у БД).

## Антипатерни {#anti-patterns}

- **Мокінг фреймворку.** Мокінг `Application` або
  `Container` означає, що ви тестуєте не свій код, а
  власний мок.
- **Затримки через sleep для асинхронності.** Використовуйте фіктивні таймери Vitest або
  `await someEvent` — `await delay(100)` створює нестабільні тести.
- **Лише E2E-тести.** E2E виявляють інтеграційні помилки, але сповільнюють
  цикл розробки. Переносьте перевірки нижче за пірамідою.
- **Тестові файли поруч із `dist/`.** Тести мають запускатися з
  вихідного коду; скомпільовані тести втрачають актуальність.

## Дивіться також {#see-also}

- [Довідник пакета тестування](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Тестування](../titan/testing/overview.md) — посібник на рівні фреймворку
- [Titan / Тестування / Модулі](../titan/testing/modules.md) — рецепти моків для окремих модулів
- [Тестування Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
