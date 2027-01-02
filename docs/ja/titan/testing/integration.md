---
sidebar_position: 3
id: "ja/titan/testing/integration"
slug: "/ja/docs/titan/testing/integration"
title: "統合テスト"
description: "フェイクのインフラストラクチャを用いて実際の Application を起動します。"
locale: "ja"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# 統合テスト {#integration-tests}

統合テストでは、選択的にフェイク化したインフラストラクチャを用いて実際の Titan `Application` を起動します。これにより、純粋な単体テストでは検出できないワイヤリング、ライフサイクル、モジュール構成のバグを捕捉できます。

`app.start()` の前に `new Application(...)` + `app.registerModule(AppModule)` + `app.container.register(token, def, { override: true })` を使用してインフラストラクチャプロバイダーを置き換えます（`Application.register` / `resolve` は `Token<T>` を必要とするため、クラスコンストラクタを渡す場合は `app.container` を使用してください。あるいは、`TestAppModule` 内でインフラストラクチャモジュールを入れ替えてください）。なお、`Application.create({ providers })` は `{ override: true }` を**付けずに**追加のルートプロバイダーを登録するため、そのトークンが既にモジュールによって登録されている場合は `DuplicateRegistrationError` がスローされます。仕組みの詳細は [DI オーバーライド](./di-overrides.md) を参照してください。

## 基本パターン {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 実際の Application から得られるもの {#what-you-get-from-a-real-application}

- **ライフサイクル**の実行: プロバイダーの `onInit` / `onDestroy` および `@Module` の `onStart` / `onStop` が動作します。「`connect()` を `await` し忘れた」といったバグを捕捉できます。
- **ワイヤリング**が実際と同じになる: コンテナはテストのセットアップではなく、モジュールからプロバイダーを解決します。エクスポートの欠落や型の誤りを捕捉できます。
- **デコレータ**の適用: ラップ用のインターセプター（`@Retry`、`@Timeout`、`@Memoize`）や DI メタデータが有効になります（なお、RPC レイヤーの `@Auth` および `@Contract` チェックは Netron ワイヤー呼び出し時に実行され、`@omnitron-dev/titan/decorators` の `@RateLimit`/`@Cache` はメタデータ専用です）。
- **イベント**の発火: サブスクライバーは `module:registered`、`module:started`、`module:stopped`、およびライフサイクルイベントを受信します。サブスクリプション時にクラッシュするハンドラーを捕捉できます。

スキップされるもの:

- トランスポート。呼び出しはワイヤー経由ではなく、コンテナを直接通ります。
- 実際のバックエンド（データベース、Redis、サードパーティ API）。これらは `app.register(..., { override: true })` またはテストモジュールを通じてフェイクに置き換えます。

## フィクスチャのライフタイム {#fixture-lifetime}

3 つのパターンがあります:

### スイート単位 — 最速 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

ほとんどのテストが同じセットアップを共有する場合に適しています。リスク: `beforeEach` でのリセットを忘れると、テスト間で状態がリークします。

### テスト単位 — 最も安全 {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

動作は遅くなります（テストごとに起動するため）が、状態のリークはありません。テストごとに異なる設定が必要な場合に使用します。

### ハイブリッド {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

ほとんどのスイートにとって最適なバランスです。

## ヘルパー {#helpers}

共通のテストセットアップには、`start()` の前に `AppModule` を登録し、`{ override: true }` でオーバーライドを適用するヘルパーを用意するのが適切です:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

これにより、各テストファイルのボイラープレートを削減できます:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

完全なライフサイクルを起動せずにコンテナレベルのモック、スパイ、およびインタラクション記録を行うには、[DI オーバーライド](./di-overrides.md) で説明されている `@omnitron-dev/testing/titan` ヘルパー（`createTestModule`、`MockProvider`、`createMockProvider`）を使用してください。

## ライフサイクルフックのテスト {#testing-lifecycle-hooks}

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

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## 非同期起動失敗のテスト {#testing-async-startup-failures}

`Application.create()` は `container.eagerlyInitialize()` を実行するため、即時プロバイダーの `onInit()` がエラーをスローすると `Application.create()` 自体がリジェクトされます。`@Module` の `onStart()` がエラーをスローすると `app.start()` がリジェクトされ、`app.state === 'failed'` の状態になります:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## アンチパターン {#anti-patterns}

- **すべてのスイートで 1 つの app を共有する。** テストの分離性が損なわれます。スイートごとに独自のインスタンスを用意するか、1 つを使う場合は厳密にリセットしてください。
- **`processHandlers: false` を忘れる。** `processHandlers: false` がないと、すべてのテストアプリが `process` に `SIGTERM`/`SIGINT`/`SIGHUP` および致命的エラーハンドラーをバインドするため、複数のテストアプリが互いに上書きし合います（デフォルトのシャットダウンタスクもスキップしたい場合は `disableGracefulShutdown: true` と組み合わせてください）。
- **実際のバックエンドを使用する。** テストが遅く不安定になります。フェイクを使用し、実バックエンドのテストは頻度の低い別のスイートに分けてください。
- **1 つのメソッドのワイヤリングだけをテストする。** それは単体テストの役割です。統合テストではモジュールレベルのインタラクションをカバーすべきです。

→ [テスト概要](./overview.md) に戻る。
