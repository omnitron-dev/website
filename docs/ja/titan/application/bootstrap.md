---
sidebar_position: 1
id: "ja/titan/application/bootstrap"
slug: "/ja/docs/titan/application/bootstrap"
title: "ブートストラップ"
description: "Application.create と start が実際にどのように実行されるかを解説します。"
locale: "ja"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# ブートストラップ {#bootstrap}

ブートストラップは、「クラスがある」状態と「稼働中のサービスがある」状態をつなぐ架け橋です。以下の 3 つのステップをこの順序で実行します。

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

2 つのオーバーロードがあります：

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

関連するヘルパー：

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` は `Application.create` ではありません。** パッケージルートと `@omnitron-dev/titan/application` の両方が、コンストラクタ（`new Application(options)`）に対する同じ薄い同期ラッパーである `createApp` をエクスポートしています。これはメインモジュールやコアモジュールの登録、自動検出（auto-discovery）を**行いません**。それらは非同期の `Application.create` ファクトリ内（または `start()` 中に遅延実行）で行われます。最初からすべての配線を完了させたい場合は、`Application.create({ modules: [...] })` を使用してください。

`create` の内部で実行される処理：

1. **Application インスタンス** — `new Application(options)` が、コンテナ、ライフサイクルステートマシン、モジュールレジストリ、およびシャットダウンコーディネーターを備えたインスタンスを構築します。
2. **メインモジュールの登録** — 第 1 引数にモジュールクラスを渡した場合、それが登録されます。
3. **コアサービス** — `disableCoreModules: true` が指定されていない限り、`ConfigModule`、`LoggerModule`、**および**シングルトンの `Netron` インスタンス（`NETRON_TOKEN`、`config.netron` から設定）が登録されます。
4. **自動検出（Auto-discovery）** — `autoDiscovery: true` または `scanPaths` が設定されている場合、ファイルシステムからモジュールが検出されます（デフォルトではオフです）。
5. **追加モジュール** — `options.modules` に含まれるものが次に登録され、`options.imports` に含まれるものはトークンによってインポートされます。
6. **ルートレベルのプロバイダー** — `options.providers` が設定されている場合、各 `[token, providerDef]` タプルがコンテナに直接登録されます（`{ override: true }` なしで登録されるため、既存のモジュールトークンと競合すると `DuplicateRegistrationError` がスローされます）。
7. **Eager シングルトンの初期化** — `container.eagerlyInitialize()` が実行され、eager シングルトンを解決します（ここで `@PostConstruct` / `onInit()` フックが実行されます。eager プロバイダーの `onInit()` が例外をスローした場合、`app.start()` に到達する前に `Application.create()` 自体がリジェクトされます）。

`create` が返ると、コンテナの配線と eager プロバイダーの初期化は完了していますが、モジュールの `onStart` フックはまだ発火していません。この時点の状態は `Created` です。

## ステップ 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

以下の順序で処理が実行されます：

1. **状態遷移** — `Created → Starting`。ライフサイクルステートマシンが制御を引き継ぎます。
2. **`onInit` フェーズ（プロバイダー）** — eager シングルトンプロバイダーは、`Application.create()` の `eagerlyInitialize()` 中に**依存関係の順序**でフェイルファストの `onInit` / `@PostConstruct` をすでに実行しています。`start()` の最後に、`container.initialize()` が残りの未初期化フックを `Promise.all` で並行してスイープ実行します（フックのエラーは起動を中断せずに捕捉・ログ出力されます）。
3. **`onStart` フェーズ（モジュールとアプリフック）** — `onStart(app)` を実装している登録済みの各 `@Module` クラスがモジュールの依存関係順で実行され、続いて `app.onStart()` コールバックが実行されます。（Nexus DI は個々の `@Injectable()` / `@Service()` プロバイダーに対して `onStart()` を**呼び出しません**。[ライフサイクル](./lifecycle.md) を参照してください。）
4. **状態遷移** — `Starting → Started`。

`start` が解決されると、プロバイダーの `onInit` とモジュールの `onStart` の実行が完了した状態になります。アプリケーションは**稼働中（live）**です。

> **実装上の注意：** フェイルファストかつ依存関係順で行われるプロバイダーの `onInit` / `@PostConstruct` は、`Application.create()` の `eagerlyInitialize()` 中に実行されます。一方、`start()` の末尾で行われる `container.initialize()` のスイープは、残りの未初期化フックを `Promise.all` により並行して呼び出し、起動を中断することなくエラーをログに出力します。モジュールの `onStart(app)` フックは、`start()` 中に依存関係順で逐次実行されます。確実に期待できる動作として、eager シングルトンはモジュールの `onStart` が実行される前に依存関係順で `onInit` を完了します。無関係なプロバイダー同士のフェーズの絶対的な実時間上の実行順序（インターリーブ）には依存しないでください。

いずれかのフェーズで失敗すると起動は中断され、`onStart` まで到達したモジュールを（逆順で）それぞれの `onStop` によってロールバックし、コンテナを破棄して `Failed` 状態へ遷移し、元のエラーでリジェクトします。

## ステップ 3 — 実行中 {#step-3--running}

`start` と `stop` の間、アプリケーション自体はほとんど何もしません。カーネルは以下のイベントを待機します：

- `stop()` の呼び出し。
- バインドされた OS シグナル（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- キャッチされない例外（uncaught exception）または未処理のリジェクト（unhandled rejection）（設定可能）。

これらのいずれかが発生すると、カーネルは `Stopping` へ遷移し、シャットダウンコーディネーターを実行します（[シャットダウン](./shutdown.md) を参照）。

## 便利なバリエーション {#useful-variants}

### `createAndStartApp` — 両方の呼び出しをまとめて行いたい場合 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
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

この関数は `createApp(...)` を呼び出し、リスト内の各 `IModule` インスタンスを `app.use()` で登録してから、`app.start()` を await します。ここには（クラスコンストラクタではなく）インスタンス化された `IModule` オブジェクトを渡してください。`@Module` デコレータが付いたクラスや動的モジュール（`forRoot()`）の場合は、`Application.create({ modules: [AppModule] })` に続けて `await app.start()` を使用してください。すでに `IModule` インスタンスが手元にあり、中間の `Created` 状態が不要な場合に `createAndStartApp` を使用します。

### `titan()` — 最もシンプルなエントリーポイント {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` の Simple API（`@omnitron-dev/titan/application` のデフォルトエクスポート。パッケージルート `@omnitron-dev/titan` にはデフォルトエクスポートはありません）は、すべてをラップします：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

スマートなデフォルト設定が用意されています：開発環境では見やすいログ出力（pretty logging）、本番環境では JSON 出力、グレースフルシャットダウンの有効化、スキャンパスの設定などです。プロトタイプや小規模なアプリに使用してください。本番環境のスタックでは、設定内容が明確に把握できるよう `Application.create` を明示的に使用してください。

## ブートストラップの診断 {#bootstrap-diagnostics}

構造化ログで各フェーズを確認するには、`debug: true` または `logging: { level: 'debug' }` を設定してください。ライフサイクルの実行順序を追跡するには、`phase` および `provider` フィールドを確認します。

## アンチパターン {#anti-patterns}

- **`start` を 2 回呼び出すこと。** いったん `app.state === 'started'` になると、2 回目の `app.start()` 呼び出しは `Conflict`（`409` — `'Application is already started or starting'`）をスローします。アプリがまだ `Starting` の間に並行して行われた呼び出しのみが、実行中の start Promise に合流（coalesce）します。
- **コンストラクタからログ出力すること。** コンストラクタはコンテナの解決中、すなわち `LoggerModule` が完全に起動する前に実行されます。代わりに `onInit` または `onStart` を使用してください。
- **コンストラクタ内で接続を開くこと。** コンストラクタの負荷は軽く保つべきです。コストの高いリソースは `onStart` で開いてください。
- **`start` のエラーをキャッチして処理を続行すること。** `start` に失敗するとアプリは `Failed` 状態になります。エラーを再スローして、スーパーバイザーにプロセスを再起動させてください。
