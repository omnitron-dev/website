---
sidebar_position: 1
id: "pt-br/testing/index"
slug: "/pt-br/docs/testing"
title: "Visão geral"
description: "Como testar aplicações construídas sobre essa stack — testes unitários, de integração, cross-runtime e E2E."
locale: "pt-br"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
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
| ----- | ----- | ---- | ----- | ---- |
| **Unitário** | Classe / função única | Vitest | μs–ms | Lógica pura |
| **Módulo** | Grafo de DI + mocks | Vitest + `Container` / `createTestModule` | ms | Interação entre serviços |
| **Integração** | App real, infra em memória | Vitest + utilitários de teste do Titan | Dezenas de ms | Fluxo entre módulos |
| **E2E** | Daemon real, cliente real | Vitest / Playwright | segundos | Sistema completo |

## Ferramentas {#tooling}

| Pacote | Papel |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | O executor de testes. ESM nativo, TypeScript, rápido. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helpers cross-runtime + primitivas assíncronas + integração específica de testes para o Titan |
| [`@playwright/test`](https://playwright.dev/) | Automação E2E de navegador. Usada pela aplicação web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` para componentes React que chamam o Netron |
| Bancos de dados de fixture de teste | Bancos PostgreSQL dedicados com migrações reais da aplicação; nunca o banco de dados do daemon em execução |

As suítes de integração SQL do Omnitron criam um banco de dados por suíte no
servidor PostgreSQL de teste e o removem após a conclusão. `pnpm test:ci` gerencia os
serviços de teste para toda a execução do workspace. Um servidor de teste ausente é reportado como
um skip com uma justificativa; isso não é evidência de que o comportamento SQL passou.

## O que fica onde {#what-lives-where}

- **Testes unitários + de módulo** ficam ao lado do código: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Testes de integração** ficam em `<package>/test/` ou `<app>/test/`.
- **Testes E2E** ficam em `<app>/e2e/` (Playwright por convenção).
- **Testes de desempenho + carga** ficam em `<package>/benchmark/`.

## As quatro páginas {#the-four-pages}

| Página | O que abrange |
| ---- | -------------- |
| [Referência do pacote de testes](./testing-package.md) | API do `@omnitron-dev/testing` — helpers assíncronos, adaptadores de runtime, primitivas de mock |
| [Padrões de integração](./integration.md) | `createTestModule`, `Application.create()`, banco de dados em memória, relógios falsos, limpeza de banco de dados |
| [Testes cross-runtime](./cross-runtime.md) | Mesmo código de teste rodando em Node + Bun + Deno |
| [Testes de componentes React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundaries |

Além da referência de testes por módulo:
[Titan / Testes / Módulos](../titan/testing/modules.md) —
receitas de mock para os módulos abordados nessa página.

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

`Application` real, DI real, fluxo entre módulos real — apenas a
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

Daemon real, aplicação React real, navegador real. A camada mais lenta; execute
com moderação.

## Mocking por módulo {#per-module-mocking}

Para cada um dos 17 módulos independentes do Titan, o caminho mais barato para um mock
está em [Titan / Testes / Módulos](../titan/testing/modules.md).
Alguns links rápidos:

| Módulo | Padrão |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService com `get: () => ...` |
| `LoggerModule` | `createNullLogger()` de `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite em memória ou Postgres com rollback de transação |
| `TitanCacheModule` | Apenas L1 em memória |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` serviço JWT que retorna claims pré-definidas |
| `TitanMetricsModule` | Armazenamento `'memory'`; valide via spy de `recordTyped` |
| `TitanHealthModule` | Um indicador retornando `'healthy'` |

Cada módulo inclui um trecho "Menor mock" em sua página.

## Boas práticas {#best-practices}

- **Teste no nível mais baixo que comprove o comportamento.** Um teste
  unitário vence um teste de módulo, que vence um teste de integração para a
  mesma asserção — a 1000× de velocidade.
- **Uma asserção por intenção comportamental.** Múltiplos `expect`s são
  aceitáveis; múltiplas intenções por teste tornam as falhas difíceis de ler.
- **DI real para testes de módulo.** Fazer mock do contêiner mascara
  erros de ligação que aparecerão em produção.
- **Application real para testes de integração.** Fazer mock do
  ciclo de vida mascara erros de ordenação.
- **Rollback de transação para testes de banco de dados.** Mais rápido + isolado. Sem
  boilerplate de limpeza.
- **`processHandlers: false`** (opcionalmente junto com `disableGracefulShutdown: true`) em `Application.create` nos testes
  para pular a instalação de handlers de sinal `SIGINT`/`SIGTERM`.
- **Execute testes em paralelo.** O Vitest faz isso por padrão — mantenha
  os testes independentes (sem estado compartilhado de módulo, sem linhas compartilhadas no banco de dados).

## Antipadrões {#anti-patterns}

- **Fazer mock do framework.** Fazer mock de `Application` ou
  `Container` significa que você não está testando o seu código — você está
  testando o mock.
- **Usar sleep para código assíncrono.** Use fake timers do Vitest ou
  `await someEvent` — `await delay(100)` é uma fábrica de testes instáveis.
- **Apenas end-to-end.** E2E captura erros de integração, mas desacelera
  o ciclo de desenvolvimento. Empurre as asserções para baixo na pirâmide.
- **Arquivos de teste junto de `dist/`.** Os testes devem rodar a partir do
  código-fonte; testes compilados ficam defasados.

## Veja também {#see-also}

- [Referência do pacote de testes](./testing-package.md) — API do `@omnitron-dev/testing`
- [Titan / Testes](../titan/testing/overview.md) — guia em nível de framework
- [Titan / Testes / Módulos](../titan/testing/modules.md) — receitas de mock por módulo
- [Testes com Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
