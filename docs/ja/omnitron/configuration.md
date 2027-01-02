---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem()、defineSystem() のすべてのフィールドについて解説します。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# 設定 {#configuration}

1つのリポジトリは、1つの[複数のスタックを持つプロジェクト](./projects.md)に対応します。共有されるアプリケーション定義にはルート設定を使用し、追加の設定ファイルからは新しいプロジェクトを作成することなく名前付きスタックを追加できます。

Omnitron は2つのファイルによって駆動されます：

| ファイル | 目的 | インポート |
| ---- | ------- | ------- |
| `omnitron.config.ts`（リポジトリルート） | **エコシステム** — 存在するアプリ、スタック、インフラストラクチャの定義 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（アプリごと） | **システム** — アプリが実行するプロセスの定義 | `defineSystem({ ... })` |

エコシステムはデータまたはファクトリを `default` としてエクスポートし、ブートストラップはそのシステム定義をエクスポートします。エコシステムローダーは、選択されたプロジェクトディレクトリ内で `omnitron.config.ts`、`.js`、`.mjs` の順にファイルを確認します。`loadEcosystemConfigFile` を使用して明示的にファイルを選択することもできます。デーモンは起動時に各アプリのブートストラップを読み込みます。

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

スーパーバイザー、モニタリング、およびロギングは、それぞれの設定セクションが省略された場合、デフォルト値を使用します。

### ファクトリと最新の設定読み込み {#factories-and-fresh-configuration-reads}

非同期ファクトリを使用すると、ビルド入力とランタイムシークレットを分離できます：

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

`runtime` がデフォルトのフェーズです。通常のリリースビルダーは `release` を渡すため、この例のトークンを読み取る必要はありません。ただし、この例で選択されたアプリケーションは、引き続きブートストラップ、スクリプト、または正確なリリース参照を宣言する必要があります。ビルド入力およびインポートされた登録情報は[ソースアドミッション](./releases.md)に関与します。

読み込みのたびに、実際のファイルとその完全なネイティブインポートグラフが、新しい短命のプロセスで評価されます。推移的なインポートを変更すると次回のリロード時に反映され、以前の選択時の ESM や CommonJS のキャッシュは保持されません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境変数は、それぞれの通常の意味を保持します。相対パスで指定されたアプリパスは、その後設定ディレクトリを基準に解決されます。明示的な絶対パスの `cwd` はそのまま維持されます。

ファクトリは、プレーンな宣言的オブジェクト、配列、および有限のプリミティブ値を返します。オプショナルな `undefined` 値は保持されます。戻り値内の関数、アクセサ、クラスインスタンス、循環参照、Symbol、および BigInt 値は、暗黙的に削除または型変換されるのではなく拒否されます。実行可能なライフサイクルフックは、エコシステムの結果ではなく `defineSystem` に記述してください。ファクトリはサービスを起動したり、コントローラーの `process.env` の変更に依存したりしてはなりません。ファクトリのプロセスは読み込み後に終了します。設定ファイルは依然としてファイルシステムやネットワークへのアクセス権を持つ信頼された実行可能コードであり、この分離は権限ではなく最新性とライフタイムを制御するためのものです。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒で、最大 10 分までの正の値を指定できます。定義およびエコシステムの読み込みは同じ子プロセスライフサイクルを使用します。呼び出し元は結果とプロセス終了を待機し、期限を超えるとリーダーを強制終了し、親プロセスが切断されると保留中の非同期読み込みを終了します。出力は非公開かつ 1 MiB に制限され、返されるデータは 16 MiB に制限されます。失敗時には、認証情報がマスクされた上限付きの理由と原因が保持されます。インポート時の出力が CLI の JSON を汚染することはありません。

### トップレベルフィールド — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| フィールド | 型 | 必須 | デフォルト |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | ポート `8080`、イメージ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo（`defineEcosystem` では任意、解決済み `IEcosystemConfig` には設定される） |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 秒 / 5 秒（`defineEcosystem` では任意、解決済み `IEcosystemConfig` には設定される） |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 日（`defineEcosystem` では任意、解決済み `IEcosystemConfig` には設定される） |

`StackName` は `'dev' | 'test' | 'staging' | 'prod' | string` です。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` 内の各エントリ：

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
| `name`          | 一意のアプリ ID — すべての CLI コマンドで使用されます |
| `bootstrap`     | ソースまたはコンパイル済みブートストラップへのパス（`cwd` からの相対パスまたは絶対パス） |
| `script`        | クラシックな `main.ts` へのパス（レガシーのシングルプロセスアプリ向け） |
| `enabled`       | `false` にすると `startAll` 時にスキップされます |
| `critical`      | `maxRestarts` を超えてクラッシュした場合、**デーモン**ごと停止させます |
| `dependsOn`     | このアプリを起動する前に、ここで指定したアプリが正常（healthy）と報告されるまで待機します |
| `env`           | プロセス環境変数に上書きマージされるアプリレベルの環境変数 |
| `cwd`           | 相対パスの基準ディレクトリ。設定ファイルのディレクトリが自動的に設定されます |
| `restartPolicy` | エコシステム `supervision` のアプリごとの上書き設定（`afterExhaustion: 'manual' \| 'retry'` を含む） |
| `releaseFrom`   | 検証済みのプロデューサーリリースアーティファクトをインポートする `ReleaseArtifactReference`（`{ release, manifestSha256, app }`） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | リリースベースのアプリにおけるコンパイル済みエントリーポイント、リクエスト専用検証エントリー、およびインストール済み境界ルート |
| `startupTimeout`| 失敗と見なされるまでのレディハンドシェイクの最大ミリ秒数（デフォルト：ブートストラップ子プロセスは `60_000` ms、クラシックな `script` アプリは `30_000` ms） |
| `watch`         | 開発モードのファイル監視：文字列＝ディレクトリ、完全な設定オブジェクト、または `false` |
| `staticCheckoutFiles` | チェックアウト専用の `omnitron sdk reattest` の対象となる、クラシック `watch: false` アプリ上の `cwd` 相対の厳密に追跡された静的ブラウザアセット（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`） |

エコシステムエントリは 1 つのアプリケーションを記述します。レプリカ数は、個別の `defineSystem` プロセスエントリ上の `processes[].instances` で宣言します。クラシックな `script` エントリは 1 つのプロセスを起動します。アプリケーション全体の `instances` による上書き設定はありません。既存の設定に 1 以外の乗数が含まれている場合、要求された数より少ないプロセスを暗黙的に起動するのではなく、ライフサイクル変更の前に拒否されます。ランタイムのプールサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジ自体は書き換えられません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には、一意な名前を持つ 1〜16 個のチェックが含まれます。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用期間の上限を定め、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウト上限を定めます。HTTP プローブでは、`url`、任意の成功ステータス `expectedStatus`、および 1〜16 個の完全一致 JSON スカラーフィールドを含む任意の `expect` を宣言します。クラシックアプリケーションごとに 1 つのハートビートプローブが指定でき、`cwd` からの相対パス `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。複数のドメインチェックは、そのレポート内にまとめてください。ブートストラップアプリケーションは `hooks.onHealthCheck` を通じて完了した処理を報告します。[レディネスとハートビートの例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント全体を比較します。`['test']` はテストディレクトリを除外しますが、`['test/**']` はグロブではなく、どのセグメントにも一致しません。デフォルトでは `node_modules`、`dist`、`.git`、およびテストディレクトリが含まれます。ブートストラップソースの変更は、ワークスペースライブラリを含むコンパイラのインポートグラフを使用します。両方のウォッチャーモードについては、[開発レシピ](./recipes.md)を参照してください。

Watch は、共有オーナー内におけるアプリケーションポリシーです。インストール済みリリースは、他のアプリケーションが開発モードを使用している場合でも、ウォッチャーとソースコンパイルの両方から除外されます。その `releaseRoot` はインストール済みの実行境界を示し、起動レシートと整合性チェックが引き続きそのファイルを認証します。リリース許可をバイパスするためにソースエントリに `releaseRoot` を追加しないでください。

`watch: false` は、ソースエントリの自動再ビルドおよび自動再起動を抑制します。明示的な再起動では、引き続き現在の TypeScript ソースがコンパイルされます。watch を無効にすると、ウォッチャーの破棄を待機し、キューに入れられた自動再起動をキャンセルします。有効にすると、無効化されている間に行われた変更が再編集を必要とせずに調整・反映されます。

再起動処理によってアプリケーションがすでに停止しつつある間にそのアプリケーションが明示的に再定義された場合、同一の再定義を含め、以前の再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態を維持するため、状態を確認したうえで明示的に起動してください。アプリケーションの定義が変更されていない場合、グローバル watch のみを無効にしても、すでに許可された再起動は完了まで実行されます。

インストール済みスタックの停止と再開では、この watch ポリシーとは無関係に検証済みリリースが保持されます。これらの保証には更新された実行オーナーが必要であり、コントローラーのみを更新しても、古いオーナーにすでに読み込まれているウォッチャーは変更できません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境をスコープとして定義します。起動および自動リカバリは、有効化されたスタックをそれぞれ独立して許可します。ローカルの Docker が利用可能かどうかによって、リモートアタッチや外部インフラストラクチャを使用するスタックが制限されることはありません。プロビジョニングの失敗は該当スタックに紐づいたままとなり、1 分から 15 分の独自の指数バックオフで再試行されます。稼働中および縮退（degraded）状態のスタックはアプリケーションのスーパービジョン配下に留まり、リカバリによって全体が一括で再起動されることはありません。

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
| `type`            | `local` — シングルホスト、`remote` — 単一リモートホスト、`cluster` — マルチノード       |
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニング／マイグレーションを所有します。`controller` は生成された非所有ノード割り当てです。`external` は明示的に設定された既存サービスを使用します |
| `managedOrigin`   | `controller` 割り当てに必須のソースプロジェクト／スタックのバインディング。プロジェクトのベース名から推測されることはありません |
| `watch`           | マネージドソースアプリのデフォルトは `true`。必要に応じて明示的に無効化してください                                        |
| `nodes`           | `remote`/`cluster` 用：`IStackNode` 参加ノードのリスト                          |
| `infrastructure`  | エコシステム `infrastructure` のスタックごとのオーバーライド                                   |
| `settings`        | コンテナプレフィックス、ポートオフセット、環境変数、ログレベル                                     |
| `apps`            | `'all'` または明示的なリスト — このスタックで実行するエコシステムアプリ                  |
| `portRange`       | この範囲内でスタックサービスのポートを自動割り当て                          |
| `serviceOverrides`| 宣言済みインフラストラクチャのサービスごとのオーバーライド（外部ホストへの指定など）     |
| `capacity`        | `omnitron topology capacity` およびローリングデプロイメントの一時停止許可で使用されるオプトインの `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、オプションの `monthlyCostPerHost`） |
| `release`         | `StackReleaseRequirements`: `mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff`| 受信側ローカルの検証済みリリースインストールポインタ（ハンドオフ RPC 経由では決して送信されません） |

非所有モードはローカルアプリケーションの割り当てにのみ適用されます。これらは明示的なアプリケーション接続設定を保持し、スタックレベルのインフラストラクチャ宣言および `serviceOverrides` を拒否し、他のスタックに属している可能性のあるエコシステムインフラストラクチャのデフォルトを無視します。要件ディスカバリーは、代替サービスを作成したりそのマイグレーションを実行したりする権限をノードに付与するものではありません。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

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

各リモートノードは独自の omnitron デーモン（通常は **slave** として）を実行します。マスターデーモンは `OmnitronSync` サービスを介して状態レプリケーションを調整します。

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

| 戦略 | 動作 |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | クラッシュしたアプリのみを再起動し、他のアプリは継続します                      |
| `one_for_all`   | 1 つのアプリがクラッシュするとすべてのアプリを再起動します（アトミックなスタック再起動）           |
| `rest_for_one`  | クラッシュしたアプリと、その後に起動されたすべてのアプリを再起動します（カスケード修復） |

デフォルト: `one_for_one` / 再起動 `5` 回 / `60 000` ms ウィンドウ /
指数バックオフ `{ initial: 1 000, max: 30 000, factor: 2 }`。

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
| `healthCheck.interval`    | プローブの実行間隔（デフォルト 15 秒）             |
| `healthCheck.timeout`     | プローブごとのタイムアウト期限（デフォルト 5 秒）                |
| `metrics.interval`        | サンプリング間隔（デフォルト 5 秒）                    |
| `metrics.historyMaxAge`   | 永続履歴の保持期間（デフォルトは `7d`）。Titan が期間を検証します。仮想 `storageRoots` を持つマネージドマスターでは、`ControllerMetricsStorage` がホストのリザーブ領域を保護し、アーカイブ間隔を適応させます（[オブザーバビリティ](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention`       | レガシーな数値設定。永続ストアは制御しません |
| `alertSink`               | デーモンアラート用のオプションの Netron 配信ターゲット `{ app, service, method, host? }` |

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

`maxSize` と `maxFiles` は、ディスク上のローテーションされた**ファイル**の上限を定めます。
`databaseRetentionDays` は**テーブル**の上限を定めます。これは障害モードが異なる別のストアであり、この設定が存在するまではテーブルにまったく上限がありませんでした（開発ホストの `logs` が 13 GB に達したこともあります）。2 週間は、週末に発生したインシデントを調査するのに十分な長さであり、同時にテーブルがディスク上で最大容量を占め続けないようにするのに十分な短さです。

保持期間ポリシーは行を削除しますが、ファイルサイズは縮小しません。Postgres は解放されたページをテーブル内部に保持して再利用するため、一度大きくなったテーブルはディスク上でも大きいまま残ります。`doctor` はこれを `db.bloated` として個別に報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう案内します。`logs` テーブルが実際の行数に対して極端に大きい場合、保持期間ポリシー自体は機能しており、単に領域が OS に返却されていないだけであることを意味します。

デーモンは、受け取った設定にこのキーが存在しない場合、保持期間管理を**オフ**にします。コレクタ内部で誤ったデフォルトが選択されると、誰も削除を求めていない履歴を削除してしまう恐れがあるためです。通常の方法で読み込まれた設定には上記のデフォルトが含まれますが、手動で組み立てられた設定には含まれません。

アプリごとのオーバーライドは `IAppDefinition.observability.logging` に記述します
（後述の `defineSystem` を参照してください）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定すると、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナをプロビジョニングします（リバースプロキシ、Redis 駆動のメンテナンスモード、レート制限、将来の PoW キャプチャ）。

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

| フィールド       | 型                                                                                                                                  | 必須 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :--: |
| `name`           | `string`                                                                                                                            |  ✓   |
| `version`        | `string`                                                                                                                            |  ✓   |
| `processes`      | `IProcessEntry[]` — 1 つ以上含める必要があります                                                                                    |  ✓   |
| `requires`       | `IAppRequirements` *（非推奨。`config/default.json` の `omnitronConfig.infrastructure` を使用してください）*                        |      |
| `auth`           | アプリレベルの認証マネージャー / JWT 設定                                                                                           |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |      |
| `hooks`          | `beforeCreate`、`afterCreate`、`beforeStart`、`afterStart`、`beforeStop`、`afterStop`、`onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 宣言的インフラストラクチャ（データベース、Redis、S3、カスタムサービス）                                       |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` の中核 {#iprocessentry--the-heart-of-definesystem}

各エントリは 1 つのフォーク（または `instances > 1` の場合は N 個のフォークからなるプール）になります。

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

- `expose: true` — Omnitron はこのプロセスから `@Service` メタデータを自動検出し、アプリケーションのプライベート Netron コンテキストにプロキシを登録します。プールでは負荷分散ディスパッチが使用され、シングルトンでは現在の子プロセスに追従します。
- `access: [...]` — このプロセスが必要とする Netron サービス名のリストです。ブートストラップ時に `createToken('topology:{ServiceName}')` として DI にプロキシが注入されます。

サービス名は 1 つのアプリケーション起動の内部で解決されます。別のプロジェクトやスタック内の同じ名前は独立しており、1 つのアプリケーション内に重複したプロバイダーがある場合は起動に失敗します。[アプリケーションのサービス分離](./topology.md#application-service-isolation)を参照してください。

`access` は注入される兄弟プロセスのプロキシを宣言します。1 つのアプリケーション内のプロセスはプライベートサービス名前空間を共有します。これによって兄弟プロセス間に OS レベルの分離やメソッド単位の認可が作成されるわけではありません。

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

この特定のプロセスからこれらのプロトコルで Netron を公開するには、`transports.http.port` または `.websocket.port` を設定します。

#### スケーリング（プールモード、`instances > 1`） {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

`auto` 戦略では `titan-pm` オートスケーラーが使用され、オーケストレーターがターゲット値に基づいてワーカーを追加・削除します（省略時のデフォルトは `maxInstances: instances * 4`、`targetCPU: 70`、`targetMemory: 80`、`queueThreshold: 10`、`cooldownPeriod: 30_000` です）。`fixed` では負荷に関係なく宣言された `instances` 数が維持されます。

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

`auth: false` は明示的に無効化します。省略した場合はアプリの認証設定を継承します。

### `OmnitronAppConfig` — 宣言的インフラストラクチャ（アプリごとの `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`config/default.json` 内の `omnitron` キー配下に配置します（`bootstrap.ts` ではありません）：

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

| フィールド       | 型                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（`dedicated` は読み取られません。各アプリにはスタックの共有 PostgreSQL コンテナ内に専用のデータベースが割り当てられます） |
| `redis`          | `boolean \| { prefix?, dedicated? }`（`dedicated` は読み取られません。各アプリは割り当てられた DB インデックスを使用してスタックの Redis コンテナを共有します）                 |
| `s3`             | `boolean \| { bucket?, quota? }`                                                                                                                                               |
| `services`       | `{ discovery?, notifications?, pricing? }`                                                                                                                                     |
| `infrastructure` | `Record<string, IServiceRequirement>` — カスタムコンテナ                                                                                                                       |

`services` は、デーモンがプロビジョニングするインフラストラクチャではなく、デーモンが接続を配線する共有機能を有効化します：

| フラグ | 配線される内容 |
| ---- | ------------- |
| `discovery` | アプリをサービスディスカバリーに登録します |
| `notifications` | アプリを通知用 Redis データベースに接続します |
| `pricing` | `pricingRedis`（ホスト、ポート、パスワード、および**価格設定アプリ自身の Redis データベースインデックス**）を注入し、このアプリが RPC 経由で問い合わせるのではなくソースから直接価格データを読み取れるようにします |

`pricing` はその存在を知っておく価値がある設定です。設計上アプリ横断的であり、データベースインデックスはユーザーが記述するのではなくデーモンによって割り当てられ、他のアプリの Redis への接続をアプリに提供する仕組みはこれ以外にはありません。

Omnitron はこれらを読み取り、不足しているインフラストラクチャをプロビジョニングし、解決された環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）を起動時にアプリへ注入します。アプリがインフラストラクチャのアドレスをハードコードすることはありません。

→ 完全なリファレンス：[インフラストラクチャ](./infrastructure.md)。

### ライフサイクルフック {#lifecycle-hooks}

アプリレベルとプロセスレベルの `hooks` は同じ構造を持ちます：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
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

プロセスレベルのフックはアプリレベルのフックを上書きします。クラスモジュールエントリ（名前付きエクスポートを含む）の場合、`afterCreate(app, RootModule)` は `Application.create` に渡されたロード済みの厳密な `ModuleConstructor` を受け取るため、ワーカーローカルなバインディングと [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) が二重バンドルの不一致なしにクラス同一性を共有できます（ファクトリーや名前空間フォールバックの場合は渡されません。既存の単一引数の `afterCreate(app)` フックとの互換性は維持されます）。スキーマの健全性チェックには `beforeStart` を、検証済みのワーカーとプローブのレディネスに基づいてアクティベーションを制御するには（`afterStart` の代わりに、単一インスタンスプロセスで `activation: 'after-ready'` とともに）`prepare` を使用し（いずれかのプロセスが `activation` を宣言すると、デフォルトの `shutdown.timeout` は `15_000` ms / `PREPARED_SHUTDOWN_MS` になります）、キャッシュのプライミングには `afterStart` を、ヘルスプローブにカスタムチェックを公開するには `onHealthCheck` を使用してください。実用的な `message` 値を持つ名前付き `checks` を返してください。`details` などの任意のフィールドはプロセスヘルス契約の一部ではありません。デーモンは CLI と Console の両方に対してチェック名とメッセージを保持します。[ドメインレディネス](./diagnostics.md#domain-readiness)を参照してください。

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

カスタムルートは、同じ HTTP トランスポート上で Netron が公開するサービスと並行して配置されます。

## デーモン設定 — `IDaemonConfig`（project-config ではありません） {#daemon-config--idaemonconfig-not-project-config}

デーモン自身の設定（パス、ポート、ロール、クラスター、シークレット、ヘルスモニター）は `omnitron.config.ts` には**含まれません**。デフォルト値が組み込まれています（[デーモン / 設定のデフォルト](./daemon.md#daemon-configuration)を参照してください）。サポートされているインスタンスポリシーは `~/.omnitron/config.json`（または選択された `OMNITRON_HOME`）に永続化してください。CLI フラグおよび環境変数は、明示的に公開されている設定のみを上書きします。これらは起動時設定であり、ライブ変更ではありません。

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
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

さらに 3 つのインスタンスレベル設定が、`IDaemonConfig` 自体ではなく `SavedDaemonConfig`（`~/.omnitron/config.json`）に保存されます：`webapp?: boolean`（Console サーバーを自動的に起動するかどうか）、`releaseStore?: ReleaseStoreConfig`（S3 互換アーティファクトストア `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`）、および `storageRoots?: StorageRootPolicy`（`omnitron storage roots` によって保存されるインスタンスローカルのファイルシステム ID であり、初期シードには `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` を使用でき、RPC から参照可能なデーモン設定にはマージされず、仮想モードで設定された場合はマネージドマスター上で [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) も有効化します）。

### データベースバックアップポリシー {#database-backup-policy}

他の設定やプライベートなファイルパーミッションを保持したまま、デーモン既存の `config.json` にこのフィールドをマージしてください：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

値はミリ秒単位の正の整数で、最大 `86400000`（24 時間）です。省略すると 30 分が選択されます。同じ時間枠（バジェット）が、ストリーム、圧縮、永続的なファイル公開を含む各ローカルまたは Docker PostgreSQL のダンプおよびリストアに適用されます。無効な値を設定すると、バックアップ RPC とスケジュールが利用可能になる前に起動が拒否されます。S3 オブジェクト転送と Tor アーカイブではこの設定は使用されません。

変更したポリシーを読み込むには、計画的な再起動またはレビュー済みの[バックエンド置き換え](./backend-handoff.md)を実行してください。有効な `databaseTimeoutMs` と前回のスケジュール実行結果は `omnitron backup schedules --json` で確認できます。期限には増加するアーカイブの書き込みにかかった時間も含まれます。期限切れ時には、診断情報にフェーズと処理済みアーカイブバイト数が報告されます。gzip ダンプの場合、このカウントは圧縮後のバイト数になります。PostgreSQL は非圧縮の転送進捗を別途報告します。時間枠を増やす際は、アーカイブ全体を格納できる十分な容量がストレージにあることを確認してください。リストアが期限切れになる前に適用された SQL はデータベースに残る場合があります。[バックアップとリストア](./cli.md#backups)を参照してください。

#### スケジュールされたダンプからローカルデータベースを除外する {#scheduled-database-exclusions}

0.4.13 ソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されています。正確な `project/stack/database` ターゲットのリストを設定してください。`project/stack` を指定したエントリは、このホスト上のそのスタック内にあるすべての PostgreSQL データベースを対象とします。たとえば、開発者は再現可能なキャッシュやスクラッチ環境を除外しつつ、既存の毎時スケジュールで他のデータベースを保護し続けることができます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

リストを省略するか空にすると、対象となるすべてのデータベースが含まれます。デーモンは起動時に、スケジュールされた `all`、`full`、および単一データベースの実行パスにこのポリシーを適用します。コントロールプレーン、デーモン状態、およびその他のリソースバックアップは通常のスコープを維持します。レビュー済みの再起動またはバックエンド置き換えの後、`omnitron backup schedules --json` には読み込まれた除外設定、それらがカバーする到達可能なデータベース、および各パスで記録された除外情報が表示されます。手動のバックアップとリストアでは、引き続き記録されたデータベースのオリジンが使用されます。スケジュールされたローテーションでは、除外されたデータベースに属するアーカイブが保持されます。また、記録されたオリジンが除外設定に一致する可能性がある場合も古いアーカイブが保持されます。その他のデータベースでは通常のローテーションが維持されます。

## ランタイム DTO（RPC によって返却） {#runtime-dtos-returned-by-rpc}

これらの型形状は `omnitron status` の JSON 出力および webapp データに現れます。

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
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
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

### `AggregatedMetricsDto`、`AggregatedHealthDto`、`LogEntryDto`、`AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts` で定義されています — 正確なフィールド形状についてはそちらを参照してください（`AggregatedHealthDto.apps[name]` にはオプションの `observedAt` も含まれます）。CLI と webapp は型付き `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` は、モジュールの読み込み時に `validateProcessTopology`（`@omnitron-dev/omnitron` および `@omnitron-dev/omnitron/config` からもエクスポートされています）を使用して同期的にバリデーションを行います。

| チェック項目 | スローされるエラー |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が未指定、または文字列ではない | `DefineSystemError` |
| `processes` が空である | `DefineSystemError('At least one process must be defined')` |
| プレーンではない、または列挙不可なプロセス記述子である | `DefineSystemError`（`validateProcessTopology`） |
| プロセスに `name` がない | `DefineSystemError('Every process must have a name')` |
| プロセスに `module` がない | `DefineSystemError('Process X must have a module path')` |
| プロセス名が重複している | `DefineSystemError('Duplicate process name X')` |
| HTTP ポートが 1〜65535 の整数ではない | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket ポートが 1〜65535 の整数ではない | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` での固定 HTTP/WS ポート、またはバインドアドレスの重複（`0.0.0.0`、`[::]`、正規化された IPv6） | `DefineSystemError`（`validateProcessTopology`） |
| オートスケーリングの範囲が無効（`2 <= instances <= maxInstances` を満たす必要があります） | `DefineSystemError`（`validateProcessTopology`） |
| `activation: 'after-ready'` と `instances > 1` の併用、`hooks.prepare` の欠落、または `afterStart` との組み合わせ | `DefineSystemError`（`validateProcessTopology`） |
| HTTP/WS ポートのないプロセスへの `rateLimit` 指定、またはシリアライズ不可能なポリシー | `DefineSystemError`（`validateRateLimits`） |

無効な設定は `import('bootstrap.js')` の時点で失敗し、デーモンがエラーを出力してアプリケーションを `errored` としてマークします。

## ローダーの動作 {#loader-behaviour}

`loader.ts` の `loadEcosystemConfig(cwd)` は、`omnitron.config.ts`、`omnitron.config.js`、および `omnitron.config.mjs` を **`cwd` の直下**でのみ確認します（親ディレクトリは探索しません）。`omnitron up` の実行時には、以下の順で解決を行います。

1. 明示的な `--config <path>`。
2. プロジェクトレジストリ内の明示的な `--project <name>`。
3. `cwd` に一致する登録済みプロジェクト（`cwd` 直下の `omnitron.config.ts`）。
4. 最初の登録済みプロジェクト、その後 `loadEcosystemConfig(cwd)`。

プロジェクトディレクトリ内の `omnitron.stacks.json` に保存されたユーザー定義スタックは、`omnitron.config.ts` からの宣言の下位にマージされます（名前が衝突した場合は `config.stacks` が優先されます）。`@omnitron-dev/omnitron/config` はさらに、`createOmnitronConfigSchema(z)`（`config/default.json` 内の `omnitron` ブロック用の Zod バリデーター）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION`、および `DAEMON_SERVICE_ID` もエクスポートします。

`IEcosystemAppEntry` の `cwd` には、そのアプリケーションを宣言した設定ファイルのディレクトリが自動的に設定されます。アプリケーションエントリ内の相対パスは、デーモンの作業ディレクトリではなくプロジェクトルートを基準に解決されるため、手動で上書きする必要はほとんどありません。

## 推奨ディレクトリ構成 {#recommended-layout}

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

- **`omnitron.config.ts` にシークレットを記述すること。** このファイルはリポジトリにコミットされます。`omnitron secret set` を使用し、アプリケーション内では `process.env` 経由で読み取ってください。
- **同じアプリケーションで `bootstrap` と `script` を混在させること。** いずれか一方を選択してください。新規コードには `bootstrap` を使用し、`script` はレガシーなクラシックアプリケーションにのみ使用します。
- **スタック間でポート番号をハードコーディングすること。** dev 環境と staging 環境を 1 つのホスト上で共存させられるよう、`portOffsets` を使用してください。
- **`topology.expose` なしで `instances > 1` を指定すること。** `expose` がない場合、プールワーカーは兄弟プロセスから認識されません。`expose` を追加するか、プール構成を取りやめてください。
- **あらゆる場所に `critical: true` を設定すること。** これを行うと、再起動ループの上限に達した時点でアプリケーションが `crashed` とマークされ、スーパーバイザーにエスカレーションされます（デーモンや無関係なアプリケーションは停止させずに、`one_for_all` / `rest_for_one` 配下の兄弟子プロセスを終了させます）。`critical` は、その不在によってスタック全体が本当に無効になるプロセスまたはアプリケーションにのみ限定して使用してください。
- **`OmnitronAppConfig` を使用せずに `config/default.json` を手動編集してインフラストラクチャを追加すること。** スキーマはバリデーションされるため、宣言的な記述が適切なアプローチです。

## インタラクティブ SSH ポリシー {#interactive-ssh-policy}

`IDaemonConfig.terminal` は、デーモンをプログラムから構築または起動する際（`DaemonStartOptions`）に、`enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、および `disconnectTimeoutMs` を受け付けます。この設定は `omnitron.config.ts` からは読み取られません。詳細は [SSH ポリシー一覧とデフォルト値](./terminal.md#session-lifetime-and-limits) を参照してください。

## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` 内の `files` は、ノードごとの管理者向けファイルアクセスを設定するものであり、プロジェクトのエコシステム設定ではありません。省略した場合、デーモンの OS 権限の範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには、`enabled: false` または `roots: []` を設定してください。明示的な `roots` 配列を指定すると、デフォルト設定が `{ id, label, path, readOnly?, protectedPaths? }` のエントリ（ルートごとに最大 128 個のルート相対の保護パスを指定可能）に置き換わります。設定例と境界条件については、[ファイルワークスペース](./files.md#configure-access-per-node) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定によって制御される仕組み
- [デーモン](./daemon.md) — デーモン自身の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` がどのように構成されるか
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細解説
- [CLI](./cli.md) — この設定を読み取るコマンド
