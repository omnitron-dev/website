---
sidebar_position: 3
id: "ja/titan/testing/integration"
slug: "/ja/docs/titan/testing/integration"
title: "統合テスト"
description: "フェイクのインフラストラクチャを使用して実際の Application を起動します。"
locale: "ja"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# 統合テスト {#integration-tests}

統合テストは、一部のインフラストラクチャを選択的にフェイクへ置き換えた状態で、実際の Titan `Application` を起動します。これにより、純粋な単体テストでは検出できないワイヤリング、ライフサイクル、モジュール構成のバグを捕捉できます。

`app.start()` の前に `new Application(...)` + `app.registerModule(AppModule)` + `app.register(token, def, { override: true })` を使用してインフラストラクチャプロバイダーを置き換えます（または `TestAppModule` 内でインフラストラクチャモジュールを差し替えます）。`Application.create({ providers })` は `{ override: true }` **なし**で追加のルートプロバイダーを登録するため、モジュールがそのトークンをすでに登録している場合は `DuplicateRegistrationError` をスローすることに注意してください。詳細な仕組みについては、[DI オーバーライド](./di-overrides.md) を参照してください。

## パターン {#the-pattern}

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
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 実際の Application から得られるもの {#what-you-get-from-a-real-application}

- **ライフサイクル**が実行されます。プロバイダーの `onInit` / `onDestroy` および `@Module` の `onStart` / `onStop` が動作するため、「`connect()` を await し忘れる」ようなバグを検出できます。
- **ワイヤリング**が本番と同じになります。コンテナはテストセットアップではなく実際のモジュールからプロバイダーを解決するため、エクスポートの漏れや型の不一致を検出できます。
- **デコレーター**が適用されます。ラッパーインターセプター（`@Retry`、`@Timeout`、`@Memoize`）や DI メタデータが有効になります（なお、RPC レイヤーの `@Auth` および `@Contract` のチェックは Netron のワイヤー呼び出し時に実行され、`@omnitron-dev/titan/decorators` の `@RateLimit`/`@Cache` はメタデータのみである点にご注意ください）。
- **イベント**が発火します。サブスクライバーは `module:registered`、`module:started`、`module:stopped` およびライフサイクルイベントを受信するため、サブスクリプション時にクラッシュするハンドラーを検出できます。

スキップされるもの：

- トランスポート層。呼び出しはネットワーク経由ではなく、コンテナを通じて直接実行されます。
- 実際のバックエンド（データベース、Redis、サードパーティ API）。これらは `app.register(..., { override: true })` またはテストモジュールを使用してフェイクに置き換えます。

## フィクスチャのライフタイム {#fixture-lifetime}

3 つのパターンがあります。

### スイート単位 — 最速 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

ほとんどのテストで同じセットアップを共有する場合に適しています。リスクとして、`beforeEach` でのリセットを忘れるとテスト間で状態がリークする点があります。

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

低速（テストごとに起動）ですが、状態のリークは発生しません。テストごとに異なる設定が必要な場合に使用します。

### ハイブリッド {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

ほとんどのテストスイートにとってバランスの取れたアプローチです。

## ヘルパー {#helpers}

共通のテストセットアップには、`start()` の前に `AppModule` を登録し、`{ override: true }` を指定してオーバーライドを適用するヘルパーを用意すると便利です。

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
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

テストファイルごとのボイラープレートを削減できます。

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

ライフサイクル全体を起動せずにコンテナレベルのモック化、スパイ、インタラクションの記録を行いたい場合は、[DI オーバーライド](./di-overrides.md) で説明されている `@omnitron-dev/testing/titan` ヘルパー（`createTestModule`、`MockProvider`、`createMockProvider`）をご利用ください。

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

`Application.create()` は `container.eagerlyInitialize()` を実行するため、eager プロバイダーの `onInit()` が例外をスローすると `Application.create()` 自体がリジェクトされます。`@Module` の `onStart()` が例外をスローすると `app.start()` がリジェクトされ、`app.state === 'failed'` になります。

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

- **すべてのスイートで 1 つのアプリを共有する。** テストの分離が壊れます。スイートごとに独自のアプリを用意するか、1 つを使う場合は厳密にリセットしてください。
- **`processHandlers: false` を指定し忘れる。** `processHandlers: false` がない場合、すべてのテストアプリが `process` に `SIGTERM`/`SIGINT`/`SIGHUP` および致命的エラーハンドラーをバインドするため、複数のテストアプリが互いに上書きし合ってしまいます。（デフォルトのシャットダウンタスクもスキップしたい場合は、`disableGracefulShutdown: true` と組み合わせてください。）
- **実際のバックエンドを使用する。** テストが遅く不安定になります。フェイクを使用し、実バックエンドを使うテストは実行頻度の低い別スイートに分離してください。
- **単一メソッドのワイヤリングをテストする。** それは単体テストの役割です。統合テストではモジュールレベルの相互作用をカバーするべきです。

→ [テストの概要](./overview.md) に戻る。
