---
sidebar_position: 5
id: "ja/omnitron/orchestrator"
slug: "/ja/docs/omnitron/orchestrator"
title: "オーケストレーター"
description: "アプリ単位の起動パイプライン — ブートストラップ、フォーク、監視、ハンドオフ。"
locale: "ja"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# オーケストレーター {#orchestrator}

オーケストレーターは、デーモンにおけるアプリ単位の起動パイプラインです。デーモンがアプリを**いつ（when）**起動するかを決定し、オーケストレーターが**どのように（how）**起動するかを担当します。具体的には、ブートストラップの特定、必要に応じた TypeScript のコンパイル、依存関係の解決、適切な子プロセスのフォーク、DI の配線、開発時のファイルウォッチャーのアタッチ、クラッシュの監視、そしてクリーンな終了処理を行います。

`src/orchestrator/` に対して検証済み：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — トップレベルサービス
- `app-handle.ts` — アプリ単位のスーパーバイザー状態
- `bootstrap-loader.ts` — bootstrap.{js,ts} の特定および読み込み
- `bootstrap-process.ts` — アプリ単位のブートストラップエントリーポイント（クラシック）
- `module-worker-process.ts` — プロセス単位のエントリーポイント（ワーカーモード）
- `classic-launcher.ts` — クラシックモードのブートストラップをフォーク
- `ts-compiler.ts` — JIT TypeScript コンパイル
- `file-watcher.ts` — 開発時のホットリロード
- `dependency-resolver.ts` — トポロジーに基づく起動順序付け
- `service-router.ts` — アプリへの RPC ルーティング
- `process-janitor.ts` — 孤立プロセスおよびゾンビプロセスの回収
- `build-service.ts` — 本番用バンドル / tarball
:::

## 2つの起動モード {#two-launch-modes}

オーケストレーターは 2 種類の明確に異なるアプリ起動形態をサポートしています。モードは `IEcosystemAppEntry` 宣言から厳密に選択されます。`bootstrap` を設定したエントリーは**ブートストラップ（モジュールワーカー）モード**で実行され、`script` を設定したエントリーは**クラシックモード**で実行されます。

### クラシックモード {#classic-mode}

単一の子プロセスが、デタッチされたプロセスグループ内でエントリーの `script` ファイルを直接実行します。そのエントリーポイントが、すべての `Application`、すべての `@Module`、および内部サブプロセスの管理を担います。

| 特性                           | 動作                                                  |
| ------------------------------ | ----------------------------------------------------- |
| フォーク数                     | アプリごとに 1 つ                                     |
| メモリ                         | すべての Titan モジュールを 1 プロセスに集約          |
| 起動時間                       | 長め — すべてを読み込むため                           |
| ユースケース                   | レガシーアプリ、モノリス型サービス                    |
| クラッシュ時の挙動             | アプリ全体 — プロセス全体が停止し、デーモンが再起動   |

### モジュールワーカーモード（新規アプリのデフォルト） {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` で宣言された `IProcessEntry` ごとに 1 つの子プロセスを起動します。各子プロセスは、そのプロセスのモジュールファイル**のみ**をインポートし、`Application.create(module)` を直接実行します。

| 特性                           | 動作                                                        |
| ------------------------------ | ----------------------------------------------------------- |
| フォーク数                     | N — `IProcessEntry` ごとに 1 つ（× `instances`）            |
| メモリ                         | プロセス単位で最小限 — そのモジュールが使用する分のみ       |
| 起動時間                       | プロセス単位では短縮。合計は同等でも並列化可能              |
| ユースケース                   | モダンなマルチプロセスアプリ、ワーカープール、分離要件      |
| クラッシュ時の挙動             | プロセス単位 — デーモンは障害が発生したプロセスのみを再起動 |

モジュールワーカーモード（`processes: [...]` を指定した `defineSystem`）では `IEcosystemAppEntry` に `bootstrap` を設定し、クラシックな単一プロセスモードでは `script` を設定してください。

## アプリハンドル {#app-handle}

`AppHandle` はオーケストレーター内部に保持されるアプリ単位のスーパーバイザーレコードです。次の情報を保持します：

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

アプリごとに 1 つの `AppHandle` が存在します。このハンドルは再起動をまたいで維持され、再起動のたびに `childProcess` / `supervisor` の参照が置き換えられます。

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

ready ハンドシェイクは必須です。少なくとも 1 つの子プロセスが ready を報告するまで、デーモンはそのアプリを「実行中（running）」とは見なしません。

## ブートストラップローダー — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap` に明示的に宣言された `bootstrapPath` を読み込みます。本番環境では、`bootstrapPath` が `/src/<rel>.ts` を指しており、対応する `/dist/<rel>.js` ビルド出力が存在する場合、`bootstrap-loader.ts` はそのコンパイル済みファイルへ自動的にマッピングします（`toCompiledPath()`）。未宣言の `<cwd>/dist/bootstrap.js` や `<cwd>/src/bootstrap.ts` ファイルを自動探索することはありません。

解決されたファイルが TypeScript の場合は、組み込みの TS コンパイラを経由します。すでにコンパイル済みの JS である場合は、直接 `import` します。

## TS コンパイラ — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣言リーダーは esbuild を使って TypeScript のブートストラップ定義をコンパイルし、素の Node がワーカーを起動する前に最新のトポロジーを検査できるようにします。宣言の読み取り、ワーカーのビルド、および監視によるリビルドは `runtime-package-resolution.ts` を共有します：

- TypeScript ワークスペースの依存関係は、相対インポート、デコレーター、コンストラクターパラメータープロパティとともにコンパイルされます。ESM 専用パッケージの export も動作します。
- コンパイル済みの SDK およびレジストリパッケージは external のまま維持され、インストール済みのモジュール ID および DI ID が保持されます。各インポートは、ライブラリのプライベート依存バージョンを含め、元のパッケージから選択された依存関係を維持します。
- external パスは**物理的な出力ディレクトリ**からの相対パスになります。登録済みプロジェクトはディレクトリシンボリックリンクである可能性があり、Node は出力をインポートする際にそのシンボリックリンクを解決します。論理的（レキシカル）な深さを使用すると無効な依存関係パスが生成されてしまいます。ESM パスでは、URL エンコードによってスペース、`#`、`%` も保持されます。

開発スタックは、物理チェックアウトだけでなく、シンボリックリンクを含む登録済みパス経由で適格性確認を行ってください。初回起動、監視リビルドをトリガーする共有ライブラリの編集、および監視を無効にした後の新規手動再起動を検証します。これにより、常駐オーナーが使用するものと同じコンパイルポリシーを確認できます。

| 動作                               | タイミング                                    |
| ---------------------------------- | --------------------------------------------- |
| 新規コンパイル                     | すべての `compileBootstrap` 呼び出し（起動間での mtime キャッシュや再利用なし） |
| コンパイルエラー                   | スローされ、呼び出し元へ通知                  |
| ソースマップ                       | `onInputs` が渡された場合は外部出力（`sourcemap: 'external'`）、それ以外は `false` |
| 出力先                             | ソースの隣に排他的な `0o600` のドットファイル `.${name}.<uuid>.omnitron-compiled.mjs`（gitignore 対象）として配置され、解放またはプロセス終了時に unlink される — グローバルキャッシュディレクトリは不使用 |

## 依存関係リゾルバー — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

各プロセスの `topology` 宣言（`expose` / `access`）によって示されるトポロジーグラフを読み取ります。**プロバイダー**が**コンシューマー**より先に起動するよう、起動順序を計算します：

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
2. （検出されたサービスマップを介して）要求されたサービスをホストしているアプリ内のプロセスを特定します。
3. そのプロセスの Netron トランスポート経由で呼び出しをプロキシします。
4. 結果を返します。

プールモード（`instances > 1`）の場合、ルーターは PM プールの `execute()` を経由してディスパッチします。これにより、Power-of-Two-Choices（P2C）ポリシーを用いてインスタンス間で負荷分散が行われます。

## ファイルウォッチャー — `file-watcher.ts` {#file-watcher--file-watcherts}

開発モード（またはアプリの `watch` が有効な場合）、オーケストレーターは（chokidar ではなく）Node ネイティブの `fs.watch({ recursive: true })` 上に構築されたアプリ単位の `FileWatcher` を実行します。ファイル変更時には次のようになります：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

ヒューリスティクス：

- **ブートストラップモードのアプリは `fs.watch` を完全にスキップします。** インポートグラフは `BuildService`（esbuild の `context.watch`）によって正確に監視されており、バンドルに寄与するファイルが正確に把握されています。その上で同じツリーに対して `fs.watch` を実行すると、重複して時間差のある再起動トリガーが発生してしまいます（開発モードにおける再起動ストームの主な原因でした）。
- **クラシック / 非ブートストラップアプリ**には `fs.watch` ウォッチャーが使用され、変更をデバウンスした後に `restartApp` を呼び出します。
- 監視対象のディレクトリが見つからない場合は、warn ではなく **error** レベルでログに記録されます（そうしないとホットリロードが気づかないうちに壊れてしまいます）。
- **停止前コンパイルと監視インシデント:** 実行中の世代を停止する前に、実行オーナーはすべてのプロセスバンドルを準備します（クラシック TypeScript のコンパイル、またはクラシック JavaScript での Node 構文チェックを実行します）。ビルドが失敗した場合、実行中の PID と監視登録はそのまま維持され、構造化された `SourceWatchReading`（`build.state`、`attempt`、`accepted`、および `omnitron watch status` と Console に表示されるサニタイズ済み `issue`）が記録され、子プロセス終了時に所有する一時コンパイル済みエントリーポイントが削除されます。

デフォルトのデバウンス時間は **300 ms** で、アプリごとに `watch` 設定で上書き可能です。エディターの保存操作では複数のイベントが発生することが多いため、ウォッチャーはバーストをウィンドウあたり 1 回の再起動に集約します。

## クラシックランチャー — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

デタッチされたプロセスグループ内で `entry.script` を直接フォークし（`.ts` は `tsx` フォールバック付きで esbuild によりコンパイル）、ready になるまで待機します。以下を管理します：

- ログ収集のための stdio パイピング。
- シグナル転送（`SIGTERM` → 子プロセス）。
- 終了コードの監視によるクラッシュ検出、および子プロセス終了時の所有する一時コンパイル済みエントリーポイントのクリーンアップ（ファイルウォッチャーからは無視されます。クラシックモードのクラッシュ再起動クールダウン用バックオフタイマーは `OrchestratorService.coolDownTimers` によって管理されます）。

## モジュールワーカーエントリーポイント — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM ワーカーランタイムがモジュールベースのトポロジーエントリーごとに（`IProcessEntry` ごとに 1 つ）インスタンス化する、汎用 `@Process` 互換クラスです。オーケストレーターはこのファイルを直接フォークするのではなく、PM `ProcessSupervisor` を介して配線します。各ワーカーは次の処理を行います：

1. `init(bootstrapPath, processName)` 経由で `bootstrapPath` と `processName` を受け取ります。
2. ブートストラップ定義を読み込み、一致する `IProcessEntry` を見つけます。
3. プロセスの `module` ファイルをインポートします。
4. モジュールのメタデータ内にある `@Service` デコレーター付きのプロバイダーを検出します。
5. エントリーのモジュールを使用して Titan `Application` を作成します。
6. ライフサイクルを実行します（`onInit` → `onStart`。`activation: 'after-ready'` が宣言されている場合は、`hooks.prepare(app, signal)` が `PreparedOperation` を返し、オーナーが `claim` を呼び出す前と `activate` の前にすべてのワーカーおよびプローブを検証し、プロバイダーの破棄前に準備済みの作業をドレインします）。
7. サービスのメソッドを Netron RPC 経由で公開し、ready を報告します。

重要な不変条件として、子プロセスはブートストラップ全体ではなく、`IProcessEntry.module` で宣言された**単一のモジュールファイル**のみをインポートします。そのため、10 個のプロセスを持つアプリでは、互いに重複しない 10 個のコードサブセットが読み込まれます。

## 内部サービスグループの監視 {#internal-service-group-observation}

インストール済みのブートストラップアプリケーションが[分離された内部サービスグループ](./infrastructure.md#isolated-internal-service-groups)（`docker.network: { name, internal: true }`）に依存している場合、コントローラーは `managedServiceGroups` をノード割り当てへ伝播し、実行オーナーはワーカーを起動する前にオーナーが生成した `internalServices`（`InternalServicePlan`）を付与します（プロジェクト入力で直接宣言された場合は拒否されます）。

- **固定化と強制的なクリティカル設定:** ワーカーを起動する前に、オーナーは各内部グループのコンテナ、rootless ボリューム、プローブコマンド、およびループバックエンドポイントを固定（ピン留め）し、そのアプリケーション内で監視されるすべてのプロセスを強制的に `critical: true` にします。同じ固定状態は `activation: 'after-ready'` の `claim` および `activate` の前にも再確認されます。
- **オーナースコープのワーカー IPC（`RUNTIME_CONTEXT.observeInternalGroup`）:**
  検証済みのインストール済みワーカーは、`InstalledRuntimeContext`（`@omnitron-dev/omnitron/runtime`）上で `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>` を受け取ります。これは予約済みの親子間 IPC（`omnitron:observe-internal-services`、ワーカーあたり同時に 1 つのインフライトリクエストのみ、タイムアウト 12 秒、シャットダウン時に中断、所有するフォークに厳密にスコープ限定）によって支えられています。
- **ピアの準備完了確認（`workersReady`）:** `workersReady` は、要求元のワーカー、すべてのプロセスプールにわたるすべての兄弟ワーカー、およびそれらの検証済み起動リリースが、内部グループの検査前後の両方でオンラインであることが確認された場合にのみ `true` になります。これにより、ワーカーは世代全体が稼働するまでバックグラウンド処理の開始をゲート制御できます。このコントラクトをサポートするオーナーは、`execution.ownerCapabilities` で `internalServiceObservation: 1` をアドバタイズします。

## Titan のアイデンティティとインストール済みアプリケーションパス {#titan-identity-and-installed-application-paths}

アプリケーションとそのブートストラップアダプターは、同一の物理的な Titan インストールを解決する必要があります。同じバージョンであっても 2 つのコピーが存在すると、異なる `Container` クラスがエクスポートされます。依存性注入（DI）でアイデンティティの不一致が報告された場合は、起動診断の両方のパスを確認し、アプリケーションのフリーズ済みインストールを復元してください。

結合（coupled）デーモンと常駐（resident）デーモンのどちらも、アプリケーションの現在の依存関係からアダプターを解決します。新しいリーダーはアプリケーション世代ごとに 1 回実行されるため、単一プロセスとプールワーカーは選択されたアダプターを共有します。破損したアダプターや異なる Titan インストールがあると、起動が妨げられます。Titan のみがインストールされている場合、アプリケーションはその同じ Titan を解決するオーナーアダプターを使用できます。

結合モードでは、どちらのフレームワークパッケージもインストールまたは宣言されていないプレーンなブートストラップも受け入れます。その場合、デーモンが独自のアダプターを提供します。

この動作はオーナー機能 `applicationRuntimeResolution: 1` としてアドバタイズされ、`omnitron status --json` や共有デーモンステータス API の `execution.ownerCapabilities` で報告されます。古いオーナーは、アプリケーションの再起動をまたいで Node パッケージの解決結果を保持することがあります。その場合、同じ絶対ブートストラップパスの下で `node_modules` を置き換えると、新しいアプリケーションに対して以前のアダプターが起動してしまう可能性があります。バックエンドのみを更新しても、オーナーのリゾルバーは更新されません。整合性のある以前のアプリケーション SDK を復元するか、アプリケーションの一時停止とロールバックを伴う検証済みのオーナー移行を準備してください。

開発用 SDK を更新する場合は、影響を受けるソースウォッチャーとアプリケーションのみを一時停止し、通常のフリーズ済み依存関係インストールを実行したうえで、Omnitron 経由でそれらのアプリケーションを再起動してエントリーポイントを再ビルドしてください。他のプロジェクトのウォッチャー選択は保持してください。元の選択を復元する前に、準備完了（readiness）を確認してください。適格性確認（Qualification）では、1 つの常駐オーナーの下でアップグレードとロールバックの両方を検証する必要があります。新しいシェルからのインポートが成功しても、キャッシュされた解決履歴まではカバーされません。

インストール済みアプリケーションについては、各コードリビジョンとその依存関係をそれぞれ異なる物理ディレクトリに保持してください。プロジェクトの登録パスおよび状態パスは保持してください。既存のオーナー経由で新しい起動を検証し、通常のアプリケーション起動を繰り返し確認したうえで、以前のインストールへのロールバックをテストしてください。スケジュールされたジョブが独自のインタープリターを起動する場合は、ジョブコマンドも個別に確認してください。通常のローカル開発スタックは、そのワーキングツリーを実行します。

## プロセスジャニター — `process-janitor.ts` {#process-janitor--process-janitorts}

以下を回収するバックグラウンドスイープです：

- **孤児プロセス（Orphans）** — `AppHandle` がすでに存在しない子プロセス（例：スポーン途中でデーモンが強制終了された場合）。
- **ゾンビプロセス（Zombies）** — 終了済みでありながら終了ステータスが回収されていない子プロセス。

定期的に実行され、正当な子プロセスを誤って終了させてしまうほど攻撃的には動作しません。ジャニターが存在することで、デーモンを再起動しても孤立した子 PID のリークが残りません。

## ビルドサービス — `build-service.ts` {#build-service--build-servicets}

各プロセスエントリーポイントを（esbuild 経由で）アプリケーションの `.omnitron-build/` ディレクトリへ事前にバンドルします。これにより、デーモンは起動ごとにソースを再コンパイルする代わりに、コンパイル済みの単一 `bootstrap.js` をインポートできます。これがランタイムのバンドルパスであり、ブートストラップモードのホットリロードに使用される esbuild インポートグラフウォッチャーもこの仕組みで駆動されます。

> `omnitron deploy build <app>` 用のデプロイメント **tarball** は別のパスを通ります。`ArtifactBuilder`（`src/project/artifact-builder.ts`）を経由し、アプリケーションの `pnpm build` を実行してワークスペースの依存関係を解決し、`<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` を書き出します。CLI はアーティファクトのパス、バージョン、サイズ、およびチェックサムを報告します。

## リロードのセマンティクス {#reload-semantics}

`omnitron reload <app>` は、サポートされている場合にローリングリロードをトリガーします：

- **module-worker モードの場合**: `ProcessSupervisor.restartChild()` が宣言された各子プロセスを順次再起動し、後続の子プロセスへ進むのではなく、**最初の子プロセスの失敗、アイデンティティの変更、または 30 秒のヘルスチェックタイムアウトが発生した時点で停止します**。マルチインスタンスプール（`instances > 1`）では、代替ワーカーを準備完了状態にしながら既存ワーカーをドレインします。単一インスタンスの子プロセスは短い停止間隔を挟んで停止および再起動します。
- **classic モード（またはスーパーバイザーを持たない任意のアプリ）の場合**: 直接 `restartApp(name)` にフォールバックします（停止してから起動 — 並列フォークは行いません）。

（`omnitron reload` で `<app>` を省略すると `restartAll()` が呼び出されます。）

## ウォッチ制御（オペレーター API） {#watch-control-operator-api}

`OmnitronDaemon` サービスは次のメソッドを公開しています：

| メソッド | 効果 |
| --- | --- |
| `enableWatch({apps?})` | 指定されたアプリの監視を開始します（省略時はすべて） → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | すべてのファイルウォッチャーを停止します |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }` を返します。各エントリには `{ name, directory, generation, definitionRevision }` が含まれます |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | レシート付きでアプリごとのソース監視を検査、一時停止、または再開します |

CLI はこれらを `omnitron up` の `--no-watch` フラグを通じて暗黙的に公開しており、実行時には再起動なしで切り替えられます。

## アプリごとのオブザーバビリティ {#per-app-observability}

起動された各アプリは次の情報を報告します：

- **stdio ログ** → デーモンのログコレクターサービスによって取り込まれます。
- **プロセスメトリクス**はデーモンによってサンプリングされます。ワーカーのサンプルは、認証済みレプリケーションアウトボックスを通じてコントローラーへ送信されます。
- **ヘルスプローブ** → デーモンのヘルススケジューラーによってプルされます。
- **準備完了 / シャットダウン** → フォークチャネル上の IPC ハンドシェイクで行われます。

オーケストレーターはすべてのフォークを計測するため、これらのシグナルは自動的に処理されます。アプリ側で `titan-health` / `titan-metrics` モジュールを読み込む以外に、明示的な配線を行う必要はありません。

## 障害復旧 {#failure-recovery}

| 症状 | オーケストレーターの応答 |
| --- | --- |
| 子プロセスが非ゼロで終了 | 再起動ポリシーを適用し、バックオフを行い、`restarts++` を永続化します |
| 子プロセスが準備完了ハンドシェイクでタイムアウト | 起動失敗として扱い、バックオフを行い、`maxRestarts` まで再試行します |
| コンテナアイデンティティの不一致 | エラーを表出し、アプリを `crashed` としてマークします（自動再試行なし） |
| TS コンパイルエラー | エラーを表出し、開発モードの場合は次の保存時にウォッチャーが再試行します |
| ブートストラップモジュールが見つからない | `crashed` としてマークし、ローダーからのエラーを表出します |
| ジャニターが孤児プロセスを検出 | 孤児プロセスに `SIGKILL` を送信し、ログに記録します |

## アンチパターン {#anti-patterns}

- **classic モードで多数の `@Module` を含む単一の巨大なブートストラップを使用すること。**
  すべてを 1 つのプロセスに読み込みます。関心事ごとに 1 プロセスを割り当てる module-worker モードの使用を推奨します。
- **クラッシュしたアプリを削除するためにデーモンの状態 DB を直接操作すること。**
  影響を受けたアプリケーションに対処するには、`omnitron stop project/stack/app` を使用してください。
- **本番環境でファイルウォッチャーを有効にすること。**
  CPU を浪費し、設定プッシュ時に誤って本番環境をホットリロードしてしまうリスクがあります。本番のエコシステムでは、スタックまたはアプリのエントリで `watch: false` を設定してください（または `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` でデーモンを起動してください）。
- **循環するトポロジー宣言。**
  依存関係リゾルバーが循環を検出し、起動を拒否します。循環を解消するようにリファクタリングしてください（多くの場合、双方がインポートする共有インターフェースモジュールを導入します）。
- **1 つのアプリ内で classic モードと worker モードを混在させること。**
  どちらか 1 つを選択してください。オーケストレーターは両方のモードを並列で実行できますが、それはアプリ間に限られます。1 つのアプリ内ではモードはグローバルです。

## 停止確認応答 {#stop-acknowledgements}

アプリケーションが `stopped` とマークされるのは、そのスーパーバイザー、classic プロセスグループ、およびトポロジープールが終了を確認した後のみです。失敗したプールはリカバリーのためにハンドルを保持します。classic ランチャーは Titan のプロセス終了ヘルパーを使用します。シグナルを送信しただけ、あるいは待機がタイムアウトしただけでは、正常な停止とはみなされません。

インフラストラクチャのティアダウンは失敗したコンテナを報告し、削除が成功するまでスタックの所有権とポート予約を保持します。Xec の Docker アダプターは、名前を不変のコンテナ ID に解決し、削除後にその不在を検証します。置き換えられた名前、利用できないデーモン、または拒否されたリクエストは明示的な失敗となります。

Xec の Docker アダプターは、要求された停止猶予期間（grace period）を保持し、トランスポートの確認応答のための時間を確保します。期限が切れた場合、結果は不明（unknown）となります。再試行またはエスカレーションを行う前に、元の ID でコンテナを検査してください。

RPC サービスの撤回も確認応答の一部です。撤回に失敗した場合、プロセス終了処理が継続されている間も、再試行のためにそのルーターが保持されます。破棄されたプールは遅延したバックグラウンドスポーンを拒否します。破棄は終端状態です。

オーナーは、プロジェクトおよびスタックごとに FULL 耐久性（FULL-durability）の SQLite フェンスを保存します。これにより、停止処理が正確なハンドル世代と操作アイデンティティに紐付けられます。自動再開によって意図的な停止を解除することはできません。コントローラー/ノードのレシート、ロールアウトの前提条件、および残余の割り当て制限については、[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [Daemon](./daemon.md) — オーケストレーターを呼び出す仕組み
- [Architecture](./architecture.md) — オーケストレーターの位置づけ
- [titan-pm](../titan/modules/pm.mdx) — オーケストレーターが基盤としているプロセスマネージャー
- [Services reference](./services-reference.md) — サービスルーターを経由する `OmnitronDaemon.exec` のルーティング
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
