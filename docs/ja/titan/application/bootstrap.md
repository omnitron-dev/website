---
sidebar_position: 1
id: "ja/titan/application/bootstrap"
slug: "/ja/docs/titan/application/bootstrap"
title: "ブートストラップ"
description: "Application.create と start が実際にどのように実行されるかを解説します。"
locale: "ja"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# ブートストラップ {#bootstrap}

ブートストラップは、「クラスを持っている」状態から「サービスが稼働している」状態への橋渡しとなるプロセスです。以下の3つのステップを順番に実行します。

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## ステップ 1 — `Application.create(...)` {#step-1--applicationcreate}

2つのオーバーロードがあります。

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

関連するヘルパーは次のとおりです。

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` は `Application.create` ではありません。** パッケージルートからエクスポートされている `createApp` は、コンストラクタ（`new Application(options)`）に対する薄い同期ラッパーです。メインモジュールやコアモジュールの登録、自動検出は**行いません**。これらは非同期の `Application.create` ファクトリ内（または `start()` 時に遅延実行）で行われます。最初から完全なワイヤリングを行いたい場合は、`Application.create({ modules: [...] })` を使用してください。（`@omnitron-dev/titan/application` の Simple API には `Application.create` にバインドされた別の `createApp` がありますが、ルートバレルからエクスポートされているものは同期版です。）

`create` の内部で行われる処理は次のとおりです。

1. **Application インスタンスの生成** — `new Application(options)` により、コンテナ、ライフサイクルステートマシン、モジュールレジストリ、およびシャットダウンコーディネーターを備えたインスタンスを構築します。
2. **メインモジュールの登録** — 第1引数としてモジュールクラスを渡した場合、そのモジュールが登録されます。
3. **コアモジュール** — `disableCoreModules: true` が指定されていない限り、`ConfigModule` と `LoggerModule` が登録されます。
4. **自動検出（Auto-discovery）** — `autoDiscovery: true` または `scanPaths` が設定されている場合、ファイルシステムからモジュールが検出されます（デフォルトではオフです）。
5. **追加モジュール** — 次に `options.modules` 内のモジュールが登録され、`options.imports` 内のモジュールがトークンによってインポートされます。
6. **ルートレベルのプロバイダー** — `options.providers` が設定されている場合、合成ルートモジュールがそれらをラップし、各プロバイダーをコンテナに登録します。
7. **イーガーシングルトン初期化** — `container.eagerlyInitialize()` が実行され、ライフサイクルフックが発火する際にモジュール間の依存関係を解決できるようになります。

`create` が返った時点では、コンテナのワイヤリングは完全に完了していますが、**ライフサイクルフックはまだ1つも発火していません**。状態は `Created` です。

## ステップ 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

以下の処理が順番に実行されます。

1. **状態遷移** — `Created → Starting`。ライフサイクルステートマシンが制御を引き継ぎます。
2. **`onInit` フェーズ** — `OnInit` を実装している（または `@PostConstruct` メソッドを持つ）すべてのプロバイダーが**依存関係順**に実行されます。
3. **`onStart` フェーズ** — `OnStart` を実装しているすべてのプロバイダーが依存関係順に実行されます。ほとんどのモジュールはこのフェーズで外部接続を開きます。
4. **状態遷移** — `Starting → Started`。

`start` が解決された後、すべてのプロバイダーで `onInit` と `onStart` が呼び出された状態になります。アプリケーションは**稼働中（live）**となります。

> **実装上の注意** 上記のフェーズはフレームワークが保証する*契約（コントラクト）*であり、`_doStart` 内部の呼び出し順序を文字通り 1 対 1 で表したものではありません。実際には、Nexus コンテナはほとんどのプロバイダーの `onInit` / `@PostConstruct` フックを `Application.create` 内で実行されるイーガーシングルトン初期化中に発火させ（さらに `start` の末尾で最終的な `container.initialize()` スイープを実行し）、モジュールの `onStart` フックを `start` 中に実行します。確実に保証されているのは、各プロバイダーの `onInit` が自身の `onStart` より前に完了すること、および両方が依存関係順を尊重することです。無関係なプロバイダー同士のフェーズが実時間でどのように交互に実行されるかには依存しないでください。

いずれかのフェーズで失敗すると起動が中止され、`onStart` に到達したモジュールは（逆順で）`onStop` を介してロールバックされ、コンテナが破棄されて状態が `Failed` に遷移し、元のエラーで拒否（reject）されます。

## ステップ 3 — 実行中 {#step-3--running}

`start` と `stop` の間、アプリケーション自体はほとんど何もしません。カーネルは以下のイベントを待機します。

- `stop()` の呼び出し。
- バインドされた OS シグナル（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- キャッチされない例外または処理されない拒否（設定可能）。

これらのいずれかが発火すると、カーネルは `Stopping` に遷移し、シャットダウンコーディネーターを実行します（[シャットダウン](./shutdown.md)を参照）。

## 便利なバリエーション {#useful-variants}

### `createAndStartApp` — 両方の呼び出しをまとめて行いたい場合 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

シグネチャ（実際のソースより）：

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

この関数は `createApp(...)` を呼び出し、リスト内のすべてのモジュールを `app.use()` で登録してから `app.start()` を待機します。中間の `Created` 状態が不要な場合に使用してください。

### `titan()` — 最もシンプルなエントリーポイント {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` の Simple API（パッケージのデフォルトエクスポートとして再エクスポートされています）はすべてをラップします。

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

スマートなデフォルト設定が適用されます：開発環境では整形済み（pretty）ロギング、本番環境では JSON ロギング、グレースフルシャットダウン有効、スキャンパス設定済み。プロトタイプや小規模なアプリに使用してください。本番スタックでは、設定が明示的に見えるように `Application.create` を明示的に使用してください。

## ブートストラップの診断 {#bootstrap-diagnostics}

構造化ログで各フェーズを確認するには、`debug: true` または `logging: { level: 'debug' }` を設定してください。ライフサイクルの順序を追跡するには、`phase` および `provider` フィールドを確認します。

## アンチパターン {#anti-patterns}

- **`start` を2回呼び出すこと。** 最初の起動が成功した後は no-op になりますが、べき等性に依存するとバグが隠れてしまいます。
- **コンストラクタからログ出力すること。** コンストラクタはコンテナの解決中、`LoggerModule` が完全に起動する前に実行されます。代わりに `onInit` または `onStart` を使用してください。
- **コンストラクタ内で接続を開くこと。** コンストラクタは軽量であるべきです。コストの高いリソースは `onStart` で開いてください。
- **`start` のエラーをキャッチして続行すること。** `start` に失敗するとアプリは `Failed` 状態のままになります。エラーを再スローし、スーパーバイザーにプロセスを再起動させてください。
