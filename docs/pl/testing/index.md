---
sidebar_position: 1
id: "pl/testing/index"
slug: "/pl/docs/testing"
title: "Przegląd"
description: "Jak testować aplikacje zbudowane na tym stosie — testy jednostkowe, integracyjne, międzyśrodowiskowe i E2E."
locale: "pl"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# Testowanie {#testing}

Pragmatyczny przewodnik po testowaniu w tym stosie technologicznym. Obejmuje cztery poziomy — od testów jednostkowych pojedynczej klasy po testy E2E sterujące rzeczywistą aplikacją React za pośrednictwem rzeczywistego klienta Netron.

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
| **Jednostkowy** | Pojedyncza klasa / funkcja | Vitest | μs–ms | Czysta logika |
| **Modułowy** | Graf DI + mocki | Vitest + `Container` / `createTestModule` | ms | Interakcja między serwisami |
| **Integracyjny** | Rzeczywista aplikacja, infrastruktura w pamięci | Vitest + narzędzia testowe Titan | dziesiątki ms | Przepływ między modułami |
| **E2E** | Rzeczywisty demon, rzeczywisty klient | Vitest / Playwright | sekundy | Cały system |

## Narzędzia {#tooling}

| Pakiet | Rola |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | Runner testów. Natywny ESM, TypeScript, wysoka wydajność. |
| [`@omnitron-dev/testing`](./testing-package.md) | Pomocniki międzyśrodowiskowe + prymitywy asynchroniczne + integracja testowa specyficzna dla Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatyzacja przeglądarki na potrzeby testów E2E. Wykorzystywana przez aplikację webową. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` dla komponentów React wywołujących Netron |
| Testowe bazy danych | Dedykowane bazy PostgreSQL z rzeczywistymi migracjami aplikacji; nigdy baza danych działającego demona |

Zestawy testów integracyjnych SQL w Omnitron tworzą osobną bazę danych dla każdego zestawu na testowym serwerze PostgreSQL i usuwają ją po zakończeniu. Polecenie `pnpm test:ci` zarządza usługami testowymi dla pełnego uruchomienia w obrębie przestrzeni roboczej. Brak serwera testowego jest raportowany jako pominięcie z podaniem przyczyny; nie stanowi to dowodu poprawnego działania logiki SQL.

## Co gdzie się znajduje {#what-lives-where}

- **Testy jednostkowe i modułowe** znajdują się obok kodu źródłowego: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Testy integracyjne** znajdują się w `<package>/test/` lub `<app>/test/`.
- **Testy E2E** znajdują się w `<app>/e2e/` (zgodnie z konwencją Playwright).
- **Testy wydajnościowe i obciążeniowe** w `<package>/benchmark/`.

## Cztery strony {#the-four-pages}

| Strona | Zakres tematyczny |
| ---- | -------------- |
| [Dokumentacja pakietu testowego](./testing-package.md) | API `@omnitron-dev/testing` — pomocniki asynchroniczne, adaptery środowisk uruchomieniowych, prymitywy mockowania |
| [Wzorce integracyjne](./integration.md) | `createTestModule` + `createApplication()`, baza danych w pamięci, fałszywe zegary, czyszczenie bazy danych |
| [Testowanie międzyśrodowiskowe](./cross-runtime.md) | Ten sam kod źródłowy testów uruchamiany na Node + Bun + Deno |
| [Testowanie komponentów React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, granice błędów |

Ponadto dokumentacja testowania poszczególnych modułów:
[Titan / Testowanie / Moduły](../titan/testing/modules.md) —
gotowe przepisy na mocki dla modułów opisanych na tej stronie.

## Szybki przegląd — po jednym teście na każdy poziom {#quick-reference--one-test-per-level}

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

Bez DI, bez kodu asynchronicznego, bez mocków — tylko funkcje i oczekiwania wobec nich.

### Modułowy {#module}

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

Kontener DI jest rzeczywisty; zależności są mockowane za pomocą mechanizmu nadpisywania.

### Integracyjny {#integration}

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

Rzeczywiste `Application`, rzeczywiste DI, rzeczywisty przepływ między modułami — sfałszowana jest jedynie najbardziej zewnętrzna integracja (mailer).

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

Rzeczywisty demon, rzeczywista aplikacja React, rzeczywista przeglądarka. Najwolniejsza warstwa; uruchamiaj oszczędnie.

## Mockowanie poszczególnych modułów {#per-module-mocking}

Dla każdego z 17 samodzielnych modułów Titan najprostszy sposób przygotowania mocka znajduje się w [Titan / Testowanie / Moduły](../titan/testing/modules.md).
Kilka szybkich odnośników:

| Moduł | Wzorzec |
| ------ | ------- |
| `ConfigModule` | `useValue` dla ConfigService z `get: () => ...` |
| `LoggerModule` | `createNullLogger()` z `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite w pamięci lub Postgres z wycofywaniem transakcji |
| `TitanCacheModule` | Wyłącznie pamięć podręczna L1 w pamięci |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` dla serwisu JWT zwracającego predefiniowane roszczenia |
| `TitanMetricsModule` | Magazyn `'memory'`; asercje przez szpiega na `recordTyped` |
| `TitanHealthModule` | Jeden wskaźnik zwracający `'healthy'` |

Każdy moduł zawiera na swojej stronie fragment kodu „Najmniejszy mock”.

## Dobre praktyki {#best-practices}

- **Testuj na najniższym poziomie, który potwierdza dane zachowanie.** Test jednostkowy jest lepszy niż test modułowy, a ten z kolei niż test integracyjny dla tej samej asercji — przy 1000× większej szybkości.
- **Jedna asercja na jedną intencję zachowania.** Wiele wywołań `expect` jest w porządku; kilka intencji w jednym teście utrudnia analizę błędów.
- **Rzeczywiste DI w testach modułowych.** Mockowanie kontenera maskuje błędy konfiguracji powiązań, które ujawnią się na produkcji.
- **Rzeczywiste Application w testach integracyjnych.** Mockowanie cyklu życia maskuje błędy kolejności inicjalizacji.
- **Wycofywanie transakcji w testach bazy danych.** Szybsze i izolowane. Bez zbędnego kodu czyszczącego.
- **`disableGracefulShutdown: true`** w testowym `Application.create`, aby pominąć rejestrację obsługiwaczy sygnałów.
- **Uruchamiaj testy równolegle.** Vitest robi to domyślnie — dbaj o niezależność testów (brak współdzielonego stanu modułów, brak współdzielonych wierszy w bazie danych).

## Antywzorce {#anti-patterns}

- **Mockowanie frameworka.** Mockowanie `Application` lub `Container` oznacza, że nie testujesz swojego kodu — testujesz mock.
- **Usypianie dla kodu asynchronicznego.** Używaj fałszywych timerów Vitest lub `await someEvent` — `await delay(100)` to prosta droga do niestabilnych testów.
- **Wyłącznie testy end-to-end.** E2E wyłapuje błędy integracji, ale spowalnia pętlę deweloperską. Przesuwaj asercje w dół piramidy.
- **Pliki testowe obok `dist/`.** Testy powinny działać ze źródeł; skompilowane testy szybko się rozjeżdżają.

## Zobacz też {#see-also}

- [Dokumentacja pakietu testowego](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Testowanie](../titan/testing/overview.md) — przewodnik na poziomie frameworka
- [Titan / Testowanie / Moduły](../titan/testing/modules.md) — przepisy na mocki dla poszczególnych modułów
- [Testowanie Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
