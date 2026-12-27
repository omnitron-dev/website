---
sidebar_position: 2
id: "pt-br/titan/testing/di-overrides"
slug: "/pt-br/docs/titan/testing/di-overrides"
title: "Sobrescritas de DI"
description: "Substituindo providers para testes — fakes, stubs e implementações em memória."
locale: "pt-br"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Sobrescritas de DI {#di-overrides}

O papel central do contêiner facilita os testes: substitua qualquer
provider por um dublê de teste, e cada consumidor resolve o dublê
sem alterações no código. Esta página é a referência de *como* trocar um
provider em um teste do Titan — no nível do contêiner, no nível de
`Application.create` e com os helpers de `@omnitron-dev/testing/titan`.

## Como a sobrescrita funciona {#how-overriding-works}

Um contêiner Nexus indexa os registros por token, e **o último
registro para um token prevalece**. Portanto, sobrescrever significa apenas
registrar novamente um token com uma definição de provider diferente depois que o
original já estiver registrado.

Uma definição de provider segue o formato padrão do Nexus (um entre `useClass`,
`useValue`, `useFactory`, `useToken` ou um construtor direto — consulte
`Provider` em `Provider` em `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Para forçar um novo registro sobre um já existente, passe
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` expõe a mesma interface com `app.register(token,
provider, { override: true })`.

## Sobrescrevendo via `Application.create` {#overriding-through-applicationcreate}

Ao inicializar uma aplicação completa para um teste de integração, passe a
opção `providers` — um array de **tuplas** `[token, providerDefinition]`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

O formato de `providers` é definido por `CreateOptions` em
`IModuleOptions.imports` em `packages/titan/src/application/application.ts`:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` registra essas definições no contêiner **após** os módulos
serem conectados (`Application.create`–288 — módulos nas linhas 269–274,
`providers` imediatamente depois), de modo que a definição de cada tupla prevalece sobre
o que quer que o módulo tenha declarado para o mesmo token. Não há uma
opção `overrides` — `providers` é o mecanismo de sobrescrita.

A definição de provider de cada tupla usa o formato padrão do Nexus:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Depois que todos os módulos e providers são registrados, `create()` chama
`container.eagerlyInitialize()` (`Application.create`), então os providers
singleton — incluindo seus fakes — são construídos antes que `create()`
seja resolvido.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Três estilos, todos válidos:

- **Fake** — uma implementação funcional apoiada por um armazenamento mais simples
  (banco de dados em memória, cache em memória). Ideal para testes de integração
  da fiação de dependências.
- **Mock** — um dublê programável que registra chamadas e retorna
  respostas configuradas (`vi.fn()`). Ideal para testes unitários de lógica
  de negócio.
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

Conecte-o via `providers` e, em seguida, redefina-o em `beforeEach`:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

O mesmo fake funciona em todos os níveis de teste — unitário, integração e e2e.

## Os helpers de `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

O pacote de testes fornece helpers de teste em nível de contêiner sob o
subcaminho **`@omnitron-dev/testing/titan`** (a entrada `"./titan"` no
mapa `exports` do pacote). Eles **não** são exportados a partir da
raiz do pacote — sempre importe do subcaminho:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Eles envolvem um `TestContainer` (uma subclasse de `Container`), não uma
`Application` inicializada. Use-os quando quiser mocking granular, spying
e registro de interações sem subir todo o ciclo de vida.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` retorna um `TestModule`
(`createTestModule` em `packages/testing/src/titan/test-module.ts`). Suas opções
(`TestModuleOptions`, mesmo arquivo nas linhas 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` é o canal de sobrescrita aqui — cada entrada registra
`{ useValue: mock }` para seu token (com encapsulamento opcional por spy).
`TestModule` também expõe uma API fluente:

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
| `override(token)` | Retorna `{ useValue, useClass, useFactory }` — escolha um. |
| `spy(token, method)` | Observa (spy) um método da instância já registrada. |
| `get(token)` | Resolve a partir do contêiner de teste. |
| `resetMocks()` / `clearMocks()` / `restore()` | Controle do ciclo de vida dos mocks. |
| `cleanup()` | Para a aplicação (se `createApplication()` tiver sido chamado) e restaura o contêiner. |

> `TestModule.createApplication()` constrói uma `Application` e
> anexa o contêiner de teste, mas **não chama `start()`** — ele
> serve para testes de resolução de contêiner, não para testes de ciclo de vida. Para exercitar
> o ciclo de vida real (`onStart`, ordenação de módulos, hooks), inicialize com
> `Application.create({ ..., providers: [...] })` e chame
> `app.start()` você mesmo (consulte [Integração](./integration.md)).

### `MockProvider` e `createMockProvider` {#mockprovider-and-createmockprovider}

Dois helpers distintos (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (linhas 112–126) — envolve um objeto simples para que cada
função se torne um `vi.fn()`. Passe a instância diretamente para um
provider `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (linhas 95–97) — constrói um
`MockProviderDI` a partir de um objeto de configuração
(`MockProviderConfig`, linhas 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Chame `.getProvider()` para obter a definição de
provider do Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

Com `autoMock: true` (e sem `value`/`factory`), o provider é um
proxy que retorna preguiçosamente um `vi.fn()` para cada propriedade acessada —
útil para uma dependência que você precisa satisfazer, mas nunca chamar.

## Sobrescritas em nível de módulo {#module-level-overrides}

Em alguns casos, é necessário substituir um *módulo* completo, e não apenas um único
provider. Defina uma variante de teste e importe-a no lugar do módulo real:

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
  disableGracefulShutdown: true,
});
```

Útil para trocar infraestrutura (banco de dados, redis, armazenamento de arquivos) por
implementações adequadas a testes em diversos testes. Observe que isso usa o
formato `{ provide, useClass }` do decorador de módulo, distinto do
formato de tupla `create({ providers: [[token, def]] })`.

## Espionando sem substituir {#spying-without-replacing}

Às vezes você quer observar chamadas sem alterar o comportamento:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

O spy envolve a implementação; ele não a substitui. O
helper `TestModule.spy(token, method)` faz o mesmo no contêiner de
teste.

## O padrão "dois reais, um fake" {#the-two-real-one-fake-pattern}

Uma configuração comum de integração — logger real, config real, banco de dados fake,
serviços reais:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Captura bugs de fiação de dependências sem pagar o custo de um banco de dados real.

## Antipadrões {#anti-patterns}

- **Sobrescrever demais.** Um teste em que cada provider é mockado está
  testando o teste, não o código. Sobrescreva apenas o que você precisa
  controlar.
- **Fakes compartilhados mutáveis entre testes.** Dois testes que compartilham um mesmo
  `FakeDatabase` veem os dados um do outro. Use um fake novo por teste, ou
  `reset()` em `beforeEach`.
- **Testar o framework.** "O contêiner resolve providers?"
  é trabalho do framework. Teste o seu código; confie no framework.
