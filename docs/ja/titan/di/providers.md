---
sidebar_position: 2
id: "ja/titan/di/providers"
slug: "/ja/docs/titan/di/providers"
title: "プロバイダー"
description: "Nexus が解釈するプロバイダーの種類と、それらを構築するヘルパー関数について説明します。"
locale: "ja"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# プロバイダー {#providers}

プロバイダーは、トークンに対して値を*どのように*生成するかをコンテナに伝えるものです。
Nexus では、4 つの基本形式に加えて、非同期・条件付き・マルチ（複数登録）のバリエーション、さらにそれらを生成するヘルパー関数を提供しています。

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

デフォルトのプロバイダーです。コンテナはまずコンストラクターの依存関係を解決してから、クラスに対して `new` を呼び出します。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` は、`condition`（コンテキスト述語）および `fallback`（条件を満たさない場合に使用するプロバイダー）も受け付けます。`async` と `timeout`/`retry` は `ClassProvider` ではなく `FactoryProvider` に属するオプションです。

Titan では、`@Module({ providers: [ConsoleLogger] })` がこの形式に変換されます。クラスを直接指定する記述はその短縮形です。

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

使用場面：値が開発者側で制御できるクラスであり、コンテナがインスタンスを構築できる場合。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

あらかじめ構築された値です。コンテナは毎回同じ値を返します。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

ヘルパー関数を使うこともできます。ヘルパーはトークンを受け取り、`register` にそのままスプレッド構文で渡せる `[token, provider]` タプルを返します。

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

使用場面：値がデータ、外部オブジェクト、または定数である場合。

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

ファクトリーは Promise を返すこともできます。その場合は `async: true` を宣言するか、呼び出し側で `resolveAsync` を使用してください。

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

使用場面：値の生成に非同期のセットアップ、複雑な構築ロジック、または実行時の判断が必要な場合。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

あるトークンを別のトークンのエイリアスとして定義します。エイリアスを解決すると、参照先のトークンが解決する値が返されます。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

使用場面：2 つのトークンに同じオブジェクトを参照させたい場合（フィーチャーフラグによる実装の切り替え、抽象化ラッパー、2 つのインターフェース間の段階的な移行など）。

## 5. MultiProvider — `multi: true`（または `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

複数のプロバイダーを同じマルチトークンに登録します。すべてを配列として解決するには、`resolveAll`（またはコンストラクター内で `@omnitron-dev/titan/decorators` の `@InjectAll`）を使用します（`container.resolve(VALIDATORS)` は**最初**に登録されたプロバイダーのみを返し、1 つも登録されていない場合は `DependencyNotFoundError` をスローします）。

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

## プロバイダーオプションの一覧 {#provider-options-summary}

| オプション   | デフォルト           | 効果                                                               |
| ------------ | -------------------- | ------------------------------------------------------------------ |
| `scope`      | `Scope.Singleton`    | ライフタイム — [スコープ](./scopes.md)を参照                       |
| `inject`     | `[]`                 | `useFactory` の引数またはコンストラクターパラメーター用のトークン  |
| `multi`      | `false`              | マルチインジェクション — 1 つのトークンに対する複数プロバイダー    |
| `async`      | `false`              | `FactoryProvider` 専用 — プロバイダーが Promise を生成             |
| `condition`  | —                    | コンテキスト述語。false の場合は `fallback` にフォールバック       |
| `fallback`   | —                    | `condition` が false を返したときに使用されるプロバイダー          |

## プロバイダー述語 {#provider-predicates}

イントロスペクション用のヘルパー述語関数です。

| 関数                           | 判定内容                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `isConstructor(value)`         | 値がクラスコンストラクターかどうか                                                   |
| `isAsyncProvider(provider)`    | プロバイダーが Promise を生成するかどうか                                            |
| `isMultiProvider(provider)`    | `multi: true` として登録されているかどうか                                           |
| `hasScope(provider, scope)`    | `provider` が指定された `Scope` を宣言しているかどうか（`provider.scope === scope`） |

## プロバイダーの種類の選び方 {#choosing-between-provider-types}

| 状況                                                             | 使用する形式                     |
| ---------------------------------------------------------------- | -------------------------------- |
| 直接 `new` できるクラスがある場合                                | `useClass`                       |
| あらかじめ構築されたオブジェクト、リテラル、または定数がある場合 | `useValue`                       |
| 値を生成する関数（同期または非同期）がある場合                   | `useFactory`                     |
| あるトークンに別のトークンを参照させたい場合                     | `useToken`                       |
| 1 つのコンシューマーに対して複数の独立した提供元がある場合       | `multi: true`                    |
| コンテキストや設定に基づく条件分岐が必要な場合                   | `createConditionalProvider`      |

## アンチパターン {#anti-patterns}

- **単純な構築に対する `useFactory` の使用。** ファクトリーの中身が単に `() => new MyClass()` である場合は、`useClass` を使用してください。
- **ミュータブルな共有状態に対する `useValue` の使用。** `useValue` プロバイダーは毎回*同じ参照*を返します。コンシューマーがそれを変更すると、その状態はグローバルに影響します。ミュータブルな状態はクラスでラップしてください。
- **ホットパスでの非同期プロバイダーの使用。** 非同期解決では呼び出しごと（スコープごと）に Promise を await します。`onStart` ライフサイクルフックで事前に非同期セットアップを行うことを推奨します。
