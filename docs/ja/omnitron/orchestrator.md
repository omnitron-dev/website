---
sidebar_position: 5
id: "ja/omnitron/orchestrator"
slug: "/ja/docs/omnitron/orchestrator"
title: "オーケストレーター"
description: "アプリごとの起動パイプライン — ブートストラップ、フォーク、監視、ハンドオフを行います。"
locale: "ja"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# オーケストレーター {#orchestrator}

オーケストレーターは、デーモンにおけるアプリごとの起動パイプラインです。デーモンはアプリを**いつ**起動するかを決定し、オーケストレーターは**どのように**起動するか（ブートストラップの検索、必要に応じた TypeScript のコンパイル、依存関係の解決、適切な子プロセスのフォーク、DI の配線、開発環境でのファイルウォッチャーの接続、クラッシュの監視、およびクリーンな終了処理）を担当します。

`src/orchestrator/` に基づいて検証済みです：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — トップレベルサービス
- `app-handle.ts` — アプリごとのスーパーバイザー状態
- `bootstrap-loader.ts` — `bootstrap.{js,ts}` の検索および読み込み
- `bootstrap-process.ts` — アプリごとのブートストラップエントリーポイント（クラシック）
- `module-worker-process.ts` — プロセスごとのエントリーポイント（ワーカーモード）
- `classic-launcher.ts` — クラシックモードのブートストラップをフォーク
- `ts-compiler.ts` — JIT TypeScript コンパイル
- `file-watcher.ts` — 開発環境でのホットリロード
- `dependency-resolver.ts` — トポロジーに基づく起動順序の決定
- `service-router.ts` — アプリへの RPC ルーティング
- `process-janitor.ts` — 孤立プロセスおよびゾンビプロセスの回収
- `build-service.ts` — 本番用バンドル / tarball
:::

## 2つの起動モード {#two-launch-modes}

オーケストレーターは、2種類の異なるアプリ起動形態をサポートしています。モードはアプリの `defineSystem(...)` の構造と `bootstrap.{js,ts}` のエクスポートによって決定されます。

### クラシックモード {#classic-mode}

単一の子プロセスがアプリの `bootstrap.{js,ts}` を最初から最後まで実行します。ブートストラップは、すべての `Application`、すべての `@Module`、および内部のサブプロセス管理を作成する責任を負います。

| 特性 | 動作 |
| --- | --- |
| フォーク数 | アプリごとに 1 つ |
| メモリ | すべての Titan モジュールが 1 つのプロセス内に存在 |
| 起動時間 | 長め — すべてを読み込むため |
| ユースケース | レガシーアプリ、モノリス型のサービス |
| クラッシュ時の挙動 | アプリ全体に影響；ブートストラップ全体が停止し、デーモンが再起動 |

### モジュールワーカーモード（新規アプリのデフォルト） {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` で宣言された `IProcessEntry` ごとに 1 つの子プロセスを起動します。各子プロセスはそのプロセスのモジュールファイル**のみ**をインポートし、`Application.create(module)` を直接実行します。

| 特性 | 動作 |
| --- | --- |
| フォーク数 | N — `IProcessEntry` ごとに 1 つ（× `instances`） |
| メモリ | プロセスごとに最小限 — そのモジュールが使用する分のみ |
| 起動時間 | プロセスあたりは短縮；合計は同程度になる場合があるが並列化可能 |
| ユースケース | モダンなマルチプロセスアプリ、ワーカープール、分離要件がある場合 |
| クラッシュ時の挙動 | プロセス単位；デーモンは障害が発生したプロセスのみを再起動 |

オーケストレーターは、ブートストラップが `processes: [...]` を持つ `defineSystem()` の結果をエクスポートしているか（モジュールワーカーモード）、クラシックな単一アプリモジュールをエクスポートしているか（クラシックモード）に基づいて、モードを自動選択します。

## アプリハンドル {#app-handle}

`AppHandle` は、オーケストレーター内部に保持されるアプリごとのスーパーバイザーレコードです。以下の情報を保持します：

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

アプリごとに 1 つの `AppHandle` が存在します。ハンドルは再起動をまたいで維持され、`childProcess` / `supervisor` の参照は再起動のたびに置き換えられます。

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Ready ハンドシェイクは必須です — 少なくとも 1 つの子プロセスが ready を報告するまで、デーモンはそのアプリを「実行中」とみなしません。

## ブートストラップローダー — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

アプリのブートストラップモジュールを検索して読み込みます。解決順序は次のとおりです：

1. `IEcosystemAppEntry.bootstrap` で指定された明示的なパス。
2. `<cwd>/dist/bootstrap.js`（本番ビルド）。
3. `<cwd>/src/bootstrap.ts`（開発モード — TS コンパイラーが必要）。

ソースが TypeScript の場合は、組み込みの TS コンパイラーを経由します。ソースがすでにコンパイル済みの JS の場合は、直接 `import` します。

## TS コンパイラー — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣言リーダーは、ワーカーを起動する前に通常の Node が最新のトポロジーを検査できるように、esbuild を使用して TypeScript のブートストラップ定義をコンパイルします。宣言の読み取り、ワーカービルド、および監視対象のリビルドは `runtime-package-resolution.ts` を共有します：

- TypeScript ワークスペースの依存関係は、相対インポート、デコレーター、コンストラクターパラメータープロパティを含めてコンパイルされます。ESM 専用パッケージのエクスポートも機能します。
- コンパイル済みの SDK およびレジストリパッケージは外部参照のまま維持され、インストールされているモジュールおよび DI の同一性が保持されます。各インポートでは、ライブラリのプライベート依存関係バージョンを含め、元のパッケージから選択された依存関係が維持されます。
- 外部パスは**物理的な出力ディレクトリ**からの相対パスになります。登録済みプロジェクトがディレクトリのシンボリックリンクである場合、Node は出力をインポートする際にそのシンボリックリンクを解決します。論理的な階層の深さを使用すると、無効な依存関係パスが生成されてしまいます。また、ESM パスは URL エンコーディングによってスペース、`#`、および `%` を保持します。

開発スタックの適格性確認は、物理的なチェックアウト経由だけでなく、シンボリックリンクを含む登録済みパス経由でも行ってください。初回起動、監視対象のリビルドをトリガーする共有ライブラリの編集、および監視を無効にした状態でのクリーンな手動再起動を検証してください。これにより、常駐オーナーが使用するのと同じコンパイルポリシーを確認できます。

> このモジュールは `@deprecated` であり、すべてのエントリーポイントを事前バンドルする `BuildService` に置き換えられました。`bootstrap-loader` のフォールバックおよび `classic-launcher` との互換性のために残されています。

| 動作 | 条件 |
| --- | --- |
| 新規コンパイル | コールドスタート；キャッシュミス（ソースの `mtime` による） |
| キャッシュ済み出力の再利用 | 前回のコンパイル以降、ソースの `mtime` に変更がない場合 |
| コンパイルエラー | スローされ、呼び出し元に通知されます |
| ソースマップ | 出力されません（`sourcemap: false`） |
| 出力先 | ソースの隣に `<name>.omnitron-compiled.mjs`（gitignore 対象）として出力され、デーモンパスでのインポート後にリンク解除されます — グローバルキャッシュディレクトリは使用しません |

## 依存関係リゾルバー — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

各プロセスの `topology` 宣言（`expose` / `access`）によって暗黙的に示されるトポロジーグラフを読み取ります。**プロバイダー**が**コンシューマー**より先に起動するように起動順序を計算します：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` を宣言しているプロセスは、`SomeService` に対して `topology: { expose: true }` を宣言しているプロセスが ready になるまで待機します。循環依存が検出された場合は、起動時に設定エラーとして報告されます。

## サービスルーター — `service-router.ts` {#service-router--service-routerts}

オーケストレーターと個々のアプリプロセス間で RPC 呼び出しをルーティングします。デーモンの `exec({name, service, method, args})` が到着すると、ルーターは次の処理を行います：

1. アプリ名によって `AppHandle` を検索します。
2. （検出されたサービスマップを介して）要求されたサービスをホストしているアプリ内のプロセスを特定します。
3. そのプロセスの Netron トランスポート経由で呼び出しをプロキシします。
4. 結果を返します。

プールモード（`instances > 1`）では、ルーターは PM プールの `execute()` を介してディスパッチし、power-of-two-choices（P2C）ポリシーを使用してインスタンス間で負荷分散を行います。

## ファイルウォッチャー — `file-watcher.ts` {#file-watcher--file-watcherts}

開発モード（またはアプリの `watch` が有効な場合）、オーケストレーターは（chokidar ではなく）Node ネイティブの `fs.watch({ recursive: true })` 上に構築されたアプリごとの `FileWatcher` を実行します。ファイル変更時には次のようになります：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

ヒューリスティック：

- **ブートストラップモードのアプリは `fs.watch` を完全にスキップします。** インポートグラフは `BuildService`（esbuild の `context.watch`）によって正確に監視されており、どのファイルがバンドルに寄与しているかを正確に把握しています。その上で同じツリーに対して `fs.watch` を実行すると、重複した時間差の再起動トリガーが発生していました（開発モードにおける再起動ストームの主な原因でした）。
- **クラシック / 非ブートストラップアプリ**には `fs.watch` ウォッチャーが使用され、変更時にデバウンス処理を行ってから `restartApp` を呼び出します。
- 監視対象ディレクトリが存在しない場合は、warn ではなく **error** レベルでログに記録されます（そうでなければホットリロードが気づかないうちに壊れてしまうためです）。

デフォルトのデバウンス時間は **300 ms** であり、アプリごとの `watch` 設定で上書き可能です。エディターの保存処理では複数のイベントが発生することが多いため、ウォッチャーはバーストをウィンドウあたり 1 回の再起動に集約します。

## クラシックランチャー — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

`bootstrap-process.js`（薄いラッパー）をフォークし、ready ハンドシェイクを待機します。以下を管理します：

- ログ収集のための stdio パイピング。
- シグナル転送（`SIGTERM` → 子プロセス）。
- 終了コードの監視によるクラッシュ検出。
- アプリごとのクラッシュ再起動バックオフタイマー。

## モジュールワーカーエントリーポイント — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM ワーカーランタイムがモジュールベースのトポロジーエントリーごと（`IProcessEntry` ごとに 1 つ）にインスタンス化する汎用的な `@Process` 互換クラスです。オーケストレーターはこのファイルを直接フォークするのではなく、PM の `ProcessSupervisor` を介して配線します。各ワーカーは次の処理を実行します：

1. `init(bootstrapPath, processName)` を介して `bootstrapPath` + `processName` を受け取ります。
2. ブートストラップ定義を読み込み、一致する `IProcessEntry` を検索します。
3. プロセスの `module` ファイルをインポートします。
4. モジュールのメタデータ内で `@Service` デコレーターが付与されたプロバイダーを検出します。
5. そのエントリーのモジュールを使用して Titan の `Application` を作成します。
6. ライフサイクル（`onInit` → `onStart`）を実行します。
7. サービスのメソッドを Netron RPC 経由で公開し、ready を報告します。

重要な不変条件として、子プロセスはブートストラップ全体ではなく、`IProcessEntry.module` で宣言された**単一のモジュールファイル**をインポートします。そのため、10 個のプロセスを持つアプリでは互いに重複しない 10 個のコードサブセットが読み込まれます。

## Titan の同一性とインストール済みアプリケーションパス {#titan-identity-and-installed-application-paths}

アプリケーションとそのブートストラップアダプターは、同じ物理的な Titan インストールを解決する必要があります。同じバージョンの 2 つのコピーは、異なる `Container` クラスをエクスポートします。依存性注入で同一性の不一致が報告された場合は、起動時の診断情報で両方のパスを確認し、アプリケーションのフリーズされたインストール状態を復元してください。

結合デーモンと常駐デーモンのどちらも、アプリケーションの現在の依存関係からアダプターを解決します。新しいリーダーはアプリケーション世代ごとに 1 回実行されるため、単一プロセスとプールワーカーは選択されたアダプターを共有します。破損したアダプターや異なる Titan インストールがあると、起動が妨げられます。Titan のみがインストールされている場合、アプリケーションはその同じ Titan を解決するオーナーアダプターを使用できます。

結合モードでは、フレームワークパッケージがインストールも宣言もされていないプレーンなブートストラップも受け入れます。その場合、デーモンは自身のアダプターを提供します。

この動作はオーナーケーパビリティ `applicationRuntimeResolution: 1` としてアドバタイズされ、`omnitron status --json` および共有デーモンステータス API の `execution.ownerCapabilities` に報告されます。古いオーナーは、アプリケーションの再起動をまたいで Node パッケージの解決結果を保持している場合があります。その場合、同じ絶対ブートストラップパスの下で `node_modules` を置き換えると、新しいアプリケーションに対して以前のアダプターが起動されてしまう可能性があります。バックエンドのみを更新しても、オーナーのリゾルバーは更新されません。以前の一貫したアプリケーション SDK を復元するか、アプリケーションの一時停止とロールバックを伴う適格なオーナー移行を準備してください。

開発用 SDK を更新する場合は、影響を受けるソースウォッチャーとアプリケーションのみを一時停止し、通常のフリーズされた依存関係インストールを実行したうえで、Omnitron 経由でそれらのアプリケーションを再起動してエントリーポイントを再ビルドしてください。他のプロジェクトのウォッチャー選択はそのまま維持してください。元の選択を復元する前に、準備完了状態を検証してください。適格性確認では、1 つの常駐オーナーの下でアップグレードとロールバックの両方をテストする必要があります。新しいシェルからのインポートが成功しても、キャッシュされた解決履歴までは網羅されません。

インストール済みアプリケーションの場合は、各コードリビジョンとその依存関係を別個の物理ディレクトリに保持してください。プロジェクトの登録パスと状態パスを維持してください。既存のオーナー経由で新しい起動を検証し、通常のアプリケーション起動を繰り返しテストし、以前のインストールへの復帰もテストしてください。スケジュールされたジョブが独自のインタープリターを起動する場合は、ジョブコマンドを個別に確認してください。通常のローカル開発スタックは、その作業ツリーを実行します。

## プロセスジャニター — `process-janitor.ts` {#process-janitor--process-janitorts}

以下を回収するバックグラウンドスイープです。

- **オーファン（孤立プロセス）** — `AppHandle` がもはや存在しない子プロセス（例：スポーン途中にデーモンが強制終了された場合）。
- **ゾンビ（ゾンビプロセス）** — 終了ステータスが回収されていない終了済みの子プロセス。

定期的に実行され、正当な子プロセスを強制終了するほど過剰に動作することはありません。ジャニターが存在することで、デーモンの再起動時に孤立した子 PID のリークが残らなくなります。

## ビルドサービス — `build-service.ts` {#build-service--build-servicets}

各プロセスエントリーポイントを（esbuild 経由で）アプリの `.omnitron-build/` ディレクトリに事前バンドルし、デーモンが起動ごとにソースを再コンパイルするのではなく、単一のコンパイル済み `bootstrap.js` をインポートできるようにします。これがランタイムのバンドルパスであり、ブートストラップモードのホットリロードに使用される esbuild インポートグラフウォッチャーも駆動します。

> `omnitron deploy build <app>` 用のデプロイ **tarball** は別経路になります。`ArtifactBuilder`（`src/project/artifact-builder.ts`）を通過し、アプリの `pnpm build` を実行してワークスペースの依存関係を解決し、`<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` を出力します。CLI はアーティファクトのパス、バージョン、サイズ、およびチェックサムを報告します。

## リロードのセマンティクス {#reload-semantics}

`omnitron reload <app>` は**グレースフル**な再起動をトリガーします。

- **モジュールワーカーモードの場合**：ワーカーが 1 つずつ順に入れ替わります。その間もプールサイズは維持され、リクエストの損失はありません。
- **クラシックモードの場合**：新しいブートストラップが並行してフォークされ、古いプロセスにはドレインシグナル（`SIGTERM`）が送信されます。新しいプロセスが準備完了を報告すると処理を引き継ぎます。

リロードは再起動（restart）とは異なります。再起動では最初にすべてを停止するためダウンタイムが発生しますが、リロードでは処理中もキャパシティをオンラインに維持します。

## ウォッチ制御（オペレーター API） {#watch-control-operator-api}

`OmnitronDaemon` サービスは次のメソッドを公開しています。

| メソッド                                  | 効果                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | 指定されたアプリの監視を開始します（省略時はすべて）  |
| `disableWatch()`                          | すべてのファイルウォッチャーを停止します              |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`              |

CLI はこれらを `omnitron up` の `--no-watch` フラグを通じて暗黙的に提供しており、実行時に再起動なしで切り替えることができます。

## アプリごとのオブザーバビリティ {#per-app-observability}

起動された各アプリは以下を報告します。

- **stdio ログ** → デーモンのログコレクターサービスによって取り込まれます。
- **プロセスメトリクス**はデーモンによってサンプリングされます。ワーカーのサンプルは、認証済みレプリケーションアウトボックスを経由してコントローラーに届きます。
- **ヘルスプローブ** → デーモンのヘルススケジューラによってプルされます。
- **Ready / shutdown** → フォークチャネル上の IPC ハンドシェイク。

オーケストレーターがすべてのフォークを計装するため、これらのシグナルは自動的に処理されます。アプリ側で `titan-health` / `titan-metrics` モジュールを読み込む以外に明示的な配線を行う必要はありません。

## 障害復旧 {#failure-recovery}

| 症状                               | オーケストレーターの応答                                       |
| ---------------------------------- | -------------------------------------------------------------- |
| 子プロセスが 0 以外で終了          | 再起動ポリシーを適用、バックオフ、`restarts++` を永続化        |
| 子プロセスの ready ハンドシェイクがタイムアウト | 起動失敗として扱い、バックオフ、`maxRestarts` 回までリトライ |
| コンテナ ID の不一致               | エラーを表出、アプリを `crashed` としてマーク、自動リトライなし |
| TS コンパイルエラー                | エラーを表出、dev モードの場合は次回の保存時にウォッチャーが再試行 |
| ブートストラップモジュールが見つからない | `crashed` としてマーク、ローダーからのエラーを表出       |
| ジャニターが孤立プロセスを検出     | 孤立プロセスに `SIGKILL` を送信、ログを記録                    |

## アンチパターン {#anti-patterns}

- **クラシックモードで多数の `@Module` を持つ単一の巨大なブートストラップを使用すること。**
  すべてが 1 つのプロセスに読み込まれます。関心事ごとに 1 プロセスとなるモジュールワーカーモードを優先してください。
- **クラッシュしたアプリを削除するためにデーモンの状態 DB を直接操作すること。**
  対象のアプリケーションを処理するには `omnitron stop project/stack/app` を使用してください。
- **本番環境でのファイルウォッチャーの使用。**
  CPU を浪費し、設定プッシュ時に本番環境を誤ってホットリロードするリスクがあります。本番エコシステムでは `watch.enabled: false` を設定してください。
- **循環するトポロジー宣言。**
  依存関係リゾルバーが循環を検出し、起動を拒否します。循環を断ち切るようにリファクタリングしてください（多くの場合、双方がインポートする共有インターフェースモジュールを導入します）。
- **1 つのアプリ内でクラシックモードとワーカーモードを混在させること。**
  どちらか一方を選択してください。オーケストレーターは両方のモードを並行して実行できますが、それはアプリ単位でのみ可能であり、1 つのアプリ内ではモードはグローバルです。

## 停止確認応答（Stop acknowledgements） {#stop-acknowledgements}

アプリケーションが `stopped` とマークされるのは、そのスーパーバイザー、クラシックプロセスグループ、およびトポロジープールが終了を確認した後のみです。失敗したプールはリカバリーのためにハンドルを保持します。クラシックランチャーは Titan のプロセス終了ヘルパーを使用するため、シグナルの送信や待機のタイムアウトが成功した停止として扱われることはありません。

インフラストラクチャのティアダウンでは、失敗したコンテナが報告され、削除が成功するまでスタックの所有権とポート予約が保持されます。Xec Docker アダプターは名前をイミュータブルなコンテナ ID に解決し、削除後に存在しないことを検証します。置き換えられた名前、利用できないデーモン、または拒否されたリクエストは明示的な失敗となります。

Xec Docker アダプターはリクエストされた停止猶予期間を保持し、トランスポート確認応答のための時間を確保します。期限が切れた場合、結果は不明となります。リトライまたはエスカレーションを行う前に、元の ID でコンテナを検査してください。

RPC サービスの撤回（withdrawal）も確認応答の一部です。撤回に失敗した場合でもプロセス終了処理は継続され、リトライのためにルーターが保持されます。破棄されたプールは遅延したバックグラウンドスポーンを拒否します。破棄は終端状態です。

オーナーはプロジェクト/スタックごとに FULL 耐久性の SQLite フェンスを保存します。これにより、停止が正確なハンドル世代および操作 ID にバインドされます。自動再開によって意図的な停止が解除されることはありません。コントローラー/ノードのレシート、ロールアウトの前提条件、および残余の割り当て制限については、[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [Daemon](./daemon.md) — オーケストレーターを呼び出すコンポーネント
- [Architecture](./architecture.md) — オーケストレーターの位置付け
- [titan-pm](../titan/modules/pm.mdx) — オーケストレーターの基盤となるプロセスマネージャー
- [Services reference](./services-reference.md) — サービスルーターを経由する `OmnitronDaemon.exec` のルーティング
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
