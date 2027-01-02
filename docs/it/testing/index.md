---
sidebar_position: 1
id: "it/testing/index"
slug: "/it/docs/testing"
title: "Panoramica"
description: "Come testare le applicazioni costruite su questo stack: test unitari, di integrazione, cross-runtime ed E2E."
locale: "it"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# Test {#testing}

Una guida pragmatica ai test su questo stack. Copre quattro
livelli — dai test unitari di una singola classe ai test E2E
che guidano una vera app React tramite un vero client Netron.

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
| **Unitari** | Singola classe / funzione | Vitest | μs–ms | Logica pura |
| **Modulo** | Grafo DI + mock | Vitest + `Container` / `createTestModule` | ms | Interazione tra servizi |
| **Integrazione** | App reale, infrastruttura in-memory | Vitest + utilità di test di Titan | decine di ms | Flusso tra moduli |
| **E2E** | Daemon reale, client reale | Vitest / Playwright | secondi | Sistema completo |

## Strumenti {#tooling}

| Pacchetto | Ruolo |
| --------- | ----- |
| [`vitest`](https://vitest.dev/) | Il runner. ESM nativo, TypeScript, veloce. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helper cross-runtime + primitive asincrone + collante di test specifico per Titan |
| [`@playwright/test`](https://playwright.dev/) | Automazione browser E2E. Usato dalla webapp. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` per i componenti React che chiamano Netron |
| Database per test-fixture | Database PostgreSQL dedicati con migrazioni reali dell'applicazione; mai il database del daemon in esecuzione |

Le suite di integrazione SQL di Omnitron creano un database per suite sul server
PostgreSQL di test e lo eliminano al termine. `pnpm test:ci` gestisce i servizi di test
per l'esecuzione completa del workspace. Un server di test mancante viene segnalato come
skip con una motivazione; non costituisce prova che il comportamento SQL sia stato verificato.

## Dove si trova ogni cosa {#what-lives-where}

- I **test unitari e di modulo** risiedono accanto al codice: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- I **test di integrazione** risiedono in `<package>/test/` o `<app>/test/`.
- I **test E2E** risiedono in `<app>/e2e/` (Playwright per convenzione).
- I test di **prestazioni e carico** in `<package>/benchmark/`.

## Le quattro pagine {#the-four-pages}

| Pagina | Cosa tratta |
| ------ | ----------- |
| [Riferimento del pacchetto di testing](./testing-package.md) | API di `@omnitron-dev/testing` — helper asincroni, adapter di runtime, primitive per mock |
| [Pattern di integrazione](./integration.md) | `createTestModule`, `Application.create()`, DB in-memory, clock fittizi, pulizia del database |
| [Test cross-runtime](./cross-runtime.md) | Lo stesso sorgente di test eseguito su Node + Bun + Deno |
| [Test dei componenti React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Inoltre il riferimento per il testing dei singoli moduli:
[Titan / Testing / Modules](../titan/testing/modules.md) —
ricette di mock per i moduli trattati in quella pagina.

## Riferimento rapido — un test per livello {#quick-reference--one-test-per-level}

### Test unitari {#unit}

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

Niente DI, niente asincronia, niente mock — solo funzioni e relative
asserzioni.

### Test di modulo {#module}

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

Il container DI è reale; le dipendenze sono mock tramite il
meccanismo di override.

### Test di integrazione {#integration}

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

`Application` reale, DI reale, flusso cross-modulo reale — solo
l'integrazione più esterna (mailer) è simulata. (`app.resolve()` è sincrono; usa
`await app.resolveAsync()` per i provider con factory asincrona.)

### Test E2E {#e2e}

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

Daemon reale, app React reale, browser reale. Lo strato più lento; da eseguire
con parsimonia.

## Mocking per singolo modulo {#per-module-mocking}

Per ciascuno dei 17 moduli standalone di Titan, il percorso più economico per ottenere un mock
si trova in [Titan / Testing / Modules](../titan/testing/modules.md).
Alcuni collegamenti rapidi:

| Modulo | Pattern |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService con `get: () => ...` |
| `LoggerModule` | `createNullLogger()` da `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory oppure Postgres con rollback delle transazioni |
| `TitanCacheModule` | Solo L1 in-memory |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` servizio JWT che restituisce claim predefiniti |
| `TitanMetricsModule` | storage `'memory'`; verifica tramite spy su `recordTyped` |
| `TitanHealthModule` | Un indicatore che restituisce `'healthy'` |

Ogni modulo include uno snippet «Smallest mock» nella propria pagina.

## Buone pratiche {#best-practices}

- **Testa al livello più basso che dimostra il comportamento.** Un test
  unitario batte un test di modulo che batte un test di integrazione per la
  stessa asserzione — a una velocità 1000× superiore.
- **Un'asserzione per intento comportamentale.** Più `expect`
  vanno bene; più intenti per test rendono i fallimenti difficili da leggere.
- **DI reale per i test di modulo.** Simulare il container nasconde
  errori di cablaggio che si manifesteranno in produzione.
- **Application reale per i test di integrazione.** Simulare il
  ciclo di vita nasconde errori di ordinamento.
- **Rollback delle transazioni per i test DB.** Più veloce e isolato. Nessun
  boilerplate di pulizia.
- **`processHandlers: false`** (opzionalmente insieme a `disableGracefulShutdown: true`) su `Application.create` di test
  per evitare l'installazione dei gestori di segnale `SIGINT`/`SIGTERM`.
- **Esegui i test in parallelo.** Vitest lo fa per impostazione predefinita — mantieni
  i test indipendenti (nessuno stato di modulo condiviso, nessuna riga DB condivisa).

## Anti-pattern {#anti-patterns}

- **Simulare il framework.** Fare mock di `Application` o
  `Container` significa che non stai testando il tuo codice — stai
  testando il mock.
- **Usare sleep per il codice asincrono.** Usa i timer fittizi di Vitest oppure
  `await someEvent` — `await delay(100)` è una fabbrica di test instabili.
- **Solo end-to-end.** L'E2E individua bug di integrazione ma rallenta
  il ciclo di sviluppo. Spingi le asserzioni verso il basso della piramide.
- **File di test accanto a `dist/`.** I test dovrebbero essere eseguiti dal
  sorgente; i test compilati tendono a divergere.

## Vedi anche {#see-also}

- [Riferimento del pacchetto di testing](./testing-package.md) — API di `@omnitron-dev/testing`
- [Titan / Testing](../titan/testing/overview.md) — guida a livello di framework
- [Titan / Testing / Modules](../titan/testing/modules.md) — ricette di mock per singolo modulo
- [Test di Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
