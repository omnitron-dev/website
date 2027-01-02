---
sidebar_position: 5
id: "ja/omnitron/orchestrator"
slug: "/ja/docs/omnitron/orchestrator"
title: "オーケストレーター"
description: "アプリごとの起動パイプライン — ブートストラップ、フォーク、監視、ハンドオフ。"
locale: "ja"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# オーケストレーター {#orchestrator}

オーケストレーターは、デーモンにおけるアプリごとの起動パイプラインです。デーモンがアプリを**いつ**起動するかを決定し、オーケストレーターは**どのように**起動するか（ブートストラップの検出、必要に応じた TypeScript のコンパイル、依存関係の解決、適切な子プロセスのフォーク、DI の配線、開発時のファイルウォッチャーの接続、クラッシュの監視、およびクリーンな終了処理）を担います。

`src/orchestrator/` に照合済み：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — トップレベルサービス
- `app-handle.ts` — アプリごとのスーパーバイザー状態
- `bootstrap-loader.ts` — bootstrap.{js,ts} の検出と読み込み
- `bootstrap-process.ts` — アプリごとのブートストラップエントリポイント（クラシックモード）
- `module-worker-process.ts` — プロセスごとのエントリポイント（ワーカーモード）
- `classic-launcher.ts` — クラシックモードのブートストラップをフォーク
- `ts-compiler.ts` — JIT TypeScript コンパイル
- `file-watcher.ts` — 開発時のホットリロード
- `dependency-resolver.ts` — トポロジーに基づく起動順序の決定
- `service-router.ts` — アプリへの RPC ルーティング
- `process-janitor.ts` — オーファンプロセスおよびゾンビプロセスの回収
- `build-service.ts` — 本番用バンドル / tarball
:::

## 2つの起動モード {#two-launch-modes}

オーケストレーターは、2つの異なるアプリ起動形態をサポートしています。モードは `IEcosystemAppEntry` の宣言のみに基づいて選択され、`bootstrap` を設定したエントリは**ブートストラップ（module-worker）モード**で、`script` を設定したエントリは**クラシックモード**で実行されます。

### クラシックモード {#classic-mode}

単一の子プロセスが、デタッチされたプロセスグループ内でエントリの `script` ファイルを直接実行します。このエントリポイントは、すべての `Application`、すべての `@Module`、および任意の内部サブプロセス管理の作成を担当します。

| 特性 | 挙動 |
| ------------------------------ | -------------------------------------------------- |
| フォーク数 | アプリごとに 1 つ |
| メモリ | すべての Titan モジュールを単一プロセス内に配置 |
| 起動時間 | 長め — すべてを読み込むため |
| ユースケース | レガシーアプリ、モノリス型のサービス |
| クラッシュ時の挙動 | アプリ全体に影響；プロセス全体が終了し、デーモンが再起動する |

### Module-worker モード（新規アプリのデフォルト） {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` で宣言された `IProcessEntry` ごとに 1 つの子プロセスを起動します。各子プロセスはそのプロセスのモジュールファイル**のみ**をインポートし、`Application.create(module)` を直接実行します。

| 特性 | 挙動 |
| ------------------------------ | --------------------------------------------------------------- |
| フォーク数 | N — `IProcessEntry` ごとに 1 つ（× `instances`） |
| メモリ | プロセスごとに最小限 — そのモジュールが使用するもののみ |
| 起動時間 | プロセスあたりは短め；合計は同等になる場合があるが並列化可能 |
| ユースケース | モダンなマルチプロセスアプリ、ワーカープール、分離要件のある構成 |
| クラッシュ時の挙動 | プロセス単位；デーモンは失敗したプロセスのみを再起動する |

module-worker モード（`processes: [...]` を指定した `defineSystem`）では `IEcosystemAppEntry` に `bootstrap` を設定し、クラシックのシングルプロセスモードでは `script` を設定します。

## アプリハンドル {#app-handle}

`AppHandle` は、オーケストレーター内で保持されるアプリごとのスーパーバイザーレコードです。次の情報を保持します：

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

アプリごとに 1 つの `AppHandle` が存在します。このハンドルは再起動をまたいで維持され、再起動のたびに `childProcess` / `supervisor` の参照が差し替えられます。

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

ready ハンドシェイクは必須です — 少なくとも 1 つの子プロセスが ready を報告するまで、デーモンはそのアプリを「実行中」とみなしません。

## ブートストラップローダー — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap` で明示的に宣言された `bootstrapPath` を読み込みます。本番環境では、`bootstrapPath` が `/src/<rel>.ts` を指しており、対応する `/dist/<rel>.js` ビルド出力が存在する場合、`bootstrap-loader.ts` はそのコンパイル済みファイルへ自動的にマッピングします（`toCompiledPath()`）。宣言されていない `<cwd>/dist/bootstrap.js` や `<cwd>/src/bootstrap.ts` ファイルを自動検出することはありません。

解決されたファイルが TypeScript の場合は、組み込みの TS コンパイラを経由します。すでにコンパイル済みの JS の場合は、直接 `import` します。

## TS コンパイラ — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣言リーダーは TypeScript のブートストラップ定義を esbuild でコンパイルし、素の Node がワーカーの起動前に最新のトポロジーを検査できるようにします。宣言の読み取り、ワーカーのビルド、および監視下の再ビルドは `runtime-package-resolution.ts` を共有しています：

- TypeScript ワークスペースの依存関係は、相対インポート、デコレーター、コンストラクタパラメータープロパティとともにコンパイルされます。ESM 専用パッケージのエクスポートも動作します。
- コンパイル済みの SDK およびレジストリパッケージは external として扱われ、インストール済みのモジュール ID および DI ID が保持されます。各インポートは、ライブラリのプライベート依存関係バージョンを含め、元のパッケージから選択された依存関係を維持します。
- external パスは**物理的な出力ディレクトリ**からの相対パスになります。登録されたプロジェクトがディレクトリシンボリックリンクである場合、Node は出力をインポートする際にそのシンボリックリンクを解決します。論理的な深さ（lexical depth）を使用すると無効な依存関係パスが生成されます。また、ESM パスでは URL エンコードによってスペース、`#`、および `%` も保持されます。

開発スタックを検証する際は、物理的なチェックアウト経由だけでなく、シンボリックリンクを含む登録済みパス経由で検証してください。初回起動、監視下の再ビルドをトリガーする共有ライブラリの編集、および監視を無効にした後の新規手動再起動を確認します。これにより、常駐オーナーが使用するものと同じコンパイルポリシーをチェックできます。

| 挙動 | タイミング |
| ---------------------------------- | --------------------------------------------- |
| 新規コンパイル | `compileBootstrap` の呼び出しごと（mtime キャッシュや起動をまたぐ再利用なし） |
| コンパイルエラー | スローされる — 呼び出し元に表面化 |
| ソースマップ | `onInputs` が指定された場合は外部出力（`sourcemap: 'external'`）、それ以外は `false` |
| 出力先 | ソースの隣に排他的な `0o600` のドットファイル `.${name}.<uuid>.omnitron-compiled.mjs`（gitignore 対象）として出力され、解放またはプロセス終了時に unlink される — グローバルキャッシュディレクトリは使用しない |

## 依存関係リゾルバー — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

各プロセスの `topology` 宣言（`expose` / `access`）によって暗黙的に示されるトポロジーグラフを読み取ります。**プロバイダー**が**コンシューマー**より先に起動するように起動順序を計算します：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` を宣言するプロセスは、`SomeService` に対して `topology: { expose: true }` を宣言するプロセスが ready になるまで待機します。循環依存は起動時に検出され、設定エラーとして報告されます。

## サービスルーター — `service-router.ts` {#service-router--service-routerts}

オーケストレーターと個々のアプリプロセス間で RPC 呼び出しをルーティングします。デーモンの `exec({name, service, method, args})` が到着すると、ルーターは次の処理を行います：

1. アプリ名で `AppHandle` を検索します。
2. 要求されたサービスをホストしているアプリ内のプロセスを（検出されたサービスマップ経由で）見つけます。
3. そのプロセスの Netron トランスポート経由で呼び出しをプロキシします。
4. 結果を返します。

プールモード（`instances > 1`）の場合、ルーターは PM プールの `execute()` を介してディスパッチし、Power-of-Two-Choices（P2C）ポリシーを使用してインスタンス間で負荷分散を行います。

## ファイルウォッチャー — `file-watcher.ts` {#file-watcher--file-watcherts}

開発モード（またはアプリの `watch` が有効な場合）、オーケストレーターは（chokidar ではなく）Node ネイティブの `fs.watch({ recursive: true })` 上に構築されたアプリごとの `FileWatcher` を実行します。ファイルが変更されると：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

ヒューリスティクス：

- **ブートストラップモードのアプリは `fs.watch` を完全にスキップします。** これらのインポートグラフは `BuildService`（esbuild `context.watch`）によって正確に監視されており、バンドルに寄与するファイルを厳密に把握しています。その上で同じツリーに対して `fs.watch` を実行すると、重複して時間差のある再起動トリガーが発生していました（開発モードでの再起動ストームの主な原因）。
- **クラシック / 非ブートストラップアプリ**では `fs.watch` ウォッチャーが使用され、変更時にデバウンスしてから `restartApp` を呼び出します。
- 監視対象ディレクトリが存在しない場合は、warn ではなく **error** としてログに記録されます（そうしないとホットリロードがサイレントに壊れるためです）。
- **停止前コンパイルと監視インシデント：** 提供中の世代を停止する前に、実行オーナーはすべてのプロセスバンドルを準備します（またはクラシック TypeScript をコンパイル / クラシック JavaScript に対して Node の構文チェックを実行します）。ビルドが失敗した場合、提供中の PID と監視登録はそのまま維持され、構造化された `SourceWatchReading`（`omnitron watch status` および Console で表示される `build.state`、`attempt`、`accepted`、およびサニタイズされた `issue`）が記録され、子プロセスの終了時に所有していた一時コンパイル済みエントリポイントが削除されます。

デフォルトのデバウンス時間は **300 ms** で、アプリごとに `watch` 設定で上書き可能です。エディターの保存では複数のイベントが発生することが多いため、ウォッチャーはバーストをウィンドウあたり 1 回の再起動にまとめます。

## クラシックランチャー — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

デタッチされたプロセスグループ内で `entry.script` を直接フォークし（`.ts` は `tsx` フォールバック付きの esbuild でコンパイル）、ready 状態になるのを待機します。以下を管理します：

- ログ収集のための stdio パイプ処理。
- シグナル転送（`SIGTERM` → 子プロセス）。
- 終了コードの監視によるクラッシュ検出と、子プロセス終了時における所有していた一時コンパイル済みエントリポイントのクリーンアップ（ファイルウォッチャーからは無視されます。クラシックのクラッシュ再起動クールダウンバックオフタイマーは `OrchestratorService.coolDownTimers` によって管理されます）。

## Module-worker エントリポイント — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

モジュールベースのトポロジーエントリごとに（`IProcessEntry` ごとに 1 つ）PM ワーカーランタイムがインスタンス化する、汎用的な `@Process` 互換クラスです。オーケストレーターはこのファイルを直接フォークするのではなく、PM `ProcessSupervisor` を通じてこれらを配線します。各ワーカーは次の処理を行います：

1. `init(bootstrapPath, processName)` を介して `bootstrapPath` と `processName` を受け取ります。
2. ブートストラップ定義を読み込み、一致する `IProcessEntry` を見つけます。
3. プロセスの `module` ファイルをインポートします。
4. モジュールのメタデータ内から `@Service` デコレーターが付与されたプロバイダーを検出します。
5. エントリのモジュールを使用して Titan `Application` を作成します。
6. ライフサイクルを実行します（`onInit` → `onStart`。`activation: 'after-ready'` が宣言されている場合、`hooks.prepare(app, signal)` が `PreparedOperation` を返し、オーナーは `claim` を呼び出す前、および `activate` の前にもすべてのワーカーとプローブを検証し、プロバイダーの破棄前に準備済みの処理をドレインします）。
7. Netron RPC 経由でサービスのメソッドを公開し、ready を報告します。

重要な不変条件として、子プロセスはブートストラップ全体ではなく、`IProcessEntry.module` で宣言された**単一のモジュールファイル**をインポートします。そのため、10 個のプロセスを持つアプリは、互いに重複しない 10 個のコードサブセットを読み込みます。

## Titan のアイデンティティとインストール済みアプリケーションのパス {#titan-identity-and-installed-application-paths}

アプリケーションとそのブートストラップアダプターは、同一の物理的な Titan インストールを解決する必要があります。同じバージョンであってもコピーが 2 つ存在すると、異なる `Container` クラスがエクスポートされます。依存性注入でアイデンティティの不一致が報告された場合は、起動診断で両方のパスを確認し、アプリケーションのフリーズ済みインストールを復元してください。

結合（coupled）デーモンと常駐（resident）デーモンのどちらも、アプリケーションの現在の依存関係からアダプターを解決します。新しいリーダーはアプリケーションの世代ごとに 1 回実行されるため、単一プロセスとプールワーカーは選択されたアダプターを共有します。アダプターが破損している場合や別の Titan インストールを参照している場合は起動できません。Titan のみがインストールされている場合、アプリケーションはその同じ Titan を解決するオーナーアダプターを使用できます。

結合モードでは、フレームワークパッケージがインストールも宣言もされていないプレーンなブートストラップも受け付けます。その場合、デーモンは独自のアダプターを提供します。

この動作はオーナーケイパビリティ `applicationRuntimeResolution: 1` として通知され、`omnitron status --json` および共有デーモンステータス API の `execution.ownerCapabilities` で報告されます。古いオーナーはアプリケーションの再起動をまたいで Node パッケージの解決結果を保持する場合があります。そのため、同じ絶対ブートストラップパスの下で `node_modules` を置き換えると、新しいアプリケーションに対して以前のアダプターが起動される可能性があります。バックエンドのみを更新しても、オーナーのリゾルバーは更新されません。以前の整合性のあるアプリケーション SDK を復元するか、アプリケーションの一時停止とロールバックを伴う検証済みのオーナー移行を準備してください。

開発用 SDK を更新する場合は、影響を受けるソースウォッチャーとアプリケーションのみを一時停止し、通常のフリーズ済み依存関係のインストールを実行してから、Omnitron 経由でそれらのアプリケーションを再起動してエントリーポイントを再ビルドしてください。他のプロジェクトのウォッチャー選択は保持してください。元の選択を復元する前に準備完了状態（readiness）を確認してください。適格性検証では、単一の常駐オーナー下でアップグレードとロールバックの両方を実施する必要があります。新しいシェルからのインポートが成功しても、キャッシュされた解決履歴までは検証されません。

インストール済みアプリケーションの場合は、各コードリビジョンとその依存関係を別々の物理ディレクトリに保持してください。プロジェクトの登録パスと状態パスは保持してください。既存のオーナー経由で新しい起動を確認し、通常のアプリケーション起動を繰り返して、以前のインストールへの切り戻しもテストしてください。スケジュールジョブが独自のインタープリターを起動する場合は、ジョブコマンドを個別に確認してください。通常のローカル開発スタックは、作業ツリーを実行します。

## プロセスジャニター — `process-janitor.ts` {#process-janitor--process-janitorts}

以下を回収するバックグラウンドスイープです。

- **孤児プロセス（Orphans）** — `AppHandle` がもはや存在しない子プロセス（例：スポーンの途中でデーモンが強制終了された場合）。
- **ゾンビプロセス（Zombies）** — 終了ステータスがまだ回収されていない終了済みの子プロセス。

定期的に実行され、正当な子プロセスを強制終了するほど過剰に動作することはありません。ジャニターが存在することで、デーモンの再起動時に孤児化した子プロセスの PID がリークして残るのを防ぎます。

## ビルドサービス — `build-service.ts` {#build-service--build-servicets}

各プロセスのエントリーポイントを（esbuild 経由で）アプリケーションの `.omnitron-build/` ディレクトリに事前バンドルし、デーモンが起動ごとにソースを再コンパイルする代わりに単一のコンパイル済み `bootstrap.js` をインポートできるようにします。これがランタイムのバンドルパスであり、ブートストラップモードのホットリロードに使用される esbuild インポートグラフウォッチャーも駆動します。

> `omnitron deploy build <app>` 用のデプロイ用 **tarball** は別のパスを通ります。これは `ArtifactBuilder`（`src/project/artifact-builder.ts`）を経由し、アプリケーションの `pnpm build` を実行してワークスペースの依存関係を解決し、`<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` を出力します。CLI はアーティファクトのパス、バージョン、サイズ、およびチェックサムを報告します。

## リロードのセマンティクス {#reload-semantics}

`omnitron reload <app>` は、サポートされている場合にローリングリロードをトリガーします。

- **module-worker モード**：`ProcessSupervisor.restartChild()` は宣言された各子プロセスを順次再起動し、後続の子プロセスに進むのではなく、**最初の子プロセスの失敗、アイデンティティの変更、または 30 秒のヘルスタイムアウトで停止します**。マルチインスタンスプール（`instances > 1`）では、代替ワーカーを準備完了状態にしながら既存ワーカーをドレインします。単一インスタンスの子プロセスは停止してから再起動するため、わずかな中断が発生します。
- **クラシックモード**（またはスーパーバイザーを持たない任意のアプリケーション）：直接 `restartApp(name)` にフォールバックします（停止後に起動するため、並行フォークは行われません）。

（`omnitron reload` で `<app>` を省略すると `restartAll()` が呼び出されます。）

## ウォッチ制御（オペレーター API） {#watch-control-operator-api}

`OmnitronDaemon` サービスは以下のメソッドを公開しています。

| メソッド | 効果 |
| --- | --- |
| `enableWatch({apps?})` | 指定されたアプリケーション（省略時はすべて）の監視を開始します → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | すべてのファイルウォッチャーを停止します |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }` を返します。各エントリには `{ name, directory, generation, definitionRevision }` が含まれます |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | アプリケーションごとのソース監視を受領書付きで検査、一時停止、または再開します |

CLI では `omnitron up` の `--no-watch` フラグを通じてこれらを暗黙的に公開しており、実行時には再起動なしで切り替えることができます。

## アプリケーションごとのオブザーバビリティ {#per-app-observability}

起動された各アプリケーションは以下を報告します。

- **stdio ログ** → デーモンのログコレクターサービスによって取り込まれます。
- **プロセスメトリクス** → デーモンによってサンプリングされます。ワーカーのサンプルは、認証済みのレプリケーションアウトボックスを通じてコントローラーに到達します。
- **ヘルスプローブ** → デーモンのヘルススケジューラーによってプルされます。
- **Ready / shutdown** → フォークチャネル上の IPC ハンドシェイクです。

オーケストレーターはすべてのフォークを計装するため、これらのシグナルは自動的に処理されます。アプリケーション側で `titan-health` / `titan-metrics` モジュールを読み込む以外に明示的な配線を行う必要はありません。

## 障害復旧 {#failure-recovery}

| 症状 | オーケストレーターの応答 |
| --- | --- |
| 子プロセスが 0 以外で終了 | 再起動ポリシーを適用し、バックオフを行い、`restarts++` を永続化します |
| 子プロセスが ready ハンドシェイクでタイムアウト | 起動失敗として扱い、バックオフを行い、`maxRestarts` 回まで再試行します |
| コンテナのアイデンティティ不一致 | エラーを表面化し、アプリケーションを `crashed` としてマークします（自動再試行なし） |
| TS コンパイルエラー | エラーを表面化します。開発モードの場合、ウォッチャーが次回の保存時に再試行します |
| ブートストラップモジュールが見つからない | `crashed` としてマークし、ローダーからのエラーを表面化します |
| ジャニターが孤児プロセスを検出 | 孤児プロセスに `SIGKILL` を送信し、ログを記録します |

## アンチパターン {#anti-patterns}

- **クラシックモードで多数の `@Module` を含む巨大な単一ブートストラップを使用する。**
  すべてが 1 つのプロセスに読み込まれます。関心事ごとに 1 プロセスを割り当てる module-worker モードの使用を推奨します。
- **クラッシュしたアプリケーションを削除するためにデーモンの状態 DB を直接操作する。** 影響を受けたアプリケーションに対処するには、`omnitron stop project/stack/app` を使用してください。
- **本番環境でファイルウォッチャーを有効にする。** CPU を浪費し、設定プッシュ時に本番環境を誤ってホットリロードしてしまうリスクがあります。本番エコシステムでは、スタックまたはアプリケーションのエントリに `watch: false` を設定するか、`omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` を指定してデーモンを起動する必要があります。
- **循環トポロジ宣言。** 依存関係リゾルバーが循環を検出し、起動を拒否します。循環を断ち切るようにリファクタリングしてください（多くの場合、両側がインポートする共有インターフェースモジュールを導入します）。
- **1 つのアプリケーション内でクラシックモードとワーカーモードを混在させる。** いずれか一方を選択してください。オーケストレーターは両方のモードを並行して実行できますが、それは異なるアプリケーション間に限られます。1 つのアプリケーション内では、モードはグローバルです。

## 停止の確認応答 {#stop-acknowledgements}

アプリケーションは、スーパーバイザー、クラシックプロセスグループ、およびトポロジプールが終了を確認した後にのみ `stopped` としてマークされます。失敗したプールは復旧のためにハンドルを保持します。クラシックランチャーは Titan のプロセス終了ヘルパーを使用するため、シグナルの送信や待機のタイムアウトだけでは正常な停止とはみなされません。

インフラストラクチャのティアダウンでは、失敗したコンテナが報告され、削除が成功するまでスタックの所有権とポート予約が保持されます。Xec Docker アダプターは名前を不変のコンテナ ID に解決し、削除後に存在しないことを検証します。置き換えられた名前、利用できないデーモン、または拒否されたリクエストは明示的な失敗となります。

Xec Docker アダプターは要求された停止猶予期間を保持し、トランスポートの確認応答を待つ時間を確保します。期限が切れた場合、結果は不明となります。再試行またはエスカレーションを行う前に、元の ID でコンテナを検査してください。

RPC サービスの取り下げも確認応答の一部です。取り下げに失敗した場合、プロセス終了処理を実行し続けながら、再試行のためにルーターを保持します。破棄されたプールは遅延したバックグラウンドスポーンを拒否します。破棄は終端状態です。

オーナーはプロジェクト/スタックごとに FULL 耐久性の SQLite フェンスを保存します。これにより、停止が正確なハンドル世代と操作 ID に紐付けられます。自動再開では意図的な停止を解除することはできません。コントローラー/ノードの受領書、ロールアウトの前提条件、および残存する割り当て制限については、[確定済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [Daemon](./daemon.md) — オーケストレーターを呼び出すもの
- [Architecture](./architecture.md) — オーケストレーターの位置付け
- [titan-pm](../titan/modules/pm.mdx) — オーケストレーターが基盤とするプロセスマネージャー
- [Services reference](./services-reference.md) — `OmnitronDaemon.exec` はサービスルーターを経由してルーティングされます
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
