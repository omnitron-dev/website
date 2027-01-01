---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem()、defineSystem() の全フィールドを解説します。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# 設定 {#configuration}

1 つのリポジトリは、1 つの[多数のスタックを持つプロジェクト](./projects.md)となります。共通のアプリケーション定義にはルート設定を使用し、追加の設定では別のプロジェクトを作成せずに名前付きスタックを追加できます。

Omnitron は 2 つのファイルによって駆動されます。

| ファイル | 目的 | インポート |
| ---- | ------- | ------- |
| `omnitron.config.ts` (リポジトリルート) | **Ecosystem** — 存在するアプリケーション、スタック、インフラストラクチャの定義 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (アプリごと) | **System** — アプリが実行するプロセスの定義 | `defineSystem({ ... })` |

Ecosystem はデータまたはファクトリを `default` としてエクスポートし、bootstrap はそのシステム定義をエクスポートします。Ecosystem ローダーは選択されたプロジェクトディレクトリで `omnitron.config.ts`、`.js`、`.mjs` の順にファイルを探します。`loadEcosystemConfigFile` を使用して明示的なファイルを選択することもできます。デーモンは起動時に各アプリの bootstrap を読み込みます。

`apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）に対して検証済みです。

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

スーパーバイザー、モニタリング、およびロギングは、それぞれの設定セクションが省略された場合にデフォルト値を使用します。

### ファクトリと新しい設定の読み込み {#factories-and-fresh-configuration-reads}

非同期ファクトリを使用すると、ビルド入力を実行時シークレットから分離できます。

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

デフォルトのフェーズは `runtime` です。通常のリリースビルダーは `release` を渡すため、例のトークンを読み取る必要はありません。ただし、例の選択されたアプリケーションは引き続き bootstrap、script、または正確なリリース参照を宣言する必要があります。ビルド入力とインポートされた登録情報は[ソースアドミッション](./releases.md)に関与します。

各読み込みでは、実際のファイルとその完全なネイティブインポートグラフが、新しい短命のプロセスで評価されます。推移的なインポートを変更すると次回のリロード時に反映され、以前の選択による ESM や CommonJS のキャッシュは保持されません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境変数は通常どおりの意味を保持します。相対アプリパスはその後、設定ディレクトリを基準に解決され、明示的な絶対パス `cwd` はそのまま維持されます。

ファクトリは、プレーンな宣言的オブジェクト、配列、および有限のプリミティブ値を返します。オプションの `undefined` 値は保持されます。結果内の関数、アクセサ、クラスインスタンス、循環参照、シンボル、および bigint 値は、暗黙的に削除または強制変換されるのではなく拒否されます。実行可能なライフサイクルフックは Ecosystem の結果ではなく `defineSystem` に記述してください。ファクトリは読み込み後にプロセスが終了するため、サービスを起動したりコントローラーの `process.env` の変更に依存したりしてはなりません。設定はファイルシステムおよびネットワークアクセス権を持つ信頼された実行可能コードのままですが、この分離は権限ではなく鮮度とライフタイムを制御します。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒であり、最大 10 分までの正の値を受け付けます。定義の読み込みと Ecosystem の読み込みは同じ子プロセスライフサイクルを使用します。呼び出し元は結果とプロセス終了を待機し、期限を超えるとリーダーを強制終了し、親プロセスの切断によって保留中の非同期読み込みが終了します。出力は非公開かつ 1 MiB に制限され、返されるデータは 16 MiB に制限されます。失敗時はサイズ制限および認証情報がマスクされた理由（reason）と原因（cause）が保持されます。インポート時の出力が CLI JSON を汚染することはありません。

### トップレベルフィールド — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| フィールド | 型 | 必須 | デフォルト |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | port `8080`、image `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 ms / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 s / 5 s |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 MB / 10 / true / 14 days |

`StackName` は `'dev' | 'test' | 'staging' | 'prod' | string` です。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` 内の各エントリは次のとおりです。

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| フィールド | 目的 |
| --------------- | ------------------------------------------------------------------------- |
| `name` | 一意のアプリ ID — すべての CLI コマンドで使用されます |
| `bootstrap` | ソースまたはコンパイル済み bootstrap のパス（`cwd` からの相対パスまたは絶対パス） |
| `script` | クラシックな `main.ts` へのパス（レガシーな単一プロセスアプリ用） |
| `enabled` | `false` の場合、`startAll` 時にスキップされます |
| `critical` | `maxRestarts` を超えてクラッシュすると**デーモン**を停止させます |
| `dependsOn` | このアプリを起動する前に、これらのアプリがヘルスチェックで正常（healthy）を報告するまで待機します |
| `env` | プロセス環境変数にマージされるアプリレベルの環境変数 |
| `cwd` | 相対パスの基準ディレクトリ。設定ファイルのディレクトリが自動的に設定されます |
| `restartPolicy` | アプリごとの Ecosystem `supervision` の上書き（`afterExhaustion: 'manual' \| 'retry'` を含む） |
| `releaseFrom` | 検証済みプロデューサーリリースアーティファクトをインポートする `ReleaseArtifactReference`（`{ release, manifestSha256, app }`） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | リリースベースのアプリ向けのコンパイル済みエントリポイント、リクエスト専用検証エントリ、およびインストール済み境界ルート |
| `startupTimeout` | 失敗とみなされるまでの準備完了ハンドシェイクの最大ミリ秒数（デフォルト: bootstrap 子プロセスは `60_000` ms、クラシックな `script` アプリは `30_000` ms） |
| `watch` | 開発モードのファイル監視: 文字列はディレクトリ、完全な設定オブジェクト、または `false` |
| `staticCheckoutFiles` | チェックアウト専用の `omnitron sdk reattest` の対象となる、クラシックな `watch: false` アプリ上の正確な cwd 相対パスの追跡対象静的ブラウザアセット（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`） |

1 つの Ecosystem エントリは 1 つのアプリケーションを記述します。レプリカ数は個別の `defineSystem` プロセスエントリで `processes[].instances` を使って宣言します。クラシックな `script` エントリは 1 つのプロセスを起動します。アプリケーション全体に対する `instances` の上書きはありません。既存の設定に 1 以外の乗数が含まれている場合、要求より少ないプロセスを暗黙的に起動するのではなく、ライフサイクル変更前に拒否されます。実行時のプールサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジは書き換えられません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には 1〜16 個の一意に命名されたチェックが含まれます。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用間隔を制限し、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウトを制限します。HTTP プローブでは `url`、オプションの成功判定用 `expectedStatus`、および 1〜16 個の完全一致 JSON スカラーフィールドを指定するオプションの `expect` を宣言します。クラシックアプリケーションごとに 1 つのハートビートプローブで、`cwd` からの相対パスとなる `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。複数のドメインチェックは、そのレポート内にまとめてください。bootstrap アプリケーションは `hooks.onHealthCheck` を通じて完了した作業を報告します。[レディネスとハートビートの例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント単位で完全一致比較を行います。`['test']` は `test` ディレクトリを除外しますが、`['test/**']` は glob パターンではないためどのセグメントにも一致しません。デフォルトの除外対象には `node_modules`、`dist`、`.git`、およびテストディレクトリが含まれます。ブートストラップソースの変更検知には、ワークスペースライブラリを含めたコンパイラのインポートグラフが使用されます。両方のウォッチャーモードについては、[開発レシピ](./recipes.md)を参照してください。

Watch は共有オーナー内のアプリケーション単位のポリシーです。他のアプリケーションが開発モードを使用していても、インストール済みリリースはウォッチャーとソースコンパイルの両方から除外されます。その `releaseRoot` がインストール済みの実行境界を示し、起動レシートと整合性チェックによって引き続きそのファイルが認証されます。リリース承認をバイパスする目的でソースエントリに `releaseRoot` を追加しないでください。

`watch: false` を指定すると、ソースエントリに対する自動的な再ビルドと再起動が抑制されます。明示的な再起動を実行した場合は、現在の TypeScript ソースがコンパイルされます。watch を無効化するとウォッチャーの破棄完了を待機し、キューに積まれた自動再起動をキャンセルします。再度有効化すると、無効化されていた間に行われた変更が別の編集を必要とせずに照合・反映されます。

再起動がすでにアプリケーションを停止させている最中にアプリケーションが明示的に再定義された場合、同一内容の再定義であっても、先の再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態で維持されるため、状態を確認して明示的に起動してください。アプリケーションの定義が変更されていない場合、グローバルな watch のみを無効化すると、すでに承認済みの再起動はそのまま完了します。

インストール済みスタックの停止と再開では、この watch ポリシーとは無関係に検証済みリリースが保持されます。これらの保証には更新された実行オーナーが必要であり、コントローラーのみを更新しても、古いオーナーにすでにロードされているウォッチャーを変更することはできません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境をスコープとして定義します。起動および自動リカバリは、有効化されたスタックをそれぞれ独立して受け入れます。ローカルの Docker が利用可能かどうかは、リモートアタッチや外部インフラストラクチャを使用するスタックの受け入れを制限しません。プロビジョニングの失敗は該当するスタックに紐づいたままとなり、そのスタックは 1 分から 15 分の独自の指数バックオフで再試行します。稼働中および縮退状態のスタックはアプリケーション監視の配下に留まり、リカバリによってスタック全体が再起動されることはありません。

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| フィールド | 効果 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` — 単一ホスト、`remote` — 単一リモートホスト、`cluster` — マルチノード |
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニングおよびマイグレーションを所有します。`controller` は生成される非所有のノード割り当てです。`external` は明示的に構成された既存のサービスを使用します |
| `managedOrigin` | `controller` 割り当てに必須のソースプロジェクト／スタックバインディングです。プロジェクトのベース名から推論されることはありません |
| `watch` | 管理対象のソースアプリではデフォルトで `true` です。必要に応じて明示的に無効化してください |
| `nodes` | `remote`／`cluster` 向け：`IStackNode` 参加ノードのリスト |
| `infrastructure` | エコシステム `infrastructure` のスタック単位のオーバーライド |
| `settings` | コンテナプレフィックス、ポートオフセット、環境変数、ログレベル |
| `apps` | `'all'` または明示的なリスト — このスタックで実行するエコシステムアプリを指定します |
| `portRange` | この範囲内でスタックサービスのポートを自動割り当てします |
| `serviceOverrides` | 宣言されたインフラストラクチャのサービス単位のオーバーライド（外部ホストへの向き先変更など） |
| `capacity` | `omnitron topology capacity` およびローリングデプロイメントの一時停止承認で使用されるオプトインの `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、および任意の `monthlyCostPerHost`） |
| `release` | `StackReleaseRequirements`: `mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 受信側ローカルの検証済みリリースインストールポインタ（ハンドオフ RPC 経由で渡されることはありません） |

非所有モードはローカルのアプリケーション割り当てにのみ適用されます。明示的なアプリケーション接続設定を保持し、スタックレベルのインフラストラクチャ宣言および `serviceOverrides` を拒否し、他のスタックに属している可能性のあるエコシステムのインフラストラクチャデフォルトを無視します。要件検出（Requirement discovery）は、ノードに代替サービスの作成やそのマイグレーションの実行を許可するものではありません。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

各リモートノードは独自の omnitron デーモンを実行します（通常は **slave** として動作します）。マスターデーモンは `OmnitronSync` サービスを介して状態のレプリケーションを調整します。

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

ポートオフセットを使用すると、同じホスト上で `dev` スタックと `staging` スタックを並べて実行できます。

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — 再起動ポリシー {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| ストラテジー | 動作 |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one` | クラッシュしたアプリのみを再起動し、他のアプリは継続します |
| `one_for_all` | 1 つのアプリがクラッシュするとすべてのアプリを再起動します（アトミックなスタック再起動） |
| `rest_for_one` | クラッシュしたアプリと、その後に起動されたすべてのアプリを再起動します（カスケード修復） |

デフォルト：`one_for_one` / 最大 `5` 回の再起動 / `60 000` ms ウィンドウ / 指数バックオフ `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| フィールド | 効果 |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval` | プローブの実行間隔（デフォルト 15 秒） |
| `healthCheck.timeout` | プローブごとのタイムアウト期限（デフォルト 5 秒） |
| `metrics.interval` | サンプリング間隔（デフォルト 5 秒） |
| `metrics.historyMaxAge` | 永続履歴の保持期間（デフォルトは `7d`）。Titan が期間を検証します |
| `metrics.retention` | レガシーの数値設定。永続ストアは制御しません |
| `alertSink` | デーモンアラート用のオプションの Netron 配信ターゲット `{ app, service, method, host? }` |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` と `maxFiles` はディスク上のローテーションされた**ファイル**の上限を定めます。`databaseRetentionDays` は**テーブル**の上限を定めます。これは異なる障害モードを持つ別のストアであり、この設定が存在するまではテーブルにまったく上限がありませんでした（開発ホストでは `logs` が 13 GB に達していました）。2 週間という期間は、週末に発生したインシデントを調査するのに十分な長さであり、かつテーブルがディスク上で最大の領域を占め続けるのを防ぐのに十分な短さです。

リテンション（保持期限管理）は行を削除しますが、ファイルサイズ自体は縮小しません。Postgres は解放されたページをテーブル内部に保持して再利用するため、一度肥大化したテーブルはディスク上で大きいまま残ります。`doctor` はこれを `db.bloated` として別途報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう案内します。`logs` テーブルがライブ行数に比べて極端に大きい場合は、リテンション自体は機能しており、単にディスク領域が OS に返却されていないことを意味します。

受け取った設定にこのキーが存在しない場合、デーモンはリテンションを**オフ**にします。コレクター内部で誤ったデフォルト値が選ばれると、誰も削除を求めていない履歴を削除してしまうためです。通常の方法でロードされた設定には上記のデフォルト値が含まれますが、手動で組み立てられた設定には含まれません。

アプリ単位のオーバーライドは `IAppDefinition.observability.logging` に定義します（後述の `defineSystem` を参照してください）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定されている場合、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナをプロビジョニングし、リバースプロキシ、メンテナンスモード（Redis から駆動）、レート制限、および将来の PoW CAPTCHA を提供します。

## `defineSystem(definition)` — アプリごとの `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### トップレベルフィールド — `IAppDefinition` {#top-level-fields--iappdefinition}

| フィールド | 型 | 必須 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name` | `string` | ✓ |
| `version` | `string` | ✓ |
| `processes` | `IProcessEntry[]` — 1 つ以上含める必要があります | ✓ |
| `requires` | `IAppRequirements` *(非推奨。`config/default.json` の `omnitronConfig.infrastructure` を使用してください)* | |
| `auth` | アプリレベルの認証マネージャー / JWT 設定 | |
| `config` | `{ sources?, envPrefix? }` | |
| `shutdown` | `{ timeout?, priority?, drainConnections? }` | |
| `hooks` | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck` | |
| `omnitronConfig` | `OmnitronAppConfig` — 宣言的インフラストラクチャ（database、redis、s3、カスタムサービス） | |
| `env` | `Record<string, string>` | |
| `cwd` | `string` | |
| `observability` | `{ metrics?, tracing?, logging? }` | |

### `IProcessEntry` — `defineSystem` の中核 {#iprocessentry--the-heart-of-definesystem}

各エントリは厳密に 1 つのフォーク（または `instances > 1` の場合は N 個のフォークからなるプール）になります。

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### トポロジー — プロセス間サービスメッシュ {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron はこのプロセスから `@Service` メタデータを自動検出し、アプリケーションのプライベートな Netron コンテキストにプロキシを登録します。プールでは負荷分散ディスパッチが使用され、シングルトンでは現在の各子プロセスに追従します。
- `access: [...]` — このプロセスが必要とする Netron サービス名のリストです。ブートストラップは、`createToken('topology:{ServiceName}')` の下で DI にプロキシを注入します。

サービス名は 1 回のアプリケーション起動内で解決されます。別のプロジェクトやスタック内の同一の名前は独立しており、1 つのアプリケーション内でプロバイダーが重複すると起動に失敗します。[アプリケーションサービスの分離](./topology.md#application-service-isolation)を参照してください。

`access` は注入される兄弟プロキシを宣言します。1 つのアプリケーション内のプロセスは、そのプライベートなサービス名前空間を共有します。これにより兄弟プロセス間に OS 分離やメソッドごとの認可が作成されるわけではありません。

#### トランスポート {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

この特定のプロセスから該当プロトコルで Netron を公開するには、`transports.http.port` または `.websocket.port` を設定します。

#### スケーリング（プールモード、`instances > 1`） {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

`auto` 戦略では `titan-pm` オートスケーラーが使用され、オーケストレーターがターゲットに基づいてワーカーを追加・削除します。`fixed` は負荷にかかわらず、宣言された `instances` 数を維持します。

#### プロセスごとの認証 {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` は明示的に無効化します。省略した場合はアプリケーションの認証を継承します。

### `OmnitronAppConfig` — 宣言的インフラストラクチャ（アプリごとの `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`bootstrap.ts` ではなく、`config/default.json` の `omnitron` キー配下に配置します：

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| フィールド | 型 |
| ----------------- | ------------------------------------------------------------- |
| `database` | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリはスタックの共有 PostgreSQL コンテナ内に独自のデータベースを取得します） |
| `redis` | `boolean \| { prefix?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリは割り当てられた DB インデックスを使用してスタックの Redis コンテナを共有します） |
| `s3` | `boolean \| { bucket?, quota? }` |
| `services` | `{ discovery?, notifications?, pricing? }` |
| `infrastructure` | `Record<string, IServiceRequirement>` — カスタムコンテナ |

`services` は、デーモンがプロビジョニングするインフラストラクチャではなく、デーモンが自動的に配線する共有機能を有効にします：

| フラグ | 配線される内容 |
| ---- | ------------- |
| `discovery` | アプリをサービスディスカバリに登録します |
| `notifications` | アプリを通知用 Redis データベースに接続します |
| `pricing` | `pricingRedis`（ホスト、ポート、パスワード、および **pricing アプリ自身の Redis データベースインデックス**）を注入します。これにより、このアプリは RPC 経由で問い合わせる代わりに、ソースから直接価格データを読み取れます |

`pricing` はその存在を知っておく価値があります。設計上アプリ横断的であり、データベースインデックスはユーザーではなくデーモンによって割り当てられ、他のアプリの Redis への接続をアプリに提供する手段はこれ以外にはありません。

Omnitron はこれらを読み取り、不足しているインフラストラクチャをプロビジョニングして、解決済みの環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）を起動時にアプリへ注入します。アプリがインフラストラクチャのアドレスをハードコードすることはありません。

→ 詳細なリファレンス：[インフラストラクチャ](./infrastructure.md)。

### ライフサイクルフック {#lifecycle-hooks}

アプリレベルおよびプロセスレベルの `hooks` は同じ構造を持ちます：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

プロセスレベルのフックはアプリレベルを上書きします。スキーマの健全性チェックには `beforeStart` を、検証済みのワーカーおよびプローブのレディネスに基づいてアクティベーションを制御するには（`afterStart` の代わりにシングルインスタンスプロセスで `activation: 'after-ready'` を指定した）`prepare` を（いずれかのプロセスが `activation` を宣言すると、デフォルトの `shutdown.timeout` は `15_000` ms / `PREPARED_SHUTDOWN_MS` になります）、キャッシュのプライミングには `afterStart` を、ヘルスプローブにカスタムチェックを公開するには `onHealthCheck` を使用します。実用的な `message` 値を持つ名前付きの `checks` を返してください。`details` などの任意のフィールドはプロセスヘルスコントラクトの一部ではありません。デーモンは CLI と Console の両方に対してチェック名とメッセージを保持します。[ドメインのレディネス](./diagnostics.md#domain-readiness)を参照してください。

### カスタムルート {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

カスタムルートは、同じ HTTP トランスポート上で Netron により公開されたサービスと並んで配置されます。

## デーモン設定 — `IDaemonConfig`（project-config ではありません） {#daemon-config--idaemonconfig-not-project-config}

デーモン自身の設定（パス、ポート、ロール、クラスター、シークレット、health-monitor など）は `omnitron.config.ts` には含まれ**ません**。デフォルト値は組み込まれています（[デーモン / 設定のデフォルト](./daemon.md#daemon-configuration)を参照）。サポートされているインスタンスポリシーは `~/.omnitron/config.json`（または選択された `OMNITRON_HOME`）に永続化してください。CLI フラグと環境変数は、明示的に公開されている設定のみを上書きします。これらは起動時設定であり、ライブ変更ではありません。

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

さらに 3 つのインスタンスレベル設定は、`IDaemonConfig` 自体ではなく `SavedDaemonConfig`（`~/.omnitron/config.json`）に保存されます。具体的には、`webapp?: boolean`（Console サーバーを自動的に起動するかどうか）、`releaseStore?: ReleaseStoreConfig`（S3 互換アーティファクトストア `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`）、および `storageRoots?: StorageRootPolicy`（`omnitron storage roots` によって保存されるインスタンスローカルのファイルシステム ID。初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` を介してシード可能で、RPC から参照可能なデーモン設定にはマージされません）です。

### データベースバックアップポリシー {#database-backup-policy}

他の設定やプライベートなファイルパーミッションを保持したまま、このフィールドをデーモンの既存の `config.json` にマージしてください：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

この値はミリ秒単位の正の整数で、最大値は `86400000`（24 時間）です。省略した場合は 30 分が選択されます。同じ時間枠が、ストリーム、圧縮、および永続的なファイル公開を含む、ローカルまたは Docker の各 PostgreSQL ダンプとリストアに適用されます。無効な値の場合、バックアップ RPC とスケジュールが利用可能になる前に起動が拒否されます。S3 オブジェクト転送と Tor アーカイブではこの設定は使用されません。

変更したポリシーは、計画的な再起動またはレビュー済みの[バックエンドの置き換え](./backend-handoff.md)を通じて読み込んでください。有効な `databaseTimeoutMs` と前回のスケジュール実行結果は `omnitron backup schedules --json` で確認できます。制限時間には、増加するアーカイブの書き込みにかかる時間も含まれます。タイムアウト時には、診断情報にフェーズと処理済みアーカイブバイト数が報告されます。gzip ダンプの場合、この数値は圧縮後のバイト数です。PostgreSQL は非圧縮の転送進捗を別途報告します。制限時間を増やす際は、アーカイブ全体を収容できる空き容量がストレージにあることを確認してください。リストアがタイムアウトする前に適用された SQL はデータベースに残る可能性があります。[バックアップとリストア](./cli.md#backups)を参照してください。

#### スケジュールされたダンプからローカルデータベースを除外する {#scheduled-database-exclusions}

0.4.13 のソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されています。厳密な `project/stack/database` ターゲットのリストを設定してください。`project/stack` を指定したエントリは、このホスト上のそのスタック内にあるすべての PostgreSQL データベースを対象とします。たとえば、開発者は既存の毎時スケジュールで他のデータベースを保護し続けながら、再現可能なキャッシュやスクラッチ環境を除外できます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略された場合や空のリストの場合、対象となるすべてのデータベースが含まれます。デーモンは起動時に、スケジュールされた `all`、`full`、および単一データベースのパスにこのポリシーを適用します。コントロールプレーン、デーモン状態、およびその他のリソースバックアップは通常の範囲を維持します。レビュー済みの再起動またはバックエンドの置き換え後、`omnitron backup schedules --json` を実行すると、読み込まれた除外設定、それらがカバーする到達可能なデータベース、および各パスで記録された除外対象が表示されます。手動のバックアップとリストアでは、引き続き記録されたデータベースオリジンが使用されます。スケジュールされたローテーションでは、除外されたデータベースに属するアーカイブが保持されます。また、記録されたオリジンが除外設定に一致する可能性がある古いアーカイブも保持されます。その他のデータベースでは通常のローテーションが維持されます。

## ランタイム DTO（RPC によって返される型） {#runtime-dtos-returned-by-rpc}

これらの型構造は、`omnitron status` の JSON 出力や webapp のデータに現れます。

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: string;
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts` で定義されています。正確なフィールド構造についてはそちらを参照してください（`AggregatedHealthDto.apps[name]` にはオプションの `observedAt` も含まれます）。CLI と webapp は型付き `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` は、`validateProcessTopology`（`@omnitron-dev/omnitron` および `@omnitron-dev/omnitron/config` からもエクスポートされます）を使用して、モジュール読み込み時に同期的に検証を行います。

| チェック項目 | 送出されるエラー |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が未指定、または文字列ではない | `DefineSystemError` |
| `processes` が空 | `DefineSystemError('At least one process must be defined')` |
| プレーンでない、または列挙不可なプロセス記述子 | `DefineSystemError` (`validateProcessTopology`) |
| `name` のないプロセス | `DefineSystemError('Every process must have a name')` |
| `module` のないプロセス | `DefineSystemError('Process X must have a module path')` |
| 重複したプロセス名 | `DefineSystemError('Duplicate process name X')` |
| HTTP ポートが 1〜65535 の整数ではない | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket ポートが 1〜65535 の整数ではない | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` での固定 HTTP/WS ポート指定、または重複するバインドアドレス（`0.0.0.0`、`[::]`、正規化された IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 無効なオートスケーリング境界（`2 <= instances <= maxInstances` を満たす必要があります） | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` での `activation: 'after-ready'`、`hooks.prepare` の欠落、または `afterStart` との併用 | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS ポートのないプロセスへの `rateLimit` 指定、またはシリアライズ不可なポリシー | `DefineSystemError` (`validateRateLimits`) |

無効な設定は `import('bootstrap.js')` の時点で失敗し、デーモンはエラーを表面化させ、アプリを `errored` としてマークします。

## ローダーの動作 {#loader-behaviour}

`loader.ts` の `loadEcosystemConfig(cwd)` は、**`cwd` の直下にある** `omnitron.config.ts`、`omnitron.config.js`、および `omnitron.config.mjs` を確認します（親ディレクトリへの遡りは行いません）。`omnitron up` を実行すると、解決処理は次の順序で確認を行います。

1. 明示的な `--config <path>`。
2. プロジェクトレジストリ内の明示的な `--project <name>`。
3. `cwd` に一致する登録済みプロジェクト（`cwd` 直下の `omnitron.config.ts`）。
4. 最初に登録されたプロジェクト、その後に `loadEcosystemConfig(cwd)`。

プロジェクトディレクトリの `omnitron.stacks.json` に保存されたユーザー定義スタックは、`omnitron.config.ts` からの宣言の下位にマージされます（名前が衝突した場合は `config.stacks` が優先されます）。`@omnitron-dev/omnitron/config` は、`createOmnitronConfigSchema(z)`（`config/default.json` 内の `omnitron` ブロック用の Zod バリデーター）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION`、および `DAEMON_SERVICE_ID` もエクスポートします。

`IEcosystemAppEntry` の `cwd` には、そのアプリを宣言した設定ファイルのディレクトリが自動的に設定されます。そのため、アプリエントリ内の相対パスはデーモンの作業ディレクトリではなく、プロジェクトルートを基準として解決されます。手動での上書きが必要になることはほとんどありません。

## 推奨レイアウト {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — コンパイル済みアーティファクト
  - `ingest/`
- `infra/`
  - `nginx/` — ゲートウェイ設定（ecosystem.gateway から参照）
- `package.json`
:::

## アンチパターン {#anti-patterns}

- **`omnitron.config.ts` にシークレットを記述すること。** このファイルはリポジトリにコミットされます。`omnitron secret set` を使用し、アプリ内では `process.env` 経由で読み取ってください。
- **同じアプリで `bootstrap` と `script` を混在させること。** どちらか一方を選択してください。新規コードには `bootstrap` を使用し、`script` はレガシーなクラシックアプリにのみ使用します。
- **スタック間でポート番号をハードコードすること。** 1つのホスト上で開発環境とステージング環境を共存させられるよう、`portOffsets` を使用してください。
- **`topology.expose` なしで `instances > 1` を指定すること。** `expose` がないと、プールワーカーは兄弟プロセスから見えなくなります。`expose` を追加するか、プール設定を削除してください。
- **いたるところで `critical: true` を設定すること。** これではどのプロセスがクラッシュしてもデーモンが停止してしまいます。`critical` は、その不在によってデプロイメント全体が真に成立しなくなる重要なアプリにのみ使用してください。
- **`OmnitronAppConfig` を使わずに `config/default.json` を手動編集してインフラを追加すること。** スキーマは検証されるため、宣言的に記述するのが正しい方法です。

## インタラクティブ SSH ポリシー {#interactive-ssh-policy}

`IDaemonConfig.terminal` は、プログラムからデーモンを構築または起動する際（`DaemonStartOptions`）に `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、および `disconnectTimeoutMs` を受け取ります。この設定は `omnitron.config.ts` からは読み込まれません。詳細は [SSH ポリシー一覧とデフォルト値](./terminal.md#session-lifetime-and-limits) を参照してください。

## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` の `files` は、ノードごとの管理者向けファイルアクセスを設定するものであり、プロジェクトのエコシステム設定ではありません。省略した場合、デーモンの OS 権限の範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには、`enabled: false` または `roots: []` を設定してください。明示的な `roots` 配列を指定すると、デフォルト設定が `{ id, label, path, readOnly? }` エントリに置き換わります。設定例と境界については、[ファイルワークスペース](./files.md#configure-access-per-node) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定が駆動する仕組み
- [デーモン](./daemon.md) — 独自の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` がどのように変換されるか
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細解説
- [CLI](./cli.md) — この設定を読み取るコマンド
