---
sidebar_position: 3
id: "pt-br/testing/integration"
slug: "/pt-br/docs/testing/integration"
title: "Padrões de integração"
description: "Application real, fronteiras simuladas — as receitas que escalam."
locale: "pt-br"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# Padrões de integração {#integration-patterns}

A camada de integração é onde ~70% dos bugs se escondem. Os módulos são
conectados com DI real, mas serviços externos (banco de dados, mailer,
provedor de pagamentos, S3) são simulados com fakes. Essa é a camada com a
maior relação sinal-ruído.

## O padrão base {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Componentes:

- **`Application` com `registerModule` + `app.register(..., { override: true })`**
  conecta classes decoradas com `@Module` e fábricas de `DynamicModule` (`forRoot`,
  `forTest`) com DI completo e hooks de ciclo de vida. Use `createTestModule` de
  `@omnitron-dev/testing/titan` apenas para objetos `IModule` simples do Nexus (por
  exemplo, `createModule({ name, providers, imports })`) e sobrescritas de
  provedores apenas no contêiner — `createTestModule` chama `Container.loadModule` diretamente
  e não lê metadados do decorador `@Module` nem descritores de `DynamicModule`
  sem uma propriedade `.name` (veja a
  [ressalva sobre `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** substitui
  serviços de fronteira externa antes de `app.start()`. (Passar `providers` para
  `Application.create({ modules, providers })` registra provedores raiz
  adicionais sem `{ override: true }` e lança `DuplicateRegistrationError`
  se um módulo já tiver registrado esse token.)
- **`app.resolve(...)`** extrai qualquer provedor, incluindo fakes, para que um teste possa
  inspecionar o que foi chamado.
- **`app.stop()`** descarta o contêiner e executa os hooks de limpeza de forma organizada.

O isolamento de transações não faz parte desta API — configure-o no seu próprio
`beforeEach`/`afterEach` em torno da conexão que o seu módulo resolve, ou
dê a cada worker o seu próprio banco de dados (veja abaixo).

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

## Isolamento e limpeza do banco de dados {#transaction-rollback-in-detail}

Use `DatabaseTestingModule.forTest(...)` e `DatabaseTestingService` de
`@omnitron-dev/testing/titan` quando uma suíte precisar de limpeza de esquema repetível,
seeding ou esquemas isolados por suíte:

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Chame `await dbTesting.beforeEach()` e `await dbTesting.afterEach()` nos seus
hooks de teste para limpar e, opcionalmente, refazer o seed das tabelas entre testes, e chame
`await dbTesting.afterAll()` na desmontagem. Quando um teste envolve suas próprias consultas PostgreSQL
dentro de uma transação, `dbTesting.createSavepoint('sp1')` e
`dbTesting.rollbackToSavepoint('sp1')` revertem alterações aninhadas sem
truncar todo o banco de dados. `assertDatabaseHas`, `assertDatabaseMissing`
e `assertDatabaseCount` retornam `Promise<boolean>` e nunca lançam erro por conta
própria — sempre os envolva em `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Ressalva**: o isolamento com escopo de transação cobre apenas consultas nessa mesma
conexão; testes que abrangem múltiplas conexões não verão escritas não confirmadas
entre transações. Mova esses testes para E2E ou aguarde
`DatabaseTestingModule.createIsolatedModule()`, que retorna
`Promise<{ module, service?, cleanup }>`.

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

Verifica a ordem do ciclo de vida, o disparo dos hooks e o descarte na limpeza.

## Integração com banco de dados {#database-integration}

### SQLite em memória {#in-memory-sqlite}

Use `createTestDatabase` ou `withTestDatabase` de `@omnitron-dev/testing/titan`
com `forceSqlite: true` quando você quiser um SQLite em memória rápido e sem dependências:

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

Use quando:
- Os testes forem majoritariamente de leitura e recursos específicos do Postgres não estiverem
  sendo exercitados.
- Velocidade > realismo.

Sem `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
inicia automaticamente um contêiner Docker quando o Docker está disponível e recorre
ao SQLite em memória caso contrário (passe `requireDocker: true` para falhar em vez de
recorrer ao fallback).

### Postgres real {#real-postgres}

Use um Postgres real quando RLS, triggers, advisory locks ou consultas jsonb
forem importantes, ou quando o esquema for específico do Postgres. A stack de testes
compartilhada pode ser acessada por meio dos auxiliares de ambiente:

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Banco de dados de teste gerenciado por Docker {#docker-managed-test-db}

Quando uma suíte precisa de sua própria instância em vez da stack compartilhada:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` solicita ao sistema operacional uma porta livre e é o que permite que várias
suítes sejam executadas em paralelo — uma porta fixa faz com que colidam, e a
falha aponta uma porta que o teste nunca escolheu.

## Testes de integração com Netron {#netron-integration-tests}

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

Este é o teste de integração de maior valor — formato de transmissão real,
serialização real, autenticação real, middleware real. Captura uma
enorme classe de bugs que testes com RPC mockado deixam passar.

## Asserções orientadas a eventos {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` resolve com um payload por nome de evento, na ordem
solicitada. Configure a espera **antes** de disparar a ação — livre de condições de corrida.
`createEventSpy(bus, 'user.created')` é a alternativa quando você deseja
inspecionar tudo o que foi emitido em vez de esperar apenas pelo primeiro.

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

Chame a rota com um `fetch` simples; faça asserções sobre status, cabeçalhos
e corpo.

## Orçamento de velocidade {#speed-budget}

Para que uma suíte de integração permaneça rápida:

| Camada | Orçamento por teste |
| ------ | ------------------- |
| Módulo simples | <50 ms |
| Com banco em memória | <100 ms |
| Com rollback no Postgres | <200 ms |
| Com ida e volta HTTP real | <500 ms |
| Com inicialização Docker | excluído da suíte comum |

Se você ultrapassar esses limites, provavelmente está testando coisas demais em
um único teste — divida o teste ou mova-o para E2E.

## Considerações para CI {#ci-considerations}

- **Paralelismo**: o Vitest cria processos separados por arquivo. Testes dentro de um mesmo arquivo
  compartilham um processo; testes entre arquivos diferentes, não. Mantenha o estado em nível de arquivo
  mínimo.
- **Conexões com banco de dados**: limite o tamanho do pool na configuração de teste; muitos
  workers paralelos + pool grande = esgotamento de conexões.
- **Reutilização de contêineres**: em CI, prefira reutilizar contêineres Docker
  entre execuções (marque com um nome conhecido + não pare automaticamente).
- **Atualizações de snapshots**: restrinja atrás de `pnpm test --update` explícito
  — nunca atualize automaticamente em CI.

## Boas práticas {#best-practices}

- **Um teste, um comportamento.** Um teste com falha deve apontar para uma
  única mudança.
- **DI real na integração**, não stubs. Stubs de DI mascaram bugs de
  conexão.
- **Ciclo de vida real da `Application`**, não hooks mockados.
- **Sobrescreva nas fronteiras**: mailer, provedor de pagamentos, APIs de
  terceiros. Não sobrescreva serviços internos.
- **Use relógio fake**, nunca sleep.

## Antipadrões {#anti-patterns}

- **Fazer asserções sobre saída de logs.** Logs mudam; faça asserções sobre o estado
  observável.
- **Fazer asserções sobre estado privado.** Use APIs públicas para inspecionar.
- **Acoplar a ordem dos testes.** Cada teste deve funcionar de forma independente.
- **Compartilhar a aplicação entre testes** sem a redefinição adequada. Vazamentos de estado
  entre testes são traiçoeiros.
- **Testes de snapshot para saídas não determinísticas.** Timestamps,
  IDs, hashes — exclua ou sanitize.

## Veja também {#see-also}

- [Visão geral de testes](./index.md)
- [Pacote de testes](./testing-package.md) — `createTestModule` e API de testes de banco de dados
- [Testes de componentes React](./react.md)
- [Testes entre runtimes](./cross-runtime.md)
- [Titan / Testes / Sobrescritas de DI](../titan/testing/di-overrides.md)
