---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "`omnitron.config.ts`、`defineEcosystem()`、`defineSystem()` のすべてのフィールド。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "b3bc8daee1cce9d6"
---

# 設定 {#configuration}

1 つのリポジトリが 1 つの[多数のスタックを持つプロジェクト](./projects.md)になります。共有アプリケーション定義にはルートの設定を使用し、追加の設定によって別のプロジェクトを作成せずに名前付きスタックを追加できます。

Omnitron は次の 2 つのファイルによって駆動されます。

| ファイル | 目的 | インポート |
| ---- | ------- | ------- |
| `omnitron.config.ts`（リポジトリルート） | **エコシステム** — 存在するアプリ、スタック、インフラストラクチャ | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（アプリごと） | **システム** — アプリが実行するプロセス | `defineSystem({ ... })` |

エコシステムはデータまたはファクトリを `default` としてエクスポートし、ブートストラップはそのシステム定義をエクスポートします。エコシステムローダーは、選択されたプロジェクトディレクトリで `omnitron.config.ts`、次に `.js`、次に `.mjs` の順に確認します。`loadEcosystemConfigFile` を使用して明示的なファイルを選択することもできます。デーモンは起動時に各アプリのブートストラップを読み込みます。

`apps/omnitron/src/config/`（`types.ts`、`define-ecosystem.ts`、`define-system.ts`、`defaults.ts`）に対して検証済みです。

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

スーパーバイザ、監視、およびロギングの設定セクションが省略された場合は、それぞれのデフォルト値が使用されます。

### ファクトリと最新の設定読み込み {#factories-and-fresh-configuration-reads}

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

`runtime` がデフォルトのフェーズです。通常のリリースビルダーは `release` を渡すため、この例のトークンを読み取る必要はありません。この例で選択されたアプリケーションでも、ブートストラップ、スクリプト、または正確なリリース参照を宣言する必要があります。ビルド入力とインポートされた登録情報は[ソースアドミッション](./releases.md)に関与します。

読み込みのたびに、実際のファイルとその完全なネイティブインポートグラフが、新しく短命なプロセス内で評価されます。推移的なインポートを変更すると次回のリロード時に反映され、以前の選択から保持された ESM や CommonJS のキャッシュは存在しません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境は通常の意味を保持します。その後、相対的なアプリパスは設定ディレクトリを基準に固定され、明示的な絶対パスの `cwd` はそのまま保持されます。

ファクトリはプレーンな宣言的オブジェクト、配列、および有限のプリミティブ値を返します。オプショナルな `undefined` 値は保持されます。結果内の関数、アクセサ、クラスインスタンス、循環参照、シンボル、および bigint 値は、暗黙的に削除または強制変換されるのではなく拒否されます。実行可能なライフサイクルフックはエコシステムの結果ではなく、`defineSystem` に記述してください。ファクトリはサービスを起動したり、コントローラの `process.env` の変更に依存したりしてはなりません。読み込み後にそのプロセスは終了するためです。設定は引き続きファイルシステムおよびネットワークアクセス権を持つ信頼された実行可能コードであり、この分離は権限ではなく最新性とライフタイムを制御するものです。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒で、最大 10 分までの正の値を受け付けます。定義の読み込みとエコシステムの読み込みは同じ子プロセスライフサイクルを使用します。呼び出し元は結果とプロセスの終了を待機し、期限を超過するとリーダーを強制終了し、親プロセスとの切断によって保留中の非同期読み込みが終了します。出力は非公開かつ 1 MiB に制限され、返されるデータは 16 MiB に制限されます。失敗時には、境界付けられ、認証情報がマスクされた理由と原因が保持されます。インポート時の出力が CLI の JSON を汚染することはありません。

### トップレベルフィールド — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| フィールド | 型 | 必須 | デフォルト |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | ポート `8080`、イメージ `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 ms / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 秒 / 5 秒 |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 MB / 10 / true / 14 日 |

`StackName` は `'dev' | 'test' | 'staging' | 'prod' | string` です。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` の各エントリは次のとおりです。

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
| `bootstrap` | ソースまたはコンパイル済みブートストラップのパス（`cwd` 相対または絶対パス） |
| `script` | 従来の `main.ts` へのパス（レガシーの単一プロセスアプリ用） |
| `enabled` | `false` にすると `startAll` 時にスキップされます |
| `critical` | `maxRestarts` を超えてクラッシュすると **デーモン** を停止させます |
| `dependsOn` | このアプリを起動する前に、指定したアプリが正常（healthy）と報告されるまで待機します |
| `env` | プロセス環境変数に上書きマージされるアプリレベルの環境変数 |
| `cwd` | 相対パスの基準ディレクトリ。設定ファイルのディレクトリに自動設定されます |
| `restartPolicy` | エコシステムの `supervision` に対するアプリ単位の上書き（`afterExhaustion: 'manual' \| 'retry'` を含む） |
| `releaseFrom` | 検証済みのプロデューサリリースアーティファクトをインポートする `ReleaseArtifactReference`（`{ release, manifestSha256, app }`） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | リリースベースのアプリにおけるコンパイル済みエントリポイント、リクエストのみの検証エントリ、およびインストール済み境界ルート |
| `startupTimeout` | 準備完了ハンドシェイクが失敗とみなされるまでの最大ミリ秒数（デフォルト: ブートストラップ子プロセスは `60_000` ms、従来の `script` アプリは `30_000` ms） |
| `watch` | 開発モードのファイル監視: 文字列はディレクトリ、完全な設定オブジェクト、または `false` |
| `staticCheckoutFiles` | チェックアウトのみの `omnitron sdk reattest` の対象となる、従来の `watch: false` アプリ上の正確な `cwd` 相対の追跡対象静的ブラウザアセット（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`） |

エコシステムエントリは 1 つのアプリケーションを記述します。レプリカ数は `defineSystem` の各プロセスエントリで `processes[].instances` を使って宣言します。従来の `script` エントリは 1 つのプロセスを起動します。アプリケーション全体の `instances` 上書きは存在しません。既存の設定に 1 以外の乗数がある場合、要求された数より少ないプロセスを暗黙的に起動する代わりに、ライフサイクル変更の前に拒否されます。ランタイムのプールサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジは書き換えません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には 1〜16 個の一意に名前付けされたチェックを含めます。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用間隔を制限し、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウトを制限します。HTTP プローブでは `url`、任意の成功時の `expectedStatus`、および 1〜16 個の正確な JSON スカラーフィールドを含む任意の `expect` を宣言します。従来のアプリケーションごとに 1 つのハートビートプローブで、`cwd` 相対の `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。複数のドメインチェックは、そのレポート内にまとめてください。ブートストラップアプリケーションは `hooks.onHealthCheck` を通じて完了した作業を報告します。[readiness と heartbeat の例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント全体を比較します。`['test']` は test ディレクトリを除外しますが、`['test/**']` は glob ではないためどのセグメントにも一致しません。デフォルトでは `node_modules`、`dist`、`.git`、および test ディレクトリが含まれます。ブートストラップソースの変更は、ワークスペースライブラリを含むコンパイラのインポートグラフを使用します。両方のウォッチャーモードについては、[開発レシピ](./recipes.md)を参照してください。

ウォッチは共有オーナー内のアプリケーションポリシーです。インストール済みリリースは、他のアプリケーションが開発モードを使用している場合でも、ウォッチャーとソースコンパイルの両方から除外されます。それらの `releaseRoot` はインストール済み実行境界を示し、起動レシートおよび整合性チェックは引き続きそのファイルを認証します。リリース許可をバイパスするためにソースエントリに `releaseRoot` を追加しないでください。

`watch: false` はソースエントリの自動リビルドおよび自動再起動を抑制しますが、明示的な再起動では現在の TypeScript ソースが引き続きコンパイルされます。ウォッチを無効にすると、ウォッチャーの破棄を待機し、キューに入れられた自動再起動をキャンセルします。ウォッチを有効にすると、再度編集しなくても、無効化中に行われた変更が調整されます。

再起動によってアプリケーションがすでに停止中のときに明示的に再定義された場合、同一の再定義を含め、先の再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態を維持するため、状態を確認したうえで明示的に起動してください。アプリケーションの定義が変更されていない場合、グローバルウォッチを無効にするだけでは、すでに許可された再起動はそのまま完了します。

インストール済みスタックの停止および再開では、このウォッチポリシーとは無関係に検証済みリリースが保持されます。これらの保証には更新された実行オーナーが必要であり、コントローラーのみを更新しても、古いオーナーにすでに読み込まれているウォッチャーを変更することはできません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境をスコープとして定義します。起動および自動リカバリは、有効化されたスタックをそれぞれ独立して受け入れます。ローカルの Docker の利用可否は、リモートアタッチや外部インフラストラクチャを使用するスタックの制限にはなりません。プロビジョニングの失敗は該当するスタックに紐づけられたままとなり、1 分から 15 分の独自の指数バックオフでリトライされます。実行中および縮退状態のスタックはアプリケーションのスーパービジョン下に留まり、リカバリによってスタック全体が再起動されることはありません。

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
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニングとマイグレーションを所有します。`controller` は生成された非所有ノード割り当てです。`external` は明示的に設定された既存サービスを使用します |
| `managedOrigin` | `controller` 割り当てに必要なソースプロジェクト/スタックのバインディング。プロジェクトのベース名から推論されることはありません |
| `watch` | マネージドソースアプリではデフォルトで `true`。必要に応じて明示的に無効化します |
| `nodes` | `remote`/`cluster` 用: `IStackNode` 参加ノードのリスト |
| `infrastructure` | エコシステム `infrastructure` のスタック単位のオーバーライド |
| `settings` | コンテナプレフィックス、ポートオフセット、環境変数、ログレベル |
| `apps` | `'all'` または明示的なリスト — このスタックで実行するエコシステムアプリ |
| `portRange` | この範囲内でスタックサービスのポートを自動割り当てします |
| `serviceOverrides` | 宣言されたインフラストラクチャのサービス単位のオーバーライド（外部ホストへの向き先変更など） |
| `capacity` | `omnitron topology capacity` およびローリングデプロイの一時停止判定で使用されるオプトインの `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、任意の `monthlyCostPerHost`） |
| `release` | `StackReleaseRequirements`: `mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 受信側ローカルの検証済みリリースインストールポインター（ハンドオフ RPC 経由では決して送信されません） |

非所有モードはローカルアプリケーションの割り当てにのみ適用されます。これらは明示的なアプリケーション接続設定を保持し、スタックレベルのインフラストラクチャ宣言および `serviceOverrides` を拒否し、他のスタックに属する可能性のあるエコシステムインフラストラクチャのデフォルト値を無視します。要件検出は、代替サービスを作成したりそのマイグレーションを実行したりする権限をノードに付与するものではありません。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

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

ポートオフセットを使用すると、同じホスト上で `dev` と `staging` のスタックを並べて実行できます。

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
| `one_for_all` | 1 つのアプリがクラッシュしたときにすべてのアプリを再起動します（アトミックなスタック再起動） |
| `rest_for_one` | クラッシュしたアプリと、その後に起動されたすべてのアプリを再起動します（カスケード修復） |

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
| `healthCheck.interval` | プローブの実行頻度（デフォルト 15 秒） |
| `healthCheck.timeout` | プローブごとのタイムアウト（デフォルト 5 秒） |
| `metrics.interval` | サンプリング間隔（デフォルト 5 秒） |
| `metrics.historyMaxAge` | 永続履歴の保持期間（デフォルトは `7d`）。Titan が期間を検証します。仮想 `storageRoots` を持つマネージドマスターでは、`ControllerMetricsStorage` がホストのリザーブ領域を保護し、アーカイブ間隔を調整します（[オブザーバビリティ](./observability.md#virtual-host-reserve-protection)） |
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

`maxSize` と `maxFiles` はディスク上でローテーションされる**ファイル**の上限を定めます。`databaseRetentionDays` は**テーブル**の上限を定めます。これは異なる障害モードを持つ別のストアであり、この設定が存在するまではテーブルに上限がまったくなく、開発ホストの `logs` が 13 GB に達したこともありました。2 週間という期間は、週末に発生したインシデントを調査するのに十分な長さであり、かつテーブルがディスク上の最大要素になるのを防ぐのに十分な短さです。

保持処理は行を削除しますが、ファイル自体は縮小しません。Postgres は解放されたページをテーブル内部に保持して再利用するため、一度大きくなったテーブルはディスク上で大きいままになります。`doctor` はこれを `db.bloated` として個別に報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう案内します。`logs` テーブルが実際の生存行数に比べてはるかに大きい場合は、保持処理が機能しており、単に領域が OS に返却されていないだけであることを意味します。

デーモンは、受け取った設定にこのキーが存在しない場合、保持処理を**オフ**にします。コレクター内部で誤ったデフォルト値が選択されると、誰も削除を望んでいない履歴が削除されてしまうためです。通常の方法で読み込まれた設定には上記のデフォルト値が含まれますが、手動で組み立てられた設定には含まれません。

アプリ単位のオーバーライドは `IAppDefinition.observability.logging` にあります（下記の `defineSystem` を参照してください）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定されている場合、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナをプロビジョニングします（リバースプロキシ、Redis 駆動のメンテナンスモード、レート制限、将来の PoW CAPTCHA など）。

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
| `processes` | `IProcessEntry[]` — 1 件以上含める必要があります | ✓ |
| `requires` | `IAppRequirements` *（非推奨：`config/default.json` の `omnitronConfig.infrastructure` を使用してください）* | |
| `auth` | アプリレベルの認証マネージャー / JWT 設定 | |
| `config` | `{ sources?, envPrefix? }` | |
| `shutdown` | `{ timeout?, priority?, drainConnections? }` | |
| `hooks` | `beforeCreate`、`afterCreate`、`beforeStart`、`afterStart`、`beforeStop`、`afterStop`、`onHealthCheck` | |
| `omnitronConfig` | `OmnitronAppConfig` — 宣言的インフラストラクチャ（database、redis、s3、カスタムサービス） | |
| `env` | `Record<string, string>` | |
| `cwd` | `string` | |
| `observability` | `{ metrics?, tracing?, logging? }` | |

### `IProcessEntry` — `defineSystem` の中核 {#iprocessentry--the-heart-of-definesystem}

各エントリは正確に 1 つのフォーク（または `instances > 1` の場合は N 個のフォークからなるプール）になります。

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

- `expose: true` — Omnitron はこのプロセスから `@Service` メタデータを自動検出し、アプリケーションのプライベート Netron コンテキストにプロキシを登録します。プールでは負荷分散ディスパッチが使用され、シングルトンは現在の子プロセスに追従します。
- `access: [...]` — このプロセスが必要とする Netron サービス名のリストです。ブートストラップにより、`createToken('topology:{ServiceName}')` の下で DI にプロキシが注入されます。

サービス名は 1 つのアプリケーション起動内で解決されます。別のプロジェクトやスタック内の同一名は独立しており、1 つのアプリケーション内でプロバイダーが重複すると起動に失敗します。[アプリケーションサービスの分離](./topology.md#application-service-isolation) を参照してください。

`access` は注入される兄弟プロキシを宣言します。1 つのアプリケーション内のプロセスはそのプライベートサービス名前空間を共有します。これにより兄弟プロセス間に OS 分離やメソッド単位の認可が作られるわけではありません。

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
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

`auto` 戦略は `titan-pm` オートスケーラーを使用し、オーケストレーターがターゲットに基づいてワーカーを追加または削除します。`fixed` は負荷にかかわらず、宣言された `instances` 数を維持します。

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

`auth: false` で明示的に無効化され、省略した場合はアプリケーションの認証設定を継承します。

### `OmnitronAppConfig` — 宣言的インフラストラクチャ（アプリごとの `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`bootstrap.ts` ではなく、`config/default.json` の `omnitron` キー配下に配置します。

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
| `database` | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリはスタックの共有 PostgreSQL コンテナ内に独自のデータベースを持ちます） |
| `redis` | `boolean \| { prefix?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリは割り当てられた DB インデックスを使用してスタックの Redis コンテナを共有します） |
| `s3` | `boolean \| { bucket?, quota? }` |
| `services` | `{ discovery?, notifications?, pricing? }` |
| `infrastructure` | `Record<string, IServiceRequirement>` — カスタムコンテナ |

`services` は、デーモンがプロビジョニングするインフラストラクチャではなく、デーモンが接続を構成する共有機能を有効化します。

| フラグ | 接続される内容 |
| ---- | ------------- |
| `discovery` | アプリをサービスディスカバリに登録します |
| `notifications` | アプリを通知用 Redis データベースに接続します |
| `pricing` | `pricingRedis`（ホスト、ポート、パスワード、および **pricing アプリ自身の Redis データベースインデックス**）を注入し、このアプリが RPC 経由で問い合わせる代わりにソースから直接価格データを読み取れるようにします |

`pricing` は存在を把握しておく価値のあるフラグです。設計上アプリ横断的であり、データベースインデックスはユーザーが記述するのではなくデーモンによって割り当てられます。他のアプリ自身の Redis への接続をアプリに与える手段はこれ以外にはありません。

Omnitron はこれらを読み取り、不足しているインフラストラクチャをプロビジョニングし、解決済みの環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）を起動時にアプリへ注入します。アプリ側でインフラストラクチャのアドレスをハードコードする必要はありません。

→ 完全なリファレンス: [インフラストラクチャ](./infrastructure.md)

### ライフサイクルフック {#lifecycle-hooks}

アプリレベルとプロセスレベルの `hooks` は同じ構造を持ちます。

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

プロセスレベルのフックはアプリレベルのフックを上書きします。スキーマの健全性チェックには `beforeStart`、検証済みのワーカーとプローブのレディネスに基づいてアクティブ化を制御するには（`afterStart` の代わりに、単一インスタンスプロセスで `activation: 'after-ready'` とともに）`prepare`（いずれかのプロセスが `activation` を宣言すると、デフォルトの `shutdown.timeout` は `15_000` ms / `PREPARED_SHUTDOWN_MS` になります）、キャッシュのプライミングには `afterStart`、ヘルスプローブにカスタムチェックを公開するには `onHealthCheck` を使用します。実用的な `message` 値を持つ名前付き `checks` を返してください。`details` のような任意のフィールドはプロセスヘルスコントラクトの一部ではありません。デーモンは CLI と Console の両方に対してチェック名とメッセージを保持します。[ドメインレディネス](./diagnostics.md#domain-readiness) を参照してください。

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

カスタムルートは、同じ HTTP トランスポート上で Netron が公開するサービスと並列に配置されます。

## デーモン設定 — `IDaemonConfig`（プロジェクト設定ではありません） {#daemon-config--idaemonconfig-not-project-config}

デーモン自身の設定（パス、ポート、ロール、クラスター、シークレット、ヘルスモニター）は、`omnitron.config.ts` には**含まれません**。デフォルト値は組み込まれています（[デーモン / 設定のデフォルト](./daemon.md#daemon-configuration) を参照してください）。サポートされているインスタンスポリシーは `~/.omnitron/config.json`（または選択された `OMNITRON_HOME`）に永続化します。CLI フラグと環境変数は、明示的に公開されている設定のみを上書きします。これらは起動時設定であり、実行中のライブ変更ではありません。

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

`IDaemonConfig` 自体ではなく `SavedDaemonConfig`（`~/.omnitron/config.json`）には、さらに 3 つのインスタンスレベル設定が保存されます。`webapp?: boolean`（Console サーバーを自動起動するかどうか）、`releaseStore?: ReleaseStoreConfig`（S3 互換アーティファクトストア `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`）、および `storageRoots?: StorageRootPolicy`（`omnitron storage roots` によって保存されるインスタンスローカルのファイルシステム識別子であり、初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` でシード可能、RPC から参照可能なデーモン設定には決してマージされず、仮想モードで構成された場合はマネージドマスター上で [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) も有効化します）です。

### データベースバックアップポリシー {#database-backup-policy}

デーモンの既存の `config.json` に、他の設定と非公開ファイルパーミッションを保持したままこのフィールドをマージします。

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

この値はミリ秒単位の正の整数で、最大 `86400000`（24 時間）です。省略すると 30 分が選択されます。ストリーム、圧縮、永続ファイル公開を含め、ローカルまたは Docker の PostgreSQL ダンプおよびリストアの各処理に同じバジェットが適用されます。無効な値が指定された場合、バックアップ RPC やスケジュールが利用可能になる前に起動が拒否されます。S3 オブジェクト転送および Tor アーカイブはこの設定を使用しません。

変更したポリシーは、計画的再起動またはレビュー済みの[バックエンド置換](./backend-handoff.md)によって読み込みます。有効な `databaseTimeoutMs` と前回のスケジュール実行結果は `omnitron backup schedules --json` で確認できます。デッドラインには、増加するアーカイブの書き込みに要する時間も含まれます。タイムアウト時には、診断情報にフェーズと処理済みアーカイブバイト数が報告されます。gzip ダンプの場合、このカウントは圧縮後のバイト数です。PostgreSQL は非圧縮の転送進捗を別途報告します。バジェットを増やす場合は、ストレージにアーカイブ全体の空き容量があることを確認してください。リストアがタイムアウトする前に適用された SQL はデータベース内に残る可能性があります。[バックアップとリストア](./cli.md#backups) を参照してください。

#### スケジュールダンプからローカルデータベースを除外する {#scheduled-database-exclusions}

0.4.13 のソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されました。正確な `project/stack/database` ターゲットのリストを設定します。`project/stack` を指定したエントリは、このホスト上のそのスタック内にあるすべての PostgreSQL データベースを対象とします。たとえば、既存の毎時スケジュールで他のデータベースを保護し続けながら、開発者が再生成可能なキャッシュやスクラッチ環境を除外することができます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

リストを省略するか空にすると、対象となるすべてのデータベースが含まれます。デーモンは起動時に、スケジュールされた `all`、`full`、および単一データベースの各パスにこのポリシーを適用します。コントロールプレーン、デーモン状態、およびその他のリソースバックアップは通常のスコープを維持します。レビュー済みの再起動またはバックエンド置換の後、`omnitron backup schedules --json` を実行すると、読み込まれた除外設定、それらが対象とする到達可能なデータベース、および各パスで記録された除外情報が表示されます。手動のバックアップとリストアでは引き続き記録されたデータベースのオリジンが使用されます。スケジュールローテーションは、除外されたデータベースに属するアーカイブを保持します。また、記録されたオリジンが除外対象に一致する可能性がある古いアーカイブも保持します。その他のデータベースは通常のローテーションを維持します。

## ランタイム DTO（RPC から返却） {#runtime-dtos-returned-by-rpc}

これらの構造は、`omnitron status` の JSON 出力やウェブアプリのデータに含まれます。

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

### `AggregatedMetricsDto`、`AggregatedHealthDto`、`LogEntryDto`、`AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts` で定義されています — 正確なフィールド構造はそちらを参照してください（`AggregatedHealthDto.apps[name]` にはオプションの `observedAt` も含まれます）。CLI とウェブアプリは、型付けされた `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` は、モジュールの読み込み時に `validateProcessTopology`（`@omnitron-dev/omnitron` および `@omnitron-dev/omnitron/config` からもエクスポートされています）を使用して同期的にバリデーションを実行します。

| チェック項目                                  | スローされるエラー                              |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が欠落しているか文字列でない場合       | `DefineSystemError`                             |
| `processes` が空の場合                        | `DefineSystemError('At least one process must be defined')` |
| プレーンでない、または列挙可能でないプロセス記述子 | `DefineSystemError` (`validateProcessTopology`) |
| `name` のないプロセス                         | `DefineSystemError('Every process must have a name')` |
| `module` のないプロセス                       | `DefineSystemError('Process X must have a module path')` |
| 重複したプロセス名                            | `DefineSystemError('Duplicate process name X')` |
| 1〜65535 の整数でない HTTP ポート             | `DefineSystemError('Process X has invalid HTTP port N')` |
| 1〜65535 の整数でない WebSocket ポート        | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` での固定 HTTP/WS ポート、またはバインドアドレスの重複（`0.0.0.0`、`[::]`、正規化された IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 無効なオートスケーリング境界（`2 <= instances <= maxInstances` を満たす必要があります） | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` での `activation: 'after-ready'`、`hooks.prepare` の欠落、または `afterStart` との併用 | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS ポートがないプロセスへの `rateLimit` 指定、またはシリアライズ不可能なポリシー | `DefineSystemError` (`validateRateLimits`) |

無効な設定は `import('bootstrap.js')` の時点で失敗し、デーモンがエラーを表出してアプリを `errored` としてマークします。

## ローダーの動作 {#loader-behaviour}

`loader.ts` の `loadEcosystemConfig(cwd)` は、**`cwd` 直下**にある `omnitron.config.ts`、`omnitron.config.js`、`omnitron.config.mjs` を確認します（親ディレクトリを遡って探索することはありません）。`omnitron up` を実行すると、次の順序で解決が行われます。

1. 明示的な `--config <path>`。
2. プロジェクトレジストリ内の明示的な `--project <name>`。
3. `cwd` に一致する登録済みプロジェクト（`cwd` 直下の `omnitron.config.ts`）。
4. 最初に登録されたプロジェクト、次に `loadEcosystemConfig(cwd)`。

プロジェクトディレクトリの `omnitron.stacks.json` に保存されたユーザー定義スタックは、`omnitron.config.ts` の宣言の下にマージされます（名前が衝突した場合は `config.stacks` が優先されます）。`@omnitron-dev/omnitron/config` はさらに、`createOmnitronConfigSchema(z)`（`config/default.json` の `omnitron` ブロック用の Zod バリデーター）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION`、`DAEMON_SERVICE_ID` もエクスポートしています。

`IEcosystemAppEntry` の `cwd` には、そのアプリを宣言した設定ファイルのディレクトリが自動的に設定されます。アプリエントリ内の相対パスはデーモンの作業ディレクトリではなく、プロジェクトルートを基準に解決されます。手動での上書きが必要になることはほとんどありません。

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

- **`omnitron.config.ts` にシークレットを記載すること。** このファイルはリポジトリにコミットされます。`omnitron secret set` を使用し、アプリ内では `process.env` 経由で読み取ってください。
- **同じアプリで `bootstrap` と `script` を混在させること。** いずれか一方を選択してください。新規コードには `bootstrap`、レガシーなクラシックアプリにのみ `script` を使用します。
- **スタック間でポート番号をハードコードすること。** 同一ホスト上で dev / staging が共存できるよう、`portOffsets` を使用してください。
- **`topology.expose` なしで `instances > 1` を指定すること。** `expose` がないと、プールワーカーは兄弟プロセスから認識できません。`expose` を追加するか、プール構成を取りやめてください。
- **あらゆる場所に `critical: true` を設定すること。** これではどのクラッシュが発生してもデーモンが停止してしまいます。`critical` は、そのアプリが存在しないことでデプロイ自体が成立しなくなる単一のアプリにのみ限定してください。
- `OmnitronAppConfig` を使わずに **`config/default.json` を手編集してインフラストラクチャを追加すること。** スキーマは検証されるため、宣言的に定義するのが正しいアプローチです。

## インタラクティブ SSH ポリシー {#interactive-ssh-policy}

`IDaemonConfig.terminal` は、プログラムからデーモンを構築または起動する際（`DaemonStartOptions`）に、`enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、`disconnectTimeoutMs` を受け付けます。これらは `omnitron.config.ts` からは読み込まれません。詳細は [SSH ポリシー一覧とデフォルト値](./terminal.md#session-lifetime-and-limits) を参照してください。


## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` の `files` は、ノードごとの管理者ファイルアクセスを設定するものであり、プロジェクトのエコシステム設定ではありません。省略した場合、デーモンの OS 権限の範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには、`enabled: false` または `roots: []` を設定してください。明示的な `roots` 配列を指定すると、デフォルト設定が `{ id, label, path, readOnly? }` エントリに置き換わります。設定例や境界条件については [ファイルワークスペース](./files.md#configure-access-per-node) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定が駆動する仕組み
- [デーモン](./daemon.md) — 固有の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` がどのように扱われるか
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細
- [CLI](./cli.md) — この設定を読み取るコマンド
