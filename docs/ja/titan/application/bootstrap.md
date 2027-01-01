---
sidebar_position: 1
id: "ja/titan/application/bootstrap"
slug: "/ja/docs/titan/application/bootstrap"
title: "ブートストラップ"
description: "Application.create + start が実際にどのように実行されるか。"
locale: "ja"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# ブートストラップ {#bootstrap}

ブートストラップは、「クラスを持っている状態」と「サービスが稼働している状態」をつなぐ架け橋です。次の順序で 3 つのステップを実行します。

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

2 つのオーバーロードがあります。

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

> **`createApp` は `Application.create` とは異なります。** パッケージルートと
> `@omnitron-dev/titan/application` の両方が、コンストラクタ（`new Application(options)`）を
> ラップする同じ薄い同期関数 `createApp` をエクスポートしています。この関数は、メインモジュールや
> コアモジュールの登録、自動検出の実行を**行いません**。これらは非同期の `Application.create`
> ファクトリ内（または `start()` 実行時に遅延して）行われます。最初から完全なワイヤリングを
> 行いたい場合は、`Application.create({ modules: [...] })` を使用してください。

`create` の内部で実行される処理：

1. **Application インスタンスの生成** — `new Application(options)` により、
   コンテナ、ライフサイクル状態マシン、モジュールレジストリ、およびシャットダウン
   コーディネーターを備えたインスタンスが構築されます。
2. **メインモジュールの登録** — 第 1 引数にモジュールクラスを渡した場合、
   そのモジュールが登録されます。
3. **コアサービス** — `disableCoreModules: true` が指定されていない限り、
   `ConfigModule`、`LoggerModule`、**および**シングルトンの `Netron` インスタンス
   （`NETRON_TOKEN`、`config.netron` から設定）が登録されます。
4. **自動検出** — `autoDiscovery: true` または `scanPaths` が設定されている場合、
   ファイルシステムからモジュールが検出されます（デフォルトではオフです）。
5. **追加モジュール** — `options.modules` に指定されたモジュールが次に登録され、
   `options.imports` に指定されたものはトークンによってインポートされます。
6. **ルートレベルのプロバイダー** — `options.providers` が設定されている場合、
   各 `[token, providerDef]` タプルがコンテナに直接登録されます
   （`{ override: true }` なしで登録されるため、既存のモジュールトークンと衝突すると
   `DuplicateRegistrationError` がスローされます）。
7. **イーガーシングルトンの初期化** — `container.eagerlyInitialize()` が実行され、
   イーガーシングルトンが解決されます（この時点で `@PostConstruct` / `onInit()`
   フックが実行されます。イーガープロバイダーの `onInit()` が例外をスローした場合、
   `app.start()` に到達する前に `Application.create()` 自体が reject されます）。

`create` が返されると、コンテナのワイヤリングとイーガープロバイダーの初期化は
完了していますが、モジュールの `onStart` フックはまだ発火していません。
この時点の状態は `Created` です。

## ステップ 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

順番に実行される処理：

1. **状態遷移** — `Created → Starting`。ライフサイクル状態マシンが制御を
   引き継ぎます。
2. **`onInit` フェーズ（プロバイダー）** — `OnInit` を実装している（または
   `@PostConstruct` メソッドを持つ）すべてのプロバイダーが**依存関係順**に実行されます。
3. **`onStart` フェーズ（モジュールおよびアプリフック）** — `onStart(app)` を実装している
   登録済みのすべての `@Module` クラスがモジュールの依存関係順に実行され、続いて
   `app.onStart()` コールバックが実行されます。（Nexus DI は個別の `@Injectable()` /
   `@Service()` プロバイダーに対して `onStart()` を呼び出し**ません**。[ライフサイクル](./lifecycle.md)を
   参照してください。）
4. **状態遷移** — `Starting → Started`。

`start` が解決されると、プロバイダーの `onInit` とモジュールの `onStart` の
実行が完了し、アプリケーションは**稼働状態（live）**になります。

> **実装上の注意。** 上記のフェーズはフレームワークが保証する*契約（コントラクト）*であり、
> `_doStart` 内部の呼び出し順序と文字どおり 1 対 1 で一致するものではありません。実際には、
> Nexus コンテナはプロバイダーのほとんどの `onInit` / `@PostConstruct` フックを
> `Application.create` 内で実行されるイーガーシングルトンの初期化時に発火し
> （さらに `start` の末尾で最終的な `container.initialize()` スイープを実行します）、
> 一方でモジュールの `onStart` フックは `start` 中に実行されます。保証されているのは、
> 各プロバイダーの `onInit` が自身の `onStart` より前に完了すること、そして両方が
> 依存関係順を尊重することです。無関係なプロバイダーのフェーズ間における絶対的な
> 実行時刻のインターリーブには依存しないでください。

いずれかのフェーズで失敗が発生すると、起動は中断され、`onStart` に到達したモジュールが
（逆順で）それぞれの `onStop` を通じてロールバックされ、コンテナが破棄されて
`Failed` 状態へ遷移し、元のエラーで reject されます。

## ステップ 3 — 実行中 {#step-3--running}

`start` から `stop` までの間、アプリケーション自体はほとんど何もしません。
カーネルは次のイベントを待機・監視します。

- `stop()` の呼び出し。
- バインドされた OS シグナル（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- キャッチされない例外（uncaught exception）または処理されない拒否（unhandled rejection）（設定可能）。

これらのいずれかが発生すると、カーネルは `Stopping` 状態に遷移し、
シャットダウンコーディネーターを実行します（[シャットダウン](./shutdown.md)を参照）。

## 便利なバリエーション {#useful-variants}

### `createAndStartApp` — 両方の呼び出しをまとめたい場合 {#createandstartapp--when-you-want-both-calls-together}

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
`app.use()` で登録してから、`app.start()` を await します。中間の
`Created` 状態が不要な場合に使用します。

### `titan()` — 最もシンプルなエントリーポイント {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` にある Simple API（`@omnitron-dev/titan/application` の
デフォルトエクスポート。パッケージルート `@omnitron-dev/titan` にはデフォルトエクスポートは
ありません）は、すべてをラップしています。

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

スマートなデフォルト設定が組み込まれています。開発環境では整形されたログ出力、
本番環境では JSON 出力、グレースフルシャットダウンの有効化、スキャンパスの設定などが
行われます。プロトタイプや小規模なアプリケーションに使用してください。本番スタックでは、
設定内容が明確に把握できるよう `Application.create` を明示的に使用してください。

## ブートストラップの診断 {#bootstrap-diagnostics}

構造化ログで各フェーズを確認するには、`debug: true` または
`logging: { level: 'debug' }` を設定します。ライフサイクルの実行順序を追跡するには、
`phase` および `provider` フィールドを確認してください。

## アンチパターン {#anti-patterns}

- **`start` を 2 回呼び出す。** `app.state === 'started'` になった後に 2 回目の
  `app.start()` を呼び出すと、`Conflict`（`409` —
  `'Application is already started or starting'`）がスローされます。アプリがまだ
  `Starting` 状態にある間の同時呼び出しのみが、進行中の起動 Promise に統合されます。
- **コンストラクタ内でのログ出力。** コンストラクタは、`LoggerModule` が完全に起動する前の
  コンテナ解決時に実行されます。代わりに `onInit` または `onStart` を使用してください。
- **コンストラクタ内での接続のオープン。** コンストラクタの処理は軽量であるべきです。
  コストの高いリソースのオープンは `onStart` で行ってください。
- **`start` のエラーをキャッチして処理を続行する。** `start` に失敗すると、アプリは
  `Failed` 状態のままになります。エラーを再スローして、スーパーバイザーにプロセスを
  再起動させてください。
