---
sidebar_position: 4
id: "pt-br/titan/testing/modules"
slug: "/pt-br/docs/titan/testing/modules"
title: "Testando módulos"
description: "Como simular cada módulo do ecossistema em testes unitários e de integração."
locale: "pt-br"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# Testando módulos {#testing-modules}

As páginas de nível de framework cobrem a pirâmide de testes ([Visão geral](./overview.md))
e a simulação orientada a DI ([Sobrescritas de DI](./di-overrides.md)). Esta página
vai módulo por módulo: o menor mock que permite que o código em teste
execute sem o backend real.

A regra prática continua a mesma: testes unitários instanciam a classe
com dependências simuladas; testes de integração inicializam uma `Application` real
com a infraestrutura pesada sobrescrita por meio do array de tuplas `providers:`
em `Application.create` (veja
[Sobrescritas de DI](./di-overrides.md) — não existe opção `overrides:`).

## Módulos integrados {#built-in-modules}

### ConfigModule {#configmodule}

A maioria dos testes só precisa dos valores de configuração. Pule o carregador real; forneça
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

O framework fornece `createNullLogger()` exatamente para esse caso:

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

Simule `JWTService` para ignorar a assinatura real:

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

O fake acima é tipado em relação a `IAuthContext` de
`@omnitron-dev/titan-auth`: `{ userId, role, tenantId, isServiceRole,
claims }`, todos obrigatórios. Existem outros dois e eles não são intercambiáveis:

| Tipo | Onde | Formato |
| ---- | ---- | ------- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string`, além de `tenantId`, `isServiceRole`, `claims` — todos obrigatórios |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`, `permissions?`, `claims?` — todos opcionais |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`, `permissions: string[]`, `scopes?`, `token?` |

Uma versão anterior deste exemplo escrevia `{ userId, roles: ['user'] }`
— correto para os formatos do netron, errado para o que foi importado. Se um
literal de contexto não passar na verificação de tipos, verifique qual dos três você tem
antes de adicionar um cast; o cast é como a incompatibilidade chega ao tempo de execução.
:::

Para testes do decorator `@RequireAuth`, forneça um middleware simulado:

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

Para testar o cache orientado a decorators (`@Cacheable`), um teste
de integração com um cache em memória é mais limpo do que usar mocks:

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

Para testes unitários, faça stub da pequena superfície que seu código utiliza:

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

O padrão mais comum: faça stub de `withLock` para executar o callback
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

Para testes do decorator `@WithDistributedLock`, injete o mock em
`__lockService__`:

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

Os testes devem acessar um banco de dados **real** — mesmo que seja um SQLite transitório —
porque a maioria dos bugs mora no SQL, não no código ao redor.

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

Execute as migrações em `beforeAll`; reinicie entre os testes por meio de um arquivo
de banco limpo ou limpeza no estilo `TRUNCATE`.

Para testar unitariamente um serviço que depende de um repositório, simule o
repositório diretamente:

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

`EventsService` funciona bem em testes com uma instância nova em
processo — nenhum mock é necessário:

```typescript
import { EventsModule } from '@omnitron-dev/titan-events';

const app = await Application.create({
  modules: [EventsModule.forRoot({ wildcard: true, history: { enabled: false } })],
  providers: [MyEmitter, MyHandler],
});

await app.start();

// Trigger emission
await app.resolve(MyEmitter).doSomething();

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

Registre um indicador simulado que retorne um status controlável:

```typescript
class FakeHealthIndicator implements IHealthIndicator {
  name = 'fake';
  constructor(public status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy') {}
  async check() { return { status: this.status }; }
}

const fake = new FakeHealthIndicator();
TitanHealthModule.forRoot({
  enableMemoryIndicator: false,
  indicators: [class extends FakeHealthIndicator {}],   // or register at runtime
});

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
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

Use os canais simulados que o módulo já exporta:

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

Os canais simulados registram cada entrega para que você possa fazer asserções nos testes:

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

Defina `testing.useMockSpawner: true` para trocar o spawner real por um
mock que executa classes worker no mesmo processo:

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

O mock spawner executa classes decoradas com `@Process` no mesmo processo para
que os testes não paguem o custo de worker threads.

### titan-ratelimit {#titan-ratelimit}

Faça stub de `consume` / `enforce` para testes unitários:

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

Faça stub do serviço para testes unitários:

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

Para testes de integração, aponte para um Redis transitório (Docker compose
ou `ioredis-mock`).

### titan-scheduler {#titan-scheduler}

O agendador aceita uma opção `disabled: true` por tarefa para registrar
sem iniciar automaticamente:

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

Nos testes, invoque manualmente a tarefa registrada:

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

Ou invoque o método subjacente diretamente — o decorator não
impede chamadas diretas.

### titan-telemetry-relay {#titan-telemetry-relay}

Use o modo `'aggregator'` com um `TelemetryAggregator` em memória
para asserções:

```typescript
class InMemoryAggregator implements TelemetryAggregator {
  entries: TelemetryEntry[] = [];
  async write(entries: TelemetryEntry[]) { this.entries.push(...entries); }
  async query() { return this.entries; }
}

const agg = new InMemoryAggregator();
const relay = new TelemetryRelayService({ role: 'aggregator' });
relay.setAggregator(agg);
await relay.start();

// Producer side:
await relay.receive('test-node', [
  { id: '1', timestamp: Date.now(), type: 'log', app: 'test', data: { msg: 'hello' } },
]);

expect(agg.entries).toHaveLength(1);
```

## Padrões genéricos {#generic-patterns}

### Um mock por teste, não compartilhado {#one-mock-per-test-not-shared}

Um `FakeCache` compartilhado entre testes verá os dados uns dos outros. Use
`beforeEach` para dar a cada teste um fake novo.

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

Testes de integração inicializam muitas instâncias de `Application`. Sem essa
flag, cada teste instala handlers de SIGTERM — e eles passam por cima uns dos
outros.

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### Testes entre runtimes {#cross-runtime-testing}

`@omnitron-dev/testing` cobre aspectos entre runtimes (Node / Bun /
Deno). Se o seu módulo precisar ser entregue para todos os três, execute o mesmo arquivo
de teste em cada runtime por meio do harness do pacote.

## Antipadrões {#anti-patterns}

- **Simular tudo.** Um teste em que toda dependência é simulada testa
  o teste, não o código. Simule o que é lento / externo / não confiável;
  use instâncias reais para o restante.
- **Estado fake compartilhado entre testes.** Use `beforeEach` para reiniciar.
- **Redis / Postgres real por teste unitário.** Suba uma vez por suíte
  de testes (`beforeAll`); reinicie entre os testes.
- **Testar o framework.** "Será que `@Inject` funciona?" é trabalho
  do framework. Teste o comportamento do seu código por meio dele.

## Veja também {#see-also}

- [Testes / Visão geral](./overview.md) — a pirâmide de testes
- [Testes / Sobrescritas de DI](./di-overrides.md) — substituindo providers
- [Testes / Integração](./integration.md) — `Application` real
  com fakes seletivos
