---
sidebar_position: 1
id: "es/testing/index"
slug: "/es/docs/testing"
title: "Descripción general"
description: "Cómo probar aplicaciones construidas sobre este stack: pruebas unitarias, de integración, multi-runtime y E2E."
locale: "es"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Pruebas {#testing}

Una guía pragmática para realizar pruebas en este stack. Cubre cuatro
niveles — desde pruebas unitarias de una sola clase hasta pruebas E2E
que ejecutan una aplicación React real a través de un cliente Netron real.

## La pirámide {#the-pyramid}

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

| Nivel | Qué prueba | Herramienta | Velocidad | Cuándo |
| ----- | ---------- | ----------- | --------- | ------ |
| **Unitarias** | Una sola clase / función | Vitest | μs–ms | Lógica pura |
| **De módulo** | Grafo de DI + mocks | Vitest + `Application.create({ overrides })` | ms | Interacción entre servicios |
| **De integración** | Aplicación real, infraestructura en memoria | Vitest + utilidades de prueba de Titan | Decenas de ms | Flujo entre módulos |
| **E2E** | Demonio real, cliente real | Vitest / Playwright | Segundos | Sistema completo |

## Herramientas {#tooling}

| Paquete | Rol |
| ------- | --- |
| [`vitest`](https://vitest.dev/) | El ejecutor de pruebas. ESM nativo, TypeScript, rápido. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helpers multi-runtime + primitivas asíncronas + integración de pruebas específica para Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatización de navegador E2E. Utilizado por la aplicación web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` para componentes React que llaman a Netron |
| Bases de datos de fixtures de prueba | Bases de datos PostgreSQL dedicadas con migraciones reales de la aplicación; nunca la base de datos del demonio en ejecución |

Las suites de integración SQL de Omnitron crean una base de datos por suite en el servidor
PostgreSQL de pruebas y la eliminan al finalizar. `pnpm test:ci` gestiona los servicios
de prueba para toda la ejecución del workspace. Si falta un servidor de pruebas, se reporta
como una omisión con su motivo; no es evidencia de que el comportamiento SQL haya pasado las pruebas.

## Dónde va cada cosa {#what-lives-where}

- **Las pruebas unitarias y de módulo** viven junto al código: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Las pruebas de integración** viven en `<package>/test/` o `<app>/test/`.
- **Las pruebas E2E** viven en `<app>/e2e/` (Playwright por convención).
- **Las pruebas de rendimiento y carga** en `<package>/benchmark/`.

## Las cuatro páginas {#the-four-pages}

| Página | Qué cubre |
| ------ | --------- |
| [Referencia del paquete de pruebas](./testing-package.md) | API de `@omnitron-dev/testing` — helpers asíncronos, adaptadores de runtime, primitivas de mock |
| [Patrones de integración](./integration.md) | `Application.create({ overrides })`, base de datos en memoria, relojes simulados, reversión de transacciones |
| [Pruebas multi-runtime](./cross-runtime.md) | El mismo código fuente de pruebas ejecutándose en Node + Bun + Deno |
| [Pruebas de componentes React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundaries |

Además de la referencia de pruebas por módulo:
[Titan / Pruebas / Módulos](../titan/testing/modules.md) —
recetas de mocks para los módulos cubiertos en esa página.

## Referencia rápida: una prueba por nivel {#quick-reference--one-test-per-level}

### Unitaria {#unit}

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

Sin DI, sin código asíncrono, sin mocks — solo funciones y sus
expectativas.

### De módulo {#module}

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

El contenedor de DI es real; las dependencias son mocks mediante el
mecanismo de sobrescritura.

### De integración {#integration}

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

`Application` real, DI real, flujo real entre módulos — solo se
simula la integración más externa (el servicio de correo).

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

Demonio real, aplicación React real, navegador real. Es la capa más lenta; ejecútala
con moderación.

## Mocks por módulo {#per-module-mocking}

Para cada uno de los 14 módulos de Titan, la forma más sencilla de crear un mock
se encuentra en [Titan / Pruebas / Módulos](../titan/testing/modules.md).
Algunos enlaces rápidos:

| Módulo | Patrón |
| ------ | ------ |
| `ConfigModule` | `useValue` de ConfigService con `get: () => ...` |
| `LoggerModule` | `createNullLogger()` de `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite en memoria o Postgres con reversión de transacciones |
| `TitanCacheModule` | Solo L1 en memoria |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` de servicio JWT que devuelve claims predefinidos |
| `TitanMetricsModule` | Almacenamiento `'memory'`; aserciones mediante un spy en `recordTyped` |
| `TitanHealthModule` | Un indicador que devuelve `'healthy'` |

Cada módulo incluye un fragmento de «Mock mínimo» en su página.

## Mejores prácticas {#best-practices}

- **Prueba en el nivel más bajo que demuestre el comportamiento.** Una prueba
  unitaria supera a una de módulo, y esta a una de integración para la
  misma aserción — a una velocidad 1000× mayor.
- **Una aserción por intención de comportamiento.** Múltiples `expect`
  están bien; múltiples intenciones por prueba dificultan la lectura de los fallos.
- **DI real para las pruebas de módulo.** Simular el contenedor oculta
  errores de cableado que ocurrirán en producción.
- **Application real para las pruebas de integración.** Simular el
  ciclo de vida oculta errores de orden de ejecución.
- **Reversión de transacciones para pruebas de base de datos.** Más rápido y aislado. Sin
  código repetitivo de limpieza.
- **`disableGracefulShutdown: true`** en `Application.create` de prueba
  para omitir la instalación de manejadores de señales.
- **Ejecuta las pruebas en paralelo.** Vitest lo hace por defecto — mantén
  las pruebas independientes (sin estado compartido entre módulos, sin filas compartidas en la base de datos).

## Antipatrones {#anti-patterns}

- **Simular el framework.** Hacer mock de `Application` o
  `Container` significa que no estás probando tu código — estás
  probando el mock.
- **Usar esperas fijas para código asíncrono.** Usa los temporizadores simulados de Vitest o
  `await someEvent` — `await delay(100)` es una fábrica de pruebas inestables.
- **Solo pruebas end-to-end.** Las E2E detectan errores de integración pero ralentizan
  el ciclo de desarrollo. Baja las aserciones hacia la base de la pirámide.
- **Archivos de prueba junto a `dist/`.** Las pruebas deben ejecutarse desde el
  código fuente; las pruebas compiladas tienden a desincronizarse.

## Véase también {#see-also}

- [Referencia del paquete de pruebas](./testing-package.md) — API de `@omnitron-dev/testing`
- [Titan / Pruebas](../titan/testing/overview.md) — guía a nivel del framework
- [Titan / Pruebas / Módulos](../titan/testing/modules.md) — recetas de mocks por módulo
- [Pruebas de Netron en React](../frontend/netron/testing.md) — `TestNetronProvider`
