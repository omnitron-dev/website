---
sidebar_position: 2
id: "ja/titan/testing/di-overrides"
slug: "/ja/docs/titan/testing/di-overrides"
title: "DI のオーバーライド"
description: "テスト向けのプロバイダー差し替え — フェイク、スタブ、インメモリ実装。"
locale: "ja"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# DI のオーバーライド {#di-overrides}

コンテナが中心的な役割を担っているため、テストは容易です。任意のプロバイダーをテストダブルに差し替えるだけで、すべての利用側（コンシューマー）はコードを変更することなくそのテストダブルを解決します。このページでは、Titan のテストでプロバイダーを差し替える*方法*について、コンテナレベル、`Application.create` レベル、および `@omnitron-dev/testing/titan` ヘルパーを使ったリファレンスを提供します。

## オーバーライドの仕組み {#how-overriding-works}

Nexus コンテナはトークンをキーとして登録を管理し、`{ override: true }` を渡さない限り**デフォルトで重複登録を拒否します**（`DuplicateRegistrationError`）。したがって、オーバーライドするには、依存するシングルトンが解決される前に `{ override: true }` 付きで登録するか、トークンを登録しているモジュール自体を差し替える必要があります。

プロバイダー定義は標準的な Nexus の形式（`useClass`、`useValue`、`useFactory`、`useToken`、または裸のコンストラクタのいずれか — `packages/titan/src/nexus/types.ts` の `Provider` を参照）です。

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

コンテナまたは `Application` 上の既存の登録を置き換えるには、`{ override: true }` を渡します。

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` も `app.register(token, provider, { override: true })` として同じインターフェースを公開しています。

## `Application` でのオーバーライドと `Application.create({ providers })` の違い {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` はプロバイダーを追加するだけで、モジュールトークンをオーバーライドしません"}
`Application.create({ modules: [AppModule], providers: [...] })` は、各 `[token, providerDefinition]` タプルを **`{ override: true }` なしで**登録します（`packages/titan/src/application/application.ts`）。`AppModule`（またはインポートされたいずれかのモジュール）がすでに `Database` を登録している場合、`providers: [[Database, { useClass: FakeDatabase }]]` を渡すと `DuplicateRegistrationError` がスローされます。
:::

統合テストでモジュールがすでに登録しているプロバイダーをオーバーライドするには、次の 3 つのパターンのいずれかを使用します。

1. **`new Application(...)` に対する起動前の `app.register(..., { override: true })`**：

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **モジュールレベルのテスト差し替え**（`DatabaseModule` の代わりに `FakeDatabaseModule` を `TestAppModule` にインポートし、`Application.create(TestAppModule, ...)` に渡す — 下記の[モジュールレベルのオーバーライド](#module-level-overrides)を参照）。
3. `@omnitron-dev/testing/titan` の **`createTestModule(...)`**（`.override(token).useClass(...)` / `.mock(...)` を使ったコンテナレベルのテスト向け — 下記を参照）。

`Application.create({ modules: [UsersModule], providers: [[token, def]] })` は、**未登録の**ルートレベルの依存関係（`UsersModule` が期待しているが自身では登録していないトークン）を供給する場合に使用します。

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

すべてのモジュールとプロバイダーが登録された後、`Application.create()` は `container.eagerlyInitialize()` を呼び出すため、フェイクを含むシングルトンプロバイダーは `create()` が解決する前に構築されます。

## フェイク vs モック vs スタブ {#fake-vs-mock-vs-stub}

3 つのスタイルがあり、いずれも有効です。

- **フェイク（Fake）** — よりシンプルなストア（インメモリデータベース、インメモリキャッシュ）を裏付けとした実際に動作する実装です。結線（ワイヤリング）の統合テストに最適です。
- **モック（Mock）** — 呼び出しを記録し、設定されたレスポンスを返すプログラム可能なテストダブル（`vi.fn()`）です。ビジネスロジックのユニットテストに最適です。
- **スタブ（Stub）** — ハードコードされたレスポンスを返し、プログラミング不要な実装です。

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

`start()` の前に `{ override: true }` で結線し、`beforeEach` でリセットします。

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

同じフェイクは、ユニット、統合、E2E のどのテストレベルでも機能します。

## `@omnitron-dev/testing/titan` ヘルパー {#the-omnitron-devtestingtitan-helpers}

testing パッケージは、コンテナレベルのテストヘルパーを **`@omnitron-dev/testing/titan`** サブパス（パッケージの `exports` マップ内の `"./titan"` エントリ）配下で提供しています。これらはパッケージルートからはエクスポートされて**いません** — 常にサブパスからインポートしてください。

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

これらは起動済みの `Application` ではなく、`TestContainer`（`Container` のサブクラス）をラップします。フルのライフサイクルを立ち上げることなく、きめ細かなモッキング、スパイ、インタラクションの記録を行いたい場合に使用してください。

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

ここで `mocks` がオーバーライドのチャネルになります — 各エントリは、そのトークンに対して `{ useValue: mock }` を登録します（オプションでスパイのラップも可能です）。`TestModule` は流暢な（fluent）API も公開しています。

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

メソッドリファレンス（`TestModuleBuilder.mock`–159）：

| メソッド | 効果 |
| ------ | ------ |
| `mock(token, mock, spy?)` | トークンの値として `mock` を登録します。必要に応じてメソッドをスパイでラップできます。 |
| `stub(token, partial)` | 部分的な実装を登録します。 |
| `override(token)` | `{ useValue, useClass, useFactory }` を返します — いずれか 1 つを選択します。 |
| `spy(token, method)` | すでに登録されているインスタンスのメソッドをスパイします。 |
| `get(token)` | テストコンテナから解決します。 |
| `resetMocks()` / `clearMocks()` / `restore()` | モックのライフサイクルを制御します。 |
| `cleanup()` | （`createApplication()` が呼ばれている場合は）アプリを停止し、コンテナを復元します。 |

> `TestModule.createApplication()` は `Application` を構築してテストコンテナをアタッチしますが、**`start()` は呼び出しません** — これはライフサイクルのテストではなく、コンテナ解決のテスト用です。実際のライフサイクル（`onStart`、モジュールの順序、フック）を検証するには、`new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })`（または `Application.create` 内のテストモジュール）で起動し、自分で `app.start()` を呼び出してください（[統合テスト](./integration.md)を参照）。

### `MockProvider` と `createMockProvider` {#mockprovider-and-createmockprovider}

2 つの異なるヘルパーがあります（`packages/testing/src/titan/nexus/mock-provider.ts`）。

**`MockProvider`**（112〜126 行目）— プレーンオブジェクトをラップし、すべての関数を `vi.fn()` にします。インスタンスをそのまま `useValue` プロバイダーに渡します。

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

**`createMockProvider(config)`**（95〜97 行目）— 設定オブジェクト（`MockProviderConfig`、9〜15 行目：`{ token, value?, factory?, spy?, autoMock? }`）から `MockProviderDI` を構築します。`.getProvider()` を呼び出して Nexus プロバイダー定義を取得します。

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

`autoMock: true` を指定すると（かつ `value`/`factory` がない場合）、プロバイダーはアクセスされたすべてのプロパティに対して遅延的に `vi.fn()` を返すプロキシになります — 満たす必要はあるものの実際には呼び出さない依存関係に便利です。

## モジュールレベルのオーバーライド {#module-level-overrides}

単一のプロバイダーではなく、*モジュール*全体をオーバーライドしたい場合があります。テスト用のバリアントを定義し、本番のモジュールの代わりにインポートします。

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

多数のテストにわたって、インフラストラクチャ（データベース、Redis、ファイルストレージ）をテスト向けの実装に差し替えるのに便利です。なお、これは `create({ providers: [[token, def]] })` のタプル形式とは異なり、モジュールデコレータの `{ provide, useClass }` 形式を使用します。

## 差し替えずにスパイする {#spying-without-replacing}

動作を変更せずに呼び出しだけを観察したい場合があります。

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

スパイは実装をラップするだけで、置き換えません。`TestModule.spy(token, method)` ヘルパーも、テストコンテナに対して同じことを行います。

## 「2つの本物、1つのフェイク」パターン {#the-two-real-one-fake-pattern}

一般的な統合テストのセットアップ — 本物のロガー、本物の設定、フェイクのデータベース、本物のサービスという構成です（`UsersModule` 自体が `Database` を登録しない場合、`providers` で直接供給します）。

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

本物のデータベースのコストを払うことなく、結線（ワイヤリング）のバグを検出できます。

## アンチパターン {#anti-patterns}

- **オーバーライドのしすぎ。** すべてのプロバイダーがモックされたテストは、コードではなくテスト自体をテストしています。制御が必要なものだけをオーバーライドしてください。
- **テスト間での可変な共有フェイク。** 1 つの `FakeDatabase` を共有する 2 つのテストは、互いのデータを見てしまいます。テストごとに新しいフェイクを使用するか、`beforeEach` で `reset()` を呼んでください。
- **フレームワークのテスト。**「コンテナがプロバイダーを解決するか？」はフレームワークの仕事です。ご自身のコードをテストし、フレームワークを信頼してください。
