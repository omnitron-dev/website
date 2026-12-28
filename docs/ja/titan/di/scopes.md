---
sidebar_position: 3
id: "ja/titan/di/scopes"
slug: "/ja/docs/titan/di/scopes"
title: "スコープ"
description: "Transient、Singleton、Scoped、Request — Nexus がインスタンスを再利用するタイミングの決定方法。"
locale: "ja"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# スコープ {#scopes}

スコープとは、「いつ新しいインスタンスを生成するか？」という問いに対するコンテナの答えです。
Nexus には4つのスコープがあります。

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

| スコープ      | 新しいインスタンスの生成単位                       | 用途                                                 |
| ------------- | -------------------------------------------------- | ---------------------------------------------------- |
| `Singleton`   | コンテナごと（アプリ全体で1つ）                    | ステートレスサービス、インフラ（ロガー、DBプール）   |
| `Transient`   | `resolve()` 呼び出しごと（毎回）                   | 軽量な値オブジェクト、ビルダー                       |
| `Scoped`      | 子コンテナスコープごと                             | 機能ごとの状態、リクエストを認識するファクトリ       |
| `Request`     | リクエストスコープごと                             | リクエストごとのデータ — 現在のユーザー、リクエストID |

デフォルトは `Singleton` です。

## Singleton {#singleton}

コンテナのライフタイム全体を通じて1つのインスタンスのみが生成されます。コンテナは初回の `resolve()` の結果をキャッシュし、それ以降のすべての呼び出しで同じインスタンスを返します。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**推奨される用途**: ステートレスサービス、共有インフラ（プール、クライアント、レジストリ）を保持するサービス、構築コストの高いサービス。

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

**推奨される用途**: インスタンス化のコストが低い軽量な値オブジェクト（ビルダー、フォーマッタ、短命な計算オブジェクト）。

**避けるべき用途**: リソース（ファイルハンドル、ソケット、大規模なキャッシュ）を割り当てるサービス。明示的に破棄しない限り、各インスタンスがリークします。

## Scoped {#scoped}

子コンテナスコープごとに1つのインスタンスが生成されます。機能単位やリクエストハンドラ単位で状態を分離するために使用します。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

日々の Titan の開発コードでは、`Scoped` はモジュールレベルのカプセル化と役割が重複します。通常は、そのスコープを所有するモジュール内でプロバイダを宣言し、エクスポートしないことで同じ分離を実現できます。

## Request {#request}

リクエストスコープごとに1つのインスタンスが生成されます。コンテナはリクエストごと（通常は Netron の呼び出しごと）に子スコープを作成し、`Request` スコープのプロバイダはそのスコープと同じ期間だけ生存します。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**推奨される用途**:
- 現在のユーザーの保持（認証ミドルウェアによって設定され、ビジネスロジックから参照される）。
- 1つのリクエスト内の複数ハンドラ間でのトレースコンテキストの引き回し。
- DBモジュールにおけるリクエストごとのトランザクションハンドル。

**避けるべき用途**: 共有インフラ。`Request` スコープのデータベースプールはリクエストごとに新しい接続を作成してしまい、プール本来の目的を損ないます。

## スコープの混在 — 「狭いスコープを広いスコープへ注入しない」ルール {#mixing-scopes--the-narrower-into-wider-rule}

広いスコープのプロバイダは、より狭いスコープのプロバイダに依存**すべきではありません**（たとえば、シングルトンがリクエストスコープのオブジェクトを注入するなど）。

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

理由: シングルトンはアプリ全体を通じて生存します。リクエストスコープのオブジェクトを捕捉してしまうと、そのオブジェクトは本来のスコープを超えて生存し続け、後続のリクエストで古いデータを参照することになります。

> **強制に関する注意:** `@omnitron-dev/titan/nexus` からは `ScopeMismatchError` がエクスポートされていますが、シングルトンがリクエストスコープのプロバイダに依存していても、現在のところコンテナは実行時にそれを検出したりスローしたり**しません**。この境界はコードレビューとテストによって徹底してください。

修正方法: 必要なときに狭いスコープを解決する*ファクトリ*を注入するか、`@Lazy` を使用します（[トークン](./tokens.md)を参照）。

## スコープごとのライフタイム {#lifetime-by-scope}

| スコープ      | 生成タイミング                  | 破棄タイミング                   |
| ------------- | ------------------------------- | -------------------------------- |
| `Singleton`   | 初回の resolve 時               | `container.dispose()`            |
| `Transient`   | 毎回の resolve 時               | 破棄されない（呼び出し側の責任） |
| `Scoped`      | スコープ内での初回 resolve 時   | 子スコープの破棄時               |
| `Request`     | リクエスト内での初回 resolve 時 | リクエスト終了時                 |

`Transient` インスタンスはコンテナによって追跡されません。リソースを保持している場合は、呼び出し側で破棄する必要があります。

## アンチパターン {#anti-patterns}

- **リクエストごとの状態に `Singleton` を使う。** よくあるミスであり、通常は `Request` スコープのコンテキストを注入するサービスで状態をラップすることで修正できます。
- **リソースを保持するサービスに `Transient` を使う。** インスタンスごとにリークが発生します。`Singleton` または明示的なプーリングを使用してください。
- **ステートレスな計算オブジェクトに `Request` を使う。** メリットがないにもかかわらずリクエストごとに新しいインスタンスが生成されるため無駄になります。
