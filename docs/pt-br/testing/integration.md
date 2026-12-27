---
sidebar_position: 3
id: "pt-br/testing/integration"
slug: "/pt-br/docs/testing/integration"
title: "Padrões de integração"
description: "Application real, fronteiras simuladas — as receitas que escalam."
locale: "pt-br"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Padrões de integração {#integration-patterns}

A camada de integração é onde ~70% dos bugs se escondem. Os módulos se conectam
com DI real, mas serviços externos (banco de dados, mailer, provedor de
pagamentos, S3) são simulados. Essa é a camada com a maior relação sinal-ruído.

## O padrão base {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

Componentes:

- **`createTestModule`** monta um contêiner a partir dos seus módulos,
  sobrescritas de provedores e mocks. Chame `createApplication()` nele quando um
  teste precisar do ciclo de vida completo da `Application`, em vez de apenas do
  contêiner.
- **`providers`** recebe pares `[token, definition]` e substitui
  serviços de fronteiras externas por fakes. `mocks` recebe
  entradas `{ token, mock, spy? }` quando você quiser um objeto mock em vez
  de uma classe.
- **`getContainer().resolve(...)`** extrai qualquer dependência, incluindo os
  fakes, para que um teste possa inspecionar o que foi chamado.
- **`cleanup()`** descarta o contêiner e tudo o que ele iniciou.

O isolamento de transações não faz parte desta API — configure-o no seu próprio
`beforeEach`/`afterEach` em torno da conexão que o seu módulo resolve, ou dê
a cada worker o seu próprio banco de dados (veja abaixo).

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

Apenas registra as chamadas. Faça asserções em `sent` após a ação.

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

Use temporizadores fake para **qualquer coisa dependente de tempo** — backoff,
TTL, cron, debounce. Relógios reais tornam os testes lentos e instáveis.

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

O [`msw`](https://mswjs.io/) intercepta na camada de rede
sem alterar o código da aplicação.

## Isolamento e limpeza de banco de dados {#transaction-rollback-in-detail}

Use `DatabaseTestingModule.forTest(...)` e `DatabaseTestingService` de
`@omnitron-dev/testing/titan` quando uma suíte precisar de limpeza de schema repetível,
seeding ou schemas isolados por suíte:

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
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Chame `await dbTesting.beforeEach()` e `await dbTesting.afterEach()` nos seus
hooks de teste para limpar e, opcionalmente, refazer o seeding das tabelas entre os testes, e chame
`await dbTesting.afterAll()` no teardown. Quando um teste encapsula suas próprias consultas
PostgreSQL dentro de uma transação, `dbTesting.createSavepoint('sp1')` e
`dbTesting.rollbackToSavepoint('sp1')` revertem alterações aninhadas sem
truncar todo o banco de dados, enquanto `assertDatabaseHas`,
`assertDatabaseMissing` e `assertDatabaseCount` verificam diretamente as linhas armazenadas.

**Ressalva**: o isolamento com escopo de transação cobre apenas consultas nessa mesma
conexão; testes que abrangem múltiplas conexões não verão escritas não confirmadas
entre transações. Mova esses casos para E2E ou use `DatabaseTestingModule.createIsolatedModule()`.

## Teste de ciclo de vida {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

Verifica a ordenação do ciclo de vida, o disparo de hooks e o descarte na limpeza.

## Integração com banco de dados {#database-integration}

### SQLite em memória {#in-memory-sqlite}

Use `createTestDatabase` ou `withTestDatabase` de `@omnitron-dev/testing/titan`
com `forceSqlite: true` quando você quiser um SQLite em memória rápido e sem dependências:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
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
- Os testes tiverem muitas leituras e recursos específicos do Postgres não forem
  exercitados.
- Velocidade > realismo.

Sem `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
inicia automaticamente um contêiner Docker quando o Docker está disponível e recorre
ao SQLite em memória caso contrário (passe `requireDocker: true` para falhar em vez de
usar o fallback).

### Postgres real {#real-postgres}

Use um Postgres real quando RLS, triggers, advisory locks ou consultas jsonb
importarem, ou quando o schema for específico do Postgres. A stack de testes
compartilhada pode ser acessada por meio dos helpers de env:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Banco de dados de teste gerenciado por Docker {#docker-managed-test-db}

Quando uma suíte precisar da sua própria instância em vez da stack compartilhada:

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
  mod = createTestModule({
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` solicita uma porta livre ao sistema operacional e é o que permite que várias
suítes sejam executadas em paralelo — uma porta fixa faz com que elas colidam, e a
falha acaba apontando uma porta que o teste nunca escolheu.

## Testes de integração com Netron {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [AppModule] });
    app = await mod.createApplication();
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
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Este é o teste de integração de maior valor — formato de transmissão real,
serialização real, autenticação real, middleware real. Captura uma
enorme classe de bugs que testes com RPC mockado deixam passar.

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

`waitForEvents` resolve com um payload por nome de evento, na ordem
solicitada. Configure a espera **antes** de disparar a ação — sem condições de corrida.
`createEventSpy(bus, 'user.created')` é a alternativa quando você quer
inspecionar tudo o que foi emitido em vez de aguardar apenas o primeiro.

## Rotas customizadas {#custom-routes}

Rotas customizadas ao lado de RPC precisam dos seus próprios testes:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Acesse a rota com um `fetch` simples; faça asserções sobre status, cabeçalhos e
corpo.

## Orçamento de velocidade {#speed-budget}

Para que uma suíte de integração permaneça rápida:

| Nível | Orçamento por teste |
| ----- | ------------------- |
| Módulo puro | <50 ms |
| Com banco em memória | <100 ms |
| Com rollback no Postgres | <200 ms |
| Com roundtrip HTTP real | <500 ms |
| Com bootstrap via Docker | excluído da suíte comum |

Se você ultrapassar esses limites, provavelmente está testando coisas demais em
um só teste — divida o teste ou mova para E2E.

## Considerações de CI {#ci-considerations}

- **Paralelismo**: o Vitest cria forks por arquivo. Testes dentro de um mesmo arquivo
  compartilham um processo; testes entre arquivos diferentes, não. Mantenha o estado
  em nível de arquivo no mínimo.
- **Conexões de banco de dados**: limite o tamanho do pool na configuração de testes; muitos
  workers paralelos + pool grande = esgotamento de conexões.
- **Reutilização de contêineres**: em CI, prefira reutilizar contêineres Docker
  entre execuções (marque com um nome conhecido e não pare automaticamente).
- **Atualizações de snapshot**: restrinja atrás de `pnpm test --update` explícito
  — nunca atualize automaticamente em CI.

## Boas práticas {#best-practices}

- **Um teste, um comportamento.** Um teste que falha deve apontar para uma
  única mudança.
- **DI real na integração**, não stubs. Stubs de DI mascaram bugs de conexão
  entre dependências.
- **Ciclo de vida real da Application**, não hooks mockados.
- **Sobrescreva nas fronteiras**: mailer, provedor de pagamentos, APIs de
  terceiros. Não sobrescreva serviços internos.
- **Simule o relógio**, nunca use sleep.

## Antipadrões {#anti-patterns}

- **Fazer asserções na saída de logs.** Logs mudam; faça asserções no estado
  observável.
- **Fazer asserções no estado privado.** Use APIs públicas para introspecção.
- **Acoplar a ordem dos testes.** Cada teste deve funcionar de forma independente.
- **Compartilhar a aplicação entre testes** sem reinicialização adequada. Vazamentos de estado
  entre testes são insidiosos.
- **Testes de snapshot para saídas não determinísticas.** Timestamps,
  IDs, hashes — exclua ou sanitize.

## Veja também {#see-also}

- [Visão geral de testes](./index.md)
- [Pacote de testes](./testing-package.md) — API de `createTestModule` e testes de banco de dados
- [Testes de componentes React](./react.md)
- [Testes cross-runtime](./cross-runtime.md)
- [Titan / Testes / Sobrescritas de DI](../titan/testing/di-overrides.md)
