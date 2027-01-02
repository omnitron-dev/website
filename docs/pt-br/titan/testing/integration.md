---
sidebar_position: 3
id: "pt-br/titan/testing/integration"
slug: "/pt-br/docs/titan/testing/integration"
title: "Testes de integração"
description: "Inicialize uma Application real com infraestrutura simulada."
locale: "pt-br"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Testes de integração {#integration-tests}

Um teste de integração inicializa uma `Application` real do Titan com
infraestrutura simulada de forma seletiva. Ele detecta erros de
conexão entre dependências, ciclo de vida e composição de módulos que testes unitários puros não conseguem identificar.

Substitua provedores de infraestrutura antes de `app.start()` usando
`new Application(...)` + `app.registerModule(AppModule)` +
`app.container.register(token, def, { override: true })` (use `app.container`
ao passar construtores de classe, já que `Application.register` / `resolve`
exigem um `Token<T>`; ou troque o módulo de infraestrutura em um `TestAppModule`).
Observe que `Application.create({ providers })` registra provedores raiz
adicionais **sem** `{ override: true }` e lança
`DuplicateRegistrationError` se um módulo já tiver registrado esse token. Consulte
[Sobrescritas de DI](./di-overrides.md) para entender o mecanismo completo.

## O padrão {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## O que você obtém de uma Application real {#what-you-get-from-a-real-application}

- O **ciclo de vida** é executado: `onInit` / `onDestroy` dos provedores e
  `onStart` / `onStop` de `@Module`. Detecta erros do tipo "esqueci de aguardar `connect()`".
- A **resolução de dependências** é real. O contêiner resolve provedores a partir dos seus
  módulos, e não da configuração do teste. Detecta exportações ausentes ou com tipagem incorreta.
- Os **decoradores** são aplicados: interceptadores de encapsulamento (`@Retry`, `@Timeout`, `@Memoize`)
  e metadados de DI ficam ativos (observe que as verificações da camada RPC `@Auth` e `@Contract`
  são executadas em chamadas de rede do Netron, e `@RateLimit`/`@Cache` de
  `@omnitron-dev/titan/decorators` são apenas metadados).
- Os **eventos** são disparados. Os assinantes recebem `module:registered`, `module:started`,
  `module:stopped` e eventos de ciclo de vida. Detecta manipuladores que falham ao
  se inscrever.

O que você ignora:

- O transporte. As chamadas passam diretamente pelo contêiner, não pela
  rede.
- Backends reais (banco de dados, redis, APIs de terceiros). Substitua-os
  por implementações simuladas via `app.register(..., { override: true })` ou por um módulo de teste.

## Tempo de vida da fixture {#fixture-lifetime}

Três padrões:

### Por suíte — mais rápido {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Bom quando a maioria dos testes compartilha a mesma configuração. Risco: vazamento de estado
entre testes se você esquecer uma redefinição no `beforeEach`.

### Por teste — mais seguro {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Mais lento (inicialização por teste), mas sem vazamento de estado. Use quando os testes precisarem de
configurações distintas.

### Híbrido {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

O equilíbrio ideal para a maioria das suítes.

## Auxiliares {#helpers}

Uma configuração comum de testes merece uma função auxiliar que registre `AppModule` e aplique
sobrescritas com `{ override: true }` antes de `start()`:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Reduz código repetitivo por arquivo de teste:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Para simulação, espionagem e registro de interações em nível de contêiner
sem inicializar o ciclo de vida completo, recorra aos
auxiliares de `@omnitron-dev/testing/titan` (`createTestModule`,
`MockProvider`, `createMockProvider`) documentados em
[Sobrescritas de DI](./di-overrides.md).

## Testando hooks de ciclo de vida {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Testando falhas assíncronas de inicialização {#testing-async-startup-failures}

Como `Application.create()` executa `container.eagerlyInitialize()`, uma chamada `onInit()`
de um provedor ansioso que lance erro rejeita a própria `Application.create()`. Um método
`onStart()` de `@Module` que lance erro rejeita `app.start()` e deixa `app.state === 'failed'`:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Antipadrões {#anti-patterns}

- **Compartilhar uma única app entre todas as suítes.** O isolamento dos testes é quebrado.
  Cada suíte deve ter a sua própria; ou use uma e redefina rigorosamente.
- **Esquecer `processHandlers: false`.** Sem `processHandlers: false`,
  toda app de teste vincula manipuladores de `SIGTERM`/`SIGINT`/`SIGHUP` e de erros fatais no
  `process`, fazendo com que múltiplas apps de teste interfiram umas nas outras. (Combine com
  `disableGracefulShutdown: true` quando você também quiser ignorar as tarefas padrão de
  encerramento.)
- **Usar backends reais.** Os testes ficam lentos e instáveis. Use simulações;
  reserve testes com backends reais para uma suíte separada e menos frequente.
- **Testar a conexão de um único método.** Essa é a função de um teste unitário.
  Testes de integração devem cobrir interações em nível de módulo.

→ Voltar para [Visão geral de testes](./overview.md).
