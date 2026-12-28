---
sidebar_position: 1
id: "ja/titan/di/overview"
slug: "/ja/docs/titan/di/overview"
title: "依存性注入"
description: "Nexus — Titan が管理するすべてのオブジェクトを所有する IoC コンテナです。"
locale: "ja"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# 依存性注入 {#dependency-injection}

DI コンテナは、Titan アプリケーション内のすべてのオブジェクトにおける信頼できる唯一の情報源（Single Source of Truth）です。このコンテナは **Nexus** と呼ばれ、`@omnitron-dev/titan/nexus` サブパスで提供されています。

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

このページはエントリーポイントです。詳細な仕組みについては、各リファレンスページを参照してください。

## DI コンテナの役割 {#what-a-di-container-does}

主な役割は次の 3 つです。

1. **登録（Registration）** — 「このトークンはこのプロバイダーに対応する」とコンテナに伝えます。
2. **解決（Resolution）** — コンテナにトークンを要求すると、プロバイダーの定義に従ってインスタンスを構築（またはキャッシュ済みのインスタンスを返却）します。
3. **ライフタイム管理（Lifetime）** — 構築されたインスタンスをいつ再利用し、スコープに紐づけ、破棄するかをコンテナが決定します。

Titan アプリでは、開発者が自分で `container.resolve` を呼び出すことはほとんどありません。コンストラクタの依存関係を持つクラスを宣言すれば、コンテナがコンストラクタシグネチャを走査し、各依存関係を解決して注入します。

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## 基本的な DI コンテナにはない Nexus の機能 {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> 実験的な Service Mesh、Distributed Tracing、および DevTools デバッガーモジュールは削除されました（`NEXUS_FEATURES.SERVICE_MESH`、`DISTRIBUTED_TRACING`、`DEVTOOLS` はすべて `false` です）。依存関係グラフのエクスポートおよびライフサイクルオブザーバーは、安定した診断機能として引き続き利用できます — [DevTools](./devtools.md) を参照してください。

- **マルチトークン（Multi-tokens）** — 単一のトークンで複数のプロバイダーを保持できます（`createMultiToken<T>('Validators')` を使用し、`resolveAll` または `@InjectAll` で解決します）。
- **コンテキスト注入（Contextual injection）** — `ContextManager` とストラテジー（`RoleBasedStrategy`、`EnvironmentStrategy`、`FeatureFlagStrategy`、`TenantStrategy`）により、リクエスト・テナント・フィーチャーフラグごとに異なるプロバイダーを解決します。
- **DI ミドルウェア（DI middleware）** — `RetryMiddleware`、`CachingMiddleware`、`LoggingMiddleware`、`RateLimitMiddleware`、`CircuitBreakerMiddleware`、`ValidationMiddleware`、`TransactionMiddleware` が解決処理そのものをラップします。
- **クロスプラットフォーム（Cross-platform）** — Node、Bun、Deno、ブラウザに対応しています。ランタイムの検出には `Runtime`、`detectRuntime()`、`isBun()`、`isNode()`、`isDeno()`、`isBrowser()` を使用します。
- **ライフサイクルフック（Lifecycle hooks）** — `LifecycleManager`、`LifecycleEvent`、`LifecycleObserver` に加え、組み込みオブザーバー（`AuditObserver`、`MemoryObserver`、`PerformanceObserver`）を提供します。

新しいメンタルモデルを学び直す必要はありません。Nexus は「すでに知っている DI」そのままですが、詳細なページでは基本を超えた機能について解説しています。

## 完全な例 {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

Titan アプリでは `container.register` を直接記述する必要はありません。`@Module`、`@Service`、`@Injectable` が裏側で同じ登録処理に変換されます。

## コンテナが保証すること {#what-the-container-guarantees}

| 保証内容                                      | 説明                                                           |
| --------------------------------------------- | -------------------------------------------------------------- |
| **トポロジカル解決**                          | 依存先のオブジェクトが、それに依存するオブジェクトより先に構築されます |
| **循環検出**                                  | 解決時に `CircularDependencyError` をスローします              |
| **スコープの整合性**                          | `Singleton` は毎回同じインスタンスを返します                   |
| **破棄処理（Disposal）**                      | `container.dispose()` によりライフサイクルのティアダウンが実行されます |
| **型安全性**                                  | トークンは型付けされており、`resolve(LOGGER)` は `ILogger` を返します |
| **非同期解決**                                | 非同期プロバイダー向けの `resolveAsync<T>(token)` を提供します |

## 公開されているエラー型 {#error-types-exposed}

Nexus のエラー階層（`NexusError` → 各種専用サブクラス）は次のとおりです。

| エラークラス                      | 発生条件                                          |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | 無効なプロバイダー登録                            |
| `ResolutionError`                 | 汎用的な解決の失敗                                |
| `DependencyNotFoundError`         | トークンに対応するプロバイダーが未登録            |
| `CircularDependencyError`         | コンストラクタの循環依存を検出                    |
| `ScopeMismatchError`              | より広いスコープがより狭いスコープを捕捉している  |
| `NotInjectableError`              | クラスに `@Injectable` デコレーターが付与されていない |
| `DuplicateRegistrationError`      | 同一の単一トークンに対する重複プロバイダー登録    |
| `InvalidProviderError`            | プロバイダー定義の形式が不正                      |
| `InitializationError`             | プロバイダーの構築中に例外がスローされた          |
| `AsyncResolutionError`            | 非同期プロバイダーに対して同期の `resolve()` を呼び出した |
| `ContainerDisposedError`          | 破棄（dispose）後の解決呼び出し                   |
| `DisposalError`                   | ティアダウン中のエラー                            |
| `NexusAggregateError`             | 複数のエラーがまとめられた場合（並列破棄時など）  |
| `ModuleError`                     | モジュールレベルの設定エラー                      |

## 詳細ページを読む {#read-the-deep-pages}

| トピック                                      | 読むべきタイミング                                        |
| --------------------------------------------- | --------------------------------------------------------- |
| [プロバイダー](./providers.md)                | プロバイダーの種類とそれぞれの使い分けを知りたいとき      |
| [スコープ](./scopes.md)                       | Transient / Singleton / Scoped / Request の違いを理解したいとき |
| [トークン](./tokens.md)                       | Class、Symbol、Multi、Lazy、Async、Optional トークンを使いたいとき |
| [マルチインジェクション](./multi-injection.md) | プラグインパターンやミドルウェアチェーンを実装したいとき  |
| [コンテキスト注入](./contextual-injection.md) | リクエスト・テナント・環境ごとに挙動を切り替えたいとき    |
| [ミドルウェア](./middleware.md)               | 解決処理そのものをラップしたいとき                        |
| [循環依存](./circular-dependencies.md)        | 循環依存の診断と修正を行いたいとき                        |
| [DevTools](./devtools.md)                     | 実行時にコンテナの状態を検査したいとき                    |
