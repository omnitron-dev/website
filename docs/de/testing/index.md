---
sidebar_position: 1
id: "de/testing/index"
slug: "/de/docs/testing"
title: "Übersicht"
description: "So testen Sie Anwendungen auf Basis dieses Stacks – Unit-, Integrations-, Cross-Runtime- und E2E-Tests."
locale: "de"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Testen {#testing}

Ein praxisnaher Leitfaden zum Testen auf diesem Stack. Er deckt vier
Ebenen ab – von Unit-Tests einer einzelnen Klasse bis hin zu E2E-Tests,
die eine echte React-App über einen echten Netron-Client steuern.

## Die Testpyramide {#the-pyramid}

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
| **Modul** | DI-Graph + Mocks | Vitest + `Application.create({ overrides })` | ms | Service-Interaktion |
| **Integration** | Echte App, In-Memory-Infrastruktur | Vitest + Titan-Test-Hilfsprogramme | zweistellige ms | Modulübergreifender Ablauf |
| **E2E** | Echter Daemon, echter Client | Vitest / Playwright | Sekunden | Gesamtsystem |

## Werkzeuge {#tooling}

| Paket | Rolle |
| ----- | ----- |
| [`vitest`](https://vitest.dev/) | Der Test-Runner. Natives ESM, TypeScript, schnell. |
| [`@omnitron-dev/testing`](./testing-package.md) | Cross-Runtime-Hilfsfunktionen + asynchrone Primitiven + Titan-spezifischer Test-Glue-Code |
| [`@playwright/test`](https://playwright.dev/) | E2E-Browserautomatisierung. Wird von der Web-App verwendet. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` für React-Komponenten, die Netron aufrufen |
| Test-Fixture-Datenbanken | Dedizierte PostgreSQL-Datenbanken mit echten Anwendungsmigrationen; niemals die laufende Daemon-Datenbank |

Omnitron-SQL-Integrationssuiten erstellen pro Suite eine Datenbank auf dem
Test-PostgreSQL-Server und löschen sie nach Abschluss wieder. `pnpm test:ci` verwaltet
die Test-Services für den gesamten Workspace-Lauf. Ein fehlender Testserver wird als
Skip mit Begründung gemeldet; dies ist kein Nachweis dafür, dass das SQL-Verhalten bestanden hat.

## Was liegt wo {#what-lives-where}

- **Unit- und Modultests** liegen direkt neben dem Code: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Integrationstests** liegen in `<package>/test/` oder `<app>/test/`.
- **E2E-Tests** liegen in `<app>/e2e/` (konventionsgemäß Playwright).
- **Performance- und Lasttests** liegen in `<package>/benchmark/`.

## Die vier Seiten {#the-four-pages}

| Seite | Inhalt |
| ----- | ------ |
| [Referenz des Testing-Pakets](./testing-package.md) | `@omnitron-dev/testing`-API – asynchrone Hilfsfunktionen, Runtime-Adapter, Mock-Primitiven |
| [Integrationsmuster](./integration.md) | `Application.create({ overrides })`, In-Memory-DB, Fake-Clocks, Transaktions-Rollback |
| [Cross-Runtime-Tests](./cross-runtime.md) | Derselbe Test-Quellcode unter Node + Bun + Deno |
| [Testen von React-Komponenten](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, Error Boundaries |

Zusätzlich die Modul-Testreferenz:
[Titan / Testing / Modules](../titan/testing/modules.md) –
Mock-Rezepte für die auf dieser Seite behandelten Module.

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

Kein DI, kein Async, keine Mocks – nur Funktionen und ihre
Erwartungen.

### Modul {#module}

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

Der DI-Container ist echt; Abhängigkeiten werden über den
Override-Mechanismus gemockt.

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

Echte `Application`, echtes DI, echter modulübergreifender Ablauf – nur die
äußerste Integration (Mailer) wird gefaket.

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

Echter Daemon, echte React-App, echter Browser. Langsamste Ebene; sparsam
ausführen.

## Modulweises Mocking {#per-module-mocking}

Für jedes der 14 Titan-Module findet sich der einfachste Weg zu einem Mock
unter [Titan / Testing / Modules](../titan/testing/modules.md).
Einige Direktlinks:

| Modul | Muster |
| ----- | ------ |
| `ConfigModule` | `useValue`-ConfigService mit `get: () => ...` |
| `LoggerModule` | `createNullLogger()` aus `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | In-Memory-SQLite oder PostgreSQL mit Transaktions-Rollback |
| `TitanCacheModule` | In-Memory, nur L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue`-JWT-Service, der vordefinierte Claims zurückgibt |
| `TitanMetricsModule` | `'memory'`-Storage; Assertions über `recordTyped`-Spy |
| `TitanHealthModule` | Ein einzelner Indikator, der `'healthy'` zurückgibt |

Jedes Modul enthält auf seiner Seite ein Snippet für den „Kleinsten Mock“.

## Best Practices {#best-practices}

- **Auf der niedrigsten Ebene testen, die das Verhalten beweist.** Ein
  Unit-Test schlägt einen Modultest, und dieser schlägt einen Integrationstest
  für dieselbe Assertion – bei 1000-facher Geschwindigkeit.
- **Eine Assertion pro Verhaltensabsicht.** Mehrere `expect`-Aufrufe sind
  in Ordnung; mehrere Absichten pro Test erschweren das Lesen von Fehlern.
- **Echtes DI für Modultests.** Das Mocken des Containers verdeckt
  Wiring-Fehler, die in der Produktion auftreten.
- **Echte Application für Integrationstests.** Das Mocken des
  Lebenszyklus verdeckt Reihenfolgefehler.
- **Transaktions-Rollback für DB-Tests.** Schneller + isoliert. Kein
  Boilerplate-Code für das Aufräumen.
- **`disableGracefulShutdown: true`** bei `Application.create` im Test,
  um die Registrierung von Signal-Handlern zu überspringen.
- **Tests parallel ausführen.** Vitest tut dies standardmäßig – halten Sie
  Tests unabhängig (kein geteilter Modulzustand, keine geteilten DB-Zeilen).

## Anti-Patterns {#anti-patterns}

- **Das Framework mocken.** Wer `Application` oder `Container` mockt,
  testet nicht den eigenen Code – sondern den Mock.
- **Warten mit Sleep bei asynchronem Code.** Verwenden Sie Vitest Fake Timers oder
  `await someEvent` – `await delay(100)` ist eine Quelle für instabile Tests.
- **Nur End-to-End testen.** E2E deckt Integrationsfehler auf, verlangsamt
  aber den Entwicklungszyklus. Verlagern Sie Assertions in der Pyramide nach unten.
- **Testdateien neben `dist/`.** Tests sollten aus den Quelldateien
  ausgeführt werden; kompilierte Tests weichen mit der Zeit ab.

## Siehe auch {#see-also}

- [Referenz des Testing-Pakets](./testing-package.md) – `@omnitron-dev/testing`-API
- [Titan / Testing](../titan/testing/overview.md) – Leitfaden auf Framework-Ebene
- [Titan / Testing / Modules](../titan/testing/modules.md) – Mock-Rezepte pro Modul
- [Netron-React-Tests](../frontend/netron/testing.md) – `TestNetronProvider`
