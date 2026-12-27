---
sidebar_position: 2
id: "ja/titan/testing/di-overrides"
slug: "/ja/docs/titan/testing/di-overrides"
title: "DI オーバーライド"
description: "テスト向けのプロバイダーの置き換え — フェイク、スタブ、インメモリ実装。"
locale: "ja"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# DI オーバーライド {#di-overrides}

コンテナが中心的な役割を担っているため、テストは非常に簡単です。任意のプロバイダーをテストダブルに置き換えるだけで、すべてのコンシューマーはコードを変更することなくそのテストダブルを解決します。このページでは、Titan のテストでプロバイダーを切り替える*方法*について、コンテナレベル、`Application.create` レベル、および `@omnitron-dev/testing/titan` ヘルパーを用いた方法を解説します。

## オーバーライドの仕組み {#how-overriding-works}

Nexus コンテナはトークンをキーとして登録を管理しており、**同じトークンに対する最後の登録が優先されます**。したがって、オーバーライドとは、元の登録が行われた後に、同じトークンに対して別のプロバイダー定義を再登録することに他なりません。

プロバイダー定義には標準の Nexus 形式（`useClass`、`useValue`、`useFactory`、`useToken`、または裸のコンストラクターのいずれか。`packages/titan/src/nexus/types.ts` の `Provider` を参照してください）を使用します。

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

既存の登録に対して強制的に再登録するには、`{ override: true }` を渡します。

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` も `app.register(token, provider, { override: true })` として同じインターフェースを公開しています。

## `Application.create` によるオーバーライド {#overriding-through-applicationcreate}

結合テストのためにアプリケーション全体を起動する場合は、`providers` オプション（`[token, providerDefinition]` **タプル**の配列）を渡します。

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

`providers` の型は、`packages/titan/src/application/application.ts` の `IModuleOptions.imports` にある `CreateOptions` で定義されています。

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` はモジュールが配線された**後**にこれらをコンテナへ登録するため（`Application.create`、269〜274 行目でモジュール、その直後〜288 行目で `providers`）、各タプルの定義が同じトークンに対してモジュールが宣言した定義を上書きします。`overrides` というオプションはなく、`providers` 自体がオーバーライドの仕組みとなっています。

各タプルのプロバイダー定義には、標準の Nexus 形式を使用します。

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

すべてのモジュールとプロバイダーが登録された後、`create()` は `container.eagerlyInitialize()`（`Application.create`）を呼び出します。そのため、フェイクを含むシングルトンプロバイダーは、`create()` が解決する前に構築されます。

## フェイク vs モック vs スタブ {#fake-vs-mock-vs-stub}

3 つのスタイルがあり、いずれも有効です。

- **フェイク（Fake）** — より単純なストア（インメモリデータベース、インメモリキャッシュ）をバックエンドに持つ、実際に動作する実装です。配線の結合テストに最適です。
- **モック（Mock）** — 呼び出しを記録し、設定されたレスポンスを返すプログラム可能なダブル（`vi.fn()`）です。ビジネスロジックのユニットテストに最適です。
- **スタブ（Stub）** — ハードコードされたレスポンスを返す、プログラム不要の実装です。

## 標準的なフェイクの例 {#a-canonical-fake}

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

`providers` を通じて配線し、`beforeEach` でリセットします。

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

同じフェイクが、ユニット、結合、E2E のどのテストレベルでもそのまま機能します。

## `@omnitron-dev/testing/titan` ヘルパー {#the-omnitron-devtestingtitan-helpers}

テスト用パッケージでは、コンテナレベルのテストヘルパーを **`@omnitron-dev/testing/titan`** サブパス（パッケージの `exports` マップ内の `"./titan"` エントリー）で提供しています。これらはパッケージルートからはエクスポート**されません**。必ずサブパスからインポートしてください。

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

これらは起動済みの `Application` ではなく、`TestContainer`（`Container` のサブクラス）をラップします。ライフサイクル全体を立ち上げることなく、きめ細かなモック化、スパイ、およびインタラクションの記録を行いたい場合に使用してください。

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` は `TestModule`（`packages/testing/src/titan/test-module.ts` の `createTestModule`）を返します。そのオプション（`TestModuleOptions`、同ファイル 11〜21 行目）は次のとおりです。

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

ここでは `mocks` がオーバーライドの手段となり、各エントリーはそのトークンに対して `{ useValue: mock }` を登録します（オプションでスパイによるラップも可能です）。また、`TestModule` は流暢な（fluent）API も公開しています。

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

メソッドリファレンス（`TestModuleBuilder.mock`〜159 行目）：

| メソッド | 効果 |
| ------ | ------ |
| `mock(token, mock, spy?)` | `mock` をトークンの値として登録します。オプションでメソッドをスパイでラップできます。 |
| `stub(token, partial)` | 部分的な実装を登録します。 |
| `override(token)` | `{ useValue, useClass, useFactory }` を返します。いずれか 1 つを選択します。 |
| `spy(token, method)` | すでに登録されているインスタンスのメソッドをスパイします。 |
| `get(token)` | テストコンテナから解決します。 |
| `resetMocks()` / `clearMocks()` / `restore()` | モックのライフサイクルを制御します。 |
| `cleanup()` | アプリケーションを停止し（`createApplication()` が呼ばれていた場合）、コンテナを復元します。 |

> `TestModule.createApplication()` は `Application` を構築してテストコンテナをアタッチしますが、**`start()` は呼び出しません**。これはライフサイクルのテストではなく、コンテナ解決のテスト用です。実際のライフサイクル（`onStart`、モジュールの順序、フック）をテストするには、`Application.create({ ..., providers: [...] })` で起動し、ご自身で `app.start()` を呼び出してください（[インテグレーション](./integration.md)を参照してください）。

### `MockProvider` と `createMockProvider` {#mockprovider-and-createmockprovider}

2 つの異なるヘルパー（`packages/testing/src/titan/nexus/mock-provider.ts`）があります。

**`MockProvider`**（112〜126 行目）— プレーンオブジェクトをラップし、すべての関数を `vi.fn()` にします。生成されたインスタンスはそのまま `useValue` プロバイダーに渡せます。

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

**`createMockProvider(config)`**（95〜97 行目）— 設定オブジェクト（`MockProviderConfig`、9〜15 行目：`{ token, value?, factory?, spy?, autoMock? }`）から `MockProviderDI` を構築します。`.getProvider()` を呼び出すと Nexus のプロバイダー定義を取得できます。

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

`autoMock: true` を指定すると（かつ `value`/`factory` が未指定の場合）、プロバイダーはアクセスされたすべてのプロパティに対して遅延的に `vi.fn()` を返すプロキシになります。満たす必要はあるものの実際には呼び出さない依存関係に便利です。

## モジュールレベルのオーバーライド {#module-level-overrides}

単一のプロバイダーではなく、*モジュール*全体をオーバーライドしたい場合もあります。テスト用のバリアントを定義し、本番のモジュールの代わりにインポートしてください。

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

多くのテストにわたって、インフラストラクチャ（データベース、Redis、ファイルストレージなど）をテストに適した実装へ切り替える際に便利です。なお、これはモジュールデコレーターの `{ provide, useClass }` 形式を使用しており、`create({ providers: [[token, def]] })` のタプル形式とは異なる点に注意してください。

## 置き換えずにスパイする {#spying-without-replacing}

実装の振る舞いを変えずに、呼び出しだけを観察したい場合もあります。

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

スパイは実装をラップするだけで、置き換えるわけではありません。`TestModule.spy(token, method)` ヘルパーも、テストコンテナに対して同じことを行います。

## 「2つの本物、1つのフェイク」パターン {#the-two-real-one-fake-pattern}

一般的な結合テストの構成です。本物のロガー、本物の設定、フェイクのデータベース、本物のサービスを組み合わせます。

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

本物のデータベースを立ち上げるコストを払うことなく、配線のバグを検出できます。

## アンチパターン {#anti-patterns}

- **過剰なオーバーライド。** すべてのプロバイダーがモック化されたテストは、コードではなくテスト自身をテストしているに過ぎません。制御が必要な部分だけをオーバーライドしてください。
- **テスト間での可変フェイクの共有。** 2 つのテストが 1 つの `FakeDatabase` を共有すると、互いのデータが見えてしまいます。テストごとに新しいフェイクを使用するか、`beforeEach` で `reset()` を呼び出してください。
- **フレームワークのテスト。** 「コンテナがプロバイダーを解決できるか？」はフレームワークの責務です。ご自身のコードをテストし、フレームワークを信頼してください。
