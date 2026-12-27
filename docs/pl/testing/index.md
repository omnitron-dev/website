---
sidebar_position: 1
id: "pl/testing/index"
slug: "/pl/docs/testing"
title: "Przegląd"
description: "Jak testować aplikacje zbudowane na tym stosie — testy jednostkowe, integracyjne, międzyśrodowiskowe i E2E."
locale: "pl"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Testowanie {#testing}

Pragmatyczny przewodnik po testowaniu na tym stosie technologicznym. Obejmuje cztery poziomy — od testów jednostkowych pojedynczej klasy po testy E2E sterujące prawdziwą aplikacją React przez prawdziwego klienta Netron.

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
| ------ | ------ | --------- | -------- | ----- |
| **Jednostkowe** | Pojedyncza klasa / funkcja | Vitest | μs–ms | Czysta logika |
| **Modułowe** | Graf DI + mocki | Vitest + `Application.create({ overrides })` | ms | Interakcje między serwisami |
| **Integracyjne** | Prawdziwa aplikacja, infrastruktura w pamięci | Vitest + narzędzia testowe Titan | dziesiątki ms | Przepływ międzymodułowy |
| **E2E** | Prawdziwy demon, prawdziwy klient | Vitest / Playwright | sekundy | Cały system |

## Narzędzia {#tooling}

| Pakiet | Rola |
| ------ | ---- |
| [`vitest`](https://vitest.dev/) | Runner testów. Natywne ESM, TypeScript, wysoka wydajność. |
| [`@omnitron-dev/testing`](./testing-package.md) | Pomocniki międzyśrodowiskowe + prymitywy asynchroniczne + integracja testowa dla Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatyzacja przeglądarki na potrzeby testów E2E. Używana przez aplikację webową. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` dla komponentów React wywołujących Netron |
| Testowe bazy danych z fixtures | Dedykowane bazy PostgreSQL z prawdziwymi migracjami aplikacji; nigdy baza działającego demona |

Zestawy testów integracyjnych SQL w Omnitron tworzą osobną bazę danych dla każdego zestawu na testowym serwerze PostgreSQL i usuwają ją po zakończeniu. Polecenie `pnpm test:ci` zarządza usługami testowymi dla całego uruchomienia w workspace. Brak serwera testowego jest raportowany jako pominięcie (skip) z podaniem przyczyny; nie stanowi to potwierdzenia poprawności zachowania SQL.

## Struktura plików testowych {#what-lives-where}

- **Testy jednostkowe i modułowe** znajdują się obok kodu: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Testy integracyjne** znajdują się w `<package>/test/` lub `<app>/test/`.
- **Testy E2E** znajdują się w `<app>/e2e/` (konwencyjnie Playwright).
- **Testy wydajnościowe i obciążeniowe** znajdują się w `<package>/benchmark/`.

## Cztery główne strony {#the-four-pages}

| Strona | Zakres |
| ------ | ------ |
| [Dokumentacja pakietu testowego](./testing-package.md) | API `@omnitron-dev/testing` — helpery asynchroniczne, adaptery środowisk uruchomieniowych, prymitywy mockowania |
| [Wzorce integracyjne](./integration.md) | `Application.create({ overrides })`, baza danych w pamięci, fałszywe zegary, wycofywanie transakcji |
| [Testowanie międzyśrodowiskowe](./cross-runtime.md) | Ten sam kod testów uruchamiany na Node + Bun + Deno |
| [Testowanie komponentów React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, granice błędów (error boundaries) |

Oprócz tego dostępna jest dokumentacja testowania poszczególnych modułów:
[Titan / Testowanie / Moduły](../titan/testing/modules.md) —
gotowe przepisy na mocki dla modułów opisanych na tamtej stronie.

## Szybkie wprowadzenie — po jednym teście na każdy poziom {#quick-reference--one-test-per-level}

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

Bez DI, bez kodu asynchronicznego, bez mocków — same funkcje i oczekiwania wobec nich.

### Modułowe {#module}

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

Kontener DI jest prawdziwy; zależności są zastępowane mockami przez mechanizm nadpisywania (overrides).

### Integracyjne {#integration}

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

Prawdziwa instancja `Application`, prawdziwe DI, prawdziwy przepływ międzymodułowy — mockowana jest jedynie najbardziej zewnętrzna integracja (mailer).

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

Prawdziwy demon, prawdziwa aplikacja React, prawdziwa przeglądarka. Najwolniejsza warstwa; uruchamiaj oszczędnie.

## Mockowanie poszczególnych modułów {#per-module-mocking}

Dla każdego z 14 modułów Titan najprostszy sposób na utworzenie mocka znajduje się w [Titan / Testowanie / Moduły](../titan/testing/modules.md).
Kilka szybkich odnośników:

| Moduł | Wzorzec |
| ----- | ------- |
| `ConfigModule` | `useValue` dla ConfigService z `get: () => ...` |
| `LoggerModule` | `createNullLogger()` z `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite w pamięci lub Postgres z wycofywaniem transakcji |
| `TitanCacheModule` | Pamięć podręczna L1 wyłącznie w pamięci |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` dla serwisu JWT zwracającego ustalone oświadczenia (claims) |
| `TitanMetricsModule` | Magazyn `'memory'`; asercje przez szpiega (spy) na `recordTyped` |
| `TitanHealthModule` | Jeden wskaźnik zwracający `'healthy'` |

Każdy moduł ma na swojej stronie fragment „Najmniejszy mock” (Smallest mock).

## Dobre praktyki {#best-practices}

- **Testuj na najniższym poziomie, który potwierdza dane zachowanie.** Test jednostkowy wygrywa z testem modułowym, a ten z integracyjnym przy tej samej asercji — przy 1000× większej szybkości.
- **Jedna intencja behawioralna na test.** Wiele wywołań `expect` jest w porządku; sprawdzanie wielu intencji w jednym teście utrudnia analizę błędów.
- **Prawdziwe DI w testach modułowych.** Mockowanie kontenera ukrywa błędy okablowania zależności, które ujawnią się na produkcji.
- **Prawdziwa instancja `Application` w testach integracyjnych.** Mockowanie cyklu życia ukrywa błędy kolejności inicjalizacji.
- **Wycofywanie transakcji w testach bazodanowych.** Szybsze i odizolowane. Bez zbędnego kodu czyszczącego.
- **`disableGracefulShutdown: true`** w `Application.create` dla testów, aby pominąć rejestrację handlerów sygnałów systemowych.
- **Uruchamiaj testy równolegle.** Vitest robi to domyślnie — utrzymuj testy niezależnymi (bez współdzielonego stanu modułów, bez współdzielonych wierszy w bazie danych).

## Antywzorce {#anti-patterns}

- **Mockowanie frameworka.** Mockowanie `Application` lub `Container` sprawia, że nie testujesz swojego kodu — testujesz mocka.
- **Czekanie przez `sleep` w kodzie asynchronicznym.** Używaj fałszywych timerów Vitest lub `await someEvent` — `await delay(100)` to prosta droga do niestabilnych testów.
- **Tylko testy end-to-end.** E2E wyłapują błędy integracyjne, ale spowalniają pętlę deweloperską. Przesuwaj asercje w dół piramidy testów.
- **Pliki testowe obok `dist/`.** Testy powinny być uruchamiane ze źródeł; skompilowane testy szybko się rozjeżdżają.

## Zobacz też {#see-also}

- [Dokumentacja pakietu testowego](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Testowanie](../titan/testing/overview.md) — przewodnik na poziomie frameworka
- [Titan / Testowanie / Moduły](../titan/testing/modules.md) — przepisy na mocki dla poszczególnych modułów
- [Testowanie Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
