---
sidebar_position: 5
id: "ja/omnitron/orchestrator"
slug: "/ja/docs/omnitron/orchestrator"
title: "オーケストレーター"
description: "アプリ単位の起動パイプライン — ブートストラップ、フォーク、監視、ハンドオフ。"
locale: "ja"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# オーケストレーター {#orchestrator}

オーケストレーターは、デーモンのアプリ単位の起動パイプラインです。デーモンがアプリを起動する**タイミング**を決定し、オーケストレーターは**方法**を担当します — ブートストラップの場所の特定、必要に応じた TypeScript のコンパイル、依存関係の解決、適切な子プロセスのフォーク、DI の接続、開発環境でのファイルウォッチャーのアタッチ、クラッシュの監視、そしてクリーンな終了処理を行います。

`src/orchestrator/` に基づいて検証済み:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — トップレベルサービス
- `app-handle.ts` — アプリ単位のスーパーバイザー状態
- `bootstrap-loader.ts` — `bootstrap.{js,ts}` の特定および読み込み
- `bootstrap-process.ts` — アプリ単位のブートストラップエントリポイント（クラシック）
- `module-worker-process.ts` — プロセス単位のエントリポイント（ワーカーモード）
- `classic-launcher.ts` — クラシックモードのブートストラップのフォーク
- `ts-compiler.ts` — JIT TypeScript コンパイル
- `file-watcher.ts` — 開発環境でのホットリロード
- `dependency-resolver.ts` — トポロジーに基づく起動順序の決定
- `service-router.ts` — アプリへの RPC ルーティング
- `process-janitor.ts` — 孤立プロセスおよびゾンビプロセスの回収
- `build-service.ts` — 本番用バンドル / tarball
:::

## 2つの起動モード {#two-launch-modes}

オーケストレーターは 2 つの異なるアプリ起動形態をサポートしています。モードは `IEcosystemAppEntry` 宣言から厳密に選択されます。`bootstrap` を設定したエントリは **bootstrap（モジュールワーカー）モード**で実行され、`script` を設定したエントリは**クラシックモード**で実行されます。

### クラシックモード {#classic-mode}

単一の子プロセスが、デタッチされたプロセスグループ内でエントリの `script` ファイルを直接実行します。そのエントリポイントは、すべての `Application`、すべての `@Module`、および内部のサブプロセス管理を作成する責務を負います。

| 特性                           | 動作                                                           |
| ------------------------------ | -------------------------------------------------------------- |
| フォーク数                     | アプリあたり 1 つ                                              |
| メモリ                         | すべての Titan モジュールが 1 つのプロセスに同居               |
| 起動時間                       | より長い — すべてを読み込むため                                |
| ユースケース                   | レガシーアプリ、モノリス型のサービス                           |
| クラッシュ時の挙動             | アプリ全体に影響。プロセス全体が終了し、デーモンが再起動する   |

### モジュールワーカーモード（新規アプリのデフォルト） {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` で宣言された `IProcessEntry` ごとに 1 つの子プロセスを起動します。各子プロセスは、そのプロセスのモジュールファイル**のみ**をインポートし、`Application.create(module)` を直接実行します。

| 特性                           | 動作                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------- |
| フォーク数                     | N 個 — `IProcessEntry` ごとに 1 つ（× `instances`）                          |
| メモリ                         | プロセスごとの最小限 — そのモジュールが使用するもののみ                      |
| 起動時間                       | プロセスあたりはより短い。合計時間は同等でも並列化可能                       |
| ユースケース                   | モダンなマルチプロセスアプリ、ワーカープール、分離要件がある場合             |
| クラッシュ時の挙動             | プロセス単位。デーモンは失敗したプロセスのみを再起動する                     |

モジュールワーカーモード（`processes: [...]` を指定した `defineSystem`）にする場合は `IEcosystemAppEntry` に `bootstrap` を設定し、クラシックな単一プロセスモードにする場合は `script` を設定します。

## アプリハンドル {#app-handle}

`AppHandle` は、オーケストレーター内部に保持されるアプリ単位のスーパーバイザーレコードです。以下の情報を保持します:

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

アプリごとに 1 つの `AppHandle` が存在します。このハンドルは再起動後も維持され、`childProcess` / `supervisor` への参照は再起動のたびに置き換えられます。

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

ready ハンドシェイクは必須です — デーモンは、少なくとも 1 つの子プロセスが ready を報告するまでアプリを「実行中」とみなしません。

## ブートストラップローダー — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap` に宣言された明示的な `bootstrapPath` を読み込みます。本番環境で `bootstrapPath` が `/src/<rel>.ts` を指しており、対応する `/dist/<rel>.js` ビルド出力が存在する場合、`bootstrap-loader.ts` はそのコンパイル済みファイルへ自動的にマッピングします（`toCompiledPath()`）。未宣言の `<cwd>/dist/bootstrap.js` や `<cwd>/src/bootstrap.ts` ファイルを自動検出することはありません。

解決されたファイルが TypeScript の場合は組み込みの TS コンパイラを経由し、すでにコンパイル済みの JS の場合は直接 `import` します。

## TS コンパイラ — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣言リーダーは esbuild を使用して TypeScript のブートストラップ定義をコンパイルし、プレーンな Node がワーカーの起動前に最新のトポロジーを検査できるようにします。宣言の読み取り、ワーカーのビルド、および監視による再ビルドは `runtime-package-resolution.ts` を共有します:

- TypeScript ワークスペースの依存関係は、相対インポート、デコレーター、コンストラクタパラメータプロパティとともにコンパイルされます。ESM 専用パッケージのエクスポートも動作します。
- コンパイル済みの SDK およびレジストリパッケージは外部（external）のまま維持され、インストールされたモジュールおよび DI の同一性が保持されます。各インポートは、ライブラリのプライベートな依存バージョンを含め、元のパッケージから選択された依存関係を維持します。
- 外部パスは**物理的な出力ディレクトリ**からの相対パスになります。登録されたプロジェクトがディレクトリのシンボリックリンクである場合、Node は出力をインポートする際にそのシンボリックリンクを解決します。字句上の深さを使用すると無効な依存パスが生成されてしまいます。また、ESM パスは URL エンコーディングによってスペース、`#`、`%` も保持します。

開発スタックを検証する際は、物理チェックアウト経由だけでなく、シンボリックリンクを含む登録済みパス経由でも検証してください。初回起動、監視対象の再ビルドをトリガーする共有ライブラリの編集、および監視無効化後の新規手動再起動を確認します。これにより、常駐オーナーと同じコンパイルポリシーが使用されていることを検証できます。

> このモジュールは `@deprecated` であり、すべてのエントリポイントを事前バンドルする
> `BuildService` によって置き換えられました。bootstrap-loader のフォールバックと
> classic-launcher との互換性のために残されています。

| 動作                           | 発生条件                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| 新規コンパイル                 | コールドスタート時。キャッシュミス（ソースの mtime による判定）                                                |
| キャッシュ済み出力の再利用     | 前回のコンパイル以降、ソースの `mtime` が変更されていない場合                                                  |
| コンパイルエラー               | スローされ、呼び出し元に通知される                                                                             |
| ソースマップ                   | 出力されない（`sourcemap: false`）                                                                             |
| 出力先                         | ソースと同じ場所に `<name>.omnitron-compiled.mjs`（gitignore 対象）として出力され、デーモン経路ではインポート後に unlink される — グローバルキャッシュディレクトリは使用しない |

## 依存関係リゾルバー — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

各プロセスの `topology` 宣言（`expose` / `access`）によって暗黙的に示されるトポロジーグラフを読み取ります。**プロバイダー**が**コンシューマー**より先に起動するように起動順序を計算します:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` を宣言するプロセスは、`SomeService` に対して `topology: { expose: true }` を宣言するプロセスが ready になるのを待機します。循環参照は起動時に検出され、設定エラーとして報告されます。

## サービスルーター — `service-router.ts` {#service-router--service-routerts}

オーケストレーターと個々のアプリプロセス間の RPC 呼び出しをルーティングします。デーモンの `exec({name, service, method, args})` が到着すると、ルーターは次の処理を行います:

1. アプリ名で `AppHandle` を検索します。
2. （検出されたサービスマップを介して）要求されたサービスをホストしているアプリ内のプロセスを特定します。
3. そのプロセスの Netron トランスポート経由で呼び出しをプロキシします。
4. 結果を返します。

プールモード（`instances > 1`）の場合、ルーターは PM プールの `execute()` を通じてディスパッチし、Power-of-Two-Choices（P2C）ポリシーを使用してインスタンス間で負荷分散を行います。

## ファイルウォッチャー — `file-watcher.ts` {#file-watcher--file-watcherts}

開発モード（またはアプリの `watch` が有効な場合）、オーケストレーターは（chokidar ではなく）Node ネイティブの `fs.watch({ recursive: true })` 上に構築されたアプリ単位の `FileWatcher` を実行します。ファイルが変更されると:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

ヒューリスティック:

- **ブートストラップモードのアプリは `fs.watch` を完全にスキップします。** これらのインポートグラフは、バンドルに寄与するファイルを正確に把握している `BuildService`（esbuild の `context.watch`）によって精密に監視されます — その上で同じツリーに対して `fs.watch` を実行すると、重複して時間差のある再起動トリガーが発生してしまいます（開発モードにおける再起動ストームの主な原因）。
- **クラシック / 非ブートストラップアプリ**には `fs.watch` ウォッチャーが使用され、変更時にデバウンスしてから `restartApp` を呼び出します。
- 監視対象ディレクトリが存在しない場合は、warn ではなく **error** レベルでログに記録されます（そうしないとホットリロードが静かに壊れてしまうためです）。
- **停止前コンパイル（Compile-before-stop）と監視インシデント:** サービング中の世代を停止する前に、実行オーナーはすべてのプロセスバンドルを準備します（またはクラシック TypeScript のコンパイル、もしくはクラシック JavaScript に対する Node 構文チェックを実行します）。ビルドが失敗した場合、サービング中の PID と監視登録はそのまま維持され、構造化された `SourceWatchReading`（`omnitron watch status` および Console で表示される `build.state`、`attempt`、`accepted`、およびサニタイズされた `issue`）が記録され、所有する一時コンパイル済みエントリポイントは子プロセスの終了時に削除されます。

デフォルトのデバウンスは **300 ms** で、アプリごとに `watch` 設定で上書き可能です。エディタの保存では複数のイベントが発生することが多いため、ウォッチャーはバーストをウィンドウあたり 1 回の再起動に集約します。

## クラシックランチャー — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

デタッチされたプロセスグループ内で `entry.script` を直接フォークし（`tsx` フォールバック付きで esbuild 経由で `.ts` をコンパイル）、ready 状態を待機します。以下を管理します:

- ログ収集のための stdio パイピング。
- シグナル転送（`SIGTERM` → 子プロセス）。
- 終了コードの監視によるクラッシュ検出、および子プロセス終了時の所有する一時コンパイル済みエントリポイントのクリーンアップ（ファイルウォッチャーからは無視されます）。
- アプリ単位のクラッシュ再起動バックオフタイマー。

## モジュールワーカーのエントリポイント — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

モジュールベースのトポロジーエントリごとに（`IProcessEntry` ごとに 1 つ）、PM ワーカーランタイムがインスタンス化する汎用 `@Process` 互換クラスです。オーケストレーターは、このファイルを直接フォークするのではなく、PM の `ProcessSupervisor` を介してこれらを接続します。各ワーカーは次の処理を行います:

1. `init(bootstrapPath, processName)` 経由で自身の `bootstrapPath` + `processName` を受け取ります。
2. ブートストラップ定義を読み込み、一致する `IProcessEntry` を見つけます。
3. そのプロセスの `module` ファイルをインポートします。
4. モジュールのメタデータ内にある `@Service` デコレーター付きプロバイダーを検出します。
5. エントリのモジュールを使用して Titan `Application` を作成します。
6. ライフサイクルを実行します（`onInit` → `onStart`。`activation: 'after-ready'` が宣言されている場合、`hooks.prepare(app, signal)` が `PreparedOperation` を返し、オーナーは `claim` を呼び出す前、および `activate` を呼び出す前にすべてのワーカーとプローブを検証し、プロバイダーの破棄前に準備済みの作業をドレインします）。
7. Netron RPC 経由でサービスのメソッドを公開し、ready を報告します。

重要な不変条件: 子プロセスは、ブートストラップ全体ではなく、`IProcessEntry.module` で宣言された**単一のモジュールファイル**をインポートします — そのため、10 個のプロセスを持つアプリは、互いに重複しない 10 個のコードサブセットを読み込みます。

## Titan のアイデンティティとインストール済みアプリケーションパス {#titan-identity-and-installed-application-paths}

アプリケーションとそのブートストラップアダプターは、同じ物理的な Titan インストールを解決する必要があります。同じバージョンであっても 2 つのコピーが存在すると、異なる `Container` クラスがエクスポートされます。依存性注入（DI）でアイデンティティの不一致が報告された場合は、起動診断の両方のパスを確認し、アプリケーションの固定（frozen）インストールを復元してください。

結合デーモン（coupled daemon）と常駐デーモン（resident daemon）はどちらも、アプリケーションの現在の依存関係からアダプターを解決します。新しいリーダーはアプリケーション世代ごとに 1 回実行されるため、単一プロセスとプールワーカーは選択されたアダプターを共有します。アダプターが破損している場合や、異なる Titan インストールが参照されている場合は起動できません。Titan のみがインストールされている場合、アプリケーションはその同じ Titan を解決するオーナーアダプターを使用できます。

結合モード（coupled mode）では、どちらのフレームワークパッケージもインストールまたは宣言されていないプレーンなブートストラップも受け入れられます。その場合、デーモンは独自のアダプターを提供します。

この動作はオーナー機能 `applicationRuntimeResolution: 1` として公開され、`omnitron status --json` および共有デーモンステータス API の `execution.ownerCapabilities` で報告されます。古いオーナーはアプリケーションの再起動をまたいで Node パッケージの解決結果を保持することがあります。そのため、同じ絶対ブートストラップパスの配下で `node_modules` を置き換えると、新しいアプリケーションに対して以前のアダプターが起動される可能性があります。バックエンドのみを更新してもオーナーのリゾルバーは更新されません。以前の一貫性のあるアプリケーション SDK を復元するか、アプリケーションの一時停止とロールバックを伴う適格なオーナー移行を準備してください。

開発用 SDK の更新では、影響を受けるソースウォッチャーとアプリケーションのみを一時停止し、通常の固定依存関係インストールを実行したうえで、Omnitron 経由でそれらのアプリケーションを再起動してエントリーポイントを再ビルドしてください。他のプロジェクトのウォッチャー選択は保持してください。元の選択を復元する前に、準備完了（readiness）を確認してください。適格性検証（qualification）では、1 つの常駐オーナーのもとでアップグレードとロールバックの両方を実施する必要があります。新しいシェルからのインポートが成功しても、キャッシュされた解決履歴までは網羅されません。

インストール済みアプリケーションでは、各コードリビジョンとその依存関係を別個の物理ディレクトリに保持してください。プロジェクトの登録パスと状態パスは保持してください。既存のオーナー経由で新しい起動を確認し、通常のアプリケーション起動を繰り返しテストし、以前のインストールへ戻せることも検証してください。スケジュールされたジョブが独自のインタープリターを起動する場合は、ジョブコマンドを個別に確認してください。通常のローカル開発スタックでは作業ツリーが実行されます。

## プロセスジャニター — `process-janitor.ts` {#process-janitor--process-janitorts}

以下を回収（reap）するバックグラウンドスイープです。

- **孤立プロセス（Orphans）** — `AppHandle` がもはや存在しない子プロセス（例：デーモンがスポーン途中で強制終了された場合）。
- **ゾンビプロセス（Zombies）** — 終了ステータスがまだ回収されていない終了済みの子プロセス。

定期的に実行されますが、正当な子プロセスを誤って終了させるほど積極的には動作しません。ジャニターが存在するため、デーモンを再起動しても孤立した子 PID がリークして残ることはありません。

## ビルドサービス — `build-service.ts` {#build-service--build-servicets}

各プロセスのエントリーポイントを（esbuild 経由で）アプリの `.omnitron-build/` ディレクトリに事前バンドルし、起動ごとにソースを再コンパイルする代わりに単一のコンパイル済み `bootstrap.js` をデーモンがインポートできるようにします。これはランタイムのバンドル経路であり、ブートストラップモードのホットリロードで使用される esbuild インポートグラフウォッチャーも駆動します。

> `omnitron deploy build <app>` 用のデプロイ **tarball** は別の経路です。これは `ArtifactBuilder`（`src/project/artifact-builder.ts`）を経由し、アプリの `pnpm build` を実行してワークスペースの依存関係を解決し、`<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` を出力します。CLI はアーティファクトのパス、バージョン、サイズ、およびチェックサムを報告します。

## リロードのセマンティクス {#reload-semantics}

`omnitron reload <app>` は、サポートされている場合にローリングリロードをトリガーします。

- **モジュールワーカーモード（module-worker mode）**: `ProcessSupervisor.restartChild()` が宣言された各子プロセスを順番に再起動し、後続の子プロセスへ進むのではなく、**最初の子プロセスの失敗、アイデンティティの変更、または 30 秒のヘルスチェックタイムアウトが発生した時点で停止します**。マルチインスタンスプール（`instances > 1`）は、代替プロセスを準備状態にしながら既存ワーカーをドレインします。単一インスタンスの子プロセスは短い停止間隔を挟んで停止・再起動します。
- **クラシックモード（classic mode）**（またはスーパーバイザーを持たないアプリ）: `restartApp(name)` に直接フォールバックします（停止してから起動するため、並列フォークは行われません）。

（`omnitron reload` で `<app>` を省略すると `restartAll()` が呼び出されます。）

## ウォッチ制御（オペレーター API） {#watch-control-operator-api}

`OmnitronDaemon` サービスは次のメソッドを公開しています。

| メソッド                                  | 効果                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | 指定されたアプリの監視を開始（省略時は全アプリ） → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | すべてのファイルウォッチャーを停止                    |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`（各エントリは `{ name, directory, generation, definitionRevision }` を保持） |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | アプリごとのソース監視をレシート付きで検査・一時停止・再開 |

CLI は `omnitron up` の `--no-watch` フラグを通じてこれらを暗黙的に提供しており、実行時には再起動なしで切り替えることができます。

## アプリごとの可観測性 {#per-app-observability}

起動された各アプリは以下を報告します。

- **stdio ログ** → デーモンのログコレクターサービスによって取り込まれます。
- **プロセスメトリクス** → デーモンによってサンプリングされます。ワーカーのサンプルは認証済みのレプリケーションアウトボックスを通じてコントローラーへ到達します。
- **ヘルスプローブ** → デーモンのヘルススケジューラーによって取得されます。
- **Ready / shutdown** → フォークチャネル上の IPC ハンドシェイクによって通知されます。

オーケストレーターがすべてのフォークを計装するため、これらのシグナルは自動的に機能します。アプリ側では `titan-health` / `titan-metrics` モジュールを読み込む以外に明示的な配線を行う必要はありません。

## 障害復旧 {#failure-recovery}

| 症状                               | オーケストレーターの応答                                       |
| ---------------------------------- | -------------------------------------------------------------- |
| 子プロセスが非ゼロで終了           | 再起動ポリシーを適用、バックオフ、`restarts++` を永続化        |
| Ready ハンドシェイクでタイムアウト | 起動失敗として処理、バックオフ、`maxRestarts` 回までリトライ   |
| Container アイデンティティ不一致   | エラーを表面化し、アプリを `crashed` にマーク（自動リトライなし） |
| TS コンパイルエラー                | エラーを表面化。dev モードの場合は次の保存時にウォッチャーが再試行 |
| ブートストラップモジュール未検出   | `crashed` にマークし、ローダーからのエラーを表面化             |
| ジャニターが孤立プロセスを検出     | 孤立プロセスに `SIGKILL` を送信してログに記録                  |

## アンチパターン {#anti-patterns}

- **クラシックモードで多数の `@Module` を含む単一の巨大なブートストラップを作成すること。**
  すべてが 1 つのプロセスに読み込まれます。関心事ごとに 1 プロセスを割り当てるモジュールワーカーモードを優先してください。
- **クラッシュしたアプリを削除するためにデーモン状態 DB を直接操作すること。**
  対象のアプリケーションを操作するには `omnitron stop project/stack/app` を使用してください。
- **本番環境でファイルウォッチャーを有効にすること。**
  CPU を浪費し、設定プッシュ時に本番環境が意図せずホットリロードされるリスクがあります。本番環境のエコシステムではスタックまたはアプリエントリで `watch: false` を設定するか、`omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` でデーモンを起動してください。
- **循環トポロジー宣言を行うこと。**
  依存関係リゾルバーが循環を検出し、起動を拒否します。循環を断ち切るようにリファクタリングしてください（多くの場合、双方がインポートする共有インターフェースモジュールを導入することで解決できます）。
- **1 つのアプリ内でクラシックモードとワーカーモードを混在させること。**
  どちらか一方を選択してください。オーケストレーターは両モードを並存して実行できますが、それはアプリ単位でのみ可能であり、1 つのアプリ内ではモードはグローバルです。

## 停止確認応答 {#stop-acknowledgements}

アプリケーションが `stopped` とマークされるのは、スーパーバイザー、クラシックプロセスグループ、およびトポロジープールが終了を確認した後のみです。失敗したプールは復旧のためにハンドルを保持します。クラシックランチャーは Titan のプロセス終了ヘルパーを使用するため、送信済みシグナルや待機のタイムアウトが成功した停止として扱われることはありません。

インフラストラクチャのティアダウンでは、失敗したコンテナが報告され、削除が成功するまでスタックの所有権とポート予約が保持されます。Xec Docker アダプターは名前を不変のコンテナ ID に解決し、削除後に存在しないことを検証します。名前の置き換え、利用不可のデーモン、または拒否されたリクエストは明示的な失敗となります。

Xec Docker アダプターは要求された停止猶予期間（stop grace period）を保持し、トランスポートの確認応答に十分な時間を確保します。期限が切れた場合、結果は不明（unknown）となります。リトライまたはエスカレーションを行う前に、元の ID でコンテナを検査してください。

RPC サービスの撤回（withdrawal）も確認応答の一部です。撤回に失敗した場合は、プロセス終了処理が継続されている間もリトライ用にルーターが保持されます。破棄されたプールは遅延したバックグラウンドスポーンを拒否します。破棄は終端状態です。

オーナーはプロジェクト／スタックごとに FULL 耐久性の SQLite フェンスを保存します。これにより、停止処理が正確なハンドル世代および操作アイデンティティに紐付けられます。自動再開によって意図的な停止が解除されることはありません。コントローラー／ノードのレシート、ロールアウトの前提条件、および残余割り当て制限については、[確定済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [Daemon](./daemon.md) — オーケストレーターを呼び出す主体
- [アーキテクチャ](./architecture.md) — オーケストレーターの位置づけ
- [titan-pm](../titan/modules/pm.mdx) — オーケストレーターが基盤とするプロセスマネージャー
- [サービスリファレンス](./services-reference.md) — `OmnitronDaemon.exec` はサービスルーター経由でルーティングされます
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
