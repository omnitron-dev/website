---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem()、defineSystem() のすべてのフィールド。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "231866d03fd7c92c"
---

# 設定 {#configuration}

1 つのリポジトリは[多数のスタックを持つ 1 つのプロジェクト](./projects.md)に該当します。共有アプリケーション定義にはルート設定を使用し、追加の設定ファイルによってプロジェクトを追加せずに名前付きスタックを定義できます。

Omnitron は次の 2 つのファイルによって駆動されます。

| ファイル | 目的 | インポート |
| ---- | ------- | ------- |
| `omnitron.config.ts`（リポジトリルート） | **エコシステム** — 存在するアプリ、スタック、インフラストラクチャ | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（アプリごと） | **システム** — アプリが実行するプロセス | `defineSystem({ ... })` |

エコシステムはデータまたはファクトリーを `default` としてエクスポートし、ブートストラップはそのシステム定義をエクスポートします。エコシステムローダーは、選択されたプロジェクトディレクトリ内で `omnitron.config.ts`、`.js`、`.mjs` の順にファイルを探索します。`loadEcosystemConfigFile` を使用して明示的なファイルを選択することもできます。デーモンは起動時に各アプリのブートストラップを読み込みます。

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

スーパーバイザー、モニタリング、ロギングは、それぞれの設定セクションが省略された場合にデフォルト値を使用します。

### ファクトリーと新鮮な設定の読み込み {#factories-and-fresh-configuration-reads}

非同期ファクトリーを使用すると、ビルド入力とランタイムシークレットを分離できます。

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

`runtime` がデフォルトのフェーズです。通常のリリースビルダーは `release` を供給するため、この例のトークンを読み取る必要はありません。ただし、この例で選択されたアプリケーションでも、ブートストラップ、スクリプト、または厳密なリリース参照を宣言する必要があります。ビルド入力とインポートされた登録情報は[ソースアドミッション](./releases.md)に関与します。

読み込みのたびに、実際のファイルとその完全なネイティブインポートグラフが新しい短命プロセス内で評価されます。推移的なインポートを変更すると次回のリロード時に反映され、以前の選択から保持された ESM または CommonJS のキャッシュは存在しません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境変数は通常の意味を保持します。相対的なアプリパスはその後設定ディレクトリに固定され、明示的な絶対 `cwd` はそのまま保持されます。

ファクトリーはプレーンな宣言的オブジェクト、配列、および有限なプリミティブ値を返します。オプショナルな `undefined` 値は保持されます。結果内の関数、アクセサー、クラスインスタンス、循環参照、シンボル、および bigint 値は、暗黙的に削除または強制変換されるのではなく拒否されます。実行可能なライフサイクルフックは、エコシステムの結果ではなく `defineSystem` に記述してください。ファクトリーはサービスを起動したり、コントローラーの `process.env` の変更に依存したりしてはなりません（読み込み後にプロセスが終了するためです）。設定ファイルは引き続きファイルシステムおよびネットワークアクセス権を持つ信頼された実行可能コードであり、この分離は権限ではなく鮮度とライフタイムを制御するものです。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒で、最大 10 分までの正の値を受け付けます。定義の読み込みとエコシステムの読み込みは同じ子プロセスのライフサイクルを使用します。呼び出し元は結果とプロセス終了を待機し、期限を超えるとリーダーを終了させ、親プロセスの切断によって保留中の非同期読み込みが終了します。出力は非公開かつ 1 MiB に制限され、返却データは 16 MiB に制限されます。失敗時は、サイズ制限および認証情報の秘匿化が行われた理由と原因が保持されます。インポート時の出力が CLI の JSON 出力を汚染することはありません。

### トップレベルフィールド — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| フィールド          | 型                                                       | 必須 | デフォルト                              |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | ポート `8080`、イメージ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo（`defineEcosystem` では省略可能、解決済み `IEcosystemConfig` には設定されます） |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 s / 5 s（`defineEcosystem` では省略可能、解決済み `IEcosystemConfig` には設定されます） |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 days（`defineEcosystem` では省略可能、解決済み `IEcosystemConfig` には設定されます） |

`StackName` は `'dev' | 'test' | 'staging' | 'prod' | string` です。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` の各エントリは以下のとおりです。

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

| フィールド           | 目的                                                                   |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | 一意のアプリ ID — すべての CLI コマンドで使用されます                                 |
| `bootstrap`     | ソースまたはコンパイル済みのブートストラップパス（`cwd` からの相対パスまたは絶対パス）                |
| `script`        | クラシックな `main.ts` へのパス（レガシーな単一プロセスアプリ向け）                 |
| `enabled`       | `false` の場合、`startAll` 実行時にスキップされます                                          |
| `critical`      | `maxRestarts` を超えてクラッシュすると**デーモン**全体が停止します                   |
| `dependsOn`     | このアプリを起動する前に、ここで指定したアプリが正常（healthy）と報告されるまで待機します            |
| `env`           | プロセス環境変数にマージして上書きするアプリレベルの環境変数                                    |
| `cwd`           | 相対パスの基準ディレクトリ。設定ファイルのディレクトリが自動的に設定されます          |
| `restartPolicy` | エコシステム `supervision` のアプリごとの上書き（`afterExhaustion: 'manual' \| 'retry'` を含む） |
| `releaseFrom`   | 検証済みのプロデューサーリリースアーティファクトをインポートする `ReleaseArtifactReference`（`{ release, manifestSha256, app }`） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | リリースベースアプリのコンパイル済みエントリポイント、リクエスト専用検証エントリ、およびインストールされた境界ルート |
| `startupTimeout`| 失敗と見なされるまでのレディハンドシェイクの最大ミリ秒数（デフォルト：ブートストラップ子プロセスは `60_000` ms、クラシックな `script` アプリは `30_000` ms） |
| `watch`         | 開発モードのファイル監視：文字列の場合はディレクトリ指定、完全な設定オブジェクト、または `false`        |
| `staticCheckoutFiles` | チェックアウトのみの `omnitron sdk reattest` の対象となる、クラシックな `watch: false` アプリ上の厳密な cwd 相対の追跡対象静的ブラウザアセット（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`） |

1 つのエコシステムエントリは 1 つのアプリケーションを表します。レプリカ数は個別の `defineSystem` プロセスエントリで `processes[].instances` を使って宣言します。クラシックな `script` エントリは 1 つのプロセスを起動します。アプリケーション全体に対する `instances` の上書き設定はありません。既存の設定における 1 以外の乗数は、要求より少ないプロセスを暗黙的に起動するのではなく、ライフサイクル変更の前に拒否されます。ランタイムのプールサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジーは書き換えません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には 1〜16 個の一意に命名されたチェックが含まれます。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用間隔を制限し、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウトを制限します。HTTP プローブでは、`url`、オプションの成功ステータス `expectedStatus`、および 1〜16 個の厳密な JSON スカラーフィールドを持つオプションの `expect` を宣言します。クラシックアプリケーションごとに 1 つのハートビートプローブで、`cwd` からの相対パスとしての `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。そのレポート内に複数のドメインチェックを組み合わせてください。ブートストラップアプリケーションは `hooks.onHealthCheck` を通じて完了した作業を報告します。[レディネスとハートビートの例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント単位で完全一致比較を行います。`['test']` はテストディレクトリを除外しますが、`['test/**']` は glob パターンではないためどのセグメントにも一致しません。デフォルトでは `node_modules`、`dist`、`.git`、およびテストディレクトリが除外されます。ブートストラップソースの変更検知には、ワークスペースライブラリを含むコンパイラのインポートグラフが使用されます。両方のウォッチャーモードについては、[開発レシピ](./recipes.md)を参照してください。

watch は共有オーナー内におけるアプリケーションポリシーです。他のアプリケーションが開発モードを使用している場合でも、インストール済みリリースはウォッチャーとソースコンパイルの双方から除外されます。その `releaseRoot` はインストール済みの実行境界を示し、起動レシートと整合性チェックによって引き続きファイルが認証されます。リリース承認をバイパスするためにソースエントリへ `releaseRoot` を追加しないでください。

`watch: false` を指定すると、ソースエントリの自動再ビルドおよび自動再起動が抑制されます。明示的な再起動を実行した場合は、引き続き現在の TypeScript ソースがコンパイルされます。watch を無効にすると、ウォッチャーの破棄が完了するまで待機し、キューに入っていた自動再起動をキャンセルします。再度有効にすると、無効化されていた間に行われた変更が追加の編集を必要とせずに調整（リコンサイル）されます。

再起動処理によってアプリケーションがすでに停止中の状態で明示的に再定義された場合、同一内容の再定義であっても先の再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態を維持するため、状態を確認したうえで明示的に起動してください。アプリケーションの定義が変更されていない場合、グローバルの watch のみを無効にしても、すでに承認された再起動はそのまま完了します。

インストール済みスタックの停止と再開では、この watch ポリシーとは無関係に検証済みリリースが保持されます。これらの保証には更新された実行オーナーが必要であり、コントローラーのみを更新しても、古いオーナーにすでに読み込まれているウォッチャーは変更されません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境スコープを定義します。起動および自動リカバリは、有効化されたスタックをそれぞれ独立して受け入れます。ローカルの Docker が利用可能かどうかによって、リモートアタッチや外部インフラストラクチャを使用するスタックの受け入れが制限されることはありません。プロビジョニングの失敗は該当するスタックに紐づけられ、そのスタック独自の指数バックオフ（1分から15分）で再試行されます。稼働中およびデグレード状態のスタックはアプリケーションのスーパービジョン配下に留まり、リカバリによってスタック全体が再起動されることはありません。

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

| フィールド        | 効果                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — 単一ホスト、`remote` — 単一リモートホスト、`cluster` — マルチノード       |
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニングとマイグレーションを所有。`controller` は生成された非所有ノード割り当て。`external` は明示的に設定された既存サービスを使用 |
| `managedOrigin`   | `controller` 割り当てに必須のソースプロジェクト／スタックバインディング（プロジェクトのベース名からは推測されません） |
| `watch`           | マネージドソースアプリのデフォルトは `true`（必要に応じて明示的に無効化）           |
| `nodes`           | `remote`／`cluster` 用：`IStackNode` 参加ノードの一覧                               |
| `infrastructure`  | エコシステムの `infrastructure` に対するスタック単位のオーバーライド                |
| `settings`        | コンテナプレフィックス、ポートオフセット、環境変数、ログレベル                      |
| `apps`            | `'all'` または明示的なリスト — このスタックで実行するエコシステムアプリ             |
| `portRange`       | この範囲内でスタックサービス用のポートを自動割り当て                                |
| `serviceOverrides`| 宣言されたインフラストラクチャのサービス単位オーバーライド（外部ホストへの接続先変更など） |
| `capacity`        | オプトインの `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、および任意の `monthlyCostPerHost`）。`omnitron topology capacity` およびローリングデプロイの一時停止判定で使用 |
| `release`         | `StackReleaseRequirements`: `mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff`| 受信側ローカルの検証済みリリースインストールポインタ（ハンドオフ RPC 経由では提供されません） |

非所有モードはローカルのアプリケーション割り当てにのみ適用されます。このモードでは明示的なアプリケーション接続設定が保持され、スタックレベルのインフラストラクチャ宣言および `serviceOverrides` は拒否され、他のスタックに属する可能性のあるエコシステムインフラストラクチャのデフォルト設定は無視されます。要件の検出（ディスカバリ）は、ノードに対して代替サービスの作成やそのマイグレーションの実行を認可するものではありません。詳細は[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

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

| 戦略            | 動作                                                               |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | クラッシュしたアプリのみを再起動し、他のアプリは継続します         |
| `one_for_all`   | 1つのアプリがクラッシュした際にすべてのアプリを再起動します（アトミックなスタック再起動） |
| `rest_for_one`  | クラッシュしたアプリと、その後に起動されたすべてのアプリを再起動します（カスケード修復） |

デフォルト値: `one_for_one` / 再起動 `5` 回 / `60 000` ms ウィンドウ /
指数バックオフ `{ initial: 1 000, max: 30 000, factor: 2 }`

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| フィールド                | 効果                                            |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | プローブの実行間隔（デフォルト 15 秒）          |
| `healthCheck.timeout`     | プローブごとのタイムアウト（デフォルト 5 秒）   |
| `metrics.interval`        | サンプリング間隔（デフォルト 5 秒）             |
| `metrics.historyMaxAge`   | 永続履歴の保持期間（デフォルトは `7d`）。Titan が期間を検証します。仮想 `storageRoots` を持つマネージドマスター上では、`ControllerMetricsStorage` がホストの予約領域を保護し、アーカイブ間隔を適応的に調整します（[オブザーバビリティ](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention`       | レガシーな数値設定。永続ストアは制御しません    |
| `alertSink`               | デーモンアラート用の任意の Netron 配信先 `{ app, service, method, host? }` |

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

`maxSize` と `maxFiles` はディスク上のローテーションされた**ファイル**のサイズと数を制限します。`databaseRetentionDays` は**テーブル**を制限します。これは異なる障害モードを持つ別のストアであり、この設定が存在する以前はテーブルに一切の上限がなく、開発ホストの `logs` が 13 GB に達したこともありました。2週間という期間は、週末に発生したインシデントを調査するのに十分な長さであり、同時にテーブルがディスク上で最大の占有物にならないよう抑えるのにも十分な短さです。

リテンションは行を削除しますが、ファイル自体は縮小しません。Postgres は解放されたページをテーブル内に保持して再利用するため、一度肥大化したテーブルはディスク上でも大きいままになります。`doctor` はこれを `db.bloated` として別途報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう案内します。アクティブな行数に比べて `logs` テーブルが極端に大きい場合、リテンションは機能しているものの、解放領域が OS に返却されていないだけの状態です。

デーモンは、受け取った設定にこのキーが存在しない場合、リテンションを **off** にします。コレクター内部で誤ったデフォルト値が選ばれると、誰も削除を指示していない履歴まで消えてしまうためです。通常の方法で読み込まれた設定には上記のデフォルト値が含まれますが、手動で組み立てられた設定には含まれません。

アプリごとのオーバーライドは `IAppDefinition.observability.logging` に定義します
（後述の `defineSystem` を参照してください）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定されている場合、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナをプロビジョニングします。リバースプロキシ、メンテナンスモード（Redis で制御）、レート制限、および将来の PoW CAPTCHA などを提供します。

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
| `processes` | `IProcessEntry[]` — 1 つ以上を含める必要があります | ✓ |
| `requires` | `IAppRequirements` *（非推奨。`config/default.json` の `omnitronConfig.infrastructure` を使用してください）* | |
| `auth` | アプリレベルの認証マネージャー / JWT 設定 | |
| `config` | `{ sources?, envPrefix? }` | |
| `shutdown` | `{ timeout?, priority?, drainConnections? }` | |
| `hooks` | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck` | |
| `omnitronConfig` | `OmnitronAppConfig` — 宣言的インフラ（database、redis、s3、カスタムサービス） | |
| `env` | `Record<string, string>` | |
| `cwd` | `string` | |
| `observability` | `{ metrics?, tracing?, logging? }` | |

### `IProcessEntry` — `defineSystem` の中核 {#iprocessentry--the-heart-of-definesystem}

各エントリはちょうど 1 つのフォーク（または `instances > 1` の場合は N 個のフォークのプール）になります。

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

- `expose: true` — Omnitron がこのプロセスから `@Service` メタデータを自動検出し、アプリケーションのプライベート Netron コンテキストにプロキシを登録します。プールでは負荷分散されたディスパッチが使用され、シングルトンでは現在の各子プロセスに追従します。
- `access: [...]` — このプロセスが必要とする Netron サービス名のリストです。ブートストラップにより、`createToken('topology:{ServiceName}')` の下で DI にプロキシが注入されます。

サービス名は 1 つのアプリケーション起動内で解決されます。別のプロジェクトやスタック内の同一名は独立しており、1 つのアプリケーション内でプロバイダーが重複すると起動に失敗します。[アプリケーションサービスの分離](./topology.md#application-service-isolation)をご覧ください。

`access` は注入される兄弟プロキシを宣言します。1 つのアプリケーション内のプロセスはそのプライベートサービス名前空間を共有します。これにより、それらの兄弟プロセス間に OS レベルの分離やメソッドごとの認可が作成されるわけではありません。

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

`auto` 戦略では `titan-pm` オートスケーラーが使用され、オーケストレーターがターゲットに基づいてワーカーを追加または削除します。`fixed` では、負荷に関係なく宣言された `instances` 数が維持されます。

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

`bootstrap.ts` ではなく、`config/default.json` の `omnitron` キーの下に配置されます。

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

`services` は、デーモンがプロビジョニングするインフラストラクチャではなく、デーモンが自動的に配線する共有機能を有効にします。

| フラグ | 接続される内容 |
| ---- | ------------- |
| `discovery` | アプリをサービスディスカバリに登録します |
| `notifications` | アプリを通知用 Redis データベースに接続します |
| `pricing` | `pricingRedis`（ホスト、ポート、パスワード、および **pricing アプリ自身の Redis データベースインデックス**）を注入し、このアプリが RPC 経由で問い合わせる代わりにソースから価格データを直接読み取れるようにします |

`pricing` は把握しておく価値のあるフラグです。設計上アプリ横断的であり、データベースインデックスはユーザーが記述するのではなくデーモンによって割り当てられます。他のアプリが別のアプリの Redis へ接続する手段はこれ以外にありません。

Omnitron はこれらを読み取り、不足しているインフラストラクチャをプロビジョニングし、起動時に解決済みの環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）をアプリに注入します。アプリがインフラストラクチャのアドレスをハードコードすることはありません。

→ 完全なリファレンス：[インフラストラクチャ](./infrastructure.md)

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

プロセスレベルのフックはアプリレベルのフックを上書きします。スキーマの健全性チェックには `beforeStart` を使用し、検証済みのワーカーおよびプローブの準備完了状態でアクティベーションを制御するには（`afterStart` の代わりに、単一インスタンスプロセス上で `activation: 'after-ready'` とともに）`prepare` を使用します（いずれかのプロセスが `activation` を宣言すると、デフォルトの `shutdown.timeout` は `15_000` ms / `PREPARED_SHUTDOWN_MS` になります）。また、キャッシュのプライミングには `afterStart` を、ヘルスプローブにカスタムチェックを公開するには `onHealthCheck` を使用します。実用的な `message` 値を持つ名前付きの `checks` を返してください。`details` などの任意のフィールドはプロセスヘルスコントラクトの一部ではありません。デーモンは CLI と Console の両方のためにチェック名とメッセージを保持します。[ドメインの準備完了状態](./diagnostics.md#domain-readiness)をご覧ください。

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

## デーモン設定 — `IDaemonConfig`（プロジェクト設定ではありません） {#daemon-config--idaemonconfig-not-project-config}

デーモン独自の設定（パス、ポート、ロール、クラスター、シークレット、ヘルスモニター）は、`omnitron.config.ts` には**含まれません**。デフォルト値は組み込まれています（[デーモン / 設定のデフォルト](./daemon.md#daemon-configuration)をご覧ください）。サポートされるインスタンスポリシーは `~/.omnitron/config.json`（または選択した `OMNITRON_HOME`）に永続化します。CLI フラグと環境変数は、明示的に公開されている設定のみを上書きします。これらは起動時設定であり、ライブ変更ではありません。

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
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

`IDaemonConfig` 自体ではなく、`SavedDaemonConfig`（`~/.omnitron/config.json`）に保存される追加のインスタンスレベル設定が 3 つあります。`webapp?: boolean`（Console サーバーを自動的に起動するかどうか）、`releaseStore?: ReleaseStoreConfig`（S3 互換アーティファクトストア `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`）、および `storageRoots?: StorageRootPolicy`（`omnitron storage roots` によって保存されるインスタンスローカルのファイルシステム ID で、初期状態は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` を介してシード可能であり、RPC から参照可能なデーモン設定にはマージされず、仮想モードで設定されている場合はマネージドマスター上で [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) も有効化します）です。

### データベースバックアップポリシー {#database-backup-policy}

他の設定やプライベートなファイル権限を保持したまま、このフィールドをデーモンの既存の `config.json` にマージしてください。

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

値はミリ秒単位の正の整数で、最大 `86400000`（24 時間）です。省略した場合は 30 分が選択されます。同じバジェットが、ストリーム、圧縮、および永続ファイル公開を含む各ローカルまたは Docker PostgreSQL のダンプと復元に適用されます。無効な値の場合、バックアップ RPC とスケジュールが利用可能になる前に起動が拒否されます。S3 オブジェクト転送と Tor アーカイブはこの設定を使用しません。

変更したポリシーは、計画的な再起動またはレビュー済みの[バックエンドの置き換え](./backend-handoff.md)を通じて読み込みます。有効な `databaseTimeoutMs` と前回のスケジュール実行パスは `omnitron backup schedules --json` で確認できます。期限には、増大するアーカイブの書き込みに費やされた時間も含まれます。期限切れ時には、診断情報にフェーズと処理されたアーカイブバイト数が報告されます。gzip ダンプの場合、このカウントは圧縮後のバイト数です。PostgreSQL は非圧縮の転送進捗を別途報告します。バジェットを増やす際は、ストレージにアーカイブ全体を収容する空き容量があることを確認してください。復元が期限切れになる前に適用された SQL はデータベース内に残る場合があります。[バックアップと復元](./cli.md#backups)をご覧ください。

#### スケジュールダンプからのローカルデータベースの除外 {#scheduled-database-exclusions}

0.4.13 ソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されています。正確な `project/stack/database` ターゲットのリストを設定してください。`project/stack` を指定するエントリは、このホスト上のそのスタック内のすべての PostgreSQL データベースを対象とします。たとえば、開発者は既存の毎時スケジュールで他のデータベースを保護し続けながら、再生成可能なキャッシュやスクラッチ環境を除外できます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

リストを省略するか空にすると、対象となるすべてのデータベースが含まれます。デーモンは起動時に、スケジュールされた `all`、`full`、および単一データベースのパスにこのポリシーを適用します。コントロールプレーン、デーモン状態、およびその他のリソースバックアップは通常のスコープを維持します。レビュー済みの再起動またはバックエンドの置き換え後、`omnitron backup schedules --json` には読み込まれた除外設定、それらが対象とする到達可能なデータベース、および各パスで記録された除外情報が表示されます。手動バックアップと復元では、引き続き記録されたデータベースのオリジンが使用されます。スケジュールローテーションは、除外されたデータベースに属するアーカイブを保持します。また、記録されたオリジンが除外設定に一致する可能性がある場合、古いアーカイブも保持します。他のデータベースは通常のローテーションを維持します。

## ランタイム DTO（RPC によって返却） {#runtime-dtos-returned-by-rpc}

これらの構造は `omnitron status` の JSON 出力やウェブアプリのデータに表示されます。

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

`src/config/types.ts` で定義されています。正確なフィールド構造はそちらを参照してください（`AggregatedHealthDto.apps[name]` にはオプションの `observedAt` も含まれます）。CLI とウェブアプリは、型定義された `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` はモジュール読み込み時に `validateProcessTopology`（`@omnitron-dev/omnitron` および `@omnitron-dev/omnitron/config` からもエクスポートされています）を使用して同期的にバリデーションを行います。

| チェック項目 | 送出されるエラー |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が未指定、または文字列以外 | `DefineSystemError` |
| `processes` が空 | `DefineSystemError('At least one process must be defined')` |
| プレーンでない、または列挙不可（non-enumerable）なプロセス記述子 | `DefineSystemError` (`validateProcessTopology`) |
| `name` のないプロセス | `DefineSystemError('Every process must have a name')` |
| `module` のないプロセス | `DefineSystemError('Process X must have a module path')` |
| プロセス名の重複 | `DefineSystemError('Duplicate process name X')` |
| HTTP ポートが 1–65535 の整数でない | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket ポートが 1–65535 の整数でない | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` での固定 HTTP/WS ポート、またはバインドアドレスの重複（`0.0.0.0`、`[::]`、正規化された IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 無効なオートスケーリング範囲（`2 <= instances <= maxInstances` を満たす必要があります） | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` と `instances > 1` の併用、`hooks.prepare` の欠如、または `afterStart` との併用 | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS ポートのないプロセスへの `rateLimit` 設定、またはシリアライズ不可なポリシー | `DefineSystemError` (`validateRateLimits`) |

無効な設定は `import('bootstrap.js')` の時点で失敗し、デーモンはそのエラーを報告してアプリを `errored` 状態にします。

## ローダーの挙動 {#loader-behaviour}

`loader.ts` 内の `loadEcosystemConfig(cwd)` は、**`cwd` 直下**にある `omnitron.config.ts`、`omnitron.config.js`、および `omnitron.config.mjs` を確認します（親ディレクトリを遡って探索することはありません）。`omnitron up` の実行時、解決処理では次の順序で確認が行われます。

1. 明示的に指定された `--config <path>`。
2. プロジェクトレジストリ内の明示的な `--project <name>`。
3. `cwd` と一致する登録済みプロジェクト（`cwd` 直下の `omnitron.config.ts`）。
4. 最初に登録されたプロジェクト、次に `loadEcosystemConfig(cwd)`。

プロジェクトディレクトリ内の `omnitron.stacks.json` に保存されたユーザー定義スタックは、`omnitron.config.ts` からの宣言の下位にマージされます（名前が衝突した場合は `config.stacks` が優先されます）。`@omnitron-dev/omnitron/config` は、`createOmnitronConfigSchema(z)`（`config/default.json` 内の `omnitron` ブロック用の Zod バリデーター）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION`、および `DAEMON_SERVICE_ID` もエクスポートしています。

`IEcosystemAppEntry` の `cwd` には、そのアプリを宣言した設定ファイルのディレクトリが自動的に設定されます。そのため、アプリエントリ内の相対パスはデーモンの作業ディレクトリではなく、プロジェクトルートを基準に解決されます。手動での上書きが必要になることはほとんどありません。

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
- **同じアプリで `bootstrap` と `script` を混在させること。** どちらか一方を選択してください。新規コードには `bootstrap` を使用し、`script` はレガシーな従来型アプリにのみ使用します。
- **スタック間でポート番号をハードコードすること。** 1 つのホスト上で dev と staging を共存させられるよう、`portOffsets` を使用してください。
- **`topology.expose` なしで `instances > 1` を指定すること。** `expose` がないと、プールワーカーは兄弟プロセスから認識されません。`expose` を追加するか、プール設定を外してください。
- **あらゆる場所に `critical: true` を設定すること。** これではどのアプリがクラッシュしてもデーモンが停止してしまいます。`critical` は、そのアプリが存在しないことでデプロイ自体が成り立たなくなる場合にのみ限定して使用してください。
- **`OmnitronAppConfig` を使わずに `config/default.json` を手動編集してインフラストラクチャを追加すること。** スキーマはバリデーションされるため、宣言的に記述するのが適切な方法です。

## インタラクティブ SSH ポリシー {#interactive-ssh-policy}

プログラムからデーモンを構築または起動する際（`DaemonStartOptions`）、`IDaemonConfig.terminal` は `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、および `disconnectTimeoutMs` を受け取ります。これらの設定は `omnitron.config.ts` からは読み込まれません。詳細は [SSH ポリシー一覧とデフォルト値](./terminal.md#session-lifetime-and-limits) を参照してください。


## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` 内の `files` はノードごとの管理者ファイルアクセスを設定するものであり、プロジェクトエコシステムの設定ではありません。省略した場合、デーモンの OS 権限の範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには、`enabled: false` または `roots: []` を設定してください。明示的に `roots` 配列を指定すると、デフォルトの代わりに `{ id, label, path, readOnly? }` エントリが使用されます。設定例と境界条件については、[ファイルワークスペース](./files.md#configure-access-per-node) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定が何を駆動するか
- [デーモン](./daemon.md) — デーモン自身の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` がどう変換されるか
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細解説
- [CLI](./cli.md) — この設定を読み取るコマンド
