---
sidebar_position: 1
id: "pl/testing/index"
slug: "/pl/docs/testing"
title: "Przegląd"
description: "Jak testować aplikacje zbudowane na tym stosie — testy jednostkowe, integracyjne, międzyśrodowiskowe i E2E."
locale: "pl"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# Testowanie {#testing}

Praktyczny przewodnik po testowaniu na tym stosie. Obejmuje cztery
poziomy — od testów jednostkowych pojedynczej klasy po testy E2E
sterujące rzeczywistą aplikacją React za pośrednictwem rzeczywistego klienta Netron.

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

| Poziom | Co | Narzędzie | Szybkość | Kiedy |
| ------ | -- | --------- | -------- | ----- |
| **Jednostkowe** | Pojedyncza klasa / funkcja | Vitest | μs–ms | Czysta logika |
| **Modułowe** | Graf DI + mocki | Vitest + `Container` / `createTestModule` | ms | Interakcje między serwisami |
| **Integracyjne** | Rzeczywista aplikacja, infrastruktura w pamięci | Vitest + narzędzia testowe Titan | dziesiątki ms | Przepływ międzymodułowy |
| **E2E** | Rzeczywisty demon, rzeczywisty klient | Vitest / Playwright | sekundy | Cały system |

## Narzędzia {#tooling}

| Pakiet | Rola |
| ------ | ---- |
| [`vitest`](https://vitest.dev/) | Runner testowy. Natywny ESM, TypeScript, wysoka wydajność. |
| [`@omnitron-dev/testing`](./testing-package.md) | Pomocniki międzyśrodowiskowe + prymitywy asynchroniczne + warstwa integracyjna dla Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatyzacja przeglądarki na potrzeby testów E2E. Używany przez aplikację webową. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` dla komponentów React wywołujących Netron |
| Bazy testowe | Dedykowane bazy danych PostgreSQL z rzeczywistymi migracjami aplikacji; nigdy baza działającego demona |

Zestawy testów integracyjnych SQL w Omnitron tworzą osobną bazę danych dla każdego
zestawu na testowym serwerze PostgreSQL i usuwają ją po zakończeniu. `pnpm test:ci`
zarządza usługami testowymi dla uruchomienia w całym workspace. Brak serwera testowego
jest raportowany jako pominięcie (skip) z podaniem przyczyny; nie jest to dowód,
że zachowanie SQL przeszło testy.

## Gdzie co się znajduje {#what-lives-where}

- **Testy jednostkowe i modułowe** znajdują się obok kodu: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Testy integracyjne** znajdują się w `<package>/test/` lub `<app>/test/`.
- **Testy E2E** znajdują się w `<app>/e2e/` (konwencyjnie Playwright).
- **Testy wydajnościowe i obciążeniowe** w `<package>/benchmark/`.

## Cztery strony {#the-four-pages}

| Strona | Zakres |
| ------ | ------ |
| [Dokumentacja pakietu testowego](./testing-package.md) | API `@omnitron-dev/testing` — pomocniki asynchroniczne, adaptery środowisk uruchomieniowych, prymitywy mocków |
| [Wzorce integracyjne](./integration.md) | `createTestModule`, `Application.create()`, baza w pamięci, fałszywe zegary, czyszczenie bazy danych |
| [Testowanie międzyśrodowiskowe](./cross-runtime.md) | Ten sam kod testów uruchamiany na Node + Bun + Deno |
| [Testowanie komponentów React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, granice błędów |

Plus odniesienie do dokumentacji poszczególnych modułów:
[Titan / Testowanie / Moduły](../titan/testing/modules.md) —
przepisy na mocki dla modułów opisanych na tamtej stronie.

## Szybki przegląd — po jednym teście na poziom {#quick-reference--one-test-per-level}

### Jednostkowe {#unit}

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

Bez DI, bez asynchroniczności, bez mocków — same funkcje i oczekiwania
wobec nich.

### Modułowe {#module}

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

Kontener DI jest rzeczywisty; zależności są mockowane przez mechanizm
nadpisywania.

### Integracyjne {#integration}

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

Rzeczywiste `Application`, rzeczywiste DI, rzeczywisty przepływ międzymodułowy — mockowana jest tylko
najbardziej zewnętrzna integracja (mailer). (`app.resolve()` działa synchronicznie; dla
asynchronicznych providerów fabrykujących użyj `await app.resolveAsync()`.)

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

Rzeczywisty demon, rzeczywista aplikacja React, rzeczywista przeglądarka. Najwolniejsza warstwa; uruchamiaj
oszczędnie.

## Mockowanie poszczególnych modułów {#per-module-mocking}

Dla każdego z 17 samodzielnych modułów Titan najtańsza ścieżka do utworzenia mocka
znajduje się w [Titan / Testowanie / Moduły](../titan/testing/modules.md).
Kilka szybkich odnośników:

| Moduł | Wzorzec |
| ----- | ------- |
| `ConfigModule` | `useValue` ConfigService z `get: () => ...` |
| `LoggerModule` | `createNullLogger()` z `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite w pamięci lub Postgres z wycofywaniem transakcji |
| `TitanCacheModule` | Tylko L1 w pamięci |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` serwis JWT zwracający gotowe oświadczenia (claims) |
| `TitanMetricsModule` | magazyn `'memory'`; asercje przez szpiega `recordTyped` |
| `TitanHealthModule` | Jeden wskaźnik zwracający `'healthy'` |

Każdy moduł zawiera na swojej stronie fragment „Najmniejszy mock”.

## Dobre praktyki {#best-practices}

- **Testuj na najniższym poziomie, który dowodzi poprawności zachowania.** Test
  jednostkowy wygrywa z testem modułowym, a test modułowy z integracyjnym przy tej samej
  asercji — przy 1000× większej szybkości.
- **Jedna asercja na jedną intencję behawioralną.** Wiele wywołań `expect`
  jest w porządku; wiele intencji w jednym teście utrudnia analizę błędów.
- **Rzeczywiste DI w testach modułowych.** Mockowanie kontenera maskuje
  błędy wiązania (wiring), które ujawnią się na produkcji.
- **Rzeczywiste Application w testach integracyjnych.** Mockowanie
  cyklu życia maskuje błędy kolejności inicjalizacji.
- **Wycofywanie transakcji w testach bazodanowych.** Szybsze i izolowane. Bez
  powtarzalnego kodu czyszczącego.
- **`processHandlers: false`** (opcjonalnie wraz z `disableGracefulShutdown: true`) w testowym `Application.create`,
  aby pominąć rejestrację handlerów sygnałów `SIGINT`/`SIGTERM`.
- **Uruchamiaj testy równolegle.** Vitest robi to domyślnie — utrzymuj
  niezależność testów (brak współdzielonego stanu modułów, brak współdzielonych wierszy w bazie danych).

## Antywzorce {#anti-patterns}

- **Mockowanie frameworka.** Mockowanie `Application` lub
  `Container` oznacza, że nie testujesz swojego kodu —
  testujesz mocka.
- **Usypianie dla kodu asynchronicznego.** Używaj fałszywych timerów Vitest lub
  `await someEvent` — `await delay(100)` to fabryka niestabilnych testów.
- **Wyłącznie testy end-to-end.** E2E wyłapuje błędy integracji, ale spowalnia
  pętlę deweloperską. Przesuwaj asercje w dół piramidy.
- **Pliki testowe obok `dist/`.** Testy powinny być uruchamiane ze
  źródeł; skompilowane testy rozjeżdżają się z kodem źródłowym.

## Zobacz też {#see-also}

- [Dokumentacja pakietu testowego](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Testowanie](../titan/testing/overview.md) — przewodnik na poziomie frameworka
- [Titan / Testowanie / Moduły](../titan/testing/modules.md) — przepisy na mocki poszczególnych modułów
- [Testowanie Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
