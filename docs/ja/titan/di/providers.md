---
sidebar_position: 2
id: "ja/titan/di/providers"
slug: "/ja/docs/titan/di/providers"
title: "プロバイダー"
description: "Nexus が解釈するプロバイダーの種類と、それらを構築するヘルパー関数について説明します。"
locale: "ja"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# プロバイダー {#providers}

プロバイダーは、トークンに対する値をコンテナが「どのように」生成するかを指示します。Nexus は 4 つの基本形状に加えて非同期 / 条件付き / マルチ（複数）のバリエーションを公開しており、それらを生成するヘルパー関数も提供しています。

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

デフォルトの形式です。コンテナはまずコンストラクターの依存関係を解決したうえで、クラスに対して `new` を呼び出します。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` では `condition`（コンテキスト述語）および `fallback`（条件を満たさない場合に使用されるプロバイダー）も指定できます。`async` と `timeout` / `retry` は `ClassProvider` ではなく `FactoryProvider` に属するオプションです。

Titan では、`@Module({ providers: [ConsoleLogger] })` の記述はこの形式に変換されます。クラスを直接渡す形式はその省略記法です。

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

使用場面：値がご自身で管理しているクラスであり、コンテナがそのインスタンスを構築できる場合。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

あらかじめ構築済みの値です。コンテナは毎回同じ値を返します。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

あるいはヘルパー関数を使うこともできます。ヘルパー関数はトークンを引数に取り、`register` にそのまま展開できる `[token, provider]` タプルを返します。

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

使用場面：値がデータ、外部オブジェクト、または定数である場合。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

値を生成するために（スコープごとに）1 回呼び出される関数です。ファクトリは `inject` を通じて自身の依存関係を宣言できます。

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

ファクトリは Promise を返すこともできます。その場合は `async: true` を宣言するか、呼び出し側で `resolveAsync` を使用します。

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

`resolveAsync`（または `resolveManyAsync`）を使用する場合、`FactoryProvider` では `timeout`（ミリ秒）および `retry` も宣言できます。

- 正の値の `timeout` を指定すると、ファクトリの各試行に期限が設定されます。これには `async: true` を付けずに Promise を返す通常の関数も含まれます（意図しない同期的な `resolve()` の呼び出しを防ぐため、ラップされた非同期ファクトリには `async: true` を設定してください）。
- 注入された依存関係は期限タイマーが開始される前に解決されます。1 回目の試行では、Transient 依存関係を二重に解決することなく解決済みの依存関係を再利用し、2 回目以降のリトライでは Transient 依存関係を新しく解決し直します。初期化はファクトリが成功した後にのみ実行され、期限タイマーは完了または失敗が確定した時点で即座にクリアされます。
- タイムアウトが発生しても、すでに実行中のファクトリ本体は**キャンセルされません**。`retry` は、実行が重複しても安全なファクトリにのみ有効にしてください。
- `clearCache()` は古い非同期解決をフェンスして、実行中のファクトリがクリア後のキャッシュを再登録できないようにしつつ、破棄の追跡は維持します。`destroyInstances()` および `dispose()` は、遅れて完了した実行中の生成処理を `ContainerDisposedError` で拒否し、未取得となったリソースを遅れて破棄します。

使用場面：値の生成に非同期のセットアップ、複雑な構築ロジック、または実行時の判断が必要な場合。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

あるトークンを別のトークンのエイリアスとして関連付けます。このエイリアスを解決すると、参照先のトークンが解決する値と同じものが返されます。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

使用場面：どの実装を使うかを切り替えるフィーチャーフラグ、抽象化ラッパー、2 つのインターフェース間の段階的な移行など、2 つのトークンが同じオブジェクトを参照するようにしたい場合。

## 5. MultiProvider — `multi: true`（または `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

複数のプロバイダーを同じマルチトークンに対して登録します。それらすべてを配列として解決するには `resolveAll`（またはコンストラクター内で `@omnitron-dev/titan/decorators` の `@InjectAll`）を使用します（`container.resolve(VALIDATORS)` は**最初**に登録されたプロバイダーのみを返し、1 つも登録されていない場合は `DependencyNotFoundError` をスローします）。

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

パターンの詳細については、[マルチインジェクション](./multi-injection.md)をご覧ください。

## 条件付きプロバイダー — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

`condition` 述語は解決時に `ResolutionContext` に対して実行され、false を返した場合は `fallback` プロバイダーが使用されます（`condition` と `fallback` はすべてのプロバイダー形状におけるファーストクラスフィールドです。詳しくは `types.ts` をご覧ください）。

## プロバイダーオプションの概要 {#provider-options-summary}

| オプション   | デフォルト           | 効果                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | ライフタイム — [スコープ](./scopes.md)をご覧ください         |
| `inject`     | `[]`                 | `useFactory` の引数またはコンストラクターパラメーター用のトークン |
| `multi`      | `false`              | マルチインジェクション — トークンごとに複数のプロバイダー    |
| `async`      | `false`              | `FactoryProvider` 専用 — プロバイダーが Promise を生成します（同期の `resolve()` をブロックします） |
| `timeout`    | —                    | `FactoryProvider` 専用 — `resolveAsync` 下での試行ごとの期限（ミリ秒）（`async` 指定のない Promise ファクトリも制限します） |
| `retry`      | —                    | `FactoryProvider` 専用 — `resolveAsync` 下で重複実行が安全な非同期ファクトリ向けのリトライポリシー |
| `condition`  | —                    | コンテキスト述語。false の場合は `fallback` にフォールバックします |
| `fallback`   | —                    | `condition` が false を返したときに使用されるプロバイダー    |

## プロバイダー述語 {#provider-predicates}

イントロスペクション用のヘルパー述語です。

| 関数                           | チェック内容                                |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | 値がクラスコンストラクターであるか           |
| `isAsyncProvider(provider)`    | プロバイダーが Promise を生成するか          |
| `isMultiProvider(provider)`    | `multi: true` として登録されているか         |
| `hasScope(provider, scope)`    | `provider` が指定された `Scope` を宣言しているか（`provider.scope === scope`） |

## プロバイダータイプの選び方 {#choosing-between-provider-types}

| 次の条件に当てはまる場合 …                                   | 使用するもの                     |
| ------------------------------------------------------------ | -------------------------------- |
| 直接 `new` できるクラスがある                                | `useClass`                       |
| 構築済みのオブジェクト、リテラル、または定数がある           | `useValue`                       |
| 値を生成する関数がある（同期または非同期）                   | `useFactory`                     |
| 別のトークンと同じものを指すようにしたいトークンがある       | `useToken`                       |
| 1 つのコンシューマーに対して複数の独立した登録を行いたい     | `multi: true`                    |
| コンテキストや設定に応じて条件分岐させたい                   | `createConditionalProvider`      |

## アンチパターン {#anti-patterns}

- **単純な構築に `useFactory` を使うこと。** ファクトリが単に `() => new MyClass()` である場合は、`useClass` を使用してください。
- **ミュータブルな共有状態に `useValue` を使うこと。** `useValue` プロバイダーは毎回「同じ参照」を渡します。コンシューマーがそれを変更すると、その状態はグローバルに影響します。ミュータブルな状態はクラスでラップしてください。
- **ホットパスで非同期プロバイダーを使うこと。** 非同期解決は（スコープごとに）呼び出しのたびに Promise を待機します。先行的な非同期セットアップは `onStart` ライフサイクルフックで行うことを推奨します。

## 破棄とキャッシュのクリア {#disposal-and-cache-clearing}

`container.clearCache()` は、親の `scopedInstances` を変更することなく、コンテナのキャッシュ済みインスタンスと現在実行中の `resolutionState.resolved` エントリーの両方をクリアします。並行して呼び出された `container.dispose()` は `AsyncLocalStorage` を介してアクティブな破棄グラフを追跡します。独立した呼び出し元は `LifecycleEvent.ContainerDisposed` が発火する（`LifecycleManager.hasListeners(event)` で確認可能）まで完全なティアダウンを待機する一方、循環的にネストされた `dispose()` 呼び出しはデッドロックを起こさずに即座に返ります。
