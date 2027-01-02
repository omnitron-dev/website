---
sidebar_position: 2
id: "ja/titan/testing/di-overrides"
slug: "/ja/docs/titan/testing/di-overrides"
title: "DI オーバーライド"
description: "テスト向けのプロバイダー差し替え — フェイク、スタブ、インメモリ実装。"
locale: "ja"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# DI オーバーライド {#di-overrides}

コンテナが中心的な役割を担うことでテストが容易になります。任意のプロバイダーをテストダブルに差し替えるだけで、すべての利用側はコードを変更することなくそのダブルを解決できます。このページは、Titan のテストでプロバイダーを差し替える**方法**について、コンテナレベル、`Application.create` レベル、および `@omnitron-dev/testing/titan` ヘルパーごとにまとめたリファレンスです。

## オーバーライドの仕組み {#how-overriding-works}

Nexus コンテナはトークンをキーとして登録を管理し、`{ override: true }` を渡さない限り**デフォルトで重複登録を拒否します**（`DuplicateRegistrationError`）。したがってオーバーライドを行うには、依存するシングルトンが解決される前に `{ override: true }` を指定して登録するか、トークンを登録するモジュール自体を差し替える必要があります。

プロバイダー定義は標準の Nexus 形式です（`useClass`、`useValue`、`useFactory`、`useToken`、または裸のコンストラクタのいずれか。`packages/titan/src/nexus/types.ts` の `Provider` を参照してください）。

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

コンテナまたは `Application` 上の既存登録を置き換えるには、`{ override: true }` を渡します。

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` も `app.register(token, provider, { override: true })` として同じインターフェースを公開しています。

## `Application` でのオーバーライドと `Application.create({ providers })` の比較 {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` はプロバイダーを追加するだけで、モジュールトークンをオーバーライドしません"}
`Application.create({ modules: [AppModule], providers: [...] })` は、各 `[token, providerDefinition]` タプルを **`{ override: true }` なしで**登録します（`packages/titan/src/application/application.ts`）。`AppModule`（またはインポートされた任意のモジュール）がすでに `Database` を登録している場合、`providers: [[Database, { useClass: FakeDatabase }]]` を渡すと `DuplicateRegistrationError` がスローされます。
:::

統合テストでモジュールがすでに登録しているプロバイダーをオーバーライドするには、次の 3 つのパターンのいずれかを使用します。

1. **`new Application(...)` に対する起動前の `app.container.register(..., { override: true })`**（`Application.register` / `Application.resolve` は `Token<T>` を要求するため、クラストークンを直接登録する場合は `app.container` を使用します）：

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **モジュールレベルのテスト差し替え**（`DatabaseModule` の代わりに `FakeDatabaseModule` を `TestAppModule` にインポートし、`Application.create(TestAppModule, ...)` へ渡します。下の[モジュールレベルのオーバーライド](#module-level-overrides)を参照してください）。
3. **`@omnitron-dev/testing/titan` の `createTestModule(...)`**（`.override(token).useClass(...)` / `.mock(...)` を用いるコンテナレベルのテスト向け。下記を参照してください）。

`Application.create({ modules: [UsersModule], providers: [[token, def]] })` は、**未登録の**ルートレベル依存関係（`UsersModule` が期待しているものの、自身では登録しないトークン）を供給する場合に使用します。

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

すべてのモジュールとプロバイダーが登録された後、`Application.create()` は `container.eagerlyInitialize()` を呼び出すため、フェイクを含むシングルトンプロバイダーは `create()` が完了する前に構築されます。

## フェイク vs モック vs スタブ {#fake-vs-mock-vs-stub}

3 つのスタイルがあり、いずれも有効です。

- **フェイク（Fake）** — より単純なストア（インメモリデータベース、インメモリキャッシュ）を裏側に持つ、実際に動作する実装です。結線を確認する統合テストに最適です。
- **モック（Mock）** — 呼び出しを記録し、設定されたレスポンスを返すプログラム可能なダブル（`vi.fn()`）です。ビジネスロジックのユニットテストに最適です。
- **スタブ（Stub）** — プログラミング不要でハードコードされたレスポンスを返します。

## 標準的なフェイク {#a-canonical-fake}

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

`start()` の前に `{ override: true }` で組み込み、`beforeEach` でリセットします。

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

同じフェイクが、ユニット、統合、E2E のすべてのテストレベルで機能します。

## `@omnitron-dev/testing/titan` ヘルパー {#the-omnitron-devtestingtitan-helpers}

テストパッケージは、コンテナレベルのテストヘルパーを **`@omnitron-dev/testing/titan`** サブパス（パッケージの `exports` マップ内の `"./titan"` エントリ）配下で提供しています。これらはパッケージルートからはエクスポート**されません**。必ずサブパスからインポートしてください。

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

これらは起動済みの `Application` ではなく、`TestContainer`（`Container` のサブクラス）をラップします。フルライフサイクルを立ち上げずに、きめ細かいモック化、スパイ、および相互作用の記録を行いたい場合に使用します。

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` は `TestModule` を返します（`packages/testing/src/titan/test-module.ts` の `createTestModule`）。そのオプション（`TestModuleOptions`、同ファイル 11〜21 行目）は次のとおりです。

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

内部で `{ override: true }` を渡すのは `.override(token).useValue/useClass/useFactory` のみです。`options.mocks`、`.mock()`、および `.stub()` は `{ override: true }` **なしで**登録します。これらは未登録のトークンに使用してください（登録済みのトークンを渡すと `DuplicateRegistrationError` がスローされます。既存の登録を置き換えるには `.override()` を使用します）。また、`.stub()` は関数以外のプロパティを `vi.fn(() => value)` でラップする点にも注意してください。

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

メソッドリファレンス（`TestModule`）：

| メソッド | 効果 |
| ------ | ------ |
| `mock(token, mock, spy?)` | 未登録トークンの値として `mock` を登録します（`{ override: true }` なし）。オプションでメソッドをスパイでラップできます。 |
| `stub(token, partial)` | 未登録トークンに部分実装を登録します（関数以外のプロパティは `vi.fn(() => value)` でラップされます）。 |
| `override(token)` | `{ override: true }` 付きで `{ useValue, useClass, useFactory }` を返し、既存の登録を置き換えます。 |
| `spy(token, method)` | すでに登録されているインスタンスのメソッドをスパイします。 |
| `get(token)` | テストコンテナから解決します。 |
| `resetMocks()` / `clearMocks()` / `restore()` | モックのライフサイクルを制御します。 |
| `cleanup()` | テストコンテナをクリーンアップして復元します。 |

> **警告（`v0.4.51`）:** `TestModule.createApplication()` は、getter 専用である `Application.container` プロパティへ代入を行うため `TypeError` をスローします。
> コンテナレベルのテストには `harness.get(token)` を使用するか、フルライフサイクルテストでは
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()`（または `Application.create` 内のテストモジュール）を使用してください（[統合テスト](./integration.md)を参照）。

### `MockProvider` と `createMockProvider` {#mockprovider-and-createmockprovider}

2 つの異なるヘルパーがあります（`packages/testing/src/titan/nexus/mock-provider.ts`）：

**`MockProvider`**（112〜126 行目） — プレーンオブジェクトをラップし、すべての関数を `vi.fn()` に変換します。インスタンスをそのまま `useValue` プロバイダーに渡せます。

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`**（95〜97 行目） — 設定オブジェクト（`MockProviderConfig`、9〜15 行目: `{ token, value?, factory?, spy?, autoMock? }`）から `MockProviderDI` を構築します。`.getProvider()` を呼び出すと Nexus プロバイダー定義を取得できます。

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

`autoMock: true` を指定すると（かつ `value`/`factory` を指定しない場合）、プロバイダーはアクセスされたすべてのプロパティに対して遅延的に `vi.fn()` を返すプロキシになります。満たす必要はあるものの呼び出すことはない依存関係に便利です。

## モジュールレベルのオーバーライド {#module-level-overrides}

単一のプロバイダーではなく、**モジュール全体**をオーバーライドしたい場合があります。テスト用のバリアントを定義し、本物の代わりにそれをインポートします。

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
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

多数のテストにわたってインフラストラクチャ（データベース、Redis、ファイルストレージ）をテスト向けの実装へ差し替える際に便利です。これは `create({ providers: [[token, def]] })` のタプル形式とは異なり、モジュールデコレータの `{ provide, useClass }` 形式を使用する点に注意してください。

## 置き換えずにスパイする {#spying-without-replacing}

振る舞いを変えずに呼び出しを観測したい場合があります。

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

スパイは実装をラップするだけで、置き換えはしません。`TestModule.spy(token, method)` ヘルパーも、テストコンテナに対して同じことを行います。

## 「2つの本物、1つのフェイク」パターン {#the-two-real-one-fake-pattern}

一般的な統合テストの構成です。本物のロガー、本物の設定、フェイクのデータベース、本物のサービスを組み合わせます（`UsersModule` 自身が `Database` を登録しない場合、`providers` がそれを直接供給します）。

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

実際のデータベースのコストを払うことなく、結線のバグを検出できます。

## アンチパターン {#anti-patterns}

- **オーバーライドのしすぎ。** すべてのプロバイダーがモック化されたテストは、コードではなくテスト自体をテストしています。制御が必要なものだけをオーバーライドしてください。
- **テスト間でのミュータブルな共有フェイク。** 2 つのテストが 1 つの `FakeDatabase` を共有すると、互いのデータが見えてしまいます。テストごとに新しいフェイクを使うか、`beforeEach` で `reset()` を呼び出してください。
- **フレームワークをテストすること。** 「コンテナはプロバイダーを解決できるか？」はフレームワークの責務です。フレームワークを信頼し、ご自身のコードをテストしてください。
