---
sidebar_position: 3
id: "ja/titan/di/scopes"
slug: "/ja/docs/titan/di/scopes"
title: "スコープ"
description: "Transient、Singleton、Scoped、Request — Nexus がインスタンスを再利用するタイミングを決定する仕組み。"
locale: "ja"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# スコープ {#scopes}

スコープとは、「いつ新しいインスタンスを生成するか？」に対するコンテナの答えです。Nexus には次の 4 種類があります。

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| スコープ | 新しいインスタンスの生成単位 | 用途 |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton` | コンテナごと（アプリ全体で 1 つ） | ステートレスサービス、インフラ（ロガー、DB プール） |
| `Transient` | `resolve()` 呼び出しごと（毎回） | 軽量な値オブジェクト、ビルダー |
| `Scoped` | 子コンテナスコープごと | 機能ごとの状態、リクエストを認識するファクトリ |
| `Request` | リクエストスコープごと | リクエストごとのデータ — 現在のユーザー、リクエスト ID |

デフォルトは `Singleton` です。スコープの優先順位は、明示的なプロバイダの `scope` > クラスデコレータのメタデータ > 登録オプション（`useValue` は常に指定された値をそのまま返します）の順になります。並行する非同期解決では、進行中の Promise が `(scopeId, registration)` ごとに分割されるため、異なるスコープ間で保留中の Promise が共有されることはありません。

## Singleton {#singleton}

コンテナのライフタイム全体で 1 つのインスタンスが共有されます。コンテナは最初の `resolve()` の結果をキャッシュし、以降の呼び出しでは毎回そのインスタンスを返します。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**適している用途**: ステートレスサービス、共有インフラ（プール、クライアント、レジストリ）を保持するサービス、生成コストが高いサービス。

**避けるべき用途**: リクエストごとの状態（現在のユーザー、トランザクションハンドル）を保持するサービス。代わりに `Request` を使用してください。

## Transient {#transient}

コンテナがトークンを解決するたびに新しいインスタンスを生成します。

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**適している用途**: インスタンス化のコストが低い軽量な値オブジェクト（ビルダー、フォーマッタ、短命な計算処理など）。

**避けるべき用途**: リソース（ファイルハンドル、ソケット、大規模なキャッシュ）を割り当てるサービス。明示的に破棄しない限り、インスタンスごとにリークが発生します。

## Scoped {#scoped}

子コンテナスコープごとに 1 つのインスタンスが生成されます。機能単位またはリクエストハンドラ単位で状態を分離するために使用します。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

日常的な Titan のコードでは、`Scoped` はモジュールレベルのカプセル化と役割が重複します。通常は、そのスコープを所有するモジュール内でプロバイダを宣言し、エクスポートしないことで同じ分離を実現できます。

## Request {#request}

リクエストスコープごとに 1 つのインスタンスが生成されます。コンテナはリクエストごと（通常は Netron 呼び出しごと）に子スコープを作成し、`Request` スコープのプロバイダはそのスコープと同じ期間だけ存続します。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**適している用途**:
- 現在のユーザーの保持（認証ミドルウェアで設定し、ビジネスロジックで読み取る）。
- 1 つのリクエスト内のハンドラ間でトレースコンテキストを引き回す処理。
- DB モジュールにおけるリクエストごとのトランザクションハンドル。

**避けるべき用途**: 共有インフラ。`Request` スコープのデータベースプールにすると、リクエストごとに新しい接続が作成されてしまい、プール本来の目的が失われます。

## スコープの混在 —「狭いスコープを広いスコープへ注入しない」ルール {#mixing-scopes--the-narrower-into-wider-rule}

より広いスコープのプロバイダは、より狭いスコープのプロバイダに依存**すべきではありません**（たとえば、シングルトンにリクエストスコープのオブジェクトを注入するなど）。

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

理由: シングルトンはアプリ全体を通して存続します。リクエストスコープのオブジェクトをキャプチャしてしまうと、そのオブジェクトが本来のスコープを超えて存続し、後続のリクエストが古いデータを参照することになります。

> **強制適用に関する注意:** `ScopeMismatchError` は `@omnitron-dev/titan/nexus` からエクスポートされていますが、現在のコンテナは、シングルトンがリクエストスコープのプロバイダに依存している場合に実行時の検出や例外のスローを**行いません**。この境界はコードレビューとテストによって徹底してください。

対処法: 必要なタイミングで狭いスコープを解決する*ファクトリ*を注入するか、`@Lazy` を使用してください（[トークン](./tokens.md)を参照）。

## スコープごとのライフタイム {#lifetime-by-scope}

| スコープ | 生成タイミング | 破棄タイミング |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton` | 初回解決時 | `container.dispose()` |
| `Transient` | 解決のたび | 自動では破棄されない（呼び出し側の責任） |
| `Scoped` | スコープ内での初回解決時 | 子スコープの破棄時 |
| `Request` | リクエスト内での初回解決時 | リクエスト終了時 |

`Transient` インスタンスはコンテナによって追跡されません。リソースを保持している場合は、呼び出し側で破棄する必要があります。

## アンチパターン {#anti-patterns}

- **リクエストごとの状態に `Singleton` を使う。** よくあるミスです。通常は、`Request` スコープのコンテキストを注入するサービスで状態をラップすることで解決します。
- **リソースを保持するサービスに `Transient` を使う。** インスタンスごとにリークが発生します。`Singleton` または明示的なプーリングを使用してください。
- **ステートレスな計算処理に `Request` を使う。** リクエストごとに新しいインスタンスが作られるだけでメリットがなく、無駄になります。
