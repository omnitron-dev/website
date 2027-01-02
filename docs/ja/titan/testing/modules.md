---
sidebar_position: 4
id: "ja/titan/testing/modules"
slug: "/ja/docs/titan/testing/modules"
title: "モジュールのテスト"
description: "ユニットテストおよび統合テストで各エコシステムモジュールをモックする方法を解説します。"
locale: "ja"
canonicalId: "titan/testing/modules"
canonicalSha256: "829fce8a1c9a9abf"
---

# モジュールのテスト {#testing-modules}

フレームワークレベルのページでは、テストピラミッド（[概要](./overview.md)）
およびDI駆動のモック（[DIオーバーライド](./di-overrides.md)）を解説しています。このページでは
モジュールごとに、実際のバックエンドなしでテスト対象コードを実行できる最小限のモックを
紹介します。

基本方針は変わりません。ユニットテストではモックの依存関係を用いてクラスを
インスタンス化し、統合テストではテストモジュール、
`app.register(token, def, { override: true })`、または `createTestModule` を使って
重いインフラを置き換えたうえで実際の `Application` を起動します
（[DIオーバーライド](./di-overrides.md)を参照してください。`Application.create({ providers })` は
`{ override: true }` なしでルートプロバイダーを追加するため、モジュールによってすでに登録されているトークンに対しては
`DuplicateRegistrationError` をスローします）。

## 組み込みモジュール {#built-in-modules}

### ConfigModule {#configmodule}

ほとんどのテストでは設定値さえあれば十分です。実際のローダーをスキップし、
値を直接提供します。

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

実際の `ConfigModule` を使う統合テストでは、
`'object'` ソースを使用します。

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

フレームワークにはまさにこの用途向けの `createNullLogger()` が用意されています。

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

ログ呼び出しをアサートするテストでは、スパイロガーを使用します。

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

## 公式モジュール {#official-modules}

### titan-auth {#titan-auth}

実際の署名をバイパスするには `JWTService` をモックします。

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

:::caution{title="3つの異なる認証コンテキストがこれらの名前を共有しています"}

上記のフェイクは `@omnitron-dev/titan-auth` の `IAuthContext` に対して型付けされており、
`{ userId, role, tenantId, isServiceRole, claims }` がすべて必須です。他にも2つ存在しますが、
互換性はありません。

| 型 | 定義場所 | 形状 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string` に加え、`tenantId`、`isServiceRole`、`claims` — すべて必須 |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`、`permissions?`、`claims?` — すべて任意 |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`、`permissions: string[]`、`scopes?`、`token?` |

この例の以前のバージョンでは `{ userId, roles: ['user'] }` と記述されていましたが、
これは netron の型形状には正しくても、インポートした型には誤りです。コンテキストのリテラルで
型チェックが通らない場合は、キャストを追加する前に3つのうちどれを使っているか確認してください。
安易なキャストは実行時の型の不一致につながります。
:::

`@RequireAuth` デコレーターのテストでは、モックミドルウェアを提供します。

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

キャッシュに依存するサービスの場合、`Map` ベースのフェイクで
ほとんどのケースをカバーできます。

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

デコレーター駆動のキャッシュ（`@Cacheable`）をテストする場合は、モックするよりも
インメモリキャッシュを使った統合テストの方が簡潔です。

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* [MyService, { useClass: MyService }] tuples */],
});
```

### titan-redis {#titan-redis}

ユニットテストでは、コードが使用する小さなサーフェスだけをスタブします。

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

Redis のセマンティクス（Lua、クラスタリング）を検証する統合テストでは、
`ioredis-mock` を使用するか、`pnpm test:up` で Docker 上に Redis を起動してください。

### titan-lock {#titan-lock}

最も一般的なパターンは、`withLock` をスタブしてコールバックを実行するか、
スキップすることです。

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

`@WithDistributedLock` デコレーターのテストでは、`__lockService__` の下に
モックを注入します。

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { logger: fakeLogger, child: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

ほとんどのバグは周辺のコードではなく SQL 自体に潜んでいるため、テストは一時的な SQLite であっても
**実際の**データベースに対して実行するべきです。

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

`beforeAll` でマイグレーションを実行し、テスト間では新しい DB ファイルの作成または
`TRUNCATE` スタイルのクリーンアップでリセットします。

リポジトリに依存するサービスをユニットテストする場合は、リポジトリを
直接モックします。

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

`EventsService` はテスト内で新しいインプロセスインスタンスを使えば問題なく動作するため、
モックは不要です。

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

決定論的なアサーションには `events.waitFor(name, timeout)` を使用します。

```typescript
const promise = events.waitFor('user.created', 1000);
await service.create({ /* … */ });
const payload = await promise;
expect(payload.id).toBeDefined();
```

### titan-health {#titan-health}

制御可能なステータスを返すモックインジケーターを登録します。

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

テストでは、通常は no-op のメトリクスサービスで十分です。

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

メトリクスの呼び出しをアサートするテストでは次のようにします。

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users_created_total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

モジュールがすでにエクスポートしているモックチャネルを使用します。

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

テストで記録された配信内容をアサートできるように、同じモックチャネルインスタンスを
`NotificationsModule.forRoot` に渡します。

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

`testing.useMockSpawner: true` を設定すると、実際のスポナーを同じプロセス内で
ワーカークラスを実行するモックに置き換えられます。

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

モックスポナーは `@Process` でデコレートされたクラスをインプロセスで実行するため、
テストでワーカースレッドのコストを支払わずに済みます。

### titan-ratelimit {#titan-ratelimit}

ユニットテストでは `consume` / `enforce` をスタブします。

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

実際の制限を伴う統合テストでは、`storageType: 'memory'` と
待機時間を避けるための小さなウィンドウオプションを使用します。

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

ユニットテストではサービスをスタブします。

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

統合テストでは、一時的な Redis（Docker Compose または `ioredis-mock`）を
指定します。

### titan-scheduler {#titan-scheduler}

タスククラスの `@Cron` は有効なままにし（`@Cron` に `{ disabled: true }` を設定すると
ジョブの登録自体がスキップされます）、モジュールレベルで `SchedulerModule.forRoot({ enabled: false })` を指定して
自動タイマーを無効化します。

```typescript
@Cron(CronExpression.EVERY_HOUR)
async myJob() { /* … */ }
```

テストでは、`triggerJob(name)` を使って登録済みジョブを明示的にトリガーします。

```typescript
await scheduler.triggerJob('TaskService.myJob');   // invoke without waiting for cron
```

または、基底のメソッドを直接呼び出します。デコレーターによって直接呼び出しが
妨げられることはありません。

### titan-telemetry-relay {#titan-telemetry-relay}

アサーションには、インメモリの `TelemetryAggregator` を備えた `'aggregator'` モードを
使用します。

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

## 汎用パターン {#generic-patterns}

### テストごとに1つのモックを使用し、共有しない {#one-mock-per-test-not-shared}

テスト間で共有された `FakeCache` は、互いのデータを参照してしまいます。
`beforeEach` を使用して、各テストに新しいフェイクを提供してください。

### `processHandlers: false` と `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

統合テストでは多くの `Application` インスタンスを起動します。テストアプリがプロセス全体の
`SIGTERM`/`SIGINT`/`SIGHUP` や致命的エラーハンドラーをバインドして互いに上書きし合わないように
`processHandlers: false` を設定し、必要に応じて Titan のデフォルトのシャットダウンタスクのシードを
スキップするために `disableGracefulShutdown: true` を設定してください。

```typescript
const app = await Application.create({
  modules:                 [/* … */],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

### クロスランタイムテスト {#cross-runtime-testing}

`@omnitron-dev/testing` はクロスランタイム（Node / Bun / Deno）の要件をカバーします。
モジュールを3つすべてに出荷する必要がある場合は、このパッケージのハーネスを使って
各ランタイムに対して同じテストファイルを実行してください。

## アンチパターン {#anti-patterns}

- **すべてをモックすること。** すべての依存関係がモックされたテストは、コードではなく
  テスト自体をテストしています。遅い・外部にある・不安定なものだけをモックし、
  それ以外は実際のインスタンスを使用してください。
- **テスト間でフェイクの状態を共有すること。** `beforeEach` を使ってリセットしてください。
- **ユニットテストごとに実際の Redis / Postgres を起動すること。** テストスイートごとに1回
  （`beforeAll`）起動し、テスト間でリセットしてください。
- **フレームワークをテストすること。** 「`@Inject` が動作するか？」はフレームワークの
  仕事です。フレームワークを通じて自身のコードの振る舞いをテストしてください。

## 関連項目 {#see-also}

- [テスト / 概要](./overview.md) — テストピラミッド
- [テスト / DIオーバーライド](./di-overrides.md) — プロバイダーの置き換え
- [テスト / 統合テスト](./integration.md) — 選択的なフェイクを用いた実際の `Application`
