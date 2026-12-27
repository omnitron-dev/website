---
sidebar_position: 2
id: "ja/titan/di/providers"
slug: "/ja/docs/titan/di/providers"
title: "プロバイダー"
description: "Nexus が解釈するプロバイダーの種類と、それらを構築するヘルパー関数について説明します。"
locale: "ja"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# プロバイダー {#providers}

プロバイダーは、トークンに対する値を*どのように*生成するかをコンテナに伝えます。Nexus は、4 つの基本形式に加えて、非同期・条件付き・マルチのバリアント、およびそれらを生成するヘルパー関数を提供しています。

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

デフォルトの形式です。コンテナはクラスに対して `new` を呼び出し、その際まずコンストラクターの依存関係を解決します。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` は、`condition`（コンテキストの述語関数）および `fallback`（条件を満たさない場合に使用するプロバイダー）も受け付けます。`async` や `timeout`/`retry` は `ClassProvider` ではなく `FactoryProvider` に属します。

Titan では、`@Module({ providers: [ConsoleLogger] })` はこの形式に変換されます。クラスを直接渡す形式はその省略記法です。

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

使用する場面：値が自身で制御可能なクラスであり、コンテナがそれをインスタンス化できる場合。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

あらかじめ構築済みの値です。コンテナは毎回同じ値を返します。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

あるいはヘルパー関数経由で指定することもできます。ヘルパー関数はトークンを受け取り、`register` にそのままスプレッドできる `[token, provider]` タプルを返します。

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

使用する場面：値がデータ、外部オブジェクト、または定数である場合。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

値を生成するために（スコープごとに）1 回呼び出される関数です。ファクトリーは `inject` を通じて独自の依存関係を宣言できます。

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

使用する場面：値に非同期セットアップ、複雑な構築ロジック、または実行時の判断が必要な場合。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

あるトークンを別のトークンのエイリアスとして定義します。エイリアスを解決すると、参照先のトークンが解決する値がそのまま返されます。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

使用する場面：2 つのトークンで同じオブジェクトを参照したい場合（実装を切り替える機能フラグ、抽象化ラッパー、2 つのインターフェース間の段階的な移行など）。

## 5. MultiProvider — `multi: true`（または `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

複数のプロバイダーを同じマルチトークンに対して登録します。解決すると配列が返されます。

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

完全なパターンについては、[マルチインジェクション](./multi-injection.md)を参照してください。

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

`condition` 述語関数は解決時に `ResolutionContext` に対して実行され、false を返した場合は `fallback` プロバイダーが使用されます。（`condition` と `fallback` はすべてのプロバイダー形式における第一級フィールドです。`types.ts` を参照してください。）

## プロバイダーオプションの概要 {#provider-options-summary}

| オプション | デフォルト | 効果 |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope` | `Scope.Singleton` | ライフタイム — [スコープ](./scopes.md)を参照 |
| `inject` | `[]` | `useFactory` の引数またはコンストラクターパラメーター用のトークン |
| `multi` | `false` | マルチインジェクション — トークンごとに複数のプロバイダーを登録 |
| `async` | `false` | `FactoryProvider` 専用 — プロバイダーが Promise を返すことを示す |
| `condition` | — | コンテキスト述語関数。false の場合は `fallback` にフォールバック |
| `fallback` | — | `condition` が false を返したときに使用されるプロバイダー |

## プロバイダー判定関数 {#provider-predicates}

イントロスペクション用のヘルパー述語関数です。

| 関数 | 判定内容 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)` | 値がクラスコンストラクターかどうか |
| `isAsyncProvider(provider)` | プロバイダーが Promise を返すかどうか |
| `isMultiProvider(provider)` | `multi: true` として登録されているかどうか |
| `hasScope(provider)` | プロバイダーに明示的なスコープが設定されているかどうか |

## プロバイダーの種類の選び方 {#choosing-between-provider-types}

| 状況 | 使用する形式 |
| ------------------------------------------------------------ | -------------------------------- |
| 直接 `new` できるクラスがある場合 | `useClass` |
| 構築済みのオブジェクト、リテラル、または定数がある場合 | `useValue` |
| 値を生成する関数がある場合（同期または非同期） | `useFactory` |
| あるトークンが別のトークンを参照するようにしたい場合 | `useToken` |
| 1 つのコンシューマーに対して複数の独立した要素を提供する場合 | `multi: true` |
| コンテキストや設定に基づく条件分岐が必要な場合 | `createConditionalProvider` |

## アンチパターン {#anti-patterns}

- **単純なインスタンス化に `useFactory` を使う。** ファクトリーの内容が単に `() => new MyClass()` である場合は、`useClass` を使用してください。
- **ミュータブルな共有状態に `useValue` を使う。** `useValue` プロバイダーは毎回*同じ参照*を返します。コンシューマーがそれを変更すると、状態がグローバルに書き換わります。ミュータブルな状態はクラスでラップしてください。
- **ホットパスで非同期プロバイダーを使う。** 非同期解決は（スコープごとに）呼び出しのたびに Promise を待機します。`onStart` ライフサイクルフックで事前に非同期セットアップを行うことを推奨します。
