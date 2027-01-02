---
sidebar_position: 2
id: "pt-br/testing/testing-package"
slug: "/pt-br/docs/testing/testing-package"
title: "Pacote @omnitron-dev/testing"
description: "Utilitários de teste multi-runtime — auxiliares assíncronos, adaptadores de runtime e tipos de mock."
locale: "pt-br"
canonicalId: "testing/testing-package"
canonicalSha256: "06c08da1d0dd730b"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Auxiliares de teste multi-runtime. O mesmo código-fonte de teste executa no
**Vitest** (Node), **`bun:test`** (`bun test` no Bun) e **Deno test**.
Fornece primitivas de mock tipadas, auxiliares assíncronos, detecção de
runtime e integração específica de testes para o Titan.

Verificado em `packages/testing/src/`.

## O que está incluído {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Auxiliares de Promise + timer + eventos para testes
- `docker/` — Auxiliares para subir Postgres / Redis em testes
- `helpers/` — Auxiliares genéricos de teste
- `performance/` — Benchmarks e utilitários de latência
- `runtime/` — Adaptadores de runtime (Node/Vitest, Bun, Deno)
- `titan/` — Utilitários de teste específicos do Titan (Application, sobrescritas de DI)
- `env.ts` — Auxiliares de ambiente de teste
- `errors.ts` — Auxiliares de correspondência de erros
- `globals.d.ts` — Globais do Vitest / Jest (sem import)
:::

## Detecção de runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

O mesmo caminho de código de teste executa sem alterações no Node (via Vitest),
no Bun (via `bun:test`) e no Deno (via `Deno.test`) para `describe`, `it`,
`test`, `expect`, os quatro hooks e o mocking principal de `vi` (`fn`, `spyOn`,
`isMockFunction` e métodos de timer) — garantido pelo teste de superfície do
adaptador do pacote em todos os três runtimes. (APIs avançadas exclusivas do
Vitest, como mocking de módulos, permanecem específicas do Node/Vitest.)

**Ressalva sobre fake timers:** `fakeTimers` funciona no Node/Vitest e no Deno
(`FakeTime`), mas no **Bun** `fakeTimers` delega para `timerUtils` e atua como
um no-op silencioso na `v0.4.48` (verifique `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). As exportações da raiz de runtime também incluem
`isNode`, `isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`,
`sleep`, `timerUtils`, `setupFakeTimers`, `teardownFakeTimers`,
`advanceTimersByTime`, `clearAllTimers` e os subcaminhos diretos de adaptador
`./runtime/vitest`, `./runtime/node`, `./runtime/bun` e `./runtime/deno`.

## Função de mock tipada {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Prefira `mock.calls.at(-1)` para asserções portáteis da última chamada entre
Node, Bun e Deno. Observe que a interface exportada `MockFunction<T>` tipa
`mock.lastCall` como uma função (`() => Parameters<T> | undefined`,
correspondendo ao adaptador Deno), enquanto o `vi.fn()` do Vitest expõe
`mock.lastCall` como uma propriedade de array (`Parameters<T> | undefined`),
portanto atribuir `vi.fn()` diretamente a `MockFunction<T>` ou invocar
`mock.lastCall()` falha no Vitest.

## Auxiliares assíncronos — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Também reexportado pela raiz do pacote.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Faz polling até que um predicado seja verdadeiro ou lança uma exceção ao
atingir o prazo:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Padrões: timeout de 5 s, intervalo de 50 ms, mensagem `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` é a mesma verificação com argumentos
posicionais.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Aguarda vários eventos em um emitter de uma só vez, resolvendo com seus
payloads na ordem solicitada (e limpando todos os timers e listeners restantes
via `EventListenerTracker` em `finally` em caso de timeout ou falha de
registro):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` e `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` registra cada payload de um evento e retorna
`{ events, clear }`. `EventCollector` faz o mesmo para vários eventos e
adiciona asserções:

```typescript
import { EventCollector, createEventSpy } from '@omnitron-dev/testing';

const spy = createEventSpy(bus, 'user.created');
await service.invite({ email: 'a@b.c' });
expect(spy.events).toHaveLength(1);

const collector = new EventCollector(bus);
collector.collect('user.created').collect('user.deleted');
// …
collector.assertEmitted('user.created', 1);
collector.assertNotEmitted('user.deleted');
collector.stop();
```

### `EventListenerTracker` {#eventlistenertracker}

Registra listeners e remove todos eles em uma única chamada — a causa mais
comum de vazamento em uma suíte de testes é um listener que ninguém
desconectou:

```typescript
const tracker = new EventListenerTracker();
tracker.on(emitter, 'data', handler);
afterEach(() => tracker.cleanup());
```

### `flushPromises()` {#flushpromises}

```typescript
import { flushPromises } from '@omnitron-dev/testing';

doSomethingThatScheduledMicrotasks();
await flushPromises();             // microtask queue drained
expect(someState).toBe(/* … */);
```

### `withTimeout(promise, ms, errorMessage?)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000, 'timed out waiting for job'); // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` é `{ retries?, delay?, backoff?, onRetry? }`. `retries` tem
padrão 3, portanto uma chamada que passa uma chave não reconhecida ainda
executa três vezes e parece ter funcionado — esta página anteriormente
documentava `{ attempts: 3 }`, que não é lido de forma alguma.

`onRetry(error, attempt)` é disparado entre as tentativas, que é o hook a ser
usado quando um teste intermitente precisa informar POR QUE tentou novamente em
vez de apenas dizer que passou.

### `createDeferred()` / `defer()` — uma promise resolvida externamente {#createdeferred--defer--a-promise-resolved-from-outside}

Duas formas da mesma ideia, e a diferença está no que você recebe de volta:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` retorna um `Deferred<T>` puro — `{ promise, resolve, reject }`, sem
classe. `createDeferred()` retorna uma `DeferredPromise<T>`, que adiciona uma
coisa: o getter `isSettled`.

Essa é toda a diferença, e vale a pena deixar isso claro porque o palpite
óbvio está errado. Uma segunda chamada a `resolve` é ignorada por AMBOS — essa
é a semântica comum de Promise, não algo que a classe adiciona. O que a classe
adiciona é a capacidade de PERGUNTAR se a promise já foi liquidada (settled)
sem usar `await` nela, algo de que um teste precisa quando precisa afirmar que
algo AINDA NÃO aconteceu.

Use `defer()` a menos que você precise dessa resposta.

Qualquer um dos dois é a resposta certa quando um teste precisa aguardar algo
que um callback sinaliza, e a resposta errada quando uma condição pode
simplesmente ser verificada por polling — `waitFor` existe para isso e não
deixa uma promise pendente caso o evento nunca chegue.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Reúne emissões de um único evento até que `condition(events)` retorne
verdadeiro e, então, resolve com elas. `waitForEvents` acima aguarda uma
emissão de CADA evento nomeado; este aguarda tantas emissões de UM evento
quanto a condição pedir.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Avança o tempo de forma determinística em vez de usar sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; observe que `setInterval` é emulado via `setTimeout` recursivo).

## Erros — `errors.ts` {#errors--errorsts}

O pacote exporta suas próprias classes de erro:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` é lançado pelos auxiliares de espera, timeout e eventos;
`NotFoundError` é lançado por `PerfTimer.measure`; e `RetryError` é uma classe
de erro exportada para uso do consumidor (`retry()` relança o último erro bruto
lançado por `fn` em vez de envolvê-lo em `RetryError`).

Para afirmar que uma chamada rejeita, use `assertRejects` de
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Sempre passe uma string, RegExp ou construtor de erro esperado como segundo
argumento (omitir `expectedError` possui um bug na `v0.4.48` em que o erro de
asserção de uma promise resolvida é capturado e silenciado).

## Auxiliares genéricos — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import {
  createTempDir,
  cleanupTempDir,
  suppressConsole,
  withFixture,
  verifyFiniteTraces,
  readTraceBounds,
  recordTraceReceipt,
} from '@omnitron-dev/testing/helpers';

const dir = createTempDir();             // synchronous (returns path)
afterEach(() => cleanupTempDir(dir));    // synchronous

const restore = suppressConsole();       // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Para testes exaustivos de máquina de estados,
`verifyFiniteTraces(model, subject, bounds)` explora rastros limitados de
ações contra um `FiniteTraceModel` (`readTraceBounds()` lê os limites do
ambiente) e `recordTraceReceipt(report)` grava um recibo de rastro
verificável.

## Integração específica para Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Constrói um `TestContainer` com objetos Nexus `IModule` simples, provedores e
mocks para testes unitários rápidos em nível de contêiner:

```typescript
import { createModule } from '@omnitron-dev/titan/nexus';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';

const UsersNexusModule = createModule({
  name: 'UsersModule',
  providers: [UsersService],
});

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects plain Nexus `IModule` objects (with own `name` and
    // `providers` properties, such as `createModule(...)`), NOT `@Module`-decorated
    // class instances (`new AppModule()`) or `DynamicModule` objects without `.name`.
    mod = createTestModule({
      modules: [UsersNexusModule],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
      mocks: [{ token: CLOCK_TOKEN, mock: fixedClock, spy: true }],
      config: { name: 'test-app' },
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('invites a user', async () => {
    const users = mod.getContainer().resolve(UsersService);
    await users.invite({ email: 'a@b.c' });
  });
});
```

`TestModule` também expõe `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` e `restore()`.

:::warning{title="`createTestModule` e `TestModule.createApplication()` na `v0.4.48`"}
- `createTestModule({ modules })` chama `Container.loadModule` diretamente, que
  lê apenas os campos próprios `module.name` / `module.providers` / `module.imports`
  e ignora os metadados do decorador `@Module(...)`. Passar `new AppModule()` para
  uma classe decorada com `@Module` registra zero provedores, e passar
  descritores `DynamicModule` sem `.name` (como
  `DatabaseTestingModule.forTest(...)` ou `TitanDatabaseModule.forRoot(...)`)
  falha no TypeScript e lança `Circular module dependency detected: undefined -> undefined`
  em tempo de execução. Carregue classes `@Module` e `DynamicModule`s via
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (ou `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **não** inicia a aplicação e, na
  `v0.4.48`, tenta reatribuir a propriedade `container` somente getter da
  `Application` (`TypeError` no modo estrito de ESM). Reserve `createTestModule` para
  testes em nível de contêiner via `mod.getContainer()`.
:::

`testModule()` faz a mesma coisa com um builder fluente (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Um wrapper mais enxuto para quando você quer a própria Application (também expõe
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` e `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Observe duas ressalvas da `v0.4.48` sobre `TestApplication`: `bootstrap()` passa
`gracefulShutdown: false` (que `Application` ignora em favor de
`disableGracefulShutdown` / `processHandlers`), e `override()` acessa um
mapa `container.bindings` inexistente (`TypeError`); para sobrescrever provedores
de módulo de forma limpa, use `new Application({ processHandlers: false, disableGracefulShutdown: true })`
com `app.registerModule(...)` e `app.register(token, def, { override: true })`
antes de `app.start()`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` e `TestTiming` são fixtures prontas para os formatos
mais comuns — veja `packages/testing/src/titan/test-fixtures.ts`.

### Testes de banco de dados, mocks e harnesses {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` também exporta helpers de mais alto nível para bancos de dados,
mocks de serviços principais, suítes de gerenciador de processos e inspeção de contêiner de DI:

| Área | Exportações |
| --- | --- |
| **Testes de banco de dados** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mocks de serviços** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixtures do Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Gerenciador de processos** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harnesses e asserções de DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Utilitários de DI do Nexus e contêiner** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Conflito de nomes com `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` reexporta os próprios `waitFor(condition, timeout?, interval?)`
(argumentos posicionais, lança um `Error` simples) e `createDeferred()` (objeto simples
`{ promise, resolve, reject }` sem `isSettled`) do Nexus, que diferem do
`waitFor` baseado em `WaitOptions` e do `createDeferred` que retorna `DeferredPromise`,
exportados de `@omnitron-dev/testing` e `@omnitron-dev/testing/async`.
:::

Veja [Padrões de integração](./integration.md#database-integration) para exemplos concretos
de `DatabaseTestingModule.forTest` e `withTestDatabase`.

## Helpers do Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Use os helpers de banco de dados e Redis quando um teste de integração precisar de um serviço real. Cada fábrica retorna um `DockerContainer` com suas portas atribuídas e um método `cleanup()`.

```typescript
import { RedisTestManager, DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let redis: DockerContainer;
let postgres: DockerContainer;

beforeAll(async () => {
  redis = await RedisTestManager.createRedisContainer({ port: 'auto' });
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await redis.cleanup();
  await postgres.cleanup();
});
```

Com `port: 'auto'`, leia a porta de loopback atribuída a partir de `container.ports.get(6379)`. As sondas de prontidão de PostgreSQL e MySQL usam TCP para que um socket temporário de inicialização não possa marcar o banco de dados como pronto. Um `waitFor` personalizado que especifica tanto `port` quanto `healthcheck` aguarda ambas as condições.

Escolha nomes distintos para testes paralelos. Uma colisão de nomes falha antes que o helper possa tocar no contêiner existente. A limpeza endereça o ID do Docker criado pelo gerenciador. Você pode conectar testes a uma rede existente pelo nome. A rede permanece sob responsabilidade de seu proprietário.

No repositório do Omnitron, `pnpm test:ci` inicia um projeto Compose dedicado, executa a suíte do workspace e remove os recursos de teste desse projeto. Uma falha na inicialização, na suíte ou na desmontagem retorna um status de saída diferente de zero. Ao executar duas suítes no mesmo host, atribua portas de teste diferentes conforme descrito no arquivo Compose raiz.

`RedisTestManager` também constrói topologias de múltiplos nós —
`createRedisCluster()`, `createRedisSentinel()` e os helpers de ciclo de vida gerenciado
`withRedis`, `withRedisCluster`, `withRedisSentinel` — enquanto
`DatabaseTestManager` fornece adicionalmente `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` e `withMySQL`, e
`DockerTestManager` (`withContainer`, etc.) é o driver de nível mais baixo que eles compartilham.

Para comandos de contêiner, passe um array para preservar argumentos literais, incluindo
strings vazias: `command: ['redis-server', '--save', '']`. Uma string é deliberadamente
executada por meio de `sh -c`; nunca interpole valores não confiáveis nessa forma. As inicializações do Docker
ocorrem de forma assíncrona para que um nó não bloqueie as verificações de prontidão
de outro nó. Se a criação do cluster falhar, o helper aguarda todas as criações tentadas,
limpa todos os nós retornados e remove sua própria rede. Falhas de inicialização e de limpeza
permanecem visíveis em conjunto.

## Helpers de performance — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Um percentil sobre execuções repetidas é a métrica útil aqui: uma única
medição de tempo real comparada a um limite fixo em milissegundos
mede tanto a máquina quanto o código. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) rastreia o crescimento do heap entre
iterações (execute o Node com `--expose-gc` para leituras precisas).

## Helpers de ambiente — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Os endpoints compartilhados para a stack de testes. As portas diferem deliberadamente das
portas padrão para que uma execução de teste não alcance o Redis ou o
Postgres do próprio desenvolvedor:

```typescript
import {
  TEST_REDIS_URL,      // redis://localhost:16379
  TEST_POSTGRES_URL,   // postgresql://test:test@localhost:15432/test
  testRedisUrl,
  testPostgresUrl,
} from '@omnitron-dev/testing/env';

const url = testRedisUrl(5);            // …:16379/5
const dbUrl = testPostgresUrl('other'); // …:15432/other
```

Todo valor pode ser sobrescrito por meio da variável de ambiente correspondente
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — cada uma também exportada como constante a partir de
`@omnitron-dev/testing/env`).

Use a constante compartilhada `TEST_POSTGRES_URL` em testes de banco de dados em vez de repetir uma
porta fixa. Uma `TEST_POSTGRES_URL` explícita tem precedência; a variável de CI
`TEST_DATABASE_URL` existente continua sendo aceita pelo resolvedor compartilhado.
`testPostgresUrl(name)` altera apenas o nome do banco de dados e preserva o servidor,
as credenciais e as opções de consulta selecionados. As sondas de integração PostgreSQL do Omnitron
falham no CI quando esse serviço de teste está indisponível. Execuções locais relatam as suítes
afetadas como ignoradas (skipped) e explicam como iniciar a infraestrutura de testes.

Os testes do workspace usam o modo de ambiente estrito do Turbo. As configurações declaradas `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` e `USE_MOCK_REDIS` chegam aos processos
de teste e afetam suas chaves de cache. As configurações de conexão do Docker e os diretórios
temporários são repassados explicitamente. Uma porta de teste personalizada, portanto, seleciona o
mesmo endpoint em um teste direto de pacote e no comando completo do workspace.

## Configuração base do Vitest {#vitest-configuration-baseline}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment:   'node',
    setupFiles:    ['./test/setup.ts'],
    include:       ['src/**/*.test.ts', 'test/**/*.test.ts'],
    coverage:      { reporter: ['text', 'html', 'lcov'] },
    pool:          'forks',          // crash isolation
    maxWorkers:    2,               // bounded concurrency
    testTimeout:   10_000,
    hookTimeout:   30_000,
    globals:       false,             // explicit imports; set `true` in suites using `loadRuntimeAdapter()`
  },
});
```

> **Observação sobre `loadRuntimeAdapter()`:** O adaptador de runtime do Node lê
> `global.describe`, `global.test`, `global.it`, `global.expect` e
> `global.vi`. Suítes que chamam `loadRuntimeAdapter()` devem habilitar
> `globals: true` em sua configuração do Vitest (ou usar importações explícitas do Vitest em
> suítes exclusivas para Node).

Quando os testes habilitarem globais, declare `"types": ["node", "vitest/globals"]` na
configuração do TypeScript. A resolução de pacotes suporta layouts de dependências tanto hoisted quanto
isolated; incluir explicitamente `node_modules/vitest/globals.d.ts`
pressupõe apenas um layout. O Omnitron compartilha essas opções por meio de
`tsconfig.vitest.json`. Mantenha o `tsBuildInfoFile` dos testes separado do cache
de build para que verificações incrementais não reutilizem diagnósticos de um conjunto diferente de arquivos.

## Testes multi-runtime — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Execute com:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Mesmo código-fonte, três runtimes, asserções idênticas.

## Boas práticas {#best-practices}

- **Use `createTestModule` (ou `TestApplication`)** para qualquer teste que envolva
  múltiplos módulos — ele conecta a DI real e faz o teardown de forma limpa via `cleanup()`.
- **Sobrescreva nas fronteiras**, não no meio. Sobrescreva o
  serviço de e-mail (fronteira externa), não sobrescreva um serviço
  interno.
- **Escolha o helper de banco de dados adequado:** `createTestDatabase({ forceSqlite: true })`
  ou `withTestDatabase` para testes rápidos em SQLite; `DatabaseTestingModule.forTest`
  com `TEST_POSTGRES_URL` ou `DatabaseTestManager.createPostgresContainer`
  quando o comportamento depender da semântica real do Postgres (RLS, advisory locks, jsonb).
- **`waitForEvents` / `createEventSpy`** para asserções de eventos; evite `setTimeout`.
- **Use `assertRejects` (`@omnitron-dev/testing/helpers`) ou `assertThrows`
  (`@omnitron-dev/testing/titan`)** em vez de `try/catch + expect.fail` —
  mais legível e captura mais informações.

## Antipadrões {#anti-patterns}

- **Aguardar com sleep para que promises sejam resolvidas.** Use `flushPromises`, `waitFor` ou
  `waitForCondition`.
- **`Application` compartilhada entre testes** sem a reinicialização adequada.
  Estado de DI mutado vaza entre testes.
- **Rede real em testes unitários.** Use mocks; reserve a rede real para
  integração / E2E.
- **Testes que dependem da ordem de execução.** O Vitest paraleliza; um
  teste dependente de ordem é um teste instável no futuro.

## Veja também {#see-also}

- [Visão geral de testes](./index.md) — a pirâmide + quando usar o quê
- [Padrões de integração](./integration.md) — `createTestModule` e receitas de banco de dados
- [Testes multi-runtime](./cross-runtime.md) — Node + Bun + Deno
- [Testes de componentes React](./react.md) — padrões do `TestNetronProvider`
- [common — helpers de promise](../utilities/common.md#promise-helpers) — blocos básicos sobre os quais `testing` é construído
