---
sidebar_position: 2
id: "pt-br/titan/testing/di-overrides"
slug: "/pt-br/docs/titan/testing/di-overrides"
title: "Sobrescritas de DI"
description: "Substituição de provedores para testes — fakes, stubs e implementações em memória."
locale: "pt-br"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# Sobrescritas de DI {#di-overrides}

O papel central do contêiner facilita os testes: substitua qualquer
provedor por um dublê de teste, e todos os consumidores passam a resolver o dublê
sem alterações no código. Esta página é a referência de *como* trocar um
provedor em um teste Titan — no nível do contêiner, no nível de
`Application.create` e com os helpers de `@omnitron-dev/testing/titan`.

## Como a sobrescrita funciona {#how-overriding-works}

Um contêiner Nexus indexa os registros por token e **rejeita registros
duplicados por padrão** (`DuplicateRegistrationError`), a menos que você passe
`{ override: true }`. Portanto, sobrescrever exige registrar com
`{ override: true }` antes que o singleton dependente seja resolvido, ou trocar
o módulo que registra o token.

Uma definição de provedor segue o formato padrão do Nexus (um dentre `useClass`,
`useValue`, `useFactory`, `useToken` ou um construtor simples — veja
`Provider` em `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Para substituir um registro existente em um contêiner ou `Application`, passe
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` expõe a mesma interface que `app.register(token,
provider, { override: true })`.

## Sobrescrita em `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` adiciona provedores — ele NÃO sobrescreve tokens de módulo"}
`Application.create({ modules: [AppModule], providers: [...] })` registra cada
tupla `[token, providerDefinition]` **sem `{ override: true }`**
(`packages/titan/src/application/application.ts`). Se `AppModule` (ou qualquer
módulo importado) já tiver registrado `Database`, passar
`providers: [[Database, { useClass: FakeDatabase }]]` lança
`DuplicateRegistrationError`.
:::

Para substituir um provedor já registrado por um módulo em um teste de integração,
use um destes três padrões:

1. **Antes da inicialização, `app.container.register(..., { override: true })`** em `new Application(...)` (use `app.container` ao registrar tokens de classe diretamente, pois `Application.register` / `Application.resolve` exigem um `Token<T>`):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Troca de módulo para testes** (`FakeDatabaseModule` importado por `TestAppModule`
   em vez de `DatabaseModule`, passado para `Application.create(TestAppModule, ...)`
   — veja [Sobrescritas em nível de módulo](#module-level-overrides) abaixo).
3. **`createTestModule(...)`** de `@omnitron-dev/testing/titan` (para testes
   no nível do contêiner com `.override(token).useClass(...)` / `.mock(...)` — veja abaixo).

Use `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
ao fornecer dependências **não registradas** no nível raiz (tokens que `UsersModule`
espera, mas não registra por conta própria):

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

Depois que todos os módulos e provedores são registrados, `Application.create()` chama
`container.eagerlyInitialize()`, de modo que os provedores singleton — incluindo seus fakes
— são construídos antes de `create()` ser resolvido.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Três estilos, todos válidos:

- **Fake** — uma implementação funcional apoiada por um armazenamento mais simples
  (banco de dados em memória, cache em memória). Melhor para testes de integração
  de conexão e fiação de dependências.
- **Mock** — um dublê programável que registra chamadas e retorna
  respostas configuradas (`vi.fn()`). Melhor para testes unitários de lógica
  de negócios.
- **Stub** — uma resposta fixa no código, sem programação.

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

Conecte-o com `{ override: true }` antes de `start()` e depois redefina-o em `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

O mesmo fake funciona em todos os níveis de teste — unitário, integração e e2e.

## Os helpers de `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

O pacote de testes fornece helpers de teste no nível do contêiner sob o
subcaminho **`@omnitron-dev/testing/titan`** (a entrada `"./titan"` no mapa
`exports` do pacote). Eles **não** são exportados a partir da
raiz do pacote — importe sempre pelo subcaminho:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Eles encapsulam um `TestContainer` (uma subclasse de `Container`), e não uma `Application`
inicializada. Use-os quando quiser fazer mocking, spying e registro de interações
com granularidade fina sem subir todo o ciclo de vida.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` retorna um `TestModule`
(`createTestModule` em `packages/testing/src/titan/test-module.ts`). Suas opções
(`TestModuleOptions`, mesmo arquivo, linhas 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Apenas `.override(token).useValue/useClass/useFactory` passa `{ override: true }`
internamente. `options.mocks`, `.mock()` e `.stub()` registram **sem**
`{ override: true }` — use-os para tokens não registrados (passar um token
já registrado lança `DuplicateRegistrationError`; use `.override()`
para substituir um registro existente). Observe também que `.stub()` envolve
propriedades que não são funções em `vi.fn(() => value)`:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Referência de métodos (`TestModule`):

| Método | Efeito |
| ------ | ------ |
| `mock(token, mock, spy?)` | Registra `mock` como o valor de um token não registrado (sem `{ override: true }`); opcionalmente envolve seus métodos em spies. |
| `stub(token, partial)` | Registra uma implementação parcial em um token não registrado (envolve propriedades que não são funções em `vi.fn(() => value)`). |
| `override(token)` | Retorna `{ useValue, useClass, useFactory }` com `{ override: true }` — substitui registros existentes. |
| `spy(token, method)` | Cria um spy em um método da instância já registrada. |
| `get(token)` | Resolve a partir do contêiner de teste. |
| `resetMocks()` / `clearMocks()` / `restore()` | Controle do ciclo de vida dos mocks. |
| `cleanup()` | Limpa e restaura o contêiner de teste. |

> **Aviso (`v0.4.51`):** `TestModule.createApplication()` lança um `TypeError`
> porque tenta atribuir à propriedade somente-getter `Application.container`.
> Use `harness.get(token)` para testes no nível do contêiner ou construa
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (ou um módulo de teste em `Application.create`) para testes
> de ciclo de vida completo (veja [Integração](./integration.md)).

### `MockProvider` e `createMockProvider` {#mockprovider-and-createmockprovider}

Dois helpers distintos (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (linhas 112–126) — envolve um objeto simples para que cada
função se torne um `vi.fn()`. Passe a instância diretamente para um
provedor `useValue`:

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

**`createMockProvider(config)`** (linhas 95–97) — constrói um
`MockProviderDI` a partir de um objeto de configuração
(`MockProviderConfig`, linhas 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Chame `.getProvider()` para obter a definição de provedor
do Nexus:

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

Com `autoMock: true` (e sem `value`/`factory`), o provedor é um
proxy que retorna preguiçosamente um `vi.fn()` para cada propriedade acessada —
útil para uma dependência que você precisa satisfazer, mas nunca chama.

## Sobrescritas em nível de módulo {#module-level-overrides}

Às vezes você precisa substituir um *módulo* inteiro, e não apenas um único
provedor. Defina uma variante de teste e importe-a no lugar da real:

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

Útil para trocar infraestrutura (banco de dados, redis, armazenamento de arquivos) por
implementações amigáveis a testes em vários testes. Note que isso usa o
formato `{ provide, useClass }` do decorador de módulo, distinto do formato de tupla
`create({ providers: [[token, def]] })`.

## Fazendo spy sem substituir {#spying-without-replacing}

Às vezes você quer observar chamadas sem alterar o comportamento:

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

O spy envolve a implementação; ele não a substitui. O helper
`TestModule.spy(token, method)` faz o mesmo no contêiner de
teste.

## O padrão "dois reais, um fake" {#the-two-real-one-fake-pattern}

Uma configuração comum de integração — logger real, configuração real, banco de dados fake e
serviços reais (quando `UsersModule` não registra `Database` por conta própria,
`providers` o fornece diretamente):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Captura erros de conexão de dependências sem pagar o custo de um banco de dados real.

## Antipadrões {#anti-patterns}

- **Sobrescrever demais.** Um teste em que todo provedor está mockado está
  testando o teste, e não o código. Sobrescreva apenas o que você precisa
  controlar.
- **Fakes mutáveis compartilhados entre testes.** Dois testes que compartilham um mesmo
  `FakeDatabase` enxergam os dados um do outro. Use um fake novo por teste ou
  chame `reset()` em `beforeEach`.
- **Testar o framework.** "O contêiner resolve os provedores?"
  é responsabilidade do framework. Teste o seu código; confie no framework.
