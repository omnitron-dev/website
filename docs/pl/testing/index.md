---
sidebar_position: 1
id: "pl/testing/index"
slug: "/pl/docs/testing"
title: "Przegląd"
description: "Jak testować aplikacje zbudowane na tym stosie — testy jednostkowe, integracyjne, wielośrodowiskowe i E2E."
locale: "pl"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# Testowanie {#testing}

Pragmatyczny przewodnik po testowaniu na tym stosie. Obejmuje cztery
poziomy — od testów jednostkowych pojedynczej klasy po testy E2E
sterujące rzeczywistą aplikacją React przez prawdziwego klienta Netron.

## Piramida testów {#the-pyramid}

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

| Poziom | Zakres | Narzędzie | Szybkość | Kiedy |
| ----- | ---- | ---- | ----- | ---- |
| **Jednostkowy (Unit)** | Pojedyncza klasa / funkcja | Vitest | μs–ms | Czysta logika |
| **Modułowy (Module)** | Graf DI + mocki | Vitest + `Container` / `createTestModule` | ms | Interakcja między serwisami |
| **Integracyjny (Integration)** | Prawdziwa aplikacja, infrastruktura w pamięci | Vitest + narzędzia testowe Titan | dziesiątki ms | Przepływ międzymodułowy |
| **E2E** | Prawdziwy demon, prawdziwy klient | Vitest / Playwright | sekundy | Cały system |

## Narzędzia {#tooling}

| Pakiet | Rola |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | Runner testów. Natywny ESM, TypeScript, szybki. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helpery wielośrodowiskowe + prymitywy asynchroniczne + warstwa testowa specyficzna dla Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatyzacja przeglądarki E2E. Używana przez aplikację webową. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` dla komponentów React wywołujących Netron |
| Testowe bazy danych (fixtures) | Dedykowane bazy PostgreSQL z rzeczywistymi migracjami aplikacji; nigdy baza działającego demona |

Zestawy testów integracyjnych SQL w Omnitron tworzą osobną bazę danych dla każdego zestawu na testowym
serwerze PostgreSQL i usuwają ją po zakończeniu. `pnpm test:ci` zarządza usługami testowymi
dla uruchomienia w całym workspace. Brak serwera testowego jest raportowany jako
pominięcie testu (skip) z podaniem przyczyny; nie stanowi to dowodu poprawnego działania zachowań SQL.

## Gdzie co się znajduje {#what-lives-where}

- **Testy jednostkowe i modułowe** znajdują się obok kodu: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Testy integracyjne** znajdują się w `<package>/test/` lub `<app>/test/`.
- **Testy E2E** znajdują się w `<app>/e2e/` (konwencyjnie Playwright).
- **Testy wydajnościowe i obciążeniowe** w `<package>/benchmark/`.

## Cztery strony {#the-four-pages}

| Strona | Zakres |
| ---- | -------------- |
| [Dokumentacja pakietu testowego](./testing-package.md) | API `@omnitron-dev/testing` — helpery asynchroniczne, adaptery środowisk uruchomieniowych, prymitywy mockowania |
| [Wzorce integracyjne](./integration.md) | `createTestModule`, `Application.create()`, baza danych w pamięci, sztuczne zegary, czyszczenie bazy danych |
| [Testowanie wielośrodowiskowe](./cross-runtime.md) | Ten sam kod testów uruchamiany na Node + Bun + Deno |
| [Testowanie komponentów React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, granice błędów (error boundaries) |

Dodatkowo dokumentacja testowania poszczególnych modułów:
[Titan / Testowanie / Moduły](../titan/testing/modules.md) —
receptury mockowania dla modułów opisanych na tamtej stronie.

## Szybki przegląd — po jednym teście na poziom {#quick-reference--one-test-per-level}

### Jednostkowy {#unit}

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

Bez DI, bez kodu asynchronicznego, bez mocków — same funkcje i ich
asercje.

### Modułowy {#module}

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

Kontener DI jest rzeczywisty; zależności są mockowane za pomocą
mechanizmu nadpisywania (override).

### Integracyjny {#integration}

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

Prawdziwe `Application`, prawdziwe DI, prawdziwy przepływ międzymodułowy — zamockowana jest tylko
najbardziej zewnętrzna integracja (mailer). (`app.resolve()` działa synchronicznie; dla asynchronicznych providerów fabrykujących użyj
`await app.resolveAsync()`.)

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

Prawdziwy demon, prawdziwa aplikacja React, prawdziwa przeglądarka. Najwolniejsza warstwa; uruchamiaj
oszczędnie.

## Mockowanie poszczególnych modułów {#per-module-mocking}

Dla każdego z 17 samodzielnych modułów Titan najprostsza droga do mocka
znajduje się w [Titan / Testowanie / Moduły](../titan/testing/modules.md).
Kilka szybkich odnośników:

| Moduł | Wzorzec |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService z `get: () => ...` |
| `LoggerModule` | `createNullLogger()` z `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite w pamięci lub Postgres z wycofywaniem transakcji (transaction-rollback) |
| `TitanCacheModule` | Tylko L1 w pamięci |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` serwisu JWT zwracający gotowe oświadczenia (claims) |
| `TitanMetricsModule` | magazyn `'memory'`; asercja przez szpiega (spy) `recordTyped` |
| `TitanHealthModule` | Jeden wskaźnik zwracający `'healthy'` |

Każdy moduł udostępnia na swojej stronie fragment „Smallest mock” (najmniejszy mock).

## Dobre praktyki {#best-practices}

- **Testuj na najniższym poziomie, który dowodzi poprawności zachowania.** Test
  jednostkowy wygrywa z testem modułowym, a ten z integracyjnym dla tej
  samej asercji — przy 1000× większej szybkości.
- **Jedna asercja na intencję behawioralną.** Wiele wywołań `expect`
  jest w porządku; wiele intencji w jednym teście utrudnia analizę niepowodzeń.
- **Prawdziwe DI w testach modułowych.** Mockowanie kontenera ukrywa
  błędy powiązań (wiring), które wystąpią na produkcji.
- **Prawdziwe Application w testach integracyjnych.** Mockowanie
  cyklu życia ukrywa błędy kolejności inicjalizacji.
- **Wycofywanie transakcji (transaction-rollback) w testach DB.** Szybsze i odizolowane. Bez
  powtarzalnego kodu czyszczącego.
- **`processHandlers: false`** (opcjonalnie wraz z `disableGracefulShutdown: true`) w testowym `Application.create`,
  aby pominąć rejestrację handlerów sygnałów `SIGINT`/`SIGTERM`.
- **Uruchamiaj testy równolegle.** Vitest robi to domyślnie — utrzymuj
  niezależność testów (brak współdzielonego stanu modułów, brak współdzielonych wierszy w bazie danych).

## Antywzorce {#anti-patterns}

- **Mockowanie frameworka.** Mockowanie `Application` lub
  `Container` oznacza, że nie testujesz swojego kodu —
  testujesz mocka.
- **Używanie `sleep` dla kodu asynchronicznego.** Używaj sztucznych timerów Vitest lub
  `await someEvent` — `await delay(100)` to fabryka niestabilnych testów (flaky tests).
- **Wyłącznie testy end-to-end.** E2E wyłapuje błędy integracji, ale spowalnia
  pętlę programistyczną. Przesuwaj asercje w dół piramidy.
- **Pliki testowe obok `dist/`.** Testy powinny uruchamiać się ze
  źródeł; skompilowane testy rozjeżdżają się z kodem.

## Zobacz też {#see-also}

- [Dokumentacja pakietu testowego](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Testowanie](../titan/testing/overview.md) — przewodnik na poziomie frameworka
- [Titan / Testowanie / Moduły](../titan/testing/modules.md) — receptury mockowania dla poszczególnych modułów
- [Testowanie Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
