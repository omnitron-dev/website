---
sidebar_position: 2
id: "pt-br/titan/testing/di-overrides"
slug: "/pt-br/docs/titan/testing/di-overrides"
title: "Sobrescritas de DI"
description: "Substituição de provedores para testes — fakes, stubs e implementações em memória."
locale: "pt-br"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Sobrescritas de DI {#di-overrides}

O papel central do contêiner facilita os testes: substitua qualquer provedor por um dublê de teste, e cada consumidor resolverá esse dublê sem precisar de alterações no código. Esta página é a referência de *como* trocar um provedor em um teste do Titan — no nível do contêiner, no nível de `Application.create` e com os helpers de `@omnitron-dev/testing/titan`.

## Como funciona a sobrescrita {#how-overriding-works}

Um contêiner Nexus indexa os registros por token e **rejeita registros duplicados por padrão** (`DuplicateRegistrationError`), a menos que você passe `{ override: true }`. Portanto, a sobrescrita exige registrar com `{ override: true }` antes que o singleton dependente seja resolvido, ou trocar o módulo que registra o token.

Uma definição de provedor segue o formato padrão do Nexus (um entre `useClass`, `useValue`, `useFactory`, `useToken` ou um construtor puro — veja `Provider` em `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Para substituir um registro existente em um contêiner ou `Application`, passe `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` expõe a mesma interface por meio de `app.register(token, provider, { override: true })`.

## Sobrescrita em `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` adiciona provedores — ele NÃO sobrescreve tokens de módulos"}
`Application.create({ modules: [AppModule], providers: [...] })` registra cada tupla `[token, providerDefinition]` **sem `{ override: true }`** (`packages/titan/src/application/application.ts`). Se `AppModule` (ou qualquer módulo importado) já tiver registrado `Database`, passar `providers: [[Database, { useClass: FakeDatabase }]]` lançará `DuplicateRegistrationError`.
:::

Quando determinado módulo já registra um provedor e você precisa substituí-lo em um teste de integração, use um destes três padrões:

1. **`app.register(..., { override: true })` antes de iniciar** em `new Application(...)`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Troca de módulo para testes** (`FakeDatabaseModule` importado por `TestAppModule` no lugar de `DatabaseModule`, passado para `Application.create(TestAppModule, ...)` — veja [Sobrescritas em nível de módulo](#module-level-overrides) abaixo).
3. **`createTestModule(...)`** de `@omnitron-dev/testing/titan` (para testes em nível de contêiner com `.override(token).useClass(...)` / `.mock(...)` — veja abaixo).

Use `Application.create({ modules: [UsersModule], providers: [[token, def]] })` ao fornecer dependências de nível raiz **não registradas** (tokens que `UsersModule` espera, mas não registra por conta própria):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Depois que todos os módulos e provedores são registrados, `Application.create()` chama `container.eagerlyInitialize()`, de modo que os provedores singleton — incluindo seus fakes — são construídos antes de `create()` ser resolvido.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Três estilos, todos válidos:

- **Fake** — uma implementação funcional apoiada por um armazenamento mais simples (banco de dados em memória, cache em memória). Melhor para testes de integração de fiação (wiring).
- **Mock** — um dublê programável que registra chamadas e retorna respostas configuradas (`vi.fn()`). Melhor para testes unitários de lógica de negócios.
- **Stub** — uma resposta fixa (hard-coded), sem programação.

## Um fake canônico {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Conecte-o com `{ override: true }` antes de `start()` e, em seguida, redefina-o em `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

O mesmo fake funciona em todos os níveis de teste — unitário, integração e e2e.

## Os helpers de `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

O pacote de testes disponibiliza helpers de teste em nível de contêiner sob o subcaminho **`@omnitron-dev/testing/titan`** (a entrada `"./titan"` no mapa `exports` do pacote). Eles **não** são exportados da raiz do pacote — sempre importe a partir do subcaminho:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Eles envolvem um `TestContainer` (uma subclasse de `Container`), não uma `Application` inicializada. Use-os quando quiser mocking granular, spying e registro de interações sem precisar subir todo o ciclo de vida.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` retorna um `TestModule` (`createTestModule` em `packages/testing/src/titan/test-module.ts`). Suas opções (`TestModuleOptions`, mesmo arquivo, linhas 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` é o canal de sobrescrita aqui — cada entrada registra `{ useValue: mock }` para seu token (com envolvimento opcional por spies). `TestModule` também expõe uma API fluente:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Referência de métodos (`TestModuleBuilder.mock`–159):

| Método | Efeito |
| ------ | ------ |
| `mock(token, mock, spy?)` | Registra `mock` como o valor do token; opcionalmente envolve seus métodos em spies. |
| `stub(token, partial)` | Registra uma implementação parcial. |
| `override(token)` | Retorna `{ useValue, useClass, useFactory }` — escolha uma opção. |
| `spy(token, method)` | Espiona um método da instância já registrada. |
| `get(token)` | Resolve a partir do contêiner de teste. |
| `resetMocks()` / `clearMocks()` / `restore()` | Controle do ciclo de vida dos mocks. |
| `cleanup()` | Para a aplicação (se `createApplication()` tiver sido chamado) e restaura o contêiner. |

> `TestModule.createApplication()` constrói uma `Application` e anexa o contêiner de teste, mas **não chama `start()`** — ele serve para testes de resolução do contêiner, não para testes de ciclo de vida. Para exercitar o ciclo de vida real (`onStart`, ordenação de módulos, hooks), inicialize com `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })` (ou um módulo de teste em `Application.create`) e chame `app.start()` por conta própria (veja [Integração](./integration.md)).

### `MockProvider` e `createMockProvider` {#mockprovider-and-createmockprovider}

Dois helpers distintos (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (linhas 112–126) — envolve um objeto simples para que cada função se torne um `vi.fn()`. Passe a instância diretamente para um provedor `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (linhas 95–97) — constrói um `MockProviderDI` a partir de um objeto de configuração (`MockProviderConfig`, linhas 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Chame `.getProvider()` para obter a definição de provedor do Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Com `autoMock: true` (e sem `value`/`factory`), o provedor é um proxy que retorna um `vi.fn()` de forma preguiçosa (lazy) para cada propriedade acessada — útil para uma dependência que você precisa satisfazer, mas nunca chama.

## Sobrescritas em nível de módulo {#module-level-overrides}

Às vezes, você quer substituir todo o *módulo*, e não apenas um único provedor. Defina uma variante de teste e importe-a no lugar do módulo real:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Útil para trocar infraestrutura (banco de dados, redis, armazenamento de arquivos) por implementações amigáveis para testes em vários testes. Observe que isso usa o formato `{ provide, useClass }` do decorador de módulo, distinto do formato de tupla de `create({ providers: [[token, def]] })`.

## Espionando sem substituir {#spying-without-replacing}

Às vezes, você quer observar chamadas sem alterar o comportamento:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

O spy envolve a implementação; ele não a substitui. O helper `TestModule.spy(token, method)` faz o mesmo contra o contêiner de teste.

## O padrão "dois reais, um fake" {#the-two-real-one-fake-pattern}

Uma configuração comum de integração — logger real, configuração real, banco de dados fake e serviços reais (quando `UsersModule` não registra `Database` por conta própria, `providers` o fornece diretamente):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Captura bugs de fiação (wiring) sem pagar o custo de um banco de dados real.

## Antipadrões {#anti-patterns}

- **Sobrescrever em excesso.** Um teste em que todos os provedores são mockados está testando o teste, não o código. Sobrescreva apenas o que você precisa controlar.
- **Fakes mutáveis compartilhados entre testes.** Dois testes que compartilham um mesmo `FakeDatabase` enxergam os dados um do outro. Use um fake novo por teste ou chame `reset()` em `beforeEach`.
- **Testar o framework.** "O contêiner resolve provedores?" é responsabilidade do framework. Teste o seu código; confie no framework.
