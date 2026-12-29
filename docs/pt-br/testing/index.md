---
sidebar_position: 1
id: "pt-br/testing/index"
slug: "/pt-br/docs/testing"
title: "Visão geral"
description: "Como testar aplicações construídas nessa stack — testes unitários, de integração, cross-runtime e E2E."
locale: "pt-br"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# Testes {#testing}

Um guia pragmático para testar nessa stack. Abrange quatro
níveis — desde testes unitários de uma única classe até testes E2E
que conduzem uma aplicação React real por meio de um cliente Netron real.

## A pirâmide {#the-pyramid}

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

| Nível | O quê | Ferramenta | Velocidade | Quando |
| ----- | ----- | ---------- | ---------- | ------ |
| **Unitário** | Classe / função isolada | Vitest | μs–ms | Lógica pura |
| **Módulo** | Grafo de DI + mocks | Vitest + `Container` / `createTestModule` | ms | Interação entre serviços |
| **Integração** | App real, infra em memória | Vitest + utilitários de teste do Titan | Dezenas de ms | Fluxo entre módulos |
| **E2E** | Daemon real, cliente real | Vitest / Playwright | Segundos | Sistema completo |

## Ferramentas {#tooling}

| Pacote | Papel |
| ------ | ----- |
| [`vitest`](https://vitest.dev/) | O executor de testes. ESM nativo, TypeScript, rápido. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helpers cross-runtime + primitivas assíncronas + integração específica de testes do Titan |
| [`@playwright/test`](https://playwright.dev/) | Automação de navegador para E2E. Usado pela aplicação web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` para componentes React que chamam o Netron |
| Bancos de dados de fixtures de teste | Bancos PostgreSQL dedicados com migrações reais da aplicação; nunca o banco do daemon em execução |

As suítes de integração SQL do Omnitron criam um banco de dados por suíte no servidor
PostgreSQL de teste e o removem após a conclusão. `pnpm test:ci` gerencia os serviços de
teste para toda a execução do workspace. Um servidor de teste ausente é reportado como um
skip com uma justificativa; isso não é evidência de que o comportamento SQL passou.

## Onde fica cada coisa {#what-lives-where}

- **Testes unitários + de módulo** ficam ao lado do código: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Testes de integração** ficam em `<package>/test/` ou `<app>/test/`.
- **Testes E2E** ficam em `<app>/e2e/` (Playwright por convenção).
- **Testes de performance + carga** ficam em `<package>/benchmark/`.

## As quatro páginas {#the-four-pages}

| Página | O que cobre |
| ------ | ----------- |
| [Referência do pacote de testes](./testing-package.md) | API do `@omnitron-dev/testing` — helpers assíncronos, adaptadores de runtime, primitivas de mock |
| [Padrões de integração](./integration.md) | `createTestModule`, `Application.create()`, banco em memória, relógios falsos, limpeza de banco de dados |
| [Testes cross-runtime](./cross-runtime.md) | Mesmo código-fonte de teste rodando em Node + Bun + Deno |
| [Testes de componentes React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundaries |

Além da referência de testes por módulo:
[Titan / Testes / Módulos](../titan/testing/modules.md) —
receitas de mock para os módulos cobertos naquela página.

## Referência rápida — um teste por nível {#quick-reference--one-test-per-level}

### Unitário {#unit}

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

Sem DI, sem código assíncrono, sem mocks — apenas funções e suas
expectativas.

### Módulo {#module}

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

O contêiner de DI é real; as dependências são mocks por meio do
mecanismo de sobrescrita.

### Integração {#integration}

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

`Application` real, DI real, fluxo real entre módulos — apenas a
integração mais externa (mailer) é simulada. (`app.resolve()` é síncrono; use
`await app.resolveAsync()` para provedores de factory assíncronos.)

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

Daemon real, aplicação React real, navegador real. Camada mais lenta; execute
com moderação.

## Mocks por módulo {#per-module-mocking}

Para cada um dos 17 módulos independentes do Titan, o caminho mais barato para um mock
está em [Titan / Testes / Módulos](../titan/testing/modules.md).
Alguns links rápidos:

| Módulo | Padrão |
| ------ | ------ |
| `ConfigModule` | `useValue` ConfigService com `get: () => ...` |
| `LoggerModule` | `createNullLogger()` de `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite em memória ou Postgres com rollback de transação |
| `TitanCacheModule` | Apenas L1 em memória |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` serviço JWT que retorna claims predefinidas |
| `TitanMetricsModule` | Armazenamento `'memory'`; valide via spy em `recordTyped` |
| `TitanHealthModule` | Um indicador retornando `'healthy'` |

Cada módulo traz um trecho "Menor mock" em sua página.

## Boas práticas {#best-practices}

- **Teste no nível mais baixo que comprove o comportamento.** Um teste
  unitário supera um teste de módulo, que supera um teste de integração para a
  mesma asserção — a uma velocidade 1000× maior.
- **Uma asserção por intenção comportamental.** Múltiplos `expect`s
  são aceitáveis; múltiplas intenções por teste tornam as falhas difíceis de ler.
- **DI real para testes de módulo.** Fazer mock do contêiner mascara
  bugs de conexão entre dependências que ocorrerão em produção.
- **Application real para testes de integração.** Fazer mock do
  ciclo de vida mascara bugs de ordenação.
- **Rollback de transação para testes de banco de dados.** Mais rápido + isolado. Sem
  código repetitivo de limpeza.
- **`processHandlers: false`** (opcionalmente junto com `disableGracefulShutdown: true`) em `Application.create` de teste
  para pular a instalação dos handlers de sinal `SIGINT`/`SIGTERM`.
- **Execute testes em paralelo.** O Vitest já faz isso por padrão — mantenha
  os testes independentes (sem estado compartilhado de módulo, sem linhas compartilhadas no banco).

## Antipadrões {#anti-patterns}

- **Fazer mock do framework.** Fazer mock de `Application` ou
  `Container` significa que você não está testando o seu código — está
  testando o mock.
- **Usar sleep para código assíncrono.** Use fake timers do Vitest ou
  `await someEvent` — `await delay(100)` é uma fábrica de testes instáveis.
- **Apenas ponta a ponta.** E2E captura bugs de integração, mas desacelera
  o ciclo de desenvolvimento. Empurre as asserções para baixo na pirâmide.
- **Arquivos de teste junto a `dist/`.** Os testes devem rodar a partir do
  código-fonte; testes compilados ficam defasados.

## Veja também {#see-also}

- [Referência do pacote de testes](./testing-package.md) — API do `@omnitron-dev/testing`
- [Titan / Testes](../titan/testing/overview.md) — guia no nível do framework
- [Titan / Testes / Módulos](../titan/testing/modules.md) — receitas de mock por módulo
- [Testes de Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
