---
sidebar_position: 2
id: "ja/titan/di/providers"
slug: "/ja/docs/titan/di/providers"
title: "プロバイダー"
description: "Nexus が認識するプロバイダーの種類と、それらを構築するヘルパー関数について説明します。"
locale: "ja"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# プロバイダー {#providers}

プロバイダーは、トークンに対する値を*どのように*生成するかをコンテナーに指示します。Nexus は 4 つの基本形式に加え、非同期・条件付き・マルチプロバイダーのバリアント、およびそれらを生成するヘルパー関数を提供しています。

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

デフォルトの形式です。コンテナーはコンストラクターの依存関係を先に解決したうえで、クラスに対して `new` を呼び出します。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` は `condition`（コンテキスト述語）および `fallback`（条件が満たされない場合に使用するプロバイダー）も受け付けます。なお、`async` や `timeout`/`retry` は `ClassProvider` ではなく `FactoryProvider` に属するオプションです。

Titan では、`@Module({ providers: [ConsoleLogger] })` は次のように変換されます。クラスを直接指定する形式は省略記法です。

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

使用場面: 値がご自身で管理するクラスであり、コンテナーがインスタンス化できる場合。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

あらかじめ構築された値です。コンテナーは毎回同じ値を返します。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

ヘルパー関数を使う場合は次のとおりです。ヘルパー関数はトークンを受け取り、`register` にそのままスプレッド構文で渡せる `[token, provider]` タプルを返します。

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

使用場面: 値がデータ、外部オブジェクト、または定数である場合。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

値を生成するために（スコープごとに）1 回呼び出される関数です。ファクトリーは `inject` を通じて自身の依存関係を宣言できます。

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

ファクトリーは Promise を返すこともできます。`async: true` を宣言するか、呼び出し側で `resolveAsync` を使用してください。

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

`resolveAsync`（または `resolveManyAsync`）を使用する場合、`FactoryProvider` では `timeout`（ミリ秒）と `retry` も宣言できます。

- 正の値の `timeout` は各ファクトリーの試行時間を制限します。`async: true` を指定せずに Promise を返す通常の関数も対象に含まれます（意図しない同期的な `resolve()` を防ぐため、ラップされた非同期ファクトリーには `async: true` を設定してください）。
- 注入される依存関係は期限タイマーの開始前に解決されます。1 回目の試行では、一時的（transient）依存関係を二重に解決することなく解決済みの依存関係を再利用し、それ以降のリトライでは新しい一時的依存関係を解決します。初期化はファクトリーが成功した後にのみ実行され、期限タイマーは完了時に即座にクリアされます。
- タイムアウトしても、すでに実行中のファクトリー本体は**キャンセルされません**。実行が重複しても安全なファクトリーに対してのみ `retry` を有効にしてください。
- `clearCache()` は古い非同期解決をフェンスして、実行中のファクトリーがクリア済みのキャッシュを再設定しないようにしつつ破棄追跡を維持します。`destroyInstances()` および `dispose()` は、後から完了した実行中の生成処理を `ContainerDisposedError` で拒否し、引き取り手のないリソースを破棄します。

使用場面: 値に非同期セットアップ、複雑な構築ロジック、または実行時の判断が必要な場合。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

あるトークンを別のトークンのエイリアスにします。エイリアスを解決すると、参照先のトークンが解決する値がそのまま返されます。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

使用場面: 2 つのトークンで同じオブジェクトを参照したい場合（使用する実装を切り替えるフィーチャーフラグ、抽象化ラッパー、2 つのインターフェース間の段階的な移行など）。

## 5. MultiProvider — `multi: true`（または `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

同じマルチトークンに対して複数のプロバイダーを登録します。すべてを配列として解決するには `resolveAll`（またはコンストラクター内で `@omnitron-dev/titan/decorators` の `@InjectAll`）を使用してください（`container.resolve(VALIDATORS)` は**最初**に登録されたプロバイダーのみを返し、1 つも登録されていない場合は `DependencyNotFoundError` をスローします）。

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

詳しいパターンについては、[マルチインジェクション](./multi-injection.md)を参照してください。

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

`condition` 述語は解決時に `ResolutionContext` に対して実行され、false を返した場合は `fallback` プロバイダーが使用されます（`condition` と `fallback` はすべてのプロバイダー形式における第一級フィールドです。詳細は `types.ts` を参照してください）。

## プロバイダーオプションの概要 {#provider-options-summary}

| オプション | デフォルト | 効果 |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope` | `Scope.Singleton` | ライフタイム — [スコープ](./scopes.md)を参照 |
| `inject` | `[]` | `useFactory` の引数またはコンストラクターパラメーター用のトークン |
| `multi` | `false` | マルチインジェクション — 1 つのトークンに対して複数のプロバイダーを登録 |
| `async` | `false` | `FactoryProvider` 専用 — プロバイダーが Promise を返すことを指定（同期の `resolve()` をブロック） |
| `timeout` | — | `FactoryProvider` 専用 — `resolveAsync` における試行ごとの期限（ミリ秒）。`async` でない Promise ファクトリーも制限 |
| `retry` | — | `FactoryProvider` 専用 — `resolveAsync` における重複実行可能な非同期ファクトリー向けのリトライポリシー |
| `condition` | — | コンテキスト述語。false の場合は `fallback` にフォールバック |
| `fallback` | — | `condition` が false を返したときに使用されるプロバイダー |

## プロバイダー述語関数 {#provider-predicates}

イントロスペクション用のヘルパー述語関数です。

| 関数 | チェック内容 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)` | 値がクラスコンストラクターかどうか |
| `isAsyncProvider(provider)` | プロバイダーが Promise を返すかどうか |
| `isMultiProvider(provider)` | `multi: true` として登録されているかどうか |
| `hasScope(provider, scope)` | `provider` が指定された `Scope` を宣言しているか（`provider.scope === scope`） |

## プロバイダーの種類の選び方 {#choosing-between-provider-types}

| 用途・状況 | 使用する形式 |
| ------------------------------------------------------------ | -------------------------------- |
| 直接 `new` できるクラスがある場合 | `useClass` |
| 構築済みのオブジェクト、リテラル、または定数がある場合 | `useValue` |
| 値を生成する関数（同期または非同期）がある場合 | `useFactory` |
| あるトークンが別のトークンを参照するようにしたい場合 | `useToken` |
| 1 つの利用側に対して複数の独立した提供元がある場合 | `multi: true` |
| コンテキストや設定に基づく条件分岐がある場合 | `createConditionalProvider` |

## アンチパターン {#anti-patterns}

- **単純な生成に `useFactory` を使う。** ファクトリーの中身が単に `() => new MyClass()` である場合は、`useClass` を使用してください。
- **変更可能な共有状態に `useValue` を使う。** `useValue` プロバイダーは毎回*同じ参照*を返します。利用側がその値を変更すると、状態はグローバルに共有されてしまいます。変更可能な状態はクラスでラップしてください。
- **ホットパスで非同期プロバイダーを使う。** 非同期解決は（スコープごとに）呼び出しのたびに Promise を待機します。事前の非同期セットアップは `onStart` ライフサイクルフックで行うことを推奨します。

## 破棄とキャッシュのクリア {#disposal-and-cache-clearing}

`container.clearCache()` は、親の `scopedInstances` を変更することなく、コンテナーのキャッシュ済みインスタンスと現在実行中の `resolutionState.resolved` エントリーの両方をクリアします。並行して呼び出された `container.dispose()` は `AsyncLocalStorage` を介してアクティブな破棄グラフを追跡します。独立した呼び出し元は `LifecycleEvent.ContainerDisposed`（`LifecycleManager.hasListeners(event)` で確認可能）が発火する前に完全なティアダウンが完了するまで待機する一方、循環するネストされた `dispose()` 呼び出しはデッドロックせずに即座にリターンします。
