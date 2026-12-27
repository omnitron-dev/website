---
sidebar_position: 2
id: "pt-br/testing/testing-package"
slug: "/pt-br/docs/testing/testing-package"
title: "Pacote @omnitron-dev/testing"
description: "Utilitários de teste multi-runtime — auxiliares assíncronos, adaptadores de runtime e tipos de mock."
locale: "pt-br"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# Pacote @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Auxiliares de teste multi-runtime. O mesmo código-fonte de teste é executado no
**Vitest** (Node + Bun) e no **Deno test**. Fornece primitivas de mock tipadas,
auxiliares assíncronos, detecção de runtime e integração de testes específica para o Titan.

Verificado com base em `packages/testing/src/`.

## O que há dentro {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Auxiliares de Promise + temporizadores + eventos para testes
- `docker/` — Auxiliares para subir Postgres / Redis em testes
- `helpers/` — Auxiliares genéricos de teste
- `performance/` — Utilitários de benchmarks e latência
- `runtime/` — Adaptadores de runtime (vitest / jest / bun / deno)
- `titan/` — Utilitários de teste específicos do Titan (Application, sobrescritas de DI)
- `env.ts` — Auxiliares de ambiente de teste
- `errors.ts` — Auxiliares de correspondência de erros
- `globals.d.ts` — Globais do Vitest / Jest (sem importação)
:::

## Detecção de runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

O mesmo caminho de código de teste é executado sem alterações no Node + Bun (via Vitest) e no
Deno (via `Deno.test` nativo do Deno) para `describe`, `it`, `test`,
`expect`, os quatro hooks e `fakeTimers` — um teste de superfície no
pacote falha se os três adaptadores divergirem.

**Mocks são a exceção**: usa-se `vi` no Node e no Bun, e `mockFn` no
Deno. Se o seu teste fizer mocks, essa parte não é portável como está escrita.

## Função de mock tipada {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` preserva o tipo de `T` para que `mock.calls[0]` seja a
tupla de parâmetros inferida, e não `any[]`.

## Auxiliares assíncronos — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Também reexportados a partir da raiz do pacote.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Faz polling até que um predicado seja verdadeiro ou lança um erro ao atingir o prazo limite:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Padrões: timeout de 5 s, intervalo de 50 ms, mensagem `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` é a mesma verificação usando
argumentos posicionais.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Aguarda vários eventos em um emissor de uma só vez, resolvendo com seus
payloads na ordem solicitada:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` e `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` registra cada payload de um evento e retorna
`{ events, clear }`. `EventCollector` faz o mesmo para vários eventos
e adiciona asserções:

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

Registra listeners e remove todos eles em uma única chamada — a causa mais comum
de vazamento em uma suíte de testes é um listener que ninguém removeu:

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

### `withTimeout(promise, ms)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000);  // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` é `{ retries?, delay?, backoff?, onRetry? }`. `retries`
tem o valor padrão 3, portanto uma chamada que passe uma chave não reconhecida ainda executa três
vezes e parece ter funcionado — esta página documentava anteriormente
`{ attempts: 3 }`, que nem sequer é lida.

`onRetry(error, attempt)` é disparado entre as tentativas, sendo o hook ideal para usar quando
um teste instável precisa informar POR QUE tentou novamente, e não apenas que passou.

### `createDeferred()` / `defer()` — uma promise resolvida externamente {#createdeferred--defer--a-promise-resolved-from-outside}

Duas formas da mesma ideia, e a diferença está no que você recebe de volta:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` retorna um `Deferred<T>` puro — `{ promise, resolve, reject }`, sem
classe. `createDeferred()` retorna um `DeferredPromise<T>`, que adiciona apenas uma coisa:
o getter `isSettled`.

Essa é toda a diferença, e vale deixá-la clara porque a
suposição óbvia está errada. Um segundo `resolve` é ignorado por AMBOS — essa é a
semântica comum de Promise, não algo que a classe adiciona. O que a classe adiciona
é a capacidade de PERGUNTAR se a promise já foi liquidada sem precisar aguardá-la,
algo de que um teste precisa quando tem que afirmar que algo AINDA NÃO aconteceu.

Use `defer()` a menos que você precise dessa resposta.

Qualquer um dos dois é a escolha certa quando um teste precisa aguardar algo sinalizado por um
callback, e a escolha errada quando uma condição pode simplesmente ser verificada por polling —
`waitFor` existe para isso e não deixa uma promise pendente caso o evento
nunca chegue.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Coleta emissões de um evento até que `condition(events)` retorne verdadeiro e, então,
resolve com elas. `waitForEvents` acima aguarda uma emissão de CADA evento nomeado;
este aguarda tantas emissões de UM único evento quanto a condição pedir.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Avança o tempo de forma determinística em vez de usar sleep.

## Erros — `errors.ts` {#errors--errorsts}

O pacote exporta seus próprios tipos de erro, lançados pelos auxiliares acima:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Para verificar que uma chamada é rejeitada, use `assertRejects` de
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Ele aceita uma string, uma RegExp ou um construtor de erro.

## Auxiliares genéricos — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Integração específica para o Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Constrói um contêiner com seus módulos, provedores e mocks, e pode
criar uma `Application` a partir dele:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

`resetMocks()`, `clearMocks()` e `restore()` gerenciam o estado dos mocks entre os
testes; `createApplication()` retorna uma `Application` iniciada quando o
teste precisa do ciclo de vida completo.

`testModule()` faz a mesma coisa com um builder fluente:

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Um wrapper mais enxuto para quando você quer a própria Application:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` e `TestTiming` são fixtures prontas para os formatos mais comuns
— veja `packages/testing/src/titan/test-fixtures.ts`.

## Auxiliares Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Use os auxiliares de banco de dados e Redis quando um teste de integração precisar de um serviço real. Cada factory retorna um `DockerContainer` com suas portas atribuídas e um método `cleanup()`.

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

Com `port: 'auto'`, leia a porta de loopback atribuída a partir de `container.ports.get(6379)`. As sondas de prontidão de PostgreSQL e MySQL usam TCP para que um socket temporário de inicialização não possa marcar o banco de dados como pronto. Um `waitFor` personalizado que especifique tanto `port` quanto `healthcheck` aguarda ambas as condições.

Escolha nomes distintos para testes paralelos. Uma colisão de nomes falha antes que o auxiliar possa tocar no contêiner existente. A limpeza referencia o ID do Docker criado pelo gerenciador. Você pode conectar testes a uma rede existente pelo nome. A rede permanece com seu proprietário.

No repositório do Omnitron, `pnpm test:ci` inicia um projeto Compose dedicado, executa a suíte do workspace e remove os recursos de teste desse projeto. Uma falha na inicialização, na suíte ou no encerramento retorna um código de saída diferente de zero. Ao executar duas suítes no mesmo host, atribua portas de teste diferentes conforme descrito no arquivo Compose da raiz.

`RedisTestManager` também constrói topologias multinó —
`createRedisCluster()` e `createRedisSentinel()` — e
`DockerTestManager` é o driver de mais baixo nível que os outros dois utilizam.

Para comandos de contêiner, passe um array para preservar argumentos literais, incluindo
strings vazias: `command: ['redis-server', '--save', '']`. Uma string é executada deliberadamente
via `sh -c`; nunca interpole valores não confiáveis nessa forma. As inicializações do Docker
ocorrem de forma assíncrona para que um nó não bloqueie as verificações de prontidão de outro nó.
Se a criação do cluster falhar, o auxiliar aguarda cada tentativa de criação,
limpa todos os nós retornados e remove sua própria rede. Falhas de inicialização e de limpeza
permanem visíveis em conjunto.

## Auxiliares de performance — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Um percentil sobre execuções repetidas é a abordagem útil aqui: uma única
medição de tempo decorrido comparada a um limite fixo em milissegundos
mede tanto a máquina quanto o código.

## Auxiliares de ambiente — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Os endpoints compartilhados da stack de testes. As portas diferem deliberadamente dos
valores padrão para que uma execução de teste não atinja o Redis ou o
Postgres local do desenvolvedor:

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

Cada valor pode ser sobrescrito por meio da variável de ambiente correspondente
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Use a `TEST_POSTGRES_URL` compartilhada em testes de banco de dados em vez de repetir uma
porta fixa. Uma `TEST_POSTGRES_URL` explícita tem precedência; a variável de CI
`TEST_DATABASE_URL` existente continua sendo aceita pelo resolvedor compartilhado.
`testPostgresUrl(name)` altera apenas o nome do banco de dados e preserva o servidor
selecionado, as credenciais e as opções de query. As sondas de integração com PostgreSQL do Omnitron
fazem o CI falhar quando esse serviço de teste está indisponível. Execuções locais reportam as
suítes afetadas como ignoradas e explicam como iniciar a infraestrutura de testes.

Os testes do workspace usam o modo estrito de variáveis de ambiente do Turbo. As configurações declaradas `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` e `USE_MOCK_REDIS` chegam aos processos de teste
e afetam suas chaves de cache. As configurações de conexão do Docker e os diretórios temporários
são repassados explicitamente. Portanto, uma porta de teste personalizada seleciona o
mesmo endpoint tanto em um teste direto do pacote quanto no comando completo do workspace.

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
    globals:       false,             // explicit imports
  },
});
```

Quando os testes habilitam globais, declare `"types": ["node", "vitest/globals"]` na
configuração do TypeScript deles. A resolução de pacotes oferece suporte tanto a layouts de dependências hoisted quanto
isolados; um include explícito de `node_modules/vitest/globals.d.ts`
assume apenas um layout. O Omnitron compartilha essas opções por meio de
`tsconfig.vitest.json`. Mantenha o `tsBuildInfoFile` dos testes separado do cache de
build para que verificações incrementais não reutilizem diagnósticos de um conjunto diferente de arquivos.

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

- **Use `createTestApp`** para qualquer teste que toque múltiplos
  módulos — ele cuida corretamente do ciclo de vida.
- **Sobrescreva nas fronteiras**, não no meio. Sobrescreva o
  mailer (fronteira externa), não sobrescreva um serviço interno.
- **`database: 'memory'`** para testes de módulo mais unitários;
  `'rollback'` quando o comportamento depender de semântica real do Postgres
  (RLS, advisory locks, consultas jsonb).
- **`waitForEvent`** para asserções assíncronas; evite `setTimeout`.
- **Use `expectThrowsAsync`** em vez de `try/catch + expect.fail` —
  é mais legível e captura mais informações.

## Antipadrões {#anti-patterns}

- **Usar sleep para aguardar promises serem resolvidas.** Use `flushPromises` ou
  `eventually`.
- **`Application` compartilhada entre testes** sem a limpeza adequada.
  Estado de DI mutado vaza entre testes.
- **Rede real em testes unitários.** Use mocks; reserve chamadas reais para
  integração / E2E.
- **Testes que dependem de ordem.** O Vitest executa em paralelo; um
  teste dependente de ordem é um futuro teste instável.

## Veja também {#see-also}

- [Visão geral de testes](./index.md) — a pirâmide + quando usar o quê
- [Padrões de integração](./integration.md) — receitas de `Application.create`
- [Testes multi-runtime](./cross-runtime.md) — Node + Bun + Deno
- [Testes de componentes React](./react.md) — padrões de `TestNetronProvider`
- [common — auxiliares de promise](../utilities/common.md#promise-helpers) — blocos de construção nos quais `testing` se apoia
