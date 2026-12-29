---
sidebar_position: 5
id: "ja/omnitron/orchestrator"
slug: "/ja/docs/omnitron/orchestrator"
title: "オーケストレーター"
description: "アプリごとの起動パイプライン — ブートストラップ、フォーク、ファイル監視、ハンドオフを担います。"
locale: "ja"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# オーケストレーター {#orchestrator}

オーケストレーターは、デーモンにおけるアプリごとの起動パイプラインです。デーモンがアプリを**いつ**起動するかを決定し、オーケストレーターが**どのように**起動するかを担います。すなわち、ブートストラップの検出、必要に応じた TypeScript のコンパイル、依存関係の解決、適切な子プロセスのフォーク、DI の配線、開発環境でのファイルウォッチャーのアタッチ、クラッシュの監視、そしてクリーンな終了処理を行います。

`src/orchestrator/` に対して検証済みです:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — トップレベルサービス
- `app-handle.ts` — アプリごとのスーパーバイザー状態
- `bootstrap-loader.ts` — bootstrap.{js,ts} の検出と読み込み
- `bootstrap-process.ts` — アプリごとのブートストラップエントリポイント（クラシック）
- `module-worker-process.ts` — プロセスごとのエントリポイント（ワーカーモード）
- `classic-launcher.ts` — クラシックモードのブートストラップをフォーク
- `ts-compiler.ts` — JIT TypeScript コンパイル
- `file-watcher.ts` — 開発時のホットリロード
- `dependency-resolver.ts` — トポロジーに基づく起動順序の決定
- `service-router.ts` — アプリへの RPC ルーティング
- `process-janitor.ts` — 孤立プロセスおよびゾンビプロセスの回収
- `build-service.ts` — 本番用バンドル / tarball の生成
:::

## 2つの起動モード {#two-launch-modes}

オーケストレーターは、2つの異なるアプリ起動形式をサポートしています。モードは `IEcosystemAppEntry` の宣言に基づいて厳密に選択されます。`bootstrap` を設定したエントリは**ブートストラップ（モジュールワーカー）モード**で実行され、`script` を設定したエントリは**クラシックモード**で実行されます。

### クラシックモード {#classic-mode}

単一の子プロセスが、デタッチされたプロセスグループ内でエントリの `script` ファイルを直接実行します。そのエントリポイントが、すべての `Application`、すべての `@Module`、および内部のサブプロセス管理の作成を担います。

| 特性 | 動作 |
| ------------------------------ | -------------------------------------------------- |
| フォーク数 | アプリごとに 1 |
| メモリ | すべての Titan モジュールを単一プロセス内に配置 |
| 起動時間 | 長め — すべてを読み込みます |
| ユースケース | レガシーアプリ、モノリス型のサービス |
| クラッシュ時の挙動 | アプリ全体に影響；プロセス全体が終了し、デーモンが再起動します |

### モジュールワーカーモード（新規アプリのデフォルト） {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` で宣言された `IProcessEntry` ごとに 1 つの子プロセスが起動します。各子プロセスはそのプロセスのモジュールファイル**のみ**をインポートし、`Application.create(module)` を直接実行します。

| 特性 | 動作 |
| ------------------------------ | --------------------------------------------------------------- |
| フォーク数 | N — `IProcessEntry` ごとに 1（× `instances`） |
| メモリ | プロセスごとの最小限 — そのモジュールが使用する分のみ |
| 起動時間 | プロセス単位では短縮；合計は同程度になり得ますが並列化可能です |
| ユースケース | モダンなマルチプロセスアプリ、ワーカープール、分離要件がある場合 |
| クラッシュ時の挙動 | プロセス単位；デーモンは失敗したプロセスのみを再起動します |

モジュールワーカーモード（`processes: [...]` を伴う `defineSystem`）では `IEcosystemAppEntry` に `bootstrap` を設定し、クラシックな単一プロセスモードでは `script` を設定します。

## アプリハンドル {#app-handle}

`AppHandle` は、オーケストレーター内部で保持されるアプリごとのスーパーバイザーレコードです。以下の情報を保持します:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

1 つのアプリにつき 1 つの `AppHandle` が割り当てられます。ハンドル自体は再起動後も維持され、再起動のたびに `childProcess` / `supervisor` の参照が置き換えられます。

## 起動パイプライン {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

ready ハンドシェイクは必須です。少なくとも 1 つの子プロセスが準備完了（ready）を報告するまで、デーモンはそのアプリを「実行中（running）」とはみなしません。

## ブートストラップローダー — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap` に明示的に宣言された `bootstrapPath` を読み込みます。本番環境では、`bootstrapPath` が `/src/<rel>.ts` を指しており、対応する `/dist/<rel>.js` のビルド出力が存在する場合、`bootstrap-loader.ts` はそのコンパイル済みファイルへ自動的にマッピングします（`toCompiledPath()`）。未宣言の `<cwd>/dist/bootstrap.js` や `<cwd>/src/bootstrap.ts` ファイルを自動検出することはありません。

解決されたファイルが TypeScript の場合は組み込みの TS コンパイラを経由し、すでにコンパイル済みの JS の場合は直接 `import` します。

## TS コンパイラ — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣言リーダーは esbuild を用いて TypeScript のブートストラップ定義をコンパイルし、ワーカーを起動する前に通常の Node が最新のトポロジーを検査できるようにします。宣言の読み込み、ワーカーのビルド、および監視対象の再ビルドは `runtime-package-resolution.ts` を共有しています:

- TypeScript のワークスペース依存関係は、相対インポート、デコレーター、コンストラクタパラメータプロパティを含めてコンパイルされます。ESM 専用パッケージの export も動作します。
- コンパイル済みの SDK およびレジストリパッケージは外部依存（external）のまま維持され、インストール済みのモジュールおよび DI の同一性が保たれます。各インポートは、ライブラリのプライベート依存バージョンを含め、元のパッケージから選択された依存関係を保持します。
- 外部パスは**物理出力ディレクトリ**に対する相対パスになります。登録されたプロジェクトがディレクトリのシンボリックリンクである場合、Node は出力をインポートする際にそのシンボリックリンクを解決します。字句上の深さ（lexical depth）を使用すると無効な依存関係パスが生成されてしまいます。また、ESM パスは URL エンコーディングによってスペース、`#`、`%` を保持します。

開発スタックの検証は、物理チェックアウト経由だけでなく、シンボリックリンクを含む登録済みパス経由でも行ってください。初回起動、監視対象の再ビルドをトリガーする共有ライブラリの編集、および監視無効化後のクリーンな手動再起動を確認してください。これにより、常駐オーナーが使用するのと同じコンパイルポリシーを検証できます。

> このモジュールは `@deprecated` であり、すべてのエントリポイントを事前バンドルする `BuildService` に置き換えられました。ブートストラップローダーのフォールバックおよびクラシックランチャーとの互換性のために残されています。

| 動作 | 条件 |
| ---------------------------------- | --------------------------------------------- |
| 新規コンパイル | コールドスタート時、キャッシュミス時（ソースの mtime による判定） |
| キャッシュ出力の再利用 | 前回のコンパイル以降、ソースの `mtime` が変更されていない場合 |
| コンパイルエラー | 例外がスローされ、呼び出し元に通知されます |
| ソースマップ | 出力されません（`sourcemap: false`） |
| 出力先 | ソースと同じ場所に `<name>.omnitron-compiled.mjs`（gitignore 対象）として出力され、デーモン経路でのインポート後に削除されます — グローバルキャッシュディレクトリは使用しません |

## 依存関係リゾルバー — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

各プロセスの `topology` 宣言（`expose` / `access`）によって示されるトポロジーグラフを読み取ります。**プロバイダー**が**コンシューマー**より先に起動するよう、起動順序を計算します:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` を宣言するプロセスは、`SomeService` に対して `topology: { expose: true }` を宣言するプロセスが準備完了になるまで待機します。循環依存は検出され、起動時の設定エラーとして報告されます。

## サービスルーター — `service-router.ts` {#service-router--service-routerts}

オーケストレーターと個々のアプリプロセス間で RPC 呼び出しをルーティングします。デーモンの `exec({name, service, method, args})` が到着すると、ルーターは次の処理を行います:

1. アプリ名で `AppHandle` を検索します。
2. 検出されたサービスマップを介して、要求されたサービスをホストしているアプリ内のプロセスを特定します。
3. そのプロセスの Netron トランスポート経由で呼び出しをプロキシします。
4. 結果を返します。

プールモード（`instances > 1`）では、ルーターは PM プールの `execute()` を通じてディスパッチし、Power-of-Two-Choices（P2C）ポリシーを用いてインスタンス間で負荷分散を行います。

## ファイルウォッチャー — `file-watcher.ts` {#file-watcher--file-watcherts}

開発モード時（またはアプリの `watch` が有効な場合）、オーケストレーターは chokidar ではなく Node ネイティブの `fs.watch({ recursive: true })` 上に構築されたアプリごとの `FileWatcher` を実行します。ファイル変更時の動作は次のとおりです:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

ヒューリスティック:

- **ブートストラップモードのアプリは `fs.watch` を完全にスキップします。** これらのインポートグラフは、バンドルにどのファイルが関与しているかを正確に把握している `BuildService`（esbuild の `context.watch`）によって精密に監視されます。同じツリーに対してさらに `fs.watch` を実行すると、重複して時間差のある再起動トリガーが発生し、開発モードにおける再起動ストームの主な原因となっていました。
- **クラシック / 非ブートストラップアプリ**には `fs.watch` ウォッチャーが割り当てられ、変更時にデバウンス処理を行ってから `restartApp` を呼び出します。
- 監視対象ディレクトリが存在しない場合は、warn ではなく **error** レベルでログに記録されます（そうしないと、ホットリロードが気づかれないまま機能しなくなるためです）。

デフォルトのデバウンス時間は **300 ms** であり、`watch` 設定を通じてアプリごとに上書きできます。エディタの保存処理では複数のイベントが発生することが多いため、ウォッチャーはウィンドウ内の連続イベントを単一の再起動に集約します。

## クラシックランチャー — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

デタッチされたプロセスグループ内で `entry.script` を直接フォークし（`.ts` は esbuild でコンパイルし、`tsx` へのフォールバックを備えます）、準備完了を待機します。管理対象は以下のとおりです:

- ログ収集のための stdio パイピング。
- シグナルの転送（`SIGTERM` → 子プロセス）。
- 終了コードの監視によるクラッシュ検出。
- アプリごとのクラッシュ再起動バックオフタイマー。

## モジュールワーカーのエントリポイント — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

モジュールベースのトポロジーエントリごと（`IProcessEntry` ごとに 1 つ）に PM ワーカーランタイムがインスタンス化する、汎用的な `@Process` 互換クラスです。オーケストレーターはこのファイルを直接フォークするのではなく、PM の `ProcessSupervisor` を介して接続します。各ワーカーは次の処理を行います:

1. `init(bootstrapPath, processName)` を通じて `bootstrapPath` と `processName` を受け取ります。
2. ブートストラップ定義を読み込み、一致する `IProcessEntry` を検索します。
3. そのプロセスの `module` ファイルをインポートします。
4. モジュールのメタデータから `@Service` デコレーターが付与されたプロバイダーを検出します。
5. エントリのモジュールを使って Titan の `Application` を作成します。
6. ライフサイクル（`onInit` → `onStart`）を実行します。
7. Netron RPC 経由でサービスのメソッドを公開し、準備完了（ready）を報告します。

重要な不変条件として、子プロセスはブートストラップ全体ではなく、`IProcessEntry.module` で宣言された**単一のモジュールファイル**のみをインポートします。そのため、10 個のプロセスを持つアプリでは、互いに重複しない 10 個のコードサブセットが読み込まれることになります。

## Titan のアイデンティティとインストール済みアプリケーションのパス {#titan-identity-and-installed-application-paths}

アプリケーションとそのブートストラップアダプターは、物理的に同一の Titan インストールを解決する必要があります。同じバージョンであっても 2 つのコピーが存在すると、異なる `Container` クラスがエクスポートされます。依存性注入でアイデンティティの不一致が報告された場合は、起動時の診断情報で双方のパスを確認し、アプリケーションのロック済み（frozen）インストールを復元してください。

結合（coupled）デーモンと常駐（resident）デーモンはどちらも、アプリケーションの現在の依存関係からアダプターを解決します。アプリケーションの世代ごとに新しいリーダーが 1 回実行されるため、単一プロセスとプールワーカーは選択されたアダプターを共有します。アダプターが破損している場合や、異なる Titan インストールが参照されている場合は起動できません。Titan のみがインストールされている場合、アプリケーションはその同一の Titan を解決するオーナーアダプターを使用できます。

結合モードでは、フレームワークパッケージがインストールも宣言もされていないプレーンなブートストラップも受け入れます。その場合、デーモンが独自のアダプターを提供します。

この動作はオーナーケーパビリティ `applicationRuntimeResolution: 1` として通知され、`omnitron status --json` および共有デーモンステータス API の `execution.ownerCapabilities` で報告されます。古いオーナーはアプリケーションの再起動をまたいで Node パッケージの解決結果を保持することがあります。その結果、同じ絶対ブートストラップパスの下で `node_modules` を置き換えると、新しいアプリケーションに対して以前のアダプターが起動される可能性があります。バックエンドだけを更新しても、オーナーのリゾルバーは更新されません。以前の整合性のあるアプリケーション SDK を復元するか、アプリケーションの一時停止とロールバックを伴う適格なオーナー移行を準備してください。

開発用 SDK を更新する場合は、影響を受けるソースウォッチャーとアプリケーションのみを一時停止し、通常のロック済み依存関係のインストールを実行してから、Omnitron 経由でそれらのアプリケーションを再起動してエントリーポイントを再ビルドしてください。他のプロジェクトのウォッチャー選択状態はそのまま保持してください。元の選択状態を復元する前に準備完了（readiness）を確認します。適格性検証では、単一の常駐オーナー下でアップグレードとロールバックの両方を検証する必要があります。新しいシェルからのインポートが成功しても、キャッシュされた解決履歴までは網羅されません。

インストール済みアプリケーションの場合は、各コードリビジョンとその依存関係を別個の物理ディレクトリに保持してください。プロジェクトの登録情報と状態パスは保持します。既存のオーナー経由で新しい起動を検証し、通常のアプリケーション起動を繰り返し確認したうえで、以前のインストールへの切り戻しもテストしてください。スケジュールされたジョブが独自のインタープリターを起動する場合は、ジョブコマンドを個別に確認します。通常のローカル開発スタックでは作業ツリーが実行されます。

## プロセスジャニター — `process-janitor.ts` {#process-janitor--process-janitorts}

以下のプロセスを回収するバックグラウンドのスイープ処理です。

- **孤児プロセス（Orphans）** — `AppHandle` がもはや存在しない子プロセス（例：スポーン途中でデーモンが強制終了された場合）。
- **ゾンビプロセス（Zombies）** — 終了ステータスがまだ回収されていない終了済みの子プロセス。

定期的に実行され、正当な子プロセスを強制終了してしまうほど過剰に動作することはありません。このジャニターが存在することで、デーモンを再起動しても孤児となった子 PID がリークして残るのを防ぎます。

## ビルドサービス — `build-service.ts` {#build-service--build-servicets}

esbuild を介して各プロセスのエントリーポイントをアプリの `.omnitron-build/` ディレクトリへ事前にバンドルし、デーモンが起動ごとにソースを再コンパイルする代わりに単一のコンパイル済み `bootstrap.js` をインポートできるようにします。これはランタイムバンドル用のパスであり、ブートストラップモードのホットリロードで使用される esbuild のインポートグラフウォッチャーも駆動します。

> `omnitron deploy build <app>` 用のデプロイ **tarball** は別のパスを通ります。これは `ArtifactBuilder`（`src/project/artifact-builder.ts`）を経由し、アプリの `pnpm build` を実行してワークスペースの依存関係を解決し、`<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` に書き出します。CLI はアーティファクトのパス、バージョン、サイズ、およびチェックサムを報告します。

## リロードのセマンティクス {#reload-semantics}

`omnitron reload <app>` は、サポートされている場合にローリングリロードをトリガーします。

- **module-worker モード**：`ProcessSupervisor.restartChild()` が宣言された各子プロセスを順次再起動します。マルチインスタンスプール（`instances > 1`）では代替ワーカーを準備完了状態にしながら既存ワーカーをドレインします。単一インスタンスの子プロセスは短い停止時間を挟んで停止・再起動します。
- **classic モード**（またはスーパーバイザーを持たないすべてのアプリ）：`restartApp(name)` に直接フォールバックします（停止してから起動するため、並行フォークは行われません）。

（`omnitron reload` で `<app>` を省略すると `restartAll()` が呼び出されます。）

## ウォッチ制御（オペレーター API） {#watch-control-operator-api}

`OmnitronDaemon` サービスは次のメソッドを公開しています。

| メソッド | 効果 |
| --- | --- |
| `enableWatch({apps?})` | 指定されたアプリ（省略時はすべて）の監視を開始する → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | すべてのファイルウォッチャーを停止する |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }` を返す（各エントリは `{ name, directory, generation, definitionRevision }` を保持） |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | レシート付きでアプリ単位のソース監視を検査、一時停止、または再開する |

CLI は `omnitron up` の `--no-watch` フラグを通じてこれらを暗黙的に利用します。実行時には、再起動せずに監視を切り替えることができます。

## アプリごとの可観測性 {#per-app-observability}

起動された各アプリは以下を報告します。

- **stdio ログ** → デーモンのログコレクターサービスによって取り込まれます。
- **プロセスメトリクス**はデーモンによってサンプリングされます。ワーカーのサンプルは認証済みのレプリケーションアウトボックスを通じてコントローラーへ到達します。
- **ヘルスプローブ** → デーモンのヘルススケジューラーによってプルされます。
- **Ready / shutdown** → フォークチャネル上の IPC ハンドシェイクによって通知されます。

オーケストレーターがすべてのフォークに計装を行うため、これらのシグナルは自動的に処理されます。アプリ側では、`titan-health` / `titan-metrics` モジュールを読み込む以外に明示的な配線を行う必要はありません。

## 障害復旧 {#failure-recovery}

| 症状 | オーケストレーターの対応 |
| --- | --- |
| 子プロセスが非ゼロで終了した | 再起動ポリシーを適用し、バックオフを行い、`restarts++` を永続化する |
| 子プロセスが ready ハンドシェイクでタイムアウトした | 起動失敗として扱い、バックオフを行い、`maxRestarts` 回まで再試行する |
| コンテナーアイデンティティが不一致 | エラーを表面化し、アプリを `crashed` としてマークし、自動再試行は行わない |
| TS コンパイルエラー | エラーを表面化する。dev モードの場合は、次回保存時にウォッチャーが再試行する |
| ブートストラップモジュールが見つからない | `crashed` としてマークし、ローダーからのエラーを表面化する |
| ジャニターが孤児プロセスを検出した | 孤児プロセスに `SIGKILL` を送信し、ログを記録する |

## アンチパターン {#anti-patterns}

- **classic モードで多数の `@Module` を含む単一の巨大なブートストラップを使用する。** すべてが単一のプロセスに読み込まれます。関心事ごとに 1 つのプロセスを割り当てる module-worker モードの使用を推奨します。
- **クラッシュしたアプリを削除するためにデーモンの状態 DB を直接操作する。** 影響を受けたアプリケーションに対処するには `omnitron stop project/stack/app` を使用してください。
- **本番環境でファイルウォッチャーを有効にする。** CPU を浪費し、設定のプッシュ時に本番環境を誤ってホットリロードしてしまうリスクがあります。本番のエコシステムでは、スタックまたはアプリのエントリに `watch: false` を設定してください（または `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` を指定してデーモンを起動してください）。
- **循環するトポロジー宣言を行う。** 依存関係リゾルバーが循環を検出し、起動を拒否します。循環を解消するようにリファクタリングしてください（多くの場合、双方がインポートする共有インターフェースモジュールを導入します）。
- **1 つのアプリ内で classic モードと worker モードを混在させる。** どちらか一方を選択してください。オーケストレーターは両方のモードを並走させることができますが、それはアプリ間でのみ可能です。1 つのアプリ内ではモードはグローバルです。

## 停止確認（Stop acknowledgements） {#stop-acknowledgements}

アプリケーションは、そのスーパーバイザー、classic プロセスグループ、およびトポロジープールが終了を確認した後にのみ `stopped` としてマークされます。終了に失敗したプールは、復旧のためにハンドルを保持します。classic ランチャーは Titan のプロセス終了ヘルパーを使用します。シグナルの送信や待機のタイムアウトが成功した停止として扱われることはありません。

インフラストラクチャのティアダウンは失敗したコンテナを報告し、削除が成功するまでスタックの所有権とポート予約を保持します。Xec の Docker アダプターは名前を不変のコンテナ ID に解決し、削除後に存在しないことを検証します。置き換えられた名前、利用できないデーモン、または拒否されたリクエストは明示的な失敗となります。

Xec の Docker アダプターは要求された停止猶予期間（grace period）を保持し、トランスポートの確認応答（acknowledgement）のための時間を確保します。期限が切れた場合、結果は不明（unknown）となります。再試行またはエスカレーションを行う前に、元の ID でコンテナを検査してください。

RPC サービスの撤回（withdrawal）は確認応答の一部です。撤回に失敗した場合は、プロセス終了が引き続き実行される間も再試行のためにルーターを保持します。破棄されたプールは遅延したバックグラウンドスポーンを拒否します。破棄は終端状態（terminal）です。

オーナーはプロジェクト/スタックごとに FULL 耐久性（FULL-durability）の SQLite フェンスを保存します。これにより、停止が正確なハンドル世代および操作アイデンティティに紐付けられます。自動再開によって意図的な停止が解除されることはありません。コントローラー/ノードのレシート、ロールアウトの前提条件、および残余割り当て制限については、[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [デーモン](./daemon.md) — オーケストレーターを呼び出すコンポーネント
- [アーキテクチャ](./architecture.md) — オーケストレーターの位置付け
- [titan-pm](../titan/modules/pm.mdx) — オーケストレーターの基盤となるプロセスマネージャー
- [サービスリファレンス](./services-reference.md) — サービスルーターを経由する `OmnitronDaemon.exec`
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
