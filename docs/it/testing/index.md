---
sidebar_position: 1
id: "it/testing/index"
slug: "/it/docs/testing"
title: "Panoramica"
description: "Come testare le applicazioni basate su questo stack: unit test, test di integrazione, cross-runtime ed E2E."
locale: "it"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# Test {#testing}

Una guida pratica al testing su questo stack. Copre quattro
livelli: dagli unit test di una singola classe ai test E2E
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
| **Integrazione** | App reale, infrastruttura in-memory | Vitest + utilità di test Titan | Decine di ms | Flusso cross-modulo |
| **E2E** | Daemon reale, client reale | Vitest / Playwright | Secondi | Sistema completo |

## Strumenti {#tooling}

| Pacchetto | Ruolo |
| --------- | ----- |
| [`vitest`](https://vitest.dev/) | Il test runner. ESM nativo, TypeScript, veloce. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helper cross-runtime + primitive asincrone + glue di test specifica per Titan |
| [`@playwright/test`](https://playwright.dev/) | Automazione del browser per E2E. Utilizzato dalla webapp. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` per componenti React che chiamano Netron |
| Database di test-fixture | Database PostgreSQL dedicati con le migrazioni reali dell'applicazione; mai il database del daemon in esecuzione |

Le suite di integrazione SQL di Omnitron creano un database per ciascuna suite
sul server PostgreSQL di test e lo eliminano al termine. `pnpm test:ci` gestisce
i servizi di test per l'intera esecuzione del workspace. Un server di test mancante
viene segnalato come skip con una motivazione; non costituisce una prova che il
comportamento SQL abbia superato i test.

## Dove si trova cosa {#what-lives-where}

- I **test unitari e di modulo** risiedono accanto al codice: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- I **test di integrazione** risiedono in `<package>/test/` o `<app>/test/`.
- I **test E2E** risiedono in `<app>/e2e/` (Playwright per convenzione).
- I **test di prestazioni e carico** si trovano in `<package>/benchmark/`.

## Le quattro pagine {#the-four-pages}

| Pagina | Argomenti trattati |
| ------ | ------------------ |
| [Riferimento del pacchetto testing](./testing-package.md) | API di `@omnitron-dev/testing` — helper asincroni, adattatori runtime, primitive di mock |
| [Pattern di integrazione](./integration.md) | `createTestModule`, `Application.create()`, DB in-memory, clock fittizi, pulizia del database |
| [Testing cross-runtime](./cross-runtime.md) | Lo stesso sorgente di test eseguito su Node + Bun + Deno |
| [Testing dei componenti React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Inoltre, il riferimento per il testing dei singoli moduli:
[Titan / Testing / Moduli](../titan/testing/modules.md) —
ricette di mock per i moduli trattati in quella pagina.

## Riferimento rapido — un test per livello {#quick-reference--one-test-per-level}

### Unit test {#unit}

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

Nessuna DI, nessuna operazione asincrona, nessun mock: solo funzioni e le
relative aspettative.

### Modulo {#module}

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

Il container DI è reale; le dipendenze sono mockate tramite il
meccanismo di override.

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

`Application` reale, DI reale, flusso cross-modulo reale: solo
l'integrazione più esterna (il mailer) viene simulata. (`app.resolve()` è sincrono; usa
`await app.resolveAsync()` per i provider factory asincroni.)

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

## Mocking per singolo modulo {#per-module-mocking}

Per ciascuno dei 17 moduli Titan standalone, il percorso più rapido per ottenere un mock
si trova in [Titan / Testing / Moduli](../titan/testing/modules.md).
Alcuni collegamenti rapidi:

| Modulo | Pattern |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService con `get: () => ...` |
| `LoggerModule` | `createNullLogger()` da `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory o Postgres con rollback della transazione |
| `TitanCacheModule` | Solo L1 in-memory |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` del servizio JWT che restituisce claim predefiniti |
| `TitanMetricsModule` | Storage `'memory'`; verifica tramite spy su `recordTyped` |
| `TitanHealthModule` | Un indicatore che restituisce `'healthy'` |

Ogni modulo include nella propria pagina uno snippet per il mock minimo.

## Buone pratiche {#best-practices}

- **Testa al livello più basso che dimostri il comportamento.** Uno unit
  test batte un test di modulo che a sua volta batte un test di integrazione per la
  stessa asserzione — a una velocità 1000× superiore.
- **Un'asserzione per intento comportamentale.** Più `expect` vanno
  bene; più intenti per test rendono i fallimenti difficili da leggere.
- **DI reale per i test di modulo.** Fare il mock del container nasconde
  bug di cablaggio che emergeranno in produzione.
- **Application reale per i test di integrazione.** Fare il mock del
  ciclo di vita nasconde bug legati all'ordine di esecuzione.
- **Rollback della transazione per i test su DB.** Più veloce e isolato. Nessun
  boilerplate di pulizia.
- **`processHandlers: false`** (opzionalmente insieme a `disableGracefulShutdown: true`) su `Application.create` nei test
  per evitare l'installazione dei signal handler `SIGINT`/`SIGTERM`.
- **Esegui i test in parallelo.** Vitest lo fa per impostazione predefinita: mantieni
  i test indipendenti (nessuno stato di modulo condiviso, nessuna riga di DB condivisa).

## Anti-pattern {#anti-patterns}

- **Fare il mock del framework.** Fare il mock di `Application` o
  `Container` significa non testare il proprio codice, ma
  testare il mock.
- **Usare sleep per il codice asincrono.** Usa i fake timer di Vitest oppure
  `await someEvent` — `await delay(100)` è una fabbrica di test instabili.
- **Solo test end-to-end.** I test E2E intercettano i bug di integrazione ma rallentano
  il ciclo di sviluppo. Spingi le asserzioni verso il basso nella piramide.
- **File di test accanto a `dist/`.** I test devono essere eseguiti dai
  sorgenti; i test compilati tendono a disallinearsi.

## Vedi anche {#see-also}

- [Riferimento del pacchetto testing](./testing-package.md) — API di `@omnitron-dev/testing`
- [Titan / Testing](../titan/testing/overview.md) — guida a livello di framework
- [Titan / Testing / Moduli](../titan/testing/modules.md) — ricette di mock per singolo modulo
- [Testing Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
