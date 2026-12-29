---
sidebar_position: 1
id: "ja/titan/application/bootstrap"
slug: "/ja/docs/titan/application/bootstrap"
title: "ブートストラップ"
description: "Application.create と start が実際にどのように実行されるかを解説します。"
locale: "ja"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# ブートストラップ {#bootstrap}

ブートストラップは、「クラスがある」状態と「サービスが稼働している」状態をつなぐ架け橋です。次の 3 つのステップをこの順序で実行します。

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

オーバーロードは 2 つあります。

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

関連ヘルパー：

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` は `Application.create` ではありません。** パッケージルートと
> `@omnitron-dev/titan/application` のどちらも、コンストラクタ（`new Application(options)`）を薄くラップした
> 同じ同期的な `createApp` をエクスポートしています。これはメインモジュールやコアモジュールの登録、
> 自動検出（auto-discovery）を**行いません**。それらは非同期の `Application.create` ファクトリ内
> （または `start()` 中に遅延して）実行されます。最初から完全なワイヤリングを行いたい場合は
> `Application.create({ modules: [...] })` を使用してください。

`create` 内部で実行される処理：

1. **Application インスタンス** — `new Application(options)` が、コンテナ、
   ライフサイクル状態マシン、モジュールレジストリ、シャットダウンコーディネータを備えた
   インスタンスを構築します。
2. **メインモジュールの登録** — 第 1 引数にモジュールクラスを渡した場合、それが登録されます。
3. **コアモジュール** — `disableCoreModules: true` が指定されていない限り、
   `ConfigModule` と `LoggerModule` が登録されます。
4. **自動検出** — `autoDiscovery: true` または `scanPaths` が設定されている場合、
   ファイルシステムからモジュールが検出されます（デフォルトではオフです）。
5. **追加モジュール** — 次に `options.modules` に含まれるものが登録され、
   `options.imports` に含まれるものはトークンによってインポートされます。
6. **ルートレベルのプロバイダ** — `options.providers` が設定されている場合、
   合成ルートモジュールがそれらをラップし、それぞれをコンテナに登録します。
7. **イーガーシングルトン初期化** — `container.eagerlyInitialize()` が実行され、
   ライフサイクルフックが発火する時点でモジュール間の依存関係を解決できるようになります。

`create` が返った時点では、コンテナのワイヤリングは完了していますが、**ライフサイクルフックは
まだ 1 つも発火していません**。状態は `Created` です。

## ステップ 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

順番に実行される処理：

1. **状態遷移** — `Created → Starting`。ライフサイクル状態マシンが制御を引き継ぎます。
2. **`onInit` フェーズ（プロバイダ）** — `OnInit` を実装している（または `@PostConstruct` メソッドを持つ）
   すべてのプロバイダが**依存関係順**に実行されます。
3. **`onStart` フェーズ（モジュールおよびアプリフック）** — `onStart(app)` を実装している
   登録済みのすべての `@Module` クラスがモジュールの依存関係順に実行され、続いて
   `app.onStart()` コールバックが実行されます。（Nexus DI は個々の `@Injectable()` / `@Service()`
   プロバイダに対して `onStart()` を呼び出し**ません** — [ライフサイクル](./lifecycle.md) を参照してください。）
4. **状態遷移** — `Starting → Started`。

`start` が解決されると、プロバイダは `onInit` を、モジュールは `onStart` を実行し終えた状態になります。
アプリケーションは**稼働中（live）**です。

> **実装上の注意。** 上記のフェーズはフレームワークが保証する*コントラクト*であり、
> `_doStart` 内部の呼び出し順序を文字通り 1 対 1 で表したものではありません。
> 実際には、Nexus コンテナはほとんどのプロバイダの `onInit` / `@PostConstruct` フックを
> `Application.create` 内で実行されるイーガーシングルトン初期化時（および `start` 末尾の
> 最終的な `container.initialize()` スイープ時）に発火させ、モジュールの `onStart` フックを
> `start` 中に実行します。信頼できる保証は、あるプロバイダの `onInit` は自身の `onStart` より前に
> 完了すること、そしてどちらも依存関係順に従うことです。無関係なプロバイダ間のフェーズにおける
> 絶対的な実時間上のインターリーブ（前後関係）には依存しないでください。

いずれかのフェーズで失敗が発生すると起動は中断され、`onStart` に到達していたモジュールが
（逆順に）それぞれの `onStop` によってロールバックされ、コンテナが破棄され、状態が `Failed` に遷移し、
元のエラーで reject されます。

## ステップ 3 — 稼働中 {#step-3--running}

`start` から `stop` までの間、アプリケーション自体はほとんど何もしません。
カーネルは次のイベントを待機してリッスンします。

- `stop()` の呼び出し。
- バインドされた OS シグナル（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- キャッチされない例外（uncaught exception）または未処理の Promise 拒否（unhandled rejection）（設定可能）。

これらのいずれかが発生すると、カーネルは `Stopping` に遷移し、
シャットダウンコーディネータを実行します（[シャットダウン](./shutdown.md) を参照してください）。

## 便利なバリアント {#useful-variants}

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

この関数は `createApp(...)` を呼び出し、リスト内のすべてのモジュールを
`app.use()` で登録してから `app.start()` を待機します。中間の `Created` 状態が
不要な場合に使用してください。

### `titan()` — 最もシンプルなエントリポイント {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` の Simple API（`@omnitron-dev/titan/application` の
デフォルトエクスポート。パッケージルート `@omnitron-dev/titan` にはデフォルトエクスポートはありません）は
すべてをラップします。

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

スマートなデフォルト設定が適用されます。開発環境では整形ログ、本番環境では JSON ログ、
グレースフルシャットダウン有効、スキャンパス設定済みとなります。プロトタイプや小規模なアプリに
使用してください。本番スタックでは、構成が明示的に見えるように `Application.create` を
明示的に使用してください。

## ブートストラップの診断 {#bootstrap-diagnostics}

`debug: true` または `logging: { level: 'debug' }` を設定すると、
構造化ログで各フェーズを確認できます。ライフサイクルの順序を追跡するには、
`phase` フィールドと `provider` フィールドを確認してください。

## アンチパターン {#anti-patterns}

- **`start` を 2 回呼び出す。** 最初の起動が成功した後は何もしない（no-op）動作になりますが、
  べき等性に依存するとバグが隠れてしまいます。
- **コンストラクタからログを出力する。** コンストラクタはコンテナの解決中、つまり
  `LoggerModule` が完全に起動する前に実行されます。代わりに `onInit` または `onStart` を
  使用してください。
- **コンストラクタで接続を開く。** コンストラクタは軽量であるべきです。
  コストの高いリソースは `onStart` で開いてください。
- **`start` のエラーをキャッチして続行する。** `start` に失敗すると、アプリは
  `Failed` 状態のままになります。エラーを再スローし、スーパーバイザにプロセスを
  再起動させてください。
