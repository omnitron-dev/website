---
sidebar_position: 3
id: "pt-br/testing/integration"
slug: "/pt-br/docs/testing/integration"
title: "Padrões de integração"
description: "Application real, fronteiras simuladas — as receitas que escalam."
locale: "pt-br"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Padrões de integração {#integration-patterns}

A camada de integração é onde cerca de 70% dos bugs se escondem. Os módulos são conectados entre si com DI real, mas os serviços externos (banco de dados, mailer, provedor de pagamento, S3) são simulados com fakes. Essa é a camada com a maior relação sinal-ruído.

## O padrão base {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Peças:

- **`createTestModule`** monta um contêiner de DI a partir dos seus módulos, sobrescritas de provedores e mocks para testes em nível de contêiner via `mod.getContainer()`. Quando um teste precisa do ciclo de vida completo de `Application` (`start()` / `stop()`, hooks de módulo, listeners do Netron), construa-o diretamente com `Application.create({ modules, providers, disableGracefulShutdown: true })` (veja a [ressalva de `TestModule.createApplication()`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`** recebe pares `[token, definition]` e substitui serviços nas fronteiras externas por fakes. `mocks` recebe entradas `{ token, mock, spy? }` quando você quer um objeto mock em vez de uma classe.
- **`getContainer().resolve(...)`** extrai qualquer dependência, incluindo os fakes, para que o teste possa inspecionar o que foi chamado.
- **`cleanup()`** descarta o contêiner e tudo o que ele iniciou.

O isolamento de transações não faz parte desta API — configure-o nos seus próprios `beforeEach`/`afterEach` em torno da conexão resolvida pelo seu módulo, ou dê a cada worker o seu próprio banco de dados (veja abaixo).

## Padrões de fakes {#fake-patterns}

### Mailer fake {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Apenas registra as chamadas. Faça asserções sobre `sent` após a ação.

### Relógio fake {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

Use timers fake para **qualquer coisa dependente de tempo** — backoff, TTL, cron, debounce. Relógios reais tornam os testes lentos e instáveis.

### HTTP externo com stub {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

O [`msw`](https://mswjs.io/) intercepta na camada de rede sem alterar o código da aplicação.

## Isolamento e limpeza de banco de dados {#transaction-rollback-in-detail}

Use `DatabaseTestingModule.forTest(...)` e `DatabaseTestingService` de `@omnitron-dev/testing/titan` quando uma suíte precisar de limpeza de schema repetível, seeding ou schemas isolados por suíte:

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Chame `await dbTesting.beforeEach()` e `await dbTesting.afterEach()` nos hooks dos seus testes para limpar e, opcionalmente, repovoar as tabelas entre os testes, e chame `await dbTesting.afterAll()` na desmontagem. Quando um teste envolve suas próprias consultas PostgreSQL dentro de uma transação, `dbTesting.createSavepoint('sp1')` e `dbTesting.rollbackToSavepoint('sp1')` revertem alterações aninhadas sem truncar todo o banco de dados. `assertDatabaseHas`, `assertDatabaseMissing` e `assertDatabaseCount` retornam `Promise<boolean>` e nunca lançam exceções por conta própria — envolva-os sempre em `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Ressalva**: o isolamento com escopo de transação cobre apenas consultas nessa mesma conexão; testes que abrangem múltiplas conexões não verão escritas não confirmadas entre transações. Mova esses testes para E2E ou aguarde `DatabaseTestingModule.createIsolatedModule()`, que retorna `Promise<{ module, service?, cleanup }>`.

## Teste de ciclo de vida {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Verifica a ordenação do ciclo de vida, o disparo de hooks e o descarte no cleanup.

## Integração com banco de dados {#database-integration}

### SQLite em memória {#in-memory-sqlite}

Use `createTestDatabase` ou `withTestDatabase` de `@omnitron-dev/testing/titan` com `forceSqlite: true` quando quiser um SQLite em memória rápido e sem dependências:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Use quando:
- Os testes forem majoritariamente de leitura e recursos específicos do Postgres não forem exercitados.
- Velocidade > realismo.

Sem `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })` inicia automaticamente um contêiner Docker quando o Docker está disponível e recorre ao SQLite em memória caso contrário (passe `requireDocker: true` para falhar em vez de usar o fallback).

### Postgres real {#real-postgres}

Use um Postgres real quando RLS, triggers, advisory locks ou consultas jsonb forem relevantes, ou quando o schema for específico do Postgres. A stack de testes compartilhada é acessível por meio dos helpers de ambiente:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Banco de dados de teste gerenciado pelo Docker {#docker-managed-test-db}

Quando uma suíte precisa de sua própria instância em vez da stack compartilhada:

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` solicita ao sistema operacional uma porta livre e é o que permite que várias suítes rodem em paralelo — uma porta fixa faz com que colidam, e a falha cita uma porta que o teste nunca escolheu.

## Testes de integração do Netron {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Este é o teste de integração de maior valor — formato de transmissão real, serialização real, autenticação real, middleware real. Captura uma enorme classe de bugs que testes com RPC mockado deixam passar.

## Asserções orientadas a eventos {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` resolve com um payload por nome de evento, na ordem solicitada. Configure a espera **antes** de disparar a ação — livre de condições de corrida. `createEventSpy(bus, 'user.created')` é a alternativa quando você quer inspecionar tudo o que foi emitido em vez de aguardar apenas o primeiro evento.

## Rotas personalizadas {#custom-routes}

Rotas personalizadas ao lado de RPC precisam de seus próprios testes:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Chame a rota com um `fetch` simples; faça asserções sobre status, cabeçalhos e corpo.

## Orçamento de velocidade {#speed-budget}

Para que uma suíte de integração continue rápida:

| Camada | Orçamento por teste |
| ------ | ------------------- |
| Módulo isolado | <50 ms |
| Com banco de dados em memória | <100 ms |
| Com rollback no Postgres | <200 ms |
| Com ida e volta HTTP real | <500 ms |
| Com inicialização do Docker | excluído da suíte comum |

Se você ultrapassar esses limites, provavelmente está testando coisas demais em um único teste — divida o teste ou mova para E2E.

## Considerações para CI {#ci-considerations}

- **Paralelismo**: o Vitest cria forks por arquivo. Testes dentro de um mesmo arquivo compartilham um processo; testes entre arquivos não. Mantenha o estado em nível de arquivo no mínimo.
- **Conexões de banco de dados**: limite o tamanho do pool na configuração de testes; muitos workers em paralelo + pool grande = esgotamento de conexões.
- **Reuso de contêineres**: em CI, prefira reutilizar contêineres Docker entre execuções (marque com um nome conhecido + não pare automaticamente).
- **Atualizações de snapshot**: proteja atrás de um `pnpm test --update` explícito — nunca atualize automaticamente em CI.

## Boas práticas {#best-practices}

- **Um teste, um comportamento.** Um teste que falha deve apontar para uma única alteração.
- **DI real na integração**, não stubs. Stubs de DI mascaram bugs de conexão entre dependências.
- **Ciclo de vida real de `Application`**, não hooks mockados.
- **Sobrescreva nas fronteiras**: mailer, provedor de pagamento, APIs de terceiros. Não sobrescreva serviços internos.
- **Use um relógio fake**, nunca `sleep`.

## Antipadrões {#anti-patterns}

- **Fazer asserções na saída de logs.** Logs mudam; faça asserções no estado observável.
- **Fazer asserções em estado privado.** Use APIs públicas para inspecionar.
- **Acoplar a ordem dos testes.** Cada teste deve funcionar de forma independente.
- **Compartilhar a app entre testes** sem reinicialização adequada. Vazamentos de estado entre testes são traiçoeiros.
- **Testes de snapshot para saídas não determinísticas.** Timestamps, IDs, hashes — exclua ou sanitize.

## Veja também {#see-also}

- [Visão geral de testes](./index.md)
- [Pacote de testes](./testing-package.md) — `createTestModule` e API de testes de banco de dados
- [Testes de componentes React](./react.md)
- [Testes entre runtimes](./cross-runtime.md)
- [Titan / Testes / Sobrescritas de DI](../titan/testing/di-overrides.md)
