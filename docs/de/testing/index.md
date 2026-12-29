---
sidebar_position: 1
id: "de/testing/index"
slug: "/de/docs/testing"
title: "Überblick"
description: "So testen Sie Anwendungen auf Basis dieses Stacks – Unit-, Integrations-, Cross-Runtime- und E2E-Tests."
locale: "de"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# Testen {#testing}

Ein pragmatischer Leitfaden für das Testen auf diesem Stack. Behandelt werden vier Ebenen – von Unit-Tests einer einzelnen Klasse bis hin zu E2E-Tests, die eine echte React-App über einen echten Netron-Client steuern.

## Die Pyramide {#the-pyramid}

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

| Ebene | Was | Werkzeug | Geschwindigkeit | Wann |
| ----- | --- | -------- | --------------- | ---- |
| **Unit** | Einzelne Klasse / Funktion | Vitest | μs–ms | Reine Logik |
| **Modul** | DI-Graph + Mocks | Vitest + `Container` / `createTestModule` | ms | Service-Interaktion |
| **Integration** | Echte App, In-Memory-Infrastruktur | Vitest + Titan-Test-Utilities | zweistellige ms | Modulübergreifender Ablauf |
| **E2E** | Echter Daemon, echter Client | Vitest / Playwright | Sekunden | Gesamtsystem |

## Werkzeuge {#tooling}

| Paket | Aufgabe |
| ----- | ------- |
| [`vitest`](https://vitest.dev/) | Der Test-Runner. Natives ESM, TypeScript, schnell. |
| [`@omnitron-dev/testing`](./testing-package.md) | Cross-Runtime-Hilfsfunktionen + asynchrone Primitive + Titan-spezifischer Test-Glue-Code |
| [`@playwright/test`](https://playwright.dev/) | E2E-Browser-Automatisierung. Wird von der Webanwendung verwendet. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` für React-Komponenten, die Netron aufrufen |
| Test-Fixture-Datenbanken | Dedizierte PostgreSQL-Datenbanken mit echten Anwendungsmigrationen; niemals die laufende Daemon-Datenbank |

Omnitron-SQL-Integrationssuiten erstellen pro Suite eine Datenbank auf dem Test-PostgreSQL-Server und löschen sie nach Abschluss wieder. `pnpm test:ci` verwaltet die Test-Services für den vollständigen Workspace-Lauf. Ein fehlender Testserver wird als übersprungen (Skip) mit Begründung gemeldet; dies ist kein Nachweis dafür, dass das SQL-Verhalten erfolgreich geprüft wurde.

## Was liegt wo {#what-lives-where}

- **Unit- und Modultests** liegen direkt neben dem Code: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Integrationstests** liegen in `<package>/test/` oder `<app>/test/`.
- **E2E-Tests** liegen in `<app>/e2e/` (konventionsgemäß Playwright).
- **Performance- und Lasttests** in `<package>/benchmark/`.

## Die vier Seiten {#the-four-pages}

| Seite | Inhalt |
| ----- | ------ |
| [Referenz des Testing-Pakets](./testing-package.md) | `@omnitron-dev/testing`-API – asynchrone Hilfsfunktionen, Runtime-Adapter, Mock-Primitive |
| [Integrationsmuster](./integration.md) | `createTestModule`, `Application.create()`, In-Memory-Datenbank, Fake Clocks, Datenbankbereinigung |
| [Cross-Runtime-Testing](./cross-runtime.md) | Derselbe Test-Quellcode unter Node + Bun + Deno |
| [Testen von React-Komponenten](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, Error Boundaries |

Zusätzlich die modulbezogene Testreferenz:
[Titan / Testing / Module](../titan/testing/modules.md) –
Mock-Rezepte für die dort behandelten Module.

## Kurzreferenz – ein Test pro Ebene {#quick-reference--one-test-per-level}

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

Kein DI, kein Async, keine Mocks – nur Funktionen und ihre Erwartungen.

### Modul {#module}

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

Der DI-Container ist echt; Abhängigkeiten werden über den Override-Mechanismus gemockt.

### Integration {#integration}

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

Echte `Application`, echtes DI, echter modulübergreifender Ablauf – nur die äußerste Integration (Mailer) wird nachgebildet. (`app.resolve()` arbeitet synchron; verwenden Sie `await app.resolveAsync()` für asynchrone Factory-Provider.)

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

Echter Daemon, echte React-App, echter Browser. Langsamste Ebene; sparsam ausführen.

## Modulbezogenes Mocking {#per-module-mocking}

Für jedes der 17 eigenständigen Titan-Module finden Sie den einfachsten Weg zu einem Mock unter [Titan / Testing / Module](../titan/testing/modules.md).
Einige Direktverweise:

| Modul | Muster |
| ----- | ------ |
| `ConfigModule` | `useValue`-ConfigService mit `get: () => ...` |
| `LoggerModule` | `createNullLogger()` aus `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | In-Memory-SQLite oder Postgres mit Transaction-Rollback |
| `TitanCacheModule` | Nur L1 im Speicher (In-Memory) |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue`-JWT-Service, der vordefinierte Claims zurückgibt |
| `TitanMetricsModule` | `'memory'`-Speicher; Assertions über einen `recordTyped`-Spy |
| `TitanHealthModule` | Ein Indikator, der `'healthy'` zurückgibt |

Jedes Modul enthält auf seiner Seite ein Snippet für den kleinstmöglichen Mock („Smallest mock“).

## Bewährte Praktiken {#best-practices}

- **Testen Sie auf der niedrigsten Ebene, die das Verhalten nachweist.** Ein Unit-Test schlägt einen Modultest und dieser einen Integrationstest für dieselbe Assertion – bei 1000-facher Geschwindigkeit.
- **Eine Assertion pro Verhaltensabsicht.** Mehrere `expect`-Aufrufe sind in Ordnung; mehrere Absichten pro Test machen Fehler schwer lesbar.
- **Echtes DI für Modultests.** Das Mocken des Containers verdeckt Verdrahtungsfehler, die in der Produktion auftreten werden.
- **Echte Application für Integrationstests.** Das Mocken des Lifecycles verdeckt Reihenfolgefehler.
- **Transaction-Rollback für Datenbanktests.** Schneller und isoliert. Kein Boilerplate-Code für die Bereinigung.
- **`processHandlers: false`** (optional zusammen mit `disableGracefulShutdown: true`) beim Test-Aufruf von `Application.create`, um die Registrierung von `SIGINT`/`SIGTERM`-Signal-Handlern zu überspringen.
- **Tests parallel ausführen.** Vitest tut dies standardmäßig – halten Sie Tests unabhängig voneinander (kein gemeinsamer Modulzustand, keine gemeinsam genutzten Datenbankzeilen).

## Anti-Patterns {#anti-patterns}

- **Das Framework mocken.** Wenn Sie `Application` oder `Container` mocken, testen Sie nicht Ihren Code – Sie testen den Mock.
- **Wartezeiten (`sleep`) für asynchronen Code.** Verwenden Sie Fake Timer von Vitest oder `await someEvent` – `await delay(100)` führt zuverlässig zu instabilen Tests.
- **Ausschließlich End-to-End testen.** E2E findet Integrationsfehler, verlangsamt aber die Entwicklungsschleife. Verlagern Sie Assertions in der Pyramide nach unten.
- **Testdateien neben `dist/`.** Tests sollten aus dem Quellcode ausgeführt werden; kompilierte Tests laufen auseinander.

## Siehe auch {#see-also}

- [Referenz des Testing-Pakets](./testing-package.md) – `@omnitron-dev/testing`-API
- [Titan / Testing](../titan/testing/overview.md) – Leitfaden auf Framework-Ebene
- [Titan / Testing / Module](../titan/testing/modules.md) – modulbezogene Mock-Rezepte
- [Netron React Testing](../frontend/netron/testing.md) – `TestNetronProvider`
