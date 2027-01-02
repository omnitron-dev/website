---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem()、defineSystem() のすべてのフィールド。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# 設定 {#configuration}

1つのリポジトリは、1つの[複数のスタックを持つプロジェクト](./projects.md)に対応します。共有アプリケーション定義にはルートの設定を使用してください。追加の設定ファイルを使うと、新たなプロジェクトを作成せずに名前付きスタックを追加できます。

Omnitron は次の2つのファイルによって駆動されます。

| ファイル | 目的 | インポート |
| ---- | ------- | ------- |
| `omnitron.config.ts`（リポジトリルート） | **エコシステム** — 存在するアプリ、スタック、インフラストラクチャ | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（アプリごと） | **システム** — アプリが実行するプロセス | `defineSystem({ ... })` |

エコシステムはデータまたはファクトリを `default` としてエクスポートし、ブートストラップはそのシステム定義をエクスポートします。エコシステムローダーは、選択されたプロジェクトディレクトリ内で `omnitron.config.ts`、次に `.js`、次に `.mjs` の順に確認します。`loadEcosystemConfigFile` を使用してファイルを明示的に指定することもできます。デーモンは起動時に各アプリのブートストラップを読み込みます。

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

スーパーバイザー、モニタリング、ロギングの設定セクションが省略された場合は、それぞれのデフォルト値が使用されます。

### ファクトリと都度の設定読み込み {#factories-and-fresh-configuration-reads}

非同期ファクトリを使用すると、ビルド入力とランタイムシークレットを分離できます。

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

`runtime` がデフォルトのフェーズです。通常のリリースビルダーは `release` を渡すため、この例にあるトークンを読み取る必要はありません。ただし、この例で選択されたアプリケーションでも、ブートストラップ、スクリプト、または厳密なリリース参照を宣言する必要があります。ビルド入力とインポートされた登録情報は[ソースアドミッション](./releases.md)の対象となります。

読み込みのたびに、実際のファイルとその完全なネイティブインポートグラフが、新しい短命のプロセスで評価されます。推移的インポートを変更すると次回のリロードで反映され、以前の選択による ESM や CommonJS のキャッシュは保持されません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境変数は通常の意味のまま維持されます。その後、相対アプリパスは設定ディレクトリを基準に解決され、明示的な絶対パス `cwd` はそのまま保持されます。

ファクトリは、プレーンな宣言的オブジェクト、配列、および有限のプリミティブ値を返します。省略可能な `undefined` 値は保持されます。戻り値内の関数、アクセサ、クラスインスタンス、循環参照、シンボル、および bigint 値は、暗黙的に削除または型変換されるのではなく拒否されます。実行可能なライフサイクルフックは、エコシステムの結果ではなく `defineSystem` に記述してください。ファクトリはサービスを起動したり、コントローラーの `process.env` の変更に依存したりしてはなりません。読み込みが完了するとそのプロセスは終了するためです。設定ファイルは引き続きファイルシステムやネットワークへのアクセス権を持つ信頼された実行可能コードであり、この分離は権限ではなく最新性とライフタイムを制御するものです。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒で、最大 10 分までの正の値を指定できます。定義の読み込みとエコシステムの読み込みは同じ子プロセスライフサイクルを使用します。呼び出し元は結果とプロセス終了を待機し、期限を超えるとリーダープロセスが強制終了され、親プロセスの切断によって保留中の非同期読み込みが終了します。標準出力などの出力はプライベートかつ最大 1 MiB に制限され、返されるデータは最大 16 MiB に制限されます。失敗時には、認証情報をマスクしたサイズ制限付きの理由と原因が保持されます。インポート時の出力が CLI JSON に混入することはありません。

### トップレベルフィールド — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| フィールド | 型 | 必須 | デフォルト |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | ポート `8080`、イメージ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo（`defineEcosystem` では省略可能、解決済みの `IEcosystemConfig` に設定されます） |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 秒 / 5 秒（`defineEcosystem` では省略可能、解決済みの `IEcosystemConfig` に設定されます） |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 日（`defineEcosystem` では省略可能、解決済みの `IEcosystemConfig` に設定されます） |

`StackName` は `'dev' | 'test' | 'staging' | 'prod' | string` です。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` の各エントリ:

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
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| フィールド | 目的 |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | 一意のアプリ ID — すべての CLI コマンドで使用されます |
| `bootstrap`     | ソースまたはコンパイル済みブートストラップのパス（`cwd` からの相対パスまたは絶対パス） |
| `script`        | 従来の `main.ts` へのパス（レガシーのシングルプロセスアプリ用） |
| `enabled`       | `false` の場合、`startAll` の実行時にスキップされます |
| `critical`      | `maxRestarts` を超えてクラッシュすると、**デーモン**が停止します |
| `dependsOn`     | このアプリを起動する前に、ここで指定したアプリがヘルシー状態になるまで待機します |
| `env`           | プロセス環境変数に上書きマージされるアプリレベルの環境変数 |
| `cwd`           | 相対パスの基準ディレクトリ。設定ファイルのディレクトリが自動的に設定されます |
| `restartPolicy` | エコシステムの `supervision` に対するアプリごとの上書き設定（`afterExhaustion: 'manual' \| 'retry'` を含む） |
| `releaseFrom`   | 検証済みプロデューサーのリリースアーティファクトをインポートする `ReleaseArtifactReference`（`{ release, manifestSha256, app }`） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | リリースベースのアプリにおけるコンパイル済みエントリポイント、リクエスト専用検証エントリ、およびインストール済み境界ルート |
| `startupTimeout`| 失敗とみなされるまでの準備完了ハンドシェイクの最大待機時間（ミリ秒。デフォルトはブートストラップ子プロセスが `60_000` ms、従来の `script` アプリが `30_000` ms） |
| `watch`         | 開発モードのファイル監視: 文字列＝ディレクトリ、完全な設定オブジェクト、または `false` |
| `staticCheckoutFiles` | チェックアウト専用の `omnitron sdk reattest` の対象となる、従来の `watch: false` アプリ上の追跡済み静的ブラウザアセット（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`）の `cwd` からの正確な相対パス |
| `internalServices` | インストール済みワーカー向けに固定された分離ネットワークのコンテナおよびエンドポイントのメタデータを保持する、オーナー生成の `InternalServicePlan`。プロジェクト設定で指定された場合は拒否されます |

1つのエコシステムエントリは1つのアプリケーションを記述します。レプリカ数は `defineSystem` 内の各プロセスエントリで `processes[].instances` を使って宣言します。従来の `script` エントリは1つのプロセスを起動します。アプリケーション全体の `instances` 上書き設定はありません。既存の設定で 1 以外の乗数が指定されている場合は、要求数より少ないプロセスを暗黙的に起動するのではなく、ライフサイクル変更の前に拒否されます。ランタイム時のプールサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジ自体は書き換えられません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には、一意の名前を持つ 1〜16 個のチェックを指定します。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用期間を制限し、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウトを制限します。HTTP プローブでは、`url`、任意の成功ステータス `expectedStatus`、および 1〜16 個の完全一致 JSON スカラーフィールドを含む任意の `expect` を宣言します。クラシックアプリケーションごとに 1 つのハートビートプローブで、`cwd` からの相対パスとなる `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。複数のドメインチェックは、そのレポート内にまとめて出力してください。Bootstrap アプリケーションは、`hooks.onHealthCheck` を通じて完了した作業を報告します。[readiness と heartbeat の例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント単位で比較します。`['test']` は test ディレクトリを除外しますが、`['test/**']` はグロブではなく、どのセグメントにも一致しません。デフォルトでは `node_modules`、`dist`、`.git`、およびテストディレクトリが除外されます。Bootstrap ソースの変更検出には、ワークスペースライブラリを含むコンパイラのインポートグラフが使用されます。両方のウォッチャーモードについては、[開発レシピ](./recipes.md)を参照してください。

ウォッチは、共有オーナー内のアプリケーションポリシーです。インストール済みリリースは、他のアプリケーションが開発モードを使用していても、ウォッチャーとソースコンパイルの両方から除外されます。その `releaseRoot` はインストール済みの実行境界を示し、起動レシートと整合性チェックによって引き続きファイルの正当性が検証されます。リリース許可（admission）をバイパスするためにソースエントリへ `releaseRoot` を追加しないでください。

`watch: false` はソースエントリに対する自動リビルドおよび自動再起動を抑制しますが、明示的な再起動では現在の TypeScript ソースが引き続きコンパイルされます。ウォッチを無効にすると、ウォッチャーの破棄を待機し、キューに入っている自動再起動をキャンセルします。再度有効にすると、無効中に加えられた変更が、別の編集を要することなく自動的に調整（reconcile）されます。

再起動がすでに停止処理を行っている最中にアプリケーションが明示的に再定義された場合、同一内容の再定義を含め、先の再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態を維持するため、状態を確認したうえで明示的に起動してください。アプリケーション定義が変更されていない場合、グローバルウォッチのみを無効にしても、すでに受け入れられた再起動はそのまま完了します。

インストール済みスタックの停止と再開では、このウォッチポリシーとは独立して検証済みリリースが保持されます。これらの保証には更新された実行オーナーが必要であり、コントローラのみを更新しても、古いオーナーにすでに読み込まれているウォッチャーを変更することはできません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境のスコープを定義します。起動および自動復旧は有効化されたスタックを個別に受け入れます。ローカルの Docker が利用可能かどうかによって、リモートアタッチや外部インフラストラクチャを使用するスタックが制限されることはありません。プロビジョニングの失敗は影響を受けたスタックに紐づいたままとなり、1 分から 15 分の独自の指数バックオフで再試行されます。稼働中および縮退（degraded）状態のスタックはアプリケーションスーパービジョン配下に留まり、復旧処理によって一括再起動されることはありません。

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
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
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニングとマイグレーションを所有。`controller` は生成された非所有ノード割り当て。`external` は明示的に設定された既存サービスを使用 |
| `managedOrigin` | `controller` 割り当てに必須のソースプロジェクト／スタックバインディング。プロジェクトのベース名からは推測されません |
| `managedServiceGroups` | [分離された内部サービスグループ](./infrastructure.md#isolated-internal-service-groups)のためにノード割り当てへ伝播される、コントローラ生成の `{ app, service, group }` バインディング |
| `watch` | マネージドソースアプリのデフォルトは `true`。必要に応じて明示的に無効化 |
| `nodes` | `remote` / `cluster` 向け：`IStackNode` 参加ノードのリスト |
| `infrastructure` | エコシステム `infrastructure` のスタックごとの上書き |
| `settings` | コンテナプレフィックス、ポートオフセット、環境変数、ログレベル |
| `apps` | `'all'` または明示的リスト — このスタックで実行するエコシステムアプリ |
| `portRange` | この範囲内でスタックサービス用のポートを自動割り当て |
| `serviceOverrides` | 宣言されたインフラストラクチャのサービスごとの上書き（`external`、`docker`、`bareMetal`、`startupTimeout`、`critical: true`、`internalProbeAuth: 'basic' \| 'digest'`、`disabled`） |
| `capacity` | `omnitron topology capacity` およびローリングデプロイの一時停止判定で使用されるオプトインの `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、任意の `monthlyCostPerHost`） |
| `release` | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 受信側ローカルの検証済みリリースインストールポインタ（ハンドオフ RPC 経由では決して送信されません） |

非所有モードはローカルのアプリケーション割り当てにのみ適用されます。これらは明示的なアプリケーション接続設定を保持し、スタックレベルのインフラストラクチャ宣言および `serviceOverrides` を拒否し、他のスタックに属する可能性があるエコシステムインフラストラクチャのデフォルトを無視します。要件検出（Requirement discovery）は、ノードに代替サービスの作成やそれらのマイグレーション実行を許可するものではありません。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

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

各リモートノードは独自の omnitron デーモンを実行します（通常は **slave** として動作します）。マスターデーモンは `OmnitronSync` サービスを介して状態レプリケーションを調整します。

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

ポートオフセットを使用すると、`dev` スタックと `staging` スタックを同じホスト上で並列に実行できます。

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
| `one_for_one` | クラッシュしたアプリのみを再起動し、他のアプリは継続します |
| `one_for_all` | 1 つのアプリがクラッシュしたらすべてのアプリを再起動します（アトミックなスタック再起動） |
| `rest_for_one` | クラッシュしたアプリと、その後に起動されたすべてのアプリを再起動します（カスケード修復） |

デフォルト：`one_for_one` / `5` 回の再起動 / `60 000` ms ウィンドウ / 指数バックオフ `{ initial: 1 000, max: 30 000, factor: 2 }`。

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
| `metrics.historyMaxAge` | 永続履歴の保持期間（デフォルト `7d`）。Titan が期間を検証します。仮想 `storageRoots` を持つマネージドマスターでは、`ControllerMetricsStorage` がホストの予約領域を保護し、アーカイブ間隔を適応的に調整します（[可観測性](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention` | レガシーの数値設定。永続ストアは制御しません |
| `alertSink` | デーモンアラート用の任意の Netron 配信先 `{ app, service, method, host? }` |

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

`maxSize` と `maxFiles` はディスク上のローテーションされた**ファイル**を制限します。`databaseRetentionDays` は**テーブル**を制限します。これは異なる障害モードを持つ別のストアであり、この設定が存在するまではテーブルに一切の上限がなく、開発ホストの `logs` が 13 GB に達したこともありました。2 週間という期間は、週末に発生したインシデントを調査するのに十分な長さでありつつ、テーブルがディスク上で最大の占有物になり続けるのを防ぐのに十分な短さです。

保持処理は行を削除しますが、ファイルサイズは縮小しません。Postgres は解放されたページをテーブル内に保持して再利用するため、一度大きくなったテーブルはディスク上で大きいまま残ります。`doctor` はこれを `db.bloated` として別途報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう通知します。`logs` テーブルが実際の行数に比べてはるかに大きい場合は、保持処理自体は機能しており、単にディスク領域が OS に返却されていないことを意味します。

受け取った設定にこのキーが含まれていない場合、デーモンは保持処理を**オフ**にします。コレクタ内部で誤ったデフォルト値を選択してしまうと、誰も削除を求めていない履歴を削除してしまうためです。通常の方法で読み込まれた設定には上記のデフォルトが含まれますが、手作業で組み立てられた設定には含まれません。

アプリごとの上書き設定は `IAppDefinition.observability.logging` にあります（下記の `defineSystem` を参照してください）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定すると、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナをプロビジョニングします。リバースプロキシ、（Redis 駆動の）メンテナンスモード、レート制限、および将来の PoW CAPTCHA を提供します。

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
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — 1 つ以上を含める必要があります                                                                                  |    ✓     |
| `requires`       | `IAppRequirements` *(非推奨。`config/default.json` の `omnitronConfig.infrastructure` を使用してください)*                          |          |
| `auth`           | アプリレベルの認証マネージャー / JWT 設定                                                                                           |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — 宣言的インフラストラクチャ（database、redis、s3、カスタムサービス）                                           |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — `defineSystem` の中核 {#iprocessentry--the-heart-of-definesystem}

各エントリは、厳密に 1 つのフォーク（または `instances > 1` の場合は N 個のフォークからなるプール）になります。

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

- `expose: true` — Omnitron はこのプロセスから `@Service` メタデータを自動検出し、アプリケーションのプライベートな Netron コンテキストにプロキシを登録します。プールでは負荷分散ディスパッチが使用され、シングルトンでは現在のチャイルドプロセスが追従されます。
- `access: [...]` — このプロセスが必要とする Netron サービス名のリストです。ブートストラップは、`createToken('topology:{ServiceName}')` の下にプロキシを DI へ注入します。

サービス名は 1 つのアプリケーション起動内で解決されます。別のプロジェクトやスタック内の同一名は独立しており、1 つのアプリケーション内でプロバイダーが重複すると起動に失敗します。[アプリケーションサービスの分離](./topology.md#application-service-isolation)を参照してください。

`access` は注入される兄弟プロキシを宣言します。1 つのアプリケーション内のプロセスは、そのプライベートなサービス名前空間を共有します。これらの兄弟プロセス間で OS レベルの分離やメソッド単位の認可を作成するものではありません。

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

この特定のプロセスからこれらのプロトコルで Netron を公開するには、`transports.http.port` または `.websocket.port` を設定してください。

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

`auto` 戦略は `titan-pm` オートスケーラーを使用します。オーケストレーターはターゲットに基づいてワーカーを追加または削除します（省略時のデフォルトは `maxInstances: instances * 4`、`targetCPU: 70`、`targetMemory: 80`、`queueThreshold: 10`、`cooldownPeriod: 30_000` です）。`fixed` は負荷にかかわらず、宣言された `instances` 数を維持します。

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

`bootstrap.ts` ではなく、`config/default.json` の `omnitron` キーの下に配置します：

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリはスタックの共有 PostgreSQL コンテナー内に独自のデータベースを取得します） |
| `redis`           | `boolean \| { prefix?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリは割り当てられた DB インデックスを使用してスタックの Redis コンテナーを共有します） |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — カスタムコンテナー     |

`services` は、デーモンがインフラストラクチャをプロビジョニングするのではなく、ユーザーのために配線する共有機能を有効にします：

| フラグ | 配線される内容 |
| ---- | ------------- |
| `discovery` | アプリをサービスディスカバリに登録します |
| `notifications` | アプリを通知用 Redis データベースに接続します |
| `pricing` | `pricingRedis`（ホスト、ポート、パスワード、および**pricing アプリ自身の Redis データベースインデックス**）を注入します。これにより、このアプリは RPC 経由で問い合わせる代わりに、ソースから直接価格データを読み取れます |

`pricing` は存在を知っておく価値のあるフラグです。設計上アプリ間をまたぐものであり、データベースインデックスはユーザーではなくデーモンによって割り当てられ、他のアプリの Redis への接続をアプリに与える手段は他にありません。

Omnitron はこれらを読み取り、不足しているインフラストラクチャをプロビジョニングして、起動時に解決済みの環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）をアプリへ注入します。アプリ側でインフラストラクチャのアドレスをハードコードすることはありません。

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

プロセスレベルのフックはアプリレベルのフックをオーバーライドします。クラスモジュールエントリ（名前付きエクスポートを含む）の場合、`afterCreate(app, RootModule)` は `Application.create` に渡された厳密なロード済み `ModuleConstructor` を受け取るため、ワーカーローカルなバインディングと [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) は二重バンドルによる不一致なしにクラスの同一性を共有できます（ファクトリや名前空間のフォールバックでは渡されません。既存の単一引数の `afterCreate(app)` フックとの互換性は維持されます）。スキーマの健全性チェックには `beforeStart` を使用し、検証済みのワーカーおよびプローブのレディネスに基づいてアクティベーションを制御するには（`afterStart` の代わりに）単一インスタンスプロセスで `activation: 'after-ready'` とともに `prepare` を使用してください（いずれかのプロセスが `activation` を宣言すると、デフォルトの `shutdown.timeout` は `15_000` ms / `PREPARED_SHUTDOWN_MS` になります）。キャッシュの事前読み込みには `afterStart` を、ヘルスプローブへカスタムチェックを公開するには `onHealthCheck` を使用してください。分離されたサービスグループに割り当てられたインストール済みブートストラップワーカーは、検証済みの `InstalledRuntimeContext`（`@omnitron-dev/omnitron/runtime` の `RUNTIME_CONTEXT`）上で `observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>` も受け取り、ピン留めされたサービスステータスと `workersReady: boolean` を返すため、バックグラウンドジョブが確認済みのピアワーカーの準備完了を待って処理を開始できます。実用的な `message` 値を持つ名前付き `checks` を返してください。`details` などの任意のフィールドはプロセスヘルス契約の一部ではありません。デーモンは CLI と Console の両方のためにチェック名とメッセージを保持します。[ドメインレディネス](./diagnostics.md#domain-readiness)を参照してください。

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

カスタムルートは、同じ HTTP トランスポート上で Netron が公開するサービスと並んで配置されます。

## デーモン設定 — `IDaemonConfig`（project-config ではありません） {#daemon-config--idaemonconfig-not-project-config}

パス、ポート、ロール、クラスター、シークレット、ヘルスモニターといったデーモン自身の設定は、`omnitron.config.ts` には**含まれません**。デフォルト値は組み込まれています（[デーモン / 設定デフォルト](./daemon.md#daemon-configuration)を参照）。サポートされているインスタンスポリシーは `~/.omnitron/config.json`（または選択された `OMNITRON_HOME`）に永続化してください。CLI フラグと環境変数は、明示的に公開している設定のみをオーバーライドします。これらは起動時設定であり、ライブ変更ではありません。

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

さらに 3 つのインスタンスレベル設定が、`IDaemonConfig` 本体ではなく `SavedDaemonConfig`（`~/.omnitron/config.json`）に保存されます：`webapp?: boolean`（Console サーバーを自動的に起動するかどうか）、`releaseStore?: ReleaseStoreConfig`（S3 互換アーティファクトストア `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`）、および `storageRoots?: StorageRootPolicy`（`omnitron storage roots` によって保存されるインスタンスローカルのファイルシステム ID で、初期値として `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` でシードでき、RPC から参照可能なデーモン設定には決してマージされず、仮想モードで構成された場合には管理マスター上で [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) も有効化します）。

### データベースバックアップポリシー {#database-backup-policy}

他の設定やプライベートファイル権限を保持したまま、このフィールドをデーモン既存の `config.json` にマージしてください：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

値はミリ秒単位の正の整数で、最大 `86400000`（24 時間）です。省略すると 30 分が選択されます。同じバジェットが、ストリーム、圧縮、永続的なファイル公開を含む、各ローカルまたは Docker の PostgreSQL ダンプおよびリストアに適用されます。無効な値があると、バックアップ RPC とスケジュールが利用可能になる前に起動が拒否されます。S3 オブジェクト転送と Tor アーカイブではこの設定は使用されません。

変更したポリシーは、計画的な再起動またはレビュー済みの[バックエンド置換](./backend-handoff.md)を通じて読み込んでください。有効な `databaseTimeoutMs` と前回のスケジュール実行結果は `omnitron backup schedules --json` で確認できます。デッドラインには、増加するアーカイブの書き込みに費やされた時間が含まれます。期限切れ時には、診断情報にフェーズと処理済みアーカイブバイト数が報告されます。gzip ダンプの場合、このカウントは圧縮後バイト数です。PostgreSQL は非圧縮の転送進捗を別途報告します。バジェットを増やす際は、アーカイブ全体を格納できる空き容量がストレージにあることを確認してください。リストアが期限切れになる前に適用された SQL は、データベース内に残る場合があります。[バックアップとリストア](./cli.md#backups)を参照してください。

#### スケジュールダンプからのローカルデータベースの除外 {#scheduled-database-exclusions}

0.4.13 ソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されています。正確な `project/stack/database` ターゲットのリストを設定してください。`project/stack` を指定するエントリは、このホスト上のそのスタック内にあるすべての PostgreSQL データベースを対象とします。たとえば、開発者は再現可能なキャッシュやスクラッチ環境を除外しつつ、既存の毎時スケジュールで他のデータベースを引き続き保護できます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略するか空リストにすると、対象となるすべてのデータベースが含まれます。デーモンは起動時に、スケジュールされた `all`、`full`、および単一データベースの実行へこのポリシーを適用します。コントロールプレーン、デーモン状態、その他のリソースバックアップは通常のスコープを維持します。レビュー済みの再起動またはバックエンド置換の後、`omnitron backup schedules --json` を実行すると、読み込まれた除外設定、それらがカバーする到達可能なデータベース、および各実行で記録された除外情報が表示されます。手動のバックアップとリストアでは、引き続き記録されたデータベースのオリジンが使用されます。スケジュールローテーションは、除外されたデータベースに属するアーカイブを保持します。また、記録されたオリジンが除外設定に一致する可能性がある古いアーカイブも保持します。その他のデータベースは通常のローテーションを維持します。

## ランタイム DTO（RPC によって返される） {#runtime-dtos-returned-by-rpc}

これらの形式は、`omnitron status` の JSON 出力や Web アプリのデータに表示されます。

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

`src/config/types.ts` で定義されています。正確なフィールド形状についてはそちらを参照してください（`AggregatedHealthDto.apps[name]` にはオプションの `observedAt` も含まれます）。CLI および Web アプリは、型付きの `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` は、モジュール読み込み時に `validateProcessTopology`（`@omnitron-dev/omnitron` および `@omnitron-dev/omnitron/config` からもエクスポートされます）を使用して同期的にバリデーションを行います。

| チェック項目 | スローされるエラー |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が欠落または文字列以外 | `DefineSystemError` |
| `processes` が空 | `DefineSystemError('At least one process must be defined')` |
| 非プレーンまたは列挙不可能なプロセス記述子 | `DefineSystemError` (`validateProcessTopology`) |
| `name` のないプロセス | `DefineSystemError('Every process must have a name')` |
| `module` のないプロセス | `DefineSystemError('Process X must have a module path')` |
| 重複したプロセス名 | `DefineSystemError('Duplicate process name X')` |
| HTTP ポートが 1–65535 の整数でない | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket ポートが 1–65535 の整数でない | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` での固定 HTTP/WS ポート指定、または重複するバインドアドレス（`0.0.0.0`、`[::]`、正規化された IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 無効なオートスケーリング範囲（`2 <= instances <= maxInstances` を満たす必要があります） | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1`、または `hooks.prepare` の欠落、あるいは `afterStart` との併用における `activation: 'after-ready'` | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS ポートを持たないプロセスでの `rateLimit`、またはシリアライズ不可能なポリシー | `DefineSystemError` (`validateRateLimits`) |

無効な設定は `import('bootstrap.js')` の時点で失敗し、デーモンがエラーを通知してアプリを `errored` とマークします。

## ローダーの動作 {#loader-behaviour}

`loader.ts` 内の `loadEcosystemConfig(cwd)` は、**`cwd` の直下**にある `omnitron.config.ts`、`omnitron.config.js`、および `omnitron.config.mjs` を確認します（親ディレクトリを遡って探索することはしません）。`omnitron up` を実行すると、解決は次の順序で確認されます。

1. 明示的な `--config <path>`。
2. プロジェクトレジストリ内の明示的な `--project <name>`。
3. `cwd` に一致する登録済みプロジェクト（`cwd` 直下の `omnitron.config.ts`）。
4. 最初に登録されたプロジェクト、次に `loadEcosystemConfig(cwd)`。

プロジェクトディレクトリ内の `omnitron.stacks.json` に保存されたユーザー定義スタックは、`omnitron.config.ts` からの宣言の下位にマージされます（名前が衝突した場合は `config.stacks` が優先されます）。`@omnitron-dev/omnitron/config` は、`createOmnitronConfigSchema(z)`（`config/default.json` 内の `omnitron` ブロック用の Zod バリデーター）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION`、および `DAEMON_SERVICE_ID` もエクスポートします。

`IEcosystemAppEntry` 上の `cwd` には、そのアプリを宣言した設定ファイルのディレクトリが自動的に設定されます。そのため、アプリエントリ内の相対パスはデーモンの作業ディレクトリではなくプロジェクトルートを基準に解決されます。手動での上書きはほとんど必要ありません。

## 推奨レイアウト {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — コンパイル済み成果物
  - `ingest/`
- `infra/`
  - `nginx/` — ゲートウェイ設定（ecosystem.gateway から参照）
- `package.json`
:::

## アンチパターン {#anti-patterns}

- **`omnitron.config.ts` にシークレットを記述すること。** このファイルはコミット対象です。`omnitron secret set` を使用し、アプリ内では `process.env` 経由で読み取ってください。
- **同じアプリに `bootstrap` と `script` を混在させること。** どちらか一方を選択してください。新しいコードには `bootstrap`、レガシーのクラシックアプリにのみ `script` を使用します。
- **スタック間でポート番号をハードコードすること。** `portOffsets` を使用して、dev と staging が 1 つのホスト上で共存できるようにしてください。
- **`topology.expose` なしで `instances > 1` を指定すること。** `expose` がないと、プールワーカーは兄弟プロセスから見えません。追加するか、プールを削除してください。
- **すべてに `critical: true` を設定すること。** これにより、再起動ループの上限に達するとアプリが `crashed` とマークされ、そのスーパーバイザーへエスカレートされます（`one_for_all` / `rest_for_one` の下では兄弟子プロセスを終了させますが、デーモンや無関係なアプリは終了させません）。`critical` は、その不在がスタック全体を本当に無効にするプロセスまたはアプリにのみ使用してください。
- **インフラを追加するために `config/default.json` を手動で編集すること。** 代わりに `OmnitronAppConfig` を使用してください。スキーマはバリデーションされるため、宣言的な方法が適切です。

## インタラクティブ SSH ポリシー {#interactive-ssh-policy}

`IDaemonConfig.terminal` は、プログラムによってデーモンを構築または起動する際（`DaemonStartOptions`）に `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、および `disconnectTimeoutMs` を受け取ります。これは `omnitron.config.ts` からは読み込まれません。[SSH ポリシーの表とデフォルト値](./terminal.md#session-lifetime-and-limits)を参照してください。


## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` 内の `files` は、ノードごとの管理者ファイルアクセスを設定します。これはプロジェクトのエコシステム設定ではありません。省略すると、デーモンの OS パーミッションの範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには、`enabled: false` または `roots: []` を設定してください。明示的な `roots` 配列を指定すると、デフォルトが `{ id, label, path, readOnly?, protectedPaths? }` エントリに置き換わります（ルートごとに最大 128 個のルート相対の保護パスを指定可能）。設定例や境界については、[ファイルワークスペース](./files.md#configure-access-per-node)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定が何を駆動するか
- [デーモン](./daemon.md) — 独自の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` が何になるか
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細解説
- [CLI](./cli.md) — この設定を読み取るコマンド
