---
sidebar_position: 1
id: "es/testing/index"
slug: "/es/docs/testing"
title: "Descripción general"
description: "Cómo probar aplicaciones construidas sobre este stack: pruebas unitarias, de integración, entre runtimes y E2E."
locale: "es"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# Pruebas {#testing}

Una guía pragmática para realizar pruebas en este stack. Cubre cuatro niveles: desde pruebas unitarias de una sola clase hasta pruebas E2E que ejecutan una aplicación React real a través de un cliente Netron real.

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

| Nivel | Qué | Herramienta | Velocidad | Cuándo |
| ----- | --- | ----------- | --------- | ------ |
| **Unitarias** | Una sola clase o función | Vitest | μs–ms | Lógica pura |
| **De módulo** | Grafo de DI + mocks | Vitest + `Container` / `createTestModule` | ms | Interacción entre servicios |
| **De integración** | Aplicación real, infraestructura en memoria | Vitest + utilidades de prueba de Titan | Decenas de ms | Flujo entre módulos |
| **E2E** | Demonio real, cliente real | Vitest / Playwright | Segundos | Sistema completo |

## Herramientas {#tooling}

| Paquete | Rol |
| ------- | --- |
| [`vitest`](https://vitest.dev/) | El ejecutor de pruebas. ESM nativo, TypeScript, rápido. |
| [`@omnitron-dev/testing`](./testing-package.md) | Auxiliares entre runtimes + primitivas asíncronas + utilidades de prueba específicas de Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatización de navegador para E2E. Usado por la aplicación web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` para componentes React que llaman a Netron |
| Bases de datos de fixtures de prueba | Bases de datos PostgreSQL dedicadas con migraciones reales de la aplicación; nunca la base de datos del demonio en ejecución |

Las suites de integración SQL de Omnitron crean una base de datos por suite en el servidor PostgreSQL de pruebas y la eliminan al finalizar. `pnpm test:ci` gestiona los servicios de prueba para la ejecución completa del workspace. Un servidor de pruebas ausente se reporta como omitido con una razón; no es evidencia de que el comportamiento SQL haya pasado.

## Qué se ubica en cada lugar {#what-lives-where}

- **Pruebas unitarias y de módulo**: viven junto al código: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Pruebas de integración**: viven en `<package>/test/` o `<app>/test/`.
- **Pruebas E2E**: viven en `<app>/e2e/` (Playwright por convención).
- **Pruebas de rendimiento y carga**: en `<package>/benchmark/`.

## Las cuatro páginas {#the-four-pages}

| Página | Qué cubre |
| ------ | --------- |
| [Referencia del paquete de pruebas](./testing-package.md) | API de `@omnitron-dev/testing` — auxiliares asíncronos, adaptadores de runtime, primitivas de mock |
| [Patrones de integración](./integration.md) | `createTestModule`, `Application.create()`, BD en memoria, relojes falsos, limpieza de base de datos |
| [Pruebas entre runtimes](./cross-runtime.md) | El mismo código fuente de prueba ejecutándose en Node + Bun + Deno |
| [Pruebas de componentes React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, límites de error |

Además de la referencia de pruebas por módulo:
[Titan / Pruebas / Módulos](../titan/testing/modules.md) —
recetas de mocks para los módulos cubiertos en esa página.

## Referencia rápida — una prueba por nivel {#quick-reference--one-test-per-level}

### Unitarias {#unit}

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

Sin DI, sin asincronía, sin mocks — solo funciones y sus expectativas.

### De módulo {#module}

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

El contenedor de DI es real; las dependencias son mocks mediante el mecanismo de sobrescritura.

### De integración {#integration}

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

`Application` real, DI real, flujo entre módulos real — solo se simula la integración más externa (el servicio de correo). (`app.resolve()` es síncrono; usa `await app.resolveAsync()` para proveedores con fábricas asíncronas.)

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

Demonio real, aplicación React real, navegador real. La capa más lenta; ejecútala con moderación.

## Simulación (mocking) por módulo {#per-module-mocking}

Para cada uno de los 17 módulos independientes de Titan, la ruta más económica hacia un mock se encuentra en [Titan / Pruebas / Módulos](../titan/testing/modules.md).
Algunos enlaces rápidos:

| Módulo | Patrón |
| ------ | ------ |
| `ConfigModule` | `useValue` ConfigService con `get: () => ...` |
| `LoggerModule` | `createNullLogger()` de `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite en memoria o Postgres con rollback de transacciones |
| `TitanCacheModule` | En memoria solo L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` de servicio JWT que devuelve claims predefinidos |
| `TitanMetricsModule` | Almacenamiento `'memory'`; validar mediante spy sobre `recordTyped` |
| `TitanHealthModule` | Un indicador que devuelve `'healthy'` |

Cada módulo incluye un fragmento de «Mock mínimo» en su página.

## Mejores prácticas {#best-practices}

- **Prueba al nivel más bajo que demuestre el comportamiento.** Una prueba unitaria supera a una prueba de módulo, y esta a una prueba de integración para la misma aserción — a una velocidad 1000× mayor.
- **Una aserción por intención de comportamiento.** Múltiples `expect` están bien; múltiples intenciones por prueba dificultan la lectura de los fallos.
- **DI real para pruebas de módulo.** Simular el contenedor oculta errores de cableado que ocurrirán en producción.
- **Application real para pruebas de integración.** Simular el ciclo de vida oculta errores de ordenamiento.
- **Rollback de transacciones para pruebas de BD.** Más rápido y aislado. Sin código repetitivo de limpieza.
- **`processHandlers: false`** (opcionalmente junto con `disableGracefulShutdown: true`) en `Application.create` de prueba para omitir la instalación de manejadores de señales `SIGINT`/`SIGTERM`.
- **Ejecuta las pruebas en paralelo.** Vitest lo hace por defecto — mantén las pruebas independientes (sin estado de módulo compartido, sin filas de BD compartidas).

## Antipatrones {#anti-patterns}

- **Simular el framework.** Simular `Application` o `Container` significa que no estás probando tu código — estás probando el mock.
- **Dormir para manejar asincronía.** Usa temporizadores falsos de Vitest o `await someEvent` — `await delay(100)` es una fábrica de pruebas inestables.
- **Solo pruebas end-to-end.** E2E detecta errores de integración pero ralentiza el ciclo de desarrollo. Empuja las aserciones hacia abajo en la pirámide.
- **Archivos de prueba junto a `dist/`.** Las pruebas deben ejecutarse desde el código fuente; las pruebas compiladas se desincronizan.

## Véase también {#see-also}

- [Referencia del paquete de pruebas](./testing-package.md) — API de `@omnitron-dev/testing`
- [Titan / Pruebas](../titan/testing/overview.md) — guía a nivel de framework
- [Titan / Pruebas / Módulos](../titan/testing/modules.md) — recetas de mocks por módulo
- [Pruebas de Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
