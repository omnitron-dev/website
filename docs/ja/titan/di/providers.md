---
sidebar_position: 2
id: "ja/titan/di/providers"
slug: "/ja/docs/titan/di/providers"
title: "プロバイダー"
description: "Nexus が理解するプロバイダーの種類と、それらを構築するヘルパー関数について説明します。"
locale: "ja"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# プロバイダー {#providers}

プロバイダーは、トークンに対する値を*どのように*生成するかをコンテナに指示します。Nexus は 4 つの基本形式に加えて、非同期・条件付き・マルチの各バリアント、およびそれらを生成するヘルパー関数を公開しています。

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

デフォルトの形式です。コンテナはまずコンストラクタの依存関係を解決したうえで、クラスに対して `new` を呼び出します。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` は `condition`（コンテキスト述語）および `fallback`（条件が失敗した場合に使用するプロバイダー）も受け付けます。`async` や `timeout`/`retry` は `ClassProvider` ではなく `FactoryProvider` に属します。

Titan では、`@Module({ providers: [ConsoleLogger] })` はこの形式に変換されます。クラスを直接指定する形式は、その省略記法です。

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

使用場面：値が自身で制御するクラスであり、コンテナがそのインスタンスを構築できる場合。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

あらかじめ構築された値です。コンテナは毎回同じ値を返します。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

またはヘルパー経由で定義することもできます。ヘルパーはトークンを受け取り、`register` にスプレッド展開できる `[token, provider]` タプルを返します。

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

使用場面：値がデータ、外部オブジェクト、または定数である場合。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

（スコープごとに）1 回呼び出されて値を生成する関数です。ファクトリは `inject` を通じて自身の依存関係を宣言できます。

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

ファクトリは Promise を返すこともできます。`async: true` を宣言するか、呼び出し側で `resolveAsync` を使用してください。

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

`resolveAsync`（または `resolveManyAsync`）を使用する場合、`FactoryProvider` では `timeout`（ミリ秒）および `retry` も宣言できます。

- 正の `timeout` を指定すると、各ファクトリ試行に期限が設定されます。これには、`async: true` を指定せずに Promise を返す通常の関数も含まれます（意図しない同期的な `resolve()` を防ぐため、ラップされた非同期ファクトリには `async: true` を設定してください）。
- 注入される依存関係はデッドラインタイマーの開始前に解決されます。1 回目の試行ではトランジェント依存関係を二重に解決することなく、その解決済み依存関係が再利用されます。一方、以降の再試行では新しいトランジェント依存関係が解決されます。初期化はファクトリの成功後にのみ実行され、デッドラインタイマーは完了と同時に即座にクリアされます。
- タイムアウトしても、すでに実行中のファクトリ本体はキャンセル**されません**。重複実行しても安全なファクトリでのみ `retry` を有効にしてください。
- `clearCache()` は破棄の追跡を維持したまま古い非同期解決をフェンスし、実行中のファクトリがクリアされたキャッシュを再設定できないようにします。`destroyInstances()` および `dispose()` は、遅れて完了した実行中の生成処理を `ContainerDisposedError` で拒否し、遅れて生成された未取得のリソースを破棄します。

使用場面：値の生成に非同期セットアップ、複雑な構築ロジック、または実行時の判断が必要な場合。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

あるトークンを別のトークンのエイリアスにします。エイリアスを解決すると、もう一方のトークンが解決する値が返されます。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

使用場面：実装を切り替えるフィーチャーフラグ、抽象化ラッパー、2 つのインターフェース間の段階的な移行など、2 つのトークンに同じオブジェクトを参照させたい場合。

## 5. MultiProvider — `multi: true`（または `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

複数のプロバイダーを同じマルチトークンに対して登録します。それらをすべて配列として解決するには、`resolveAll`（またはコンストラクタ内で `@omnitron-dev/titan/decorators` の `@InjectAll`）を使用します（`container.resolve(VALIDATORS)` は**最初**に登録されたプロバイダーのみを返し、何も登録されていない場合は `DependencyNotFoundError` をスローします）。

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

パターンの詳細については、[マルチインジェクション](./multi-injection.md)を参照してください。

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

`condition` 述語は解決時に `ResolutionContext` に対して実行され、false を返した場合は `fallback` プロバイダーが使用されます（`condition` と `fallback` はすべてのプロバイダー形式における第一級のフィールドです。`types.ts` を参照してください）。

## プロバイダーオプションの概要 {#provider-options-summary}

| オプション   | デフォルト           | 効果                                                         |
| ------------ | -------------------- | ------------------------------------------------------------ |
| `scope`      | `Scope.Singleton`    | ライフタイム — [スコープ](./scopes.md)を参照してください     |
| `inject`     | `[]`                 | `useFactory` の引数またはコンストラクタパラメータのトークン  |
| `multi`      | `false`              | マルチインジェクション — 1 つのトークンに対して複数のプロバイダー |
| `async`      | `false`              | `FactoryProvider` 専用 — プロバイダーが Promise を生成します（同期的な `resolve()` をブロックします） |
| `timeout`    | —                    | `FactoryProvider` 専用 — `resolveAsync` 下での試行ごとのデッドライン（ミリ秒）（非 `async` な Promise ファクトリも制限します） |
| `retry`      | —                    | `FactoryProvider` 専用 — `resolveAsync` 下で重複実行が安全な非同期ファクトリ向けのリトライポリシー |
| `condition`  | —                    | コンテキスト述語。false の場合は `fallback` にフォールバックします |
| `fallback`   | —                    | `condition` が false を返したときに使用されるプロバイダー    |

## プロバイダー述語 {#provider-predicates}

イントロスペクション用のヘルパー述語です。

| 関数                           | チェック内容                                |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | 値がクラスコンストラクタであるか            |
| `isAsyncProvider(provider)`    | プロバイダーが Promise を生成するか         |
| `isMultiProvider(provider)`    | `multi: true` として登録されているか        |
| `hasScope(provider, scope)`    | `provider` が指定された `Scope` を宣言しているか（`provider.scope === scope`） |

## プロバイダータイプの選び方 {#choosing-between-provider-types}

| 状況                                                         | 使用するタイプ                   |
| ------------------------------------------------------------ | -------------------------------- |
| 直接 `new` できるクラスがある場合                            | `useClass`                       |
| あらかじめ構築されたオブジェクト、リテラル、または定数がある場合 | `useValue`                       |
| 値を生成する関数がある場合（同期または非同期）               | `useFactory`                     |
| あるトークンが別のトークンをミラーリングすべき場合           | `useToken`                       |
| 1 つのコンシューマーに対して複数の独立した提供元がある場合   | `multi: true`                    |
| コンテキストや設定に基づく条件分岐が必要な場合               | `createConditionalProvider`      |

## アンチパターン {#anti-patterns}

- **単純な構築に `useFactory` を使うこと。** ファクトリが単に `() => new MyClass()` である場合は、`useClass` を使用してください。
- **ミュータブルな共有状態に `useValue` を使うこと。** `useValue` プロバイダーは毎回*同じ参照*を返します。コンシューマーがそれを変更すると、状態はグローバルに変化します。ミュータブルな状態はクラスでラップしてください。
- **ホットパスで非同期プロバイダーを使うこと。** 非同期解決は（スコープごとの）呼び出しごとに Promise を await します。`onStart` ライフサイクルフックでの事前非同期セットアップを優先してください。
