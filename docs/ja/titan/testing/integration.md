---
sidebar_position: 3
id: "ja/titan/testing/integration"
slug: "/ja/docs/titan/testing/integration"
title: "統合テスト"
description: "フェイクインフラストラクチャを使用して実際の Application を起動します。"
locale: "ja"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# 統合テスト {#integration-tests}

統合テストでは、一部をフェイクに置き換えたインフラストラクチャを使用して実際の Titan `Application` を起動します。純粋なユニットテストでは捉えられない、ワイヤリング、ライフサイクル、およびモジュール構成のバグを検出できます。

フェイクは `providers` オプションを通じて注入します。これは `[token, providerDefinition]` タプルの配列であり、`Application.create` がモジュールの登録後にこれらを登録するため、モジュール自身のプロバイダーよりも優先されます。仕組みの詳細は [DI オーバーライド](./di-overrides.md) を参照してください。

## 基本パターン {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 実際の Application から得られるもの {#what-you-get-from-a-real-application}

- **ライフサイクル**が実行されます。すべてのプロバイダーに対して `onInit` と `onStart` が呼ばれます。「`connect()` を await し忘れた」といったバグを検出します。
- **ワイヤリング**が本物です。テストのセットアップではなく、コンテナーがモジュールからプロバイダーを解決します。エクスポートの欠落や型の誤りを検出します。
- **デコレーター**が適用されます。`@Cache`、`@RateLimit`、`@Auth`、`@Validate` がすべて実行されます。デコレーターの適用順序に関するバグを検出します。
- **イベント**が発火します。サブスクライバーは `module:initialized` やライフサイクルイベントを受信します。サブスクリプション時にクラッシュするハンドラーを検出します。

省略されるもの：

- トランスポート。呼び出しはネットワーク経由ではなく、コンテナーを通じて直接行われます。
- 実際のバックエンド（データベース、Redis、サードパーティ API）。これらは `providers` タプル配列でフェイクに置き換えます。

## フィクスチャのライフタイム {#fixture-lifetime}

3 つのパターンがあります：

### スイート単位 — 最速 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

ほとんどのテストで同じセットアップを共有する場合に適しています。リスク：`beforeEach` でのリセットを忘れると、テスト間で状態がリークします。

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

実行は遅くなります（テストごとに起動）が、状態のリークはありません。テストごとに異なる設定が必要な場合に使用します。

### ハイブリッド {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

ほとんどのスイートにとって最適なバランスです。

## ヘルパー {#helpers}

共通のテストセットアップにはヘルパーを用意すべきです。`providers` オプションは `Array<[InjectionToken<unknown>, Provider<unknown>]>` として型付けされているため（`packages/titan/src/application/application.ts` の `CreateOptions`、`IModuleOptions.imports`）、スイート単位の起動ヘルパーでは追加のタプルをスプレッドするだけで済みます：

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

テストファイルごとのボイラープレートを削減できます：

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

フルライフサイクルを起動せずにコンテナーレベルでのモック、スパイ、およびインタラクションの記録を行うには、[DI オーバーライド](./di-overrides.md) で解説されている `@omnitron-dev/testing/titan` のヘルパー（`createTestModule`、`MockProvider`、`createMockProvider`）を利用してください。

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## 非同期起動失敗のテスト {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## アンチパターン {#anti-patterns}

- **すべてのスイートで 1 つのアプリを共有する。** テストの独立性が損なわれます。スイートごとに独自のアプリを用意するか、1 つを使う場合は厳密にリセットしてください。
- **`disableGracefulShutdown` を忘れる。** これがないと、すべてのテストアプリが SIGTERM ハンドラーを登録し、複数のテストアプリが互いに上書きし合ってしまいます。
- **実際のバックエンドを使用する。** テストが遅く不安定になります。フェイクを使用し、実際のバックエンドを使うテストは頻度の低い別スイートに分けてください。
- **1 つのメソッドのワイヤリングだけをテストする。** それはユニットテストの役割です。統合テストではモジュールレベルの連携をカバーすべきです。

→ [テスト概要](./overview.md) に戻る。
