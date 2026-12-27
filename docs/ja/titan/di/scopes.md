---
sidebar_position: 3
id: "ja/titan/di/scopes"
slug: "/ja/docs/titan/di/scopes"
title: "スコープ"
description: "Transient、Singleton、Scoped、Request — Nexus がインスタンスを再利用するタイミングをどのように決定するかを解説します。"
locale: "ja"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# スコープ {#scopes}

スコープとは、「いつ新しいインスタンスを生成するか」という問いに対するコンテナの答えです。Nexus には 4 つのスコープがあります。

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

| スコープ      | 新しいインスタンスの生成単位                       | 用途                                                       |
| ------------- | -------------------------------------------------- | ---------------------------------------------------------- |
| `Singleton`   | コンテナごと（アプリ全体で 1 つ）                  | ステートレスなサービス、インフラ（ロガー、DB プールなど）  |
| `Transient`   | `resolve()` 呼び出しごと（毎回）                   | 軽量な値オブジェクト、ビルダー                             |
| `Scoped`      | 子コンテナスコープごと                             | 機能ごとの状態、リクエストを意識したファクトリ             |
| `Request`     | リクエストスコープごと                             | リクエストごとのデータ（現在のユーザー、リクエスト ID など）|

`Singleton` がデフォルトです。

## Singleton {#singleton}

コンテナのライフタイム全体で 1 つのインスタンスを共有します。コンテナは最初の `resolve()` の結果をキャッシュし、それ以降のすべての呼び出しで同じインスタンスを返します。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**適した用途**: ステートレスなサービス、共有インフラストラクチャ（プール、クライアント、レジストリなど）を保持するサービス、構築コストの高いサービス。

**避けるべき用途**: リクエストごとの状態（現在のユーザー、トランザクションハンドルなど）を保持するサービス。代わりに `Request` を使用してください。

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

**適した用途**: インスタンス化のコストが低い軽量な値オブジェクト（ビルダー、フォーマッター、短命な計算処理など）。

**避けるべき用途**: リソースを割り当てるサービス（ファイルハンドル、ソケット、大規模なキャッシュなど）。明示的に破棄しない限り、各インスタンスがリークします。

## Scoped {#scoped}

子コンテナスコープごとに 1 つのインスタンスを生成します。機能ごと、またはリクエストハンドラーごとに状態を分離するために使用します。

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

日常的な Titan のコードでは、`Scoped` はモジュールレベルのカプセル化と役割が重複します。通常は、そのスコープを所有するモジュール内でプロバイダーを宣言し、エクスポートしないことで同じ分離を実現できます。

## Request {#request}

リクエストスコープごとに 1 つのインスタンスを生成します。コンテナはリクエストごと（通常は Netron の呼び出しごと）に子スコープを作成し、`Request` スコープのプロバイダーはそのスコープとまったく同じ期間だけ存続します。

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**適した用途**:
- 現在のユーザーの保持（認証ミドルウェアで設定し、ビジネスロジックから読み取る場合）。
- 1 つのリクエスト内のハンドラー間でトレースコンテキストを引き回す場合。
- DB モジュールにおけるリクエストごとのトランザクションハンドル。

**避けるべき用途**: 共有インフラストラクチャ。`Request` スコープのデータベースプールにすると、リクエストごとに新しい接続が作成されてしまい、プール本来の目的が失われてしまいます。

## スコープの混在 — 「狭いスコープを広いスコープに注入しない」ルール {#mixing-scopes--the-narrower-into-wider-rule}

より広いスコープを持つプロバイダーは、より狭いスコープを持つプロバイダーに**依存してはなりません**。これに違反すると `ScopeMismatchError` が発生します。

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

理由: シングルトンはアプリ全体を通して存続します。リクエストスコープのオブジェクトを捕捉してしまうと、そのオブジェクトが本来のスコープを超えて生き残り、後続のリクエストが古いデータを参照することになります。

解決策: 必要に応じて狭いスコープを解決する*ファクトリ*を注入するか、`Lazy` を使用してください（[トークン](./tokens.md)を参照）。

## スコープごとのライフタイム {#lifetime-by-scope}

| スコープ      | 生成タイミング                | 破棄タイミング                                      |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | 初回解決時                    | `container.dispose()` 呼び出し時                    |
| `Transient`   | 解決ごと（毎回）              | 自動破棄なし（呼び出し側の責任）                    |
| `Scoped`      | スコープ内での初回解決時      | 子スコープの破棄時                                  |
| `Request`     | リクエスト内での初回解決時    | リクエスト終了時                                    |

`Transient` インスタンスはコンテナによって追跡されません。リソースを保持している場合は、呼び出し側が破棄する必要があります。

## アンチパターン {#anti-patterns}

- **リクエストごとの状態に `Singleton` を使う。** よくある間違いですが、通常は `Request` スコープのコンテキストを注入するサービスで状態をラップすることで修正できます。
- **リソースを保持するサービスに `Transient` を使う。** インスタンスごとにリソースがリークします。`Singleton` または明示的なプーリングを使用してください。
- **ステートレスな計算処理に `Request` を使う。** メリットがないにもかかわらずリクエストごとに新しいインスタンスが生成されるため、リソースの無駄になります。
