---
sidebar_position: 4
id: "ja/titan/testing/modules"
slug: "/ja/docs/titan/testing/modules"
title: "モジュールのテスト"
description: "ユニットテストおよび統合テストで各エコシステムモジュールをモックする方法。"
locale: "ja"
canonicalId: "titan/testing/modules"
canonicalSha256: "e79be9c2d6a74279"
---

# モジュールのテスト {#testing-modules}

フレームワークレベルのページでは、テストピラミッド（[概要](./overview.md)）と DI を活用したモック化（[DI オーバーライド](./di-overrides.md)）について説明しています。このページではモジュールごとに、実際のバックエンドなしでテスト対象コードを実行できる最小限のモックを紹介します。

基本方針は変わりません。ユニットテストではモックの依存関係を渡してクラスをインスタンス化し、統合テストでは `Application.create` の `providers:` タプル配列を使って重いインフラストラクチャをオーバーライドした状態で実際の `Application` を起動します（[DI オーバーライド](./di-overrides.md) を参照してください。`overrides:` オプションはありません）。

## 組み込みモジュール {#built-in-modules}

### ConfigModule {#configmodule}

ほとんどのテストでは設定値だけがあれば十分です。実際のローダーはスキップし、値を直接渡します。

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

実際の `ConfigModule` を使う統合テストでは、`'object'` ソースを使用します。

```typescript
ConfigModule.forRoot({
  sources: [{ type: 'object', data: { database: { url: 'postgres://test' } } }],
})
```

### LoggerModule {#loggermodule}

まさにこの用途のために、フレームワークには `createNullLogger()` が用意されています。

```typescript
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

const logger = createNullLogger();   // discards everything
```

ログ呼び出しをアサーションするテストでは、スパイロガーを使用します。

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

実際の署名処理をバイパスするために `JWTService` をモックします。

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

:::caution{title="3つの異なる認証コンテキストが同じ名前を共有しています"}

上記のフェイクは `@omnitron-dev/titan-auth` の `IAuthContext` に対して型付けされており、`{ userId, role, tenantId, isServiceRole, claims }` のすべてが必須です。同名の型がほかに2つ存在しますが、互換性はありません。

| 型 | 定義元 | 構造 |
| ---- | ----- | ----- |
| `IAuthContext` | `@omnitron-dev/titan-auth` | `role: string` と `tenantId`、`isServiceRole`、`claims`（すべて必須） |
| `IAuthContext` | titan `netron/interfaces/core-types` | `roles?: string[]`、`permissions?`、`claims?`（すべて任意） |
| `AuthContext`  | titan `netron/auth/types` | `roles: string[]`、`permissions: string[]`、`scopes?`、`token?` |

この例の以前のバージョンでは `{ userId, roles: ['user'] }` と書かれていましたが、これは netron の型では正しくても、インポートした型に対しては誤りです。コンテキストのリテラルで型チェックが通らない場合は、キャストを追加する前に3つのうちどの型を使っているか確認してください。キャストをすると不整合がそのまま実行時まで持ち越されてしまいます。
:::

`@RequireAuth` デコレーターのテストでは、モックミドルウェアを指定します。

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

キャッシュに依存するサービスでは、`Map` ベースのフェイクでほとんどのケースをカバーできます。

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

デコレーター駆動のキャッシュ（`@Cacheable`）をテストする場合は、モックよりもインメモリキャッシュを使った統合テストの方がクリーンです。

```typescript
const app = await Application.create({
  modules: [TitanCacheModule.forRoot({ maxSize: 100, defaultTtl: 60 })],
  providers: [/* your service */],
});
```

### titan-redis {#titan-redis}

ユニットテストでは、コードが使用する最小限のサーフェスだけをスタブ化します。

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

Redis のセマンティクス（Lua、クラスタリング）を検証する統合テストでは、`ioredis-mock` を使用するか、`pnpm test:up` で Docker 上に Redis を起動してください。

### titan-lock {#titan-lock}

最も一般的なパターンは、`withLock` をスタブ化してコールバックを実行するかスキップするかのどちらかにすることです。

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

`@WithDistributedLock` デコレーターのテストでは、`__lockService__` としてモックを注入します。

```typescript
const service = new MyScheduledTasks();
(service as any).__lockService__ = fakeLockUnlocked;
(service as any).loggerModule   = { getLogger: () => fakeLogger };
await service.myJob();   // runs the body
```

### titan-database {#titan-database}

ほとんどのバグは周辺コードではなく SQL に潜んでいるため、テストでは一時的な SQLite であっても**実際の**データベースに接続すべきです。

```typescript
TitanDatabaseModule.forRoot({
  connection: {
    dialect:    'sqlite',
    connection: ':memory:',
    migrationsPath: './migrations',
  },
})
```

`beforeAll` でマイグレーションを実行し、テスト間では新しい DB ファイルを使うか `TRUNCATE` 形式のクリーンアップでリセットします。

リポジトリに依存するサービスをユニットテストする場合は、リポジトリを直接モックします。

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

`EventsService` はテスト内でも新しいインプロセスインスタンスでそのまま動作するため、モックは不要です。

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

決定的なアサーションを行うには `events.waitFor(name, timeout)` を使用します。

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
TitanHealthModule.forRoot({
  enableMemoryIndicator: false,
  indicators: [class extends FakeHealthIndicator {}],   // or register at runtime
});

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

メトリクス呼び出しをアサーションするテストでは、次のようにします。

```typescript
expect(fakeMetrics.recordTyped).toHaveBeenCalledWith(
  'counter', 'users.created.total', { source: 'web' }, 1,
);
```

### titan-notifications {#titan-notifications}

モジュールがすでにエクスポートしているモックチャネルを使用します。

```typescript
import { MockEmailChannel, MockSMSChannel, MockPushChannel }
  from '@omnitron-dev/titan-notifications';

NotificationsModule.forRoot({
  channels: [new MockEmailChannel(), new MockSMSChannel(), new MockPushChannel()],
  enableInApp: false,
})
```

モックチャネルはすべての配信を記録するため、テストでアサーションできます。

```typescript
const emailMock = new MockEmailChannel();
await notify.send({ userId, email }, { template: 'welcome', data: { name } });
expect(emailMock.deliveries).toHaveLength(1);
expect(emailMock.deliveries[0].to).toBe('ada@example.com');
```

### titan-pm {#titan-pm}

`testing.useMockSpawner: true` を設定すると、実際のスポナーが、ワーカークラスを同一プロセス内で実行するモックに置き換わります。

```typescript
ProcessManagerModule.forRoot({
  isolation: 'worker',
  testing:   { useMockSpawner: true },
})
```

モックスポナーは `@Process` デコレーターが付与されたクラスをインプロセスで実行するため、テストでワーカースレッドのコストがかかりません。

### titan-ratelimit {#titan-ratelimit}

ユニットテストでは `consume` / `enforce` をスタブ化します。

```typescript
const fakeRate = {
  consume: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 })),
  enforce: vi.fn(),
  getStatus: vi.fn(async () => ({ allowed: true, remaining: 99, resetAt: 0 })),
  reset:   vi.fn(),
};
```

実際の制限動作を伴う統合テストでは、`storageType: 'memory'` と短いウィンドウのオプションを使用して待ち時間を避けます。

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

ユニットテストではサービスをスタブ化します。

```typescript
const fakeDiscovery = {
  registerNode:        vi.fn(async () => {}),
  deregisterNode:      vi.fn(async () => {}),
  getActiveNodes:      vi.fn(async () => [{ nodeId: 'test-node', address: 'http://localhost' }]),
  findNodesByService:  vi.fn(async () => []),
  isNodeActive:        vi.fn(async () => true),
};
```

統合テストでは、一時的な Redis（Docker compose または `ioredis-mock`）を指定します。

### titan-scheduler {#titan-scheduler}

スケジューラーはジョブ単位の `disabled: true` オプションを受け取り、自動起動せずにジョブを登録できます。

```typescript
@Cron(CronExpression.EVERY_HOUR, { disabled: true })
async myJob() { /* … */ }
```

テストでは、登録されたジョブを手動で呼び出します。

```typescript
const job = scheduler.getJob('TaskService.myJob');
await job!.handler();   // invoke without waiting for cron
```

または元のメソッドを直接呼び出すこともできます。デコレーターが直接呼び出しを妨げることはありません。

### titan-telemetry-relay {#titan-telemetry-relay}

アサーションには、インメモリの `TelemetryAggregator` を備えた `'aggregator'` モードを使用します。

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

## 汎用パターン {#generic-patterns}

### テストごとにモックを作成し、共有しない {#one-mock-per-test-not-shared}

テスト間で共有された `FakeCache` は、互いのデータが見えてしまいます。`beforeEach` を使って各テストに新しいフェイクを渡してください。

### `disableGracefulShutdown: true` {#disablegracefulshutdown-true}

統合テストでは多数の `Application` インスタンスを起動します。このフラグがないと、すべてのテストが SIGTERM ハンドラーを登録してしまい、互いに上書きし合ってしまいます。

```typescript
const app = await Application.create({
  modules: [/* … */],
  disableGracefulShutdown: true,
});
```

### クロスランタイムテスト {#cross-runtime-testing}

`@omnitron-dev/testing` はクロスランタイム（Node / Bun / Deno）に関する処理をカバーしています。モジュールを3つすべてのランタイム向けに出荷する必要がある場合は、このパッケージのハーネスを使って各ランタイムに対して同じテストファイルを実行してください。

## アンチパターン {#anti-patterns}

- **すべてをモック化する。** すべての依存関係がモック化されたテストは、コードではなくテスト自体をテストすることになります。遅いもの・外部のもの・不安定なものだけをモック化し、それ以外は実際のインスタンスを使用してください。
- **テスト間でフェイクの状態を共有する。** `beforeEach` を使ってリセットしてください。
- **ユニットテストごとに実際の Redis / Postgres を立ち上げる。** テストスイートごとに1回だけ（`beforeAll` で）起動し、テスト間でリセットしてください。
- **フレームワーク自体をテストする。** 「`@Inject` は動作するか？」を確認するのはフレームワークの役割です。フレームワークを通じて自身のコードの振る舞いをテストしてください。

## 関連項目 {#see-also}

- [テスト / 概要](./overview.md) — テストピラミッド
- [テスト / DI オーバーライド](./di-overrides.md) — プロバイダーの置き換え
- [テスト / 統合テスト](./integration.md) — 一部フェイクを用いた実際の `Application`
