---
sidebar_position: 3
id: "pt-br/titan/testing/integration"
slug: "/pt-br/docs/titan/testing/integration"
title: "Testes de integração"
description: "Inicialize uma Application real com infraestrutura simulada."
locale: "pt-br"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Testes de integração {#integration-tests}

Um teste de integração inicializa uma `Application` Titan real com infraestrutura seletivamente simulada (fakes). Ele captura bugs de fiação (wiring), ciclo de vida e composição de módulos que testes unitários puros não conseguem.

Os fakes são injetados por meio da opção `providers` — um array de tuplas `[token, providerDefinition]` que `Application.create` registra após os seus módulos, de modo que eles prevalecem sobre os próprios provedores dos módulos. Veja [Sobrescritas de DI](./di-overrides.md) para o mecanismo completo.

## O padrão {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## O que você obtém de uma Application real {#what-you-get-from-a-real-application}

- **Ciclo de vida** executa. `onInit` e `onStart` para cada provedor. Captura bugs do tipo "esqueci de fazer `await` em `connect()`".
- **Fiação (wiring)** é real. O contêiner resolve provedores dos seus módulos, não da configuração do seu teste. Captura exportações ausentes ou com tipagem incorreta.
- **Decorators** são aplicados. `@Cache`, `@RateLimit`, `@Auth`, `@Validate` todos executam. Captura bugs de ordem de decorators.
- **Eventos** são disparados. Assinantes recebem `module:initialized` e eventos de ciclo de vida. Captura handlers que falham na assinatura.

O que você pula:

- O transporte. As chamadas passam diretamente pelo contêiner, não pela rede.
- Backends reais (banco de dados, redis, APIs de terceiros). Simule-os através do array de tuplas `providers`.

## Tempo de vida da fixture {#fixture-lifetime}

Três padrões:

### Por suíte — mais rápido {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Bom quando a maioria dos testes compartilha a mesma configuração. Risco: vazamento de estado entre testes se você esquecer de resetar no `beforeEach`.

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

Mais lento (inicialização por teste), mas sem vazamento de estado. Use quando os testes precisarem de configurações distintas.

### Híbrido {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

O equilíbrio certo para a maioria das suítes.

## Auxiliares {#helpers}

A configuração comum de testes merece um auxiliar. A opção `providers` é tipada como `Array<[InjectionToken<unknown>, Provider<unknown>]>` (`CreateOptions`, `IModuleOptions.imports` em `packages/titan/src/application/application.ts`), então um inicializador por suíte apenas espalha quaisquer tuplas extras:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Reduz o boilerplate por arquivo de teste:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Para mocking, spying e gravação de interações em nível de contêiner sem inicializar todo o ciclo de vida, recorra aos auxiliares de `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`) documentados em [Sobrescritas de DI](./di-overrides.md).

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Testando falhas assíncronas de inicialização {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Antipadrões {#anti-patterns}

- **Compartilhar uma única aplicação entre todas as suítes.** O isolamento dos testes é quebrado. Cada suíte deve ter a sua própria; ou use uma só e resete rigorosamente.
- **Esquecer `disableGracefulShutdown`.** Sem ele, cada aplicação de teste instala handlers de SIGTERM; múltiplas aplicações de teste atropelam umas às outras.
- **Usar backends reais.** Os testes ficam lentos e instáveis. Use fakes; reserve testes com backends reais para uma suíte separada e menos frequente.
- **Testar a fiação de um único método.** Esse é o trabalho de um teste unitário. Testes de integração devem cobrir interações em nível de módulo.

→ Voltar para [Visão geral de testes](./overview.md).
