---
sidebar_position: 1
id: "it/testing/index"
slug: "/it/docs/testing"
title: "Panoramica"
description: "Come testare le app costruite su questo stack — unit test, integrazione, cross-runtime, E2E."
locale: "it"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Test {#testing}

Una guida pratica al testing su questo stack. Copre quattro livelli: dagli unit test di una singola classe fino ai test E2E che pilotano una vera app React tramite un vero client Netron.

## La piramide {#the-pyramid}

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

| Livello | Oggetto | Strumento | Velocità | Quando |
| ------- | ------- | --------- | -------- | ------ |
| **Unit** | Singola classe / funzione | Vitest | μs–ms | Logica pura |
| **Modulo** | Grafo DI + mock | Vitest + `Application.create({ overrides })` | ms | Interazione tra servizi |
| **Integrazione** | App reale, infrastruttura in memoria | Vitest + utility di test di Titan | Decine di ms | Flusso tra più moduli |
| **E2E** | Demone reale, client reale | Vitest / Playwright | Secondi | Sistema completo |

## Strumenti {#tooling}

| Pacchetto | Ruolo |
| --------- | ----- |
| [`vitest`](https://vitest.dev/) | Il runner. ESM nativo, TypeScript, veloce. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helper cross-runtime + primitive asincrone + utility di integrazione specifiche per Titan |
| [`@playwright/test`](https://playwright.dev/) | Automazione E2E del browser. Usato dalla web app. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` per i componenti React che invocano Netron |
| Database per test fixture | Database PostgreSQL dedicati con le migrazioni reali dell'applicazione; mai il database del demone in esecuzione |

Le suite di integrazione SQL di Omnitron creano un database per ciascuna suite sul server PostgreSQL di test e lo eliminano al termine dell'esecuzione. `pnpm test:ci` gestisce i servizi di test per l'intera esecuzione del workspace. L'assenza di un server di test viene segnalata come skip con una motivazione; ciò non dimostra che il comportamento SQL abbia superato i controlli.

## Dove si trovano i test {#what-lives-where}

- I **test unitari e di modulo** si trovano accanto al codice: `src/foo.ts` + `src/__tests__/foo.test.ts`.
- I **test di integrazione** si trovano in `<package>/test/` o `<app>/test/`.
- I **test E2E** si trovano in `<app>/e2e/` (per convenzione con Playwright).
- I **test di prestazioni e carico** si trovano in `<package>/benchmark/`.

## Le quattro pagine {#the-four-pages}

| Pagina | Contenuto |
| ------ | --------- |
| [Riferimento del pacchetto testing](./testing-package.md) | API di `@omnitron-dev/testing` — helper asincroni, adattatori di runtime, primitive per i mock |
| [Pattern di integrazione](./integration.md) | `Application.create({ overrides })`, DB in memoria, fake clock, rollback delle transazioni |
| [Test cross-runtime](./cross-runtime.md) | Lo stesso sorgente di test eseguito su Node + Bun + Deno |
| [Test dei componenti React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Inoltre, il riferimento per i test dei singoli moduli:
[Titan / Test / Moduli](../titan/testing/modules.md) — ricette per i mock dei moduli trattati in quella pagina.

## Riferimento rapido — un test per livello {#quick-reference--one-test-per-level}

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

Nessuna DI, nessuna operazione asincrona, nessun mock: solo funzioni e i relativi risultati attesi.

### Modulo {#module}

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

Il container DI è reale; le dipendenze sono simulate tramite il meccanismo di override.

### Integrazione {#integration}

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

`Application` reale, DI reale, flusso tra moduli reale: viene simulata soltanto l'integrazione più esterna (il servizio mailer).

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

Demone reale, app React reale, browser reale. È il livello più lento; da eseguire con parsimonia.

## Mock per singolo modulo {#per-module-mocking}

Per ciascuno dei 14 moduli di Titan, il modo più economico per realizzare un mock è descritto in [Titan / Test / Moduli](../titan/testing/modules.md).
Alcuni collegamenti rapidi:

| Modulo | Pattern |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService con `get: () => ...` |
| `LoggerModule` | `createNullLogger()` da `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in memoria o PostgreSQL con rollback della transazione |
| `TitanCacheModule` | Solo L1 in memoria |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` servizio JWT che restituisce claim predefiniti |
| `TitanMetricsModule` | Storage `'memory'`; verifica tramite spy su `recordTyped` |
| `TitanHealthModule` | Un indicatore che restituisce `'healthy'` |

Ogni modulo include uno snippet "Mock minimale" nella propria pagina.

## Best practice {#best-practices}

- **Testa al livello più basso che dimostri il comportamento.** A parità di asserzione, uno unit test batte un test di modulo, che a sua volta batte un test di integrazione — con una velocità 1000 volte superiore.
- **Una sola asserzione per intento comportamentale.** Più `expect` vanno bene; verificare più intenti per test rende i fallimenti difficili da leggere.
- **DI reale per i test di modulo.** Simulare il container nasconde bug di cablaggio che emergeranno in produzione.
- **Application reale per i test di integrazione.** Simulare il ciclo di vita maschera bug legati all'ordine di esecuzione.
- **Rollback delle transazioni per i test sul DB.** Più veloce e isolato. Nessun codice ripetitivo per la pulizia.
- **`disableGracefulShutdown: true`** in `Application.create` nei test per saltare l'installazione dei gestori di segnali.
- **Esegui i test in parallelo.** Vitest lo fa per impostazione predefinita: mantieni i test indipendenti (nessuno stato condiviso tra moduli, nessuna riga condivisa nel DB).

## Anti-pattern {#anti-patterns}

- **Simulare il framework.** Fare il mock di `Application` o `Container` significa non testare il proprio codice, ma testare il mock.
- **Usare pause fisse per operazioni asincrone.** Usa i fake timer di Vitest oppure `await someEvent`: `await delay(100)` è una fabbrica di test instabili.
- **Affidarsi solo ai test end-to-end.** I test E2E intercettano i bug di integrazione ma rallentano il ciclo di sviluppo. Sposta le asserzioni verso il basso nella piramide.
- **Tenere i file di test accanto a `dist/`.** I test devono essere eseguiti dai sorgenti; i test compilati tendono a disallinearsi.

## Vedi anche {#see-also}

- [Riferimento del pacchetto testing](./testing-package.md) — API di `@omnitron-dev/testing`
- [Titan / Test](../titan/testing/overview.md) — guida a livello di framework
- [Titan / Test / Moduli](../titan/testing/modules.md) — ricette per i mock dei singoli moduli
- [Test di Netron per React](../frontend/netron/testing.md) — `TestNetronProvider`
