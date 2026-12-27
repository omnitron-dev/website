---
sidebar_position: 1
id: "ja/titan/di/overview"
slug: "/ja/docs/titan/di/overview"
title: "依存性注入"
description: "Nexus — Titan が管理するすべてのオブジェクトを統括する IoC コンテナです。"
locale: "ja"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# 依存性注入 {#dependency-injection}

DI コンテナは、Titan アプリケーション内のすべてのオブジェクトにおける単一の信頼できる情報源（Single Source of Truth）です。**Nexus** と名付けられており、`@omnitron-dev/titan/nexus` サブパスから提供されます。

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

このページは全体の入門編です。詳細な仕組みについては、各リファレンスページをご参照ください。

## DI コンテナの役割 {#what-a-di-container-does}

コンテナは主に 3 つの役割を担います。

1. **登録（Registration）** — 「このトークンはこのプロバイダーにマッピングされる」とコンテナに伝えます。
2. **解決（Resolution）** — コンテナにトークンを要求すると、プロバイダーの定義に従ってインスタンスを生成（またはキャッシュ済みインスタンスを返却）します。
3. **ライフタイム管理（Lifetime）** — 生成されたインスタンスを再利用するか、スコープに紐づけるか、破棄するかをコンテナが決定します。

Titan アプリケーションでは、開発者が自分で `container.resolve` を呼び出すことはほとんどありません。コンストラクタに依存関係を持つクラスを宣言しておけば、コンテナがコンストラクタのシグネチャを走査し、各依存関係を解決して注入します。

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

## 基本的な DI コンテナを超えた Nexus の機能 {#what-nexus-brings-beyond-a-basic-di-container}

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

> 実験的な Service Mesh、Distributed Tracing、および DevTools
> デバッガーモジュールは削除されました（`NEXUS_FEATURES.SERVICE_MESH`、
> `DISTRIBUTED_TRACING`、`DEVTOOLS` はすべて `false` です）。依存関係グラフの
> エクスポート機能およびライフサイクルオブザーバーは安定した診断機能として
> 引き続き利用できます — 詳細は [DevTools](./devtools.md) をご覧ください。

- **マルチトークン** — 単一のトークンで複数のプロバイダーを保持できます
  （`createMultiToken<T[]>('Validators')`）。
- **コンテキスト注入** — `ContextManager` と各種ストラテジー
  （`RoleBasedStrategy`、`EnvironmentStrategy`、`FeatureFlagStrategy`、
  `TenantStrategy`）により、リクエスト、テナント、機能フラグごとに異なる
  プロバイダーを解決します。
- **DI ミドルウェア** — `RetryMiddleware`、`CachingMiddleware`、
  `LoggingMiddleware`、`RateLimitMiddleware`、
  `CircuitBreakerMiddleware`、`ValidationMiddleware`、
  `TransactionMiddleware` によって、依存関係の解決処理そのものをラップします。
- **クロスプラットフォーム** — Node、Bun、Deno、ブラウザに対応しています。
  `Runtime`、`detectRuntime()`、`isBun()`、`isNode()`、`isDeno()`、
  `isBrowser()` によってランタイムを検出します。
- **ライフサイクルフック** — `LifecycleManager`、`LifecycleEvent`、
  `LifecycleObserver` に加え、組み込みオブザーバー（`AuditObserver`、
  `MemoryObserver`、`PerformanceObserver`）を備えています。

新しいメンタルモデルを学び直す必要はありません。Nexus は「すでに慣れ親しんでいる DI」
そのものですが、基本を超える高度な機能については各詳細ページで解説しています。

## 完全な使用例 {#a-complete-example}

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

Titan アプリケーションでは `container.register` を直接記述する必要はありません。
`@Module`、`@Service`、`@Injectable` が裏側で同様の登録処理へと変換されます。

## コンテナが保証すること {#what-the-container-guarantees}

| 保証内容 | 説明 |
| --------------------------------------------- | -------------------------------------------------------------- |
| **トポロジカル順序での解決** | 依存先のオブジェクトは、依存元より先に構築されます |
| **循環依存の検出** | 解決時に `CircularDependencyError` をスローします |
| **スコープの整合性** | `Singleton` は毎回同じインスタンスを返します |
| **破棄処理（Disposal）** | `container.dispose()` によりライフサイクルの終了処理を実行します |
| **型安全性** | トークンは型付けされており、`resolve(LOGGER)` は `ILogger` を返します |
| **非同期解決** | 非同期プロバイダー向けに `resolveAsync<T>(token)` を提供します |

## 公開されているエラー型 {#error-types-exposed}

Nexus のエラー階層（`NexusError` → 専用のサブクラス）は以下の通りです。

| エラークラス | 発生条件 |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError` | 無効なプロバイダー登録 |
| `ResolutionError` | 一般的な解決の失敗 |
| `DependencyNotFoundError` | トークンに対応するプロバイダーが未登録 |
| `CircularDependencyError` | コンストラクタの循環依存を検出 |
| `ScopeMismatchError` | より広いスコープ内でより狭いスコープをキャプチャ |
| `NotInjectableError` | クラスに `@Injectable` デコレーターが付与されていない |
| `DuplicateRegistrationError` | 同一の単一トークンに対して複数のプロバイダーを登録 |
| `InvalidProviderError` | プロバイダー定義の形式が不正 |
| `InitializationError` | プロバイダーの構築時に例外が発生 |
| `AsyncResolutionError` | 非同期プロバイダーに対して同期の `resolve()` を呼び出した |
| `ContainerDisposedError` | コンテナ破棄後に解決を試みた |
| `DisposalError` | 終了処理（ティアダウン）中にエラーが発生 |
| `NexusAggregateError` | 複数のエラーが集約された（並列破棄時など） |
| `ModuleError` | モジュールレベルの設定エラー |

## 詳細ページのご案内 {#read-the-deep-pages}

| トピック | 読むべきタイミング |
| --------------------------------------------- | --------------------------------------------------------- |
| [プロバイダー](./providers.md) | プロバイダーの種類と使い分けを知りたいとき |
| [スコープ](./scopes.md) | Transient / Singleton / Scoped / Request の違いを確認したいとき |
| [トークン](./tokens.md) | クラス、シンボル、マルチ、遅延、非同期、オプショナルトークンを扱うとき |
| [マルチインジェクション](./multi-injection.md) | プラグインパターンやミドルウェアチェーンを実装したいとき |
| [コンテキスト注入](./contextual-injection.md) | リクエスト・テナント・環境ごとに実装を切り替えたいとき |
| [ミドルウェア](./middleware.md) | 解決処理そのものをラップしたいとき |
| [循環依存](./circular-dependencies.md) | 循環参照を診断・解消したいとき |
| [DevTools](./devtools.md) | 実行時にコンテナの状態を検査したいとき |
