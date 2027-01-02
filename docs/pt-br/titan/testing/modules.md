---
sidebar_position: 4
id: "pt-br/titan/testing/modules"
slug: "/pt-br/docs/titan/testing/modules"
title: "Testando módulos"
description: "Como criar mocks para cada módulo do ecossistema em testes unitários e de integração."
locale: "pt-br"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# Testando módulos {#testing-modules}

As páginas sobre o framework abordam a pirâmide de testes ([Visão geral](./overview.md))
e mocks baseados em DI ([Sobrescritas de DI](./di-overrides.md)). Esta página
detalha módulo por módulo: o menor mock possível que permite que o código sob
teste execute sem o backend real.

A regra geral continua a mesma: testes unitários instanciam a classe
com dependências simuladas; testes de integração inicializam uma `Application` real
com a infraestrutura pesada substituída por meio de um módulo de teste,
`app.register(token, def, { override: true })` ou `createTestModule`
(consulte [Sobrescritas de DI](./di-overrides.md) — `Application.create({ providers })`
adiciona provedores raiz sem `{ override: true }` e lança
`DuplicateRegistrationError` para tokens já registrados por um módulo).

## Módulos integrados {#built-in-modules}

### ConfigModule {#configmodule}

A maioria dos testes precisa apenas dos valores de configuração. Ignore o loader real; forneça
os valores diretamente:

```typescript
import { ConfigService } from '@omnitron-dev/titan/module/config';

const mockConfig = {
  get: <T>(path: string, defaultValue?: T): T => {
    const map: Record<string, unknown> = {
      'database.url':  'postgres://test',
      'cache.ttlMs':   60_000,
    };
    return (map[path] ?? defaultValue) as T;
  },
  has:      () => true,
  onChange: () => () => {},   // returns an unsubscribe fn
} as unknown as ConfigService;
```

Para testes de integração com um `ConfigModule` real, use a
fonte `'object'`:

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

O framework disponibiliza `createNullLogger()` exatamente para esse caso:

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

Para testes que fazem asserções sobre chamadas de log, use um logger espião:

```typescript
import { vi } from 'vitest';

const logger = {
  debug: vi.fn(),
  info:  vi.fn(),
  warn:  vi.fn(),
  error: vi.fn(),
  child: vi.fn(() => logger),
} as any;

// Later:
expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({ id: 'u_42' }), 'findById');
```

## Módulos oficiais {#official-modules}

### titan-auth {#titan-auth}

Crie um mock de `JWTService` para ignorar a assinatura real:

```typescript
import type { IJWTService, IAuthContext, IJWTPayload } from '@omnitron-dev/titan-auth';

const claims: IJWTPayload = { sub: 'u_42', role: 'user' };

const fakeJwt: IJWTService = {
  verify:        vi.fn(async () => claims),
  createContext: vi.fn(
    async (): Promise<IAuthContext> => ({
      userId: 'u_42',
      role: 'user',            // singular, and a string — not `roles: string[]`
      tenantId: 't_1',
      isServiceRole: false,
      claims,
    }),
  ),
  clearCache:    vi.fn(),
  getCacheStats: () => ({ size: 0, maxSize: 1000, hits: 0, misses: 0, hitRate: 0 }),
};
```

:::caution{title="Três contextos de autenticação diferentes compartilham esses nomes"}

O fake acima é tipado contra `IAuthContext` de
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, todos obrigatórios. Existem outros dois que não são intercambiáveis:

| Tipo | Onde | Formato |
| ---- | ---- | ------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, além de `tenantId`, `isServiceRole`, `claims` — todos obrigatórios |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — todos opcionais |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Uma versão anterior deste exemplo usava `{ userId, roles: ['user'] }`
— correto para os formatos do netron, mas errado para o que foi importado. Se um
literal de contexto não passar na verificação de tipos, verifique qual dos três você tem
antes de adicionar um cast; o cast é o que faz a incompatibilidade chegar ao runtime.
:::

Para testes do decorador `@RequireAuth`, forneça um middleware mockado:

```typescript
const fakeAuthMiddleware = {
  authenticate:         vi.fn(async () => fakeAuthContext),
  authenticateRequired: vi.fn(async () => fakeAuthContext),
  extractToken:         vi.fn(() => 'fake-token'),
  validateApiKey:       vi.fn(() => ({ valid: true, type: 'service' })),
};

const service = new MyService();
(service as any).__authMiddleware__ = fakeAuthMiddleware;
```

### titan-cache {#titan-cache}

Para serviços que dependem de um cache, um fake baseado em `Map` cobre
a maioria dos casos:

```typescript
class FakeCache<T> {
  private readonly store = new Map<string, T>();

  async get(key: string) { return this.store.get(key); }
  async set(key: string, value: T) { this.store.set(key, value); }
  async delete(key: string) { return this.store.delete(key); }
  async clear() { this.store.clear(); }
  async has(key: string) { return this.store.has(key); }
  async getOrSet(key: string, factory: () => Promise<T>) {
    if (!this.store.has(key)) this.store.set(key, await factory());
    return this.store.get(key)!;
  }
  async invalidateByTags() { /* ignore */ return 0; }
  // …minimal surface for your tests
}
```

Para testar cache baseado em decoradores (`@Cacheable`), um teste de integração
com cache em memória é mais limpo do que criar mocks:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

Para testes unitários, crie um stub da pequena superfície que o seu código utiliza:

```typescript
const fakeRedis = {
  get:     vi.fn(async () => null),
  set:     vi.fn(async () => 'OK'),
  del:     vi.fn(async () => 1),
  exists:  vi.fn(async () => 0),
  expire:  vi.fn(async () => 1),
  ttl:     vi.fn(async () => -2),
  ping:    vi.fn(async () => 'PONG'),
  // hash / set / list / sorted-set methods as your code needs
};
```

Para testes de integração que exercitam a semântica do Redis (Lua,
clustering), use `ioredis-mock` ou suba o Redis no Docker via
`pnpm test:up`.

### titan-lock {#titan-lock}

O padrão mais comum: faça um stub de `withLock` para executar o callback
ou ignorá-lo.

```typescript
import type { IDistributedLockService } from '@omnitron-dev/titan-lock';

// "Lock always available" — runs the callback unconditionally
const fakeLockUnlocked: Partial<IDistributedLockService> = {
  withLock: async (key, fn) => fn(),
  acquireLock: async () => 'fake-lock-id',
  releaseLock: async () => true,
  isLocked:    async () => false,
};

// "Lock always held" — skips the callback
const fakeLockHeld: Partial<IDistributedLockService> = {
  withLock: async (_key, _fn, opts) => {
    if (opts?.skipOnLockFailure) return undefined;
    throw new Error('LockUnavailable');
  },
  acquireLock: async () => null,
  isLocked:    async () => true,
};
```

Para testes do decorador `@WithDistributedLock`, injete o mock em
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Os testes devem acessar um banco de dados **real** — mesmo que seja um SQLite
temporário — porque a maioria dos bugs está no SQL, e não no código ao redor.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Execute as migrações em `beforeAll`; reinicie o estado entre os testes usando um novo
arquivo de banco ou uma limpeza estilo `TRUNCATE`.

Para testar unitariamente um serviço que depende de um repositório, crie um mock
diretamente para o repositório:

```typescript
const fakeRepo = {
  find:    vi.fn(async () => ({ id: 'u_42', email: 'ada@example.com' })),
  create:  vi.fn(async (data) => ({ id: 'new-id', ...data })),
  update:  vi.fn(async (id, patch) => ({ id, ...patch })),
  delete:  vi.fn(async () => true),
} as unknown as UsersRepository;

const service = new UsersService(fakeRepo);
```

### titan-events {#titan-events}

O `EventsService` funciona bem em testes com uma nova instância em processo
— não é necessário mock:

```typescript
import { Application } from '@omnitron-dev/titan';
import { EventsModule } from '@omnitron-dev/titan-events';

const app = await Application.create({
  modules: [EventsModule.forRoot({ wildcard: true, history: { enabled: false } })],
  providers: [
    [MyEmitter, { useClass: MyEmitter }],
    [MyHandler, { useClass: MyHandler }],
  ],
});

await app.start();

// Trigger emission
await app.container.resolve(MyEmitter).doSomething();

// Assert handler ran
await new Promise(r => setImmediate(r));   // let async handlers flush
expect(spy).toHaveBeenCalled();
```

Use `events.waitFor(name, timeout)` para asserções determinísticas:

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

Registre um indicador mockado que retorna um status controlável:

```typescript
class FakeHealthIndicator implements IHealthIndicator {
  name = 'fake';
  constructor(public status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy') {}
  async check() { return { status: this.status }; }
}

const fake = new FakeHealthIndicator();
TitanHealthModule.forRoot({ enableMemoryIndicator: false });
// Register the controllable indicator instance directly on HealthService:
healthService.registerIndicator(fake);

// In test:
fake.status = 'unhealthy';
expect(await healthService.isReady()).toBe(false);
```

### titan-metrics {#titan-metrics}

Para testes, um serviço de métricas no-op geralmente é suficiente:

```typescript
const fakeMetrics = {
  record:      vi.fn(),
  recordBatch: vi.fn(),
  recordTyped: vi.fn(),
  getSnapshot: async () => ({ metrics: [] }),
  start:       vi.fn(),
  stop:        vi.fn(),
};
```

Para testes que fazem asserções sobre chamadas de métricas:

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Use os canais mockados que o próprio módulo já exporta:

```typescript
import {
  NotificationsModule,
  MockEmailChannel,
  MockSMSChannel,
  MockPushChannel,
} from '@omnitron-dev/titan-notifications';

const emailMock = new MockEmailChannel();

NotificationsModule.forRoot({
  channels: [emailMock, new MockSMSChannel(), new MockPushChannel()],
  defaultChannels: ['email'],
  enableInApp: false,
});
```

Passe a mesma instância do canal mockado para `NotificationsModule.forRoot` para que você
possa fazer asserções sobre as entregas registradas nos testes:

```typescript
await notify.send(
  { id: userId, email },
  { type: 'info', title: 'Welcome', message: `Welcome, ${name}!` },
);
const sent = emailMock.getSentEmails();
expect(sent).toHaveLength(1);
expect(sent[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Defina `testing.useMockSpawner: true` para trocar o spawner real por um
mock que executa classes de worker no mesmo processo:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

O spawner mockado executa classes decoradas com `@Process` em processo, evitando
que os testes paguem o custo de worker threads.

### titan-ratelimit {#titan-ratelimit}

Crie stubs de `consume` / `enforce` para testes unitários:

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

Para testes de integração com limitação real, use `storageType: 'memory'`
e a opção de janela curta para evitar esperas:

```typescript
TitanRateLimitModule.forRoot({
  storageType:     'memory',
  defaultLimit:    2,
  defaultWindowMs: 100,
})

// Test:
await rate.consume('key');
await rate.consume('key');
const r = await rate.consume('key');
expect(r.allowed).toBe(false);
```

### titan-discovery {#titan-discovery}

Crie um stub do serviço para testes unitários:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Para testes de integração, aponte para um Redis temporário (Docker compose
ou `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

Mantenha `@Cron` habilitado na classe da tarefa (definir `{ disabled: true }` em
`@Cron` ignora completamente o registro do job) e desabilite os timers automáticos no
nível do módulo com `SchedulerModule.forRoot({ enabled: false })`:

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

Nos testes, dispare o job registrado explicitamente via `triggerJob(name)`:

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

Ou invoque o método subjacente diretamente — o decorador não
impede chamadas diretas.

### titan-telemetry-relay {#titan-telemetry-relay}

Use o modo `'aggregator'` com um `TelemetryAggregator` em memória
para fazer asserções:

```typescript
class InMemoryAggregator implements TelemetryAggregator {
  entries: TelemetryEntry[] = [];
  async ingest(_nodeId: string, entries: TelemetryEntry[]): Promise<number> {
    this.entries.push(...entries);
    return entries.length;
  }
  async query() { return this.entries; }
}

const agg = new InMemoryAggregator();
const relay = new TelemetryRelayService({ role: 'aggregator' });
relay.setAggregator(agg);
await relay.start();

// Producer side:
await relay.receive('test-node', [
  {
    id: '1',
    nodeId: 'test-node',
    timestamp: new Date().toISOString(),
    type: 'log',
    app: 'test',
    data: { msg: 'hello' },
  },
]);

expect(agg.entries).toHaveLength(1);
```

## Padrões genéricos {#generic-patterns}

### Um mock por teste, não compartilhado {#one-mock-per-test-not-shared}

Um `FakeCache` compartilhado entre testes verá os dados uns dos outros. Use
`beforeEach` para fornecer um fake novo para cada teste.

### `processHandlers: false` e `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Testes de integração inicializam muitas instâncias de `Application`. Defina
`processHandlers: false` para que os apps de teste não vinculem handlers globais do processo para
`SIGTERM`/`SIGINT`/`SIGHUP` e erros fatais (que, caso contrário, interferem uns nos
outros) e, opcionalmente, defina `disableGracefulShutdown: true` para ignorar
o registro das tarefas padrão de encerramento do Titan:

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### Testes multi-runtime {#cross-runtime-testing}

`@omnitron-dev/testing` cobre cenários multi-runtime (Node / Bun /
Deno). Se o seu módulo precisar dar suporte aos três, execute o mesmo arquivo
de teste em cada runtime por meio do harness do pacote.

## Antipadrões {#anti-patterns}

- **Fazer mock de tudo.** Um teste em que toda dependência é mockada testa
  o próprio teste, não o código. Faça mock do que é lento / externo / não confiável;
  use instâncias reais para o restante.
- **Estado de fake compartilhado entre testes.** Use `beforeEach` para redefinir.
- **Redis / Postgres reais para cada teste unitário.** Inicialize uma vez por suíte
  de testes (`beforeAll`); reinicie o estado entre os testes.
- **Testar o framework.** "`@Inject` funciona?" é responsabilidade do
  framework. Teste o comportamento do seu código por meio dele.

## Veja também {#see-also}

- [Testes / Visão geral](./overview.md) — a pirâmide de testes
- [Testes / Sobrescritas de DI](./di-overrides.md) — substituição de provedores
- [Testes / Integração](./integration.md) — `Application` real
  com fakes seletivos
