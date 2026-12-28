---
sidebar_position: 1
id: "it/testing/index"
slug: "/it/docs/testing"
title: "Panoramica"
description: "Come testare le app costruite su questo stack: unit, integrazione, cross-runtime, E2E."
locale: "it"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# Test {#testing}

Una guida pragmatica ai test su questo stack. Copre quattro
livelli — dagli unit test di una singola classe ai test E2E
che guidano una vera app React attraverso un vero client Netron.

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

| Livello | Cosa | Strumento | Velocità | Quando |
| ------- | ---- | --------- | -------- | ------ |
| **Unit** | Singola classe / funzione | Vitest | μs–ms | Logica pura |
| **Modulo** | Grafo DI + mock | Vitest + `Container` / `createTestModule` | ms | Interazione tra servizi |
| **Integrazione** | App reale, infrastruttura in-memory | Vitest + utility di test di Titan | Decine di ms | Flusso cross-modulo |
| **E2E** | Daemon reale, client reale | Vitest / Playwright | secondi | Sistema completo |

## Strumenti {#tooling}

| Pacchetto | Ruolo |
| --------- | ----- |
| [`vitest`](https://vitest.dev/) | Il test runner. ESM nativo, TypeScript, veloce. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helper cross-runtime + primitive asincrone + codice di raccordo specifico per i test di Titan |
| [`@playwright/test`](https://playwright.dev/) | Automazione browser E2E. Usato dalla webapp. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` per i componenti React che chiamano Netron |
| Database di test-fixture | Database PostgreSQL dedicati con le migrazioni reali dell'applicazione; mai il database del daemon in esecuzione |

Le suite di integrazione SQL di Omnitron creano un database per suite sul server
PostgreSQL di test e lo eliminano al termine. `pnpm test:ci` gestisce i servizi
di test per l'intera esecuzione del workspace. Un server di test mancante viene
segnalato come skip con una motivazione; non costituisce una prova che il
comportamento SQL abbia superato i test.

## Dove si trova cosa {#what-lives-where}

- I **test unit e di modulo** vivono accanto al codice: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- I **test di integrazione** si trovano in `<package>/test/` o `<app>/test/`.
- I **test E2E** si trovano in `<app>/e2e/` (Playwright per convenzione).
- I **test di prestazioni e carico** in `<package>/benchmark/`.

## Le quattro pagine {#the-four-pages}

| Pagina | Cosa copre |
| ------ | ---------- |
| [Riferimento del pacchetto testing](./testing-package.md) | API di `@omnitron-dev/testing` — helper asincroni, adapter di runtime, primitive di mock |
| [Pattern di integrazione](./integration.md) | `createTestModule` + `createApplication()`, DB in-memory, clock fittizi, pulizia del database |
| [Test cross-runtime](./cross-runtime.md) | Lo stesso sorgente di test eseguito su Node + Bun + Deno |
| [Test dei componenti React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Inoltre, il riferimento per i test dei singoli moduli:
[Titan / Testing / Moduli](../titan/testing/modules.md) —
ricette di mock per i moduli trattati in quella pagina.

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

Niente DI, niente asincronia, niente mock — solo funzioni e le relative
asserzioni.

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

Il container DI è reale; le dipendenze sono mock tramite il
meccanismo di override.

### Integrazione {#integration}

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

`Application` reale, DI reale, flusso cross-modulo reale — solo l'integrazione
più esterna (mailer) è simulata.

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

Daemon reale, app React reale, browser reale. È il livello più lento; da eseguire
con parsimonia.

## Mocking per modulo {#per-module-mocking}

Per ciascuno dei 17 moduli standalone di Titan, il percorso più rapido per ottenere un mock
si trova in [Titan / Testing / Moduli](../titan/testing/modules.md).
Alcuni collegamenti rapidi:

| Modulo | Pattern |
| ------ | ------- |
| `ConfigModule` | `useValue` di ConfigService con `get: () => ...` |
| `LoggerModule` | `createNullLogger()` da `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory o Postgres con rollback della transazione |
| `TitanCacheModule` | Solo L1 in-memory |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` di un servizio JWT che restituisce claim predefiniti |
| `TitanMetricsModule` | Storage `'memory'`; verifica tramite spy su `recordTyped` |
| `TitanHealthModule` | Un indicatore che restituisce `'healthy'` |

Ogni modulo include nella propria pagina uno snippet "Mock minimale".

## Best practice {#best-practices}

- **Testa al livello più basso che dimostri il comportamento.** A parità
  di asserzione, un unit test batte un module test, che a sua volta batte
  un integration test — a una velocità 1000× superiore.
- **Un'asserzione per intento comportamentale.** Più `expect` vanno
  bene; più intenti nello stesso test rendono difficile leggere i fallimenti.
- **DI reale per i test di modulo.** Fare mock del container nasconde
  bug di cablaggio che emergeranno in produzione.
- **Application reale per i test di integrazione.** Fare mock del
  ciclo di vita nasconde bug di ordinamento.
- **Rollback delle transazioni per i test sul DB.** Più veloce e isolato.
  Nessun boilerplate di pulizia.
- **`disableGracefulShutdown: true`** su `Application.create` nei test
  per saltare l'installazione dei signal handler.
- **Esegui i test in parallelo.** Vitest lo fa per impostazione predefinita — mantieni
  i test indipendenti (nessuno stato condiviso tra moduli, nessuna riga condivisa nel DB).

## Anti-pattern {#anti-patterns}

- **Fare mock del framework.** Fare mock di `Application` o
  `Container` significa non testare il proprio codice — si sta
  testando il mock.
- **Usare sleep per il codice asincrono.** Usa i fake timer di Vitest oppure
  `await someEvent` — `await delay(100)` è una fabbrica di test instabili.
- **Solo test end-to-end.** Gli E2E individuano bug di integrazione, ma rallentano
  il ciclo di sviluppo. Sposta le asserzioni verso il basso nella piramide.
- **File di test accanto a `dist/`.** I test dovrebbero essere eseguiti dal
  codice sorgente; i test compilati finiscono per divergere.

## Vedi anche {#see-also}

- [Riferimento del pacchetto testing](./testing-package.md) — API di `@omnitron-dev/testing`
- [Titan / Testing](../titan/testing/overview.md) — guida a livello di framework
- [Titan / Testing / Moduli](../titan/testing/modules.md) — ricette di mock per modulo
- [Test Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
