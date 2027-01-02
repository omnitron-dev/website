---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem()、defineSystem() のすべてのフィールドについて解説します。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "ac354c24f860d744"
---

# 設定 {#configuration}

1つのリポジトリは、[多数のスタックを持つプロジェクト](./projects.md)1つに相当します。共通のアプリケーション定義にはルートの設定を使用し、追加の設定では新たなプロジェクトを作成することなく名前付きスタックを提供できます。

Omnitron は次の2つのファイルによって駆動されます。

| ファイル | 目的 | インポート |
| ---- | ------- | ------- |
| `omnitron.config.ts`（リポジトリルート） | **エコシステム** — 存在するアプリ、スタック、インフラストラクチャ | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（アプリごと） | **システム** — アプリが実行するプロセス | `defineSystem({ ... })` |

エコシステムはデータまたはファクトリを `default` としてエクスポートし、ブートストラップはそのシステム定義をエクスポートします。エコシステムローダーは、選択されたプロジェクトディレクトリ内で `omnitron.config.ts`、次に `.js`、次に `.mjs` の順でファイルを確認します。`loadEcosystemConfigFile` を使用して明示的なファイルを指定することもできます。デーモンは起動時に各アプリのブートストラップを読み込みます。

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

スーパーバイザー、モニタリング、およびロギングの設定セクションが省略された場合は、それぞれのデフォルト値が使用されます。

### ファクトリおよび最新の設定の読み込み {#factories-and-fresh-configuration-reads}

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

`runtime` がデフォルトのフェーズです。通常のリリースビルダーは `release` を指定するため、この例のトークンを読み込む必要はありません。なお、この例で選択されたアプリケーションは、引き続きブートストラップ、スクリプト、または正確なリリース参照のいずれかを宣言する必要があります。ビルド入力およびインポートされた登録情報は[ソースアドミッション](./releases.md)に関与します。

読み込みのたびに、実際のファイルとそのネイティブインポートグラフ全体が、新しく短命なプロセス内で評価されます。推移的なインポートを変更すると次回のリロード時に反映され、以前の選択による ESM や CommonJS のキャッシュは保持されません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境は通常の意味をそのまま保持します。アプリの相対パスはその後、設定ディレクトリを基準に固定され、明示的な絶対パスの `cwd` はそのまま維持されます。

ファクトリは、プレーンな宣言的オブジェクト、配列、および有限のプリミティブ値を返します。オプションの `undefined` 値は保持されます。戻り値内の関数、アクセサ、クラスインスタンス、循環参照、Symbol、および BigInt 値は、暗黙的に削除または型変換されるのではなく拒否されます。実行可能なライフサイクルフックはエコシステムの戻り値ではなく `defineSystem` に記述してください。ファクトリはサービスを起動したり、コントローラーの `process.env` の変更に依存したりしてはなりません。読み込みが完了するとそのプロセスは終了します。設定はファイルシステムおよびネットワークアクセス権を持つ信頼された実行可能コードのままですが、この分離によって制御されるのは権限ではなく最新性と生存期間です。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒であり、最大 10 分までの正の値を受け付けます。定義の読み込みとエコシステムの読み込みは同じ子プロセスライフサイクルを使用します。呼び出し元は結果とプロセス終了を待機し、タイムアウトに達するとリーダープロセスが強制終了され、親プロセスが切断されると保留中の非同期読み込みは終了します。出力はプライベートであり 1 MiB に制限され、返されるデータは 16 MiB に制限されます。失敗時には、認証情報がマスクされた上限付きの理由と原因が保持されます。インポート時の出力が CLI の JSON 出力を汚染することはありません。

### トップレベルフィールド — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| フィールド          | 型                                                       | 必須 | デフォルト                              |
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

| フィールド           | 目的                                                                   |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | 一意のアプリ ID — すべての CLI コマンドで使用されます                                 |
| `bootstrap`     | ソースまたはコンパイル済みブートストラップへのパス（`cwd` からの相対パスまたは絶対パス）                |
| `script`        | クラシックな `main.ts` へのパス（レガシーな単一プロセスアプリ用）                 |
| `enabled`       | `false` の場合、`startAll` 時にスキップされます                                          |
| `critical`      | `maxRestarts` を超えてクラッシュすると**デーモン**を停止させます                   |
| `dependsOn`     | このアプリを起動する前に、指定したアプリが正常（healthy）と報告されるまで待機します            |
| `env`           | プロセス環境変数に上書きマージされるアプリレベルの環境変数                                    |
| `cwd`           | 相対パスの基準ディレクトリ。設定ファイルのディレクトリに自動設定されます          |
| `restartPolicy` | エコシステムの `supervision` に対するアプリ単位の上書き設定（`afterExhaustion: 'manual' \| 'retry'` を含む） |
| `releaseFrom`   | 検証済みプロデューサーリリースアーティファクトをインポートする `ReleaseArtifactReference`（`{ release, manifestSha256, app }`） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | リリースベースのアプリ向けのコンパイル済みエントリポイント、リクエスト専用検証エントリ、およびインストール済み境界ルート |
| `startupTimeout`| レディハンドシェイクが失敗と見なされるまでの最大時間（ms）。デフォルトはブートストラップ子プロセスが `60_000` ms、クラシックな `script` アプリが `30_000` ms です |
| `watch`         | 開発モードのファイル監視：文字列はディレクトリを指定、完全な設定オブジェクト、または `false`        |
| `staticCheckoutFiles` | チェックアウト限定の `omnitron sdk reattest` の対象となる、クラシックな `watch: false` アプリ上の追跡対象静的ブラウザアセット（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`）の `cwd` 相対の正確なパス |

1つのエコシステムエントリは1つのアプリケーションを記述します。レプリカ数は `defineSystem` の各プロセスエントリの `processes[].instances` で宣言します。クラシックな `script` エントリは1つのプロセスを起動します。アプリケーション全体に対する `instances` の上書き設定はありません。既存の設定に 1 以外の乗数が指定されている場合、要求された数より少ないプロセスを暗黙的に起動するのではなく、ライフサイクル変更の前に拒否されます。ランタイムプールのサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジは書き換えられません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には 1〜16 個の一意に名前付けされたチェックを含めます。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用間隔を制限し、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウトを制限します。HTTP プローブでは、`url`、オプションの成功ステータス `expectedStatus`、およびオプションの `expect`（1〜16 個の厳密な JSON スカラーフィールド）を宣言します。クラシックアプリケーションごとに1つのハートビートプローブで、`cwd` からの相対パスとしての `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。複数のドメインチェックは、そのレポート内にまとめて記述してください。ブートストラップアプリケーションは `hooks.onHealthCheck` を通じて完了した作業を報告します。[レディネスおよびハートビートの例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント単位で一致を比較します。たとえば、`['test']` は `test` ディレクトリを除外しますが、`['test/**']` はグロブではなく、どのセグメントにも一致しません。デフォルトでは `node_modules`、`dist`、`.git`、およびテストディレクトリが除外されます。ブートストラップのソース変更では、ワークスペースライブラリを含め、コンパイラのインポートグラフが使用されます。両方のウォッチャーモードについては、[開発レシピ](./recipes.md)を参照してください。

`watch` は共有オーナー内におけるアプリケーションポリシーです。他のアプリケーションが開発モードを使用している場合でも、インストール済みリリースはウォッチャーとソースコンパイルの両方から除外されます。その `releaseRoot` がインストール済みの実行境界を示し、起動レシートと整合性チェックによってそのファイルが引き続き認証されます。リリース承認をバイパスするためにソースエントリへ `releaseRoot` を追加しないでください。

`watch: false` を設定すると、ソースエントリに対する自動リビルドと自動再起動が抑制されます。ただし、明示的な再起動を実行すると、現在の TypeScript ソースがコンパイルされます。`watch` を無効にすると、ウォッチャーの破棄完了を待機し、キューに入っている自動再起動をキャンセルします。再度有効にすると、無効化されていた間に行われた変更が再編集を必要とせずに調整・反映されます。

再起動処理によってアプリケーションがすでに停止中のタイミングで、そのアプリケーションが明示的に再定義された場合（同一内容の再定義を含む）、先の再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態で維持されるため、状態を確認したうえで明示的に起動してください。アプリケーション定義が変更されていない場合、グローバルな `watch` のみを無効にしても、すでに承認済みの再起動は完了まで実行されます。

インストール済みスタックの停止と再開を行っても、この `watch` ポリシーとは無関係に検証済みリリースが保持されます。これらの保証には更新された実行オーナーが必要であり、コントローラのみを更新しても、古いオーナーにすでにロードされているウォッチャーは変更されません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境をスコープとして定義します。起動および自動リカバリは有効化されたスタックを個別に承認するため、ローカルの Docker の利用可否によってリモートアタッチや外部インフラを使用するスタックがブロックされることはありません。プロビジョニングの失敗は該当スタックにのみ紐づき、1 分から 15 分の指数バックオフで個別にリトライされます。稼働中および縮退状態のスタックはアプリケーション監視（supervision）の下に留まり、リカバリによって全体が一括で再起動されることはありません。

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
| --- | --- |
| `type` | `local` — 単一ホスト、`remote` — 単一リモートホスト、`cluster` — マルチノード |
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニングとマイグレーションを所有します。`controller` は生成された非所有のノード割り当てです。`external` は明示的に設定された既存サービスを使用します |
| `managedOrigin` | `controller` 割り当てに必須のソースプロジェクト／スタックのバインディングです。プロジェクトのベース名から推論されることはありません |
| `watch` | 管理対象のソースアプリではデフォルトで `true` です。必要に応じて明示的に無効化してください |
| `nodes` | `remote` / `cluster` 向け：`IStackNode` 参加ノードのリスト |
| `infrastructure` | エコシステムの `infrastructure` に対するスタックごとのオーバーライド |
| `settings` | コンテナプレフィックス、ポートオフセット、環境変数、ログレベル |
| `apps` | `'all'` または明示的なリスト — このスタックで実行するエコシステムアプリを指定します |
| `portRange` | この範囲内でスタックサービスのポートを自動割り当てします |
| `serviceOverrides` | 宣言されたインフラのサービスごとのオーバーライド（外部ホストの指定など） |
| `capacity` | オプトインの `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、および任意の `monthlyCostPerHost`）。`omnitron topology capacity` およびローリングデプロイの一時停止承認で使用されます |
| `release` | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 受信側ローカルの検証済みリリースインストールポインタ（ハンドオフ RPC 経由で渡されることはありません） |

非所有モードはローカルのアプリケーション割り当てにのみ適用されます。これらのモードでは、明示的なアプリケーション接続設定が保持され、スタックレベルのインフラ宣言や `serviceOverrides` は拒否され、他のスタックに属している可能性のあるエコシステムのインフラデフォルトは無視されます。要件ディスカバリーによって、ノードに代替サービスの作成やマイグレーションの実行が認可されることはありません。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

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

各リモートノードは独自の omnitron デーモンを実行します（通常は**スレーブ**として動作します）。マスターデーモンは `OmnitronSync` サービスを介して状態レプリケーションを調整します。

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
| --- | --- |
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
| --- | --- |
| `healthCheck.interval` | プローブの実行間隔（デフォルト 15 秒） |
| `healthCheck.timeout` | プローブごとのタイムアウト（デフォルト 5 秒） |
| `metrics.interval` | サンプル収集間隔（デフォルト 5 秒） |
| `metrics.historyMaxAge` | 永続履歴の保持期間（デフォルトは `7d`）。期間は Titan によって検証されます。仮想 `storageRoots` を持つ管理対象マスターでは、`ControllerMetricsStorage` がホストのリザーブ領域を保護し、アーカイブ間隔を適応調整します（[オブザーバビリティ](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention` | レガシーの数値設定。永続ストアは制御しません |
| `alertSink` | デーモンアラート用の任意の Netron 配信ターゲット `{ app, service, method, host? }` |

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

`maxSize` と `maxFiles` はディスク上のローテーションされた**ファイル**を制限します。`databaseRetentionDays` は**テーブル**を制限します。これは異なる障害モードを持つ別のストアであり、この設定が存在する以前はテーブルに一切の上限がなく、開発ホストの `logs` が 13 GB に達することもありました。2 週間という期間は、週末に発生したインシデントを調査するのに十分な長さでありながら、テーブルがディスク上で最大の領域を占め続けるのを防ぐのに十分な短さです。

リテンションは行を削除しますが、ファイルサイズ自体は縮小しません。Postgres は解放されたページをテーブル内部に保持して再利用するため、一度大きくなったテーブルはディスク上でも大きいまま残ります。`doctor` はこれを `db.bloated` として個別に報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう案内します。ライブ行数に対して `logs` テーブルがはるかに大きい場合、それはリテンションが機能しており、単に領域が OS に返却されていないことを意味します。

受け取った設定にこのキーが存在しない場合、デーモンはリテンションを**オフ**にします。コレクタ内部で誤ったデフォルトを選択すると、誰も削除を求めていない履歴を削除してしまう恐れがあるためです。通常の方法でロードされた設定には上記のデフォルトが含まれますが、手動で組み立てた設定には含まれません。

アプリごとのオーバーライドは `IAppDefinition.observability.logging` に定義します（下記の `defineSystem` を参照してください）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定されている場合、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナをプロビジョニングします。リバースプロキシ、メンテナンスモード（Redis によって駆動）、レート制限、および将来の PoW キャプチャを提供します。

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
| `processes` | `IProcessEntry[]` — 1つ以上を含める必要があります | ✓ |
| `requires` | `IAppRequirements` *(非推奨。`config/default.json` の `omnitronConfig.infrastructure` を使用してください)* | |
| `auth` | アプリレベルの認証マネージャー / JWT 設定 | |
| `config` | `{ sources?, envPrefix? }` | |
| `shutdown` | `{ timeout?, priority?, drainConnections? }` | |
| `hooks` | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck` | |
| `omnitronConfig` | `OmnitronAppConfig` — 宣言的インフラストラクチャ（データベース、Redis、S3、カスタムサービス） | |
| `env` | `Record<string, string>` | |
| `cwd` | `string` | |
| `observability` | `{ metrics?, tracing?, logging? }` | |

### `IProcessEntry` — `defineSystem` の中核 {#iprocessentry--the-heart-of-definesystem}

各エントリは正確に1つのフォーク（`instances > 1` の場合は N 個のフォークからなるプール）になります。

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

- `expose: true` — Omnitron がこのプロセスから `@Service` メタデータを自動検出し、アプリケーションのプライベートな Netron コンテキストにプロキシを登録します。プールでは負荷分散されたディスパッチが使用され、シングルトンでは現在の各子プロセスに追従します。
- `access: [...]` — このプロセスが必要とする Netron サービス名のリストです。ブートストラップは `createToken('topology:{ServiceName}')` の下で DI にプロキシを注入します。

サービス名は1つのアプリケーション起動内で解決されます。別のプロジェクトやスタック内の同一名は独立していますが、1つのアプリケーション内でプロバイダーが重複すると起動に失敗します。[アプリケーションサービスの分離](./topology.md#application-service-isolation)を参照してください。

`access` は注入される兄弟プロキシを宣言します。1つのアプリケーション内のプロセスはそのプライベートなサービス名前空間を共有します。これにより、それらの兄弟プロセス間に OS レベルの分離やメソッド単位の認可が作成されるわけではありません。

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

`transports.http.port` または `.websocket.port` を設定すると、この特定のプロセスからこれらのプロトコルで Netron が公開されます。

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

`auto` 戦略では `titan-pm` オートスケーラーが使用され、オーケストレーターがターゲットに基づいてワーカーを追加・削除します（省略時のデフォルトは `maxInstances: instances * 4`、`targetCPU: 70`、`targetMemory: 80`、`queueThreshold: 10`、`cooldownPeriod: 30_000` です）。`fixed` は負荷にかかわらず宣言された `instances` 数を維持します。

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
| `database` | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリはスタックの共有 PostgreSQL コンテナ内に独自のデータベースを取得します） |
| `redis` | `boolean \| { prefix?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリは割り当てられた DB インデックスを使用してスタックの Redis コンテナを共有します） |
| `s3` | `boolean \| { bucket?, quota? }` |
| `services` | `{ discovery?, notifications?, pricing? }` |
| `infrastructure` | `Record<string, IServiceRequirement>` — カスタムコンテナ |

`services` は、デーモンがプロビジョニングするインフラストラクチャではなく、デーモンが配線してくれる共有機能を有効にします。

| フラグ | 配線される内容 |
| ---- | ------------- |
| `discovery` | アプリをサービスディスカバリに登録します |
| `notifications` | アプリを通知用の Redis データベースに接続します |
| `pricing` | `pricingRedis`（ホスト、ポート、パスワード、および **pricing アプリ自身の Redis データベースインデックス**）を注入し、このアプリが RPC 経由で問い合わせる代わりにソースから直接価格データを読み取れるようにします |

`pricing` はその存在を知っておく価値がある設定です。設計上アプリ横断的であり、データベースインデックスはユーザーが記述するのではなくデーモンによって割り当てられます。他のアプリ自身の Redis への接続をアプリに提供する手段は他にはありません。

Omnitron はこれらを読み取り、不足しているインフラストラクチャをプロビジョニングし、解決された環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）を起動時にアプリへ注入します。アプリがインフラストラクチャのアドレスをハードコードすることはありません。

→ 完全なリファレンス: [インフラストラクチャ](./infrastructure.md)。

### ライフサイクルフック {#lifecycle-hooks}

アプリレベルとプロセスレベルの `hooks` は同じ構造を持ちます。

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

プロセスレベルのフックはアプリレベルのフックを上書きします。クラスモジュールエントリ（名前付きエクスポートを含む）の場合、`afterCreate(app, RootModule)` は `Application.create` に渡された正確なロード済み `ModuleConstructor` を受け取るため、ワーカーローカルのバインディングと [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) が二重バンドルによる不一致なしにクラスアイデンティティを共有できます（ファクトリまたは名前空間フォールバックの場合は渡されません。既存の単一引数の `afterCreate(app)` フックとの互換性は維持されます）。スキーマの健全性チェックには `beforeStart` を使用し、検証済みのワーカーおよびプローブのレディネスに基づいてアクティベーションを制御するには（`afterStart` の代わりに）単一インスタンスプロセスで `activation: 'after-ready'` とともに `prepare` を使用し（いずれかのプロセスが `activation` を宣言している場合、デフォルトの `shutdown.timeout` は `15_000` ms / `PREPARED_SHUTDOWN_MS` になります）、キャッシュのプライミングには `afterStart` を、ヘルスプローブへカスタムチェックを公開するには `onHealthCheck` を使用してください。実用的な `message` 値を持つ名前付き `checks` を返してください。`details` などの任意のフィールドはプロセスヘルスコントラクトの一部ではありません。デーモンは CLI と Console の両方のためにチェック名とメッセージを保持します。[ドメインレディネス](./diagnostics.md#domain-readiness)を参照してください。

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

カスタムルートは、同じ HTTP トランスポート上で Netron が公開するサービスと並んで動作します。

## デーモン設定 — `IDaemonConfig`（プロジェクト設定ではありません） {#daemon-config--idaemonconfig-not-project-config}

デーモン自体の設定（パス、ポート、ロール、クラスタ、シークレット、ヘルスモニター）は `omnitron.config.ts` には**含まれません**。デフォルト値は組み込まれています（[デーモン / 設定デフォルト](./daemon.md#daemon-configuration)を参照してください）。サポートされるインスタンスポリシーは `~/.omnitron/config.json`（または選択された `OMNITRON_HOME`）に永続化します。CLI フラグと環境変数は、それらが明示的に公開している設定のみを上書きします。これらは起動時設定であり、ライブ変更ではありません。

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

さらに3つのインスタンスレベル設定が、`IDaemonConfig` 自体ではなく `SavedDaemonConfig`（`~/.omnitron/config.json`）に保存されます。Console サーバーを自動起動するかどうかを指定する `webapp?: boolean`、S3 互換アーティファクトストアを指定する `releaseStore?: ReleaseStoreConfig`（`{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`）、および `omnitron storage roots` によって保存されるインスタンスローカルのファイルシステム ID である `storageRoots?: StorageRootPolicy`（初期シードは `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` で設定可能であり、RPC から参照可能なデーモン設定にはマージされず、仮想モードで構成された場合はマネージドマスター上で [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) も有効化します）です。

### データベースバックアップポリシー {#database-backup-policy}

他の設定やプライベートなファイルパーミッションを保持したまま、このフィールドをデーモンの既存の `config.json` にマージしてください。

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

値はミリ秒単位の正の整数で、最大 `86400000`（24時間）です。省略した場合は 30 分が選択されます。同じ時間枠（バジェット）が、ストリーム、圧縮、および永続的なファイル公開を含む、各ローカルまたは Docker の PostgreSQL ダンプおよびリストアに適用されます。無効な値の場合、バックアップ RPC およびスケジュールが利用可能になる前の起動時に拒否されます。S3 オブジェクト転送および Tor アーカイブではこの設定は使用されません。

変更したポリシーは、計画された再起動またはレビュー済みの[バックエンド置換](./backend-handoff.md)を通じて読み込んでください。有効な `databaseTimeoutMs` と前回のスケジュール実行パスは `omnitron backup schedules --json` で確認できます。デッドラインには、増加し続けるアーカイブの書き込みに費やされた時間が含まれます。期限切れ時には、診断情報にフェーズと処理済みアーカイブバイト数が報告されます。gzip ダンプの場合、このカウントは圧縮後のバイト数です。PostgreSQL は非圧縮の転送進捗を別途報告します。タイムアウトの上限を増やす際は、ストレージにアーカイブ全体を収容できる空き容量があることを確認してください。リストアが期限切れになる前に適用された SQL はデータベース内に残る可能性があります。[バックアップとリストア](./cli.md#backups)を参照してください。

#### スケジュールされたダンプからローカルデータベースを除外する {#scheduled-database-exclusions}

0.4.13 のソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されています。厳密な `project/stack/database` ターゲットのリストを設定してください。`project/stack` を指定するエントリは、このホスト上のそのスタック内のすべての PostgreSQL データベースを対象とします。たとえば、既存の毎時スケジュールで他のデータベースを引き続き保護しながら、再生成可能なキャッシュやスクラッチ環境を除外することができます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略または空のリストを指定すると、対象となるすべてのデータベースが含まれます。デーモンは起動時に、スケジュールされた `all`、`full`、および単一データベースのパスにこのポリシーを適用します。コントロールプレーン、デーモン状態、およびその他のリソースバックアップは通常のスコープを維持します。レビュー済みの再起動またはバックエンド置換の後に `omnitron backup schedules --json` を実行すると、読み込まれた除外設定、対象となる到達可能なデータベース、および各パスで記録された除外情報が表示されます。手動のバックアップおよびリストアでは引き続き記録されたデータベースのオリジンが使用されます。スケジュールローテーションでは、除外されたデータベースに属するアーカイブが保持されます。また、記録されたオリジンが除外設定に一致する可能性がある古いアーカイブも保持されます。その他のデータベースは通常のローテーションを維持します。

## ランタイム DTO（RPC によって返される値） {#runtime-dtos-returned-by-rpc}

これらの構造は、`omnitron status` の JSON 出力および Web アプリデータに出現します。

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

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts` で定義されています — 正確なフィールド構造についてはそちらを参照してください（`AggregatedHealthDto.apps[name]` にはオプションの `observedAt` も含まれます）。CLI と Web アプリは、型付きの `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` は、モジュールの読み込み時に `validateProcessTopology`（`@omnitron-dev/omnitron` および `@omnitron-dev/omnitron/config` からもエクスポートされています）を使用して同期的にバリデーションを行います。

| チェック内容                                  | 送出されるエラー                                |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が未指定、または文字列ではない         | `DefineSystemError`                             |
| `processes` が空である                        | `DefineSystemError('At least one process must be defined')` |
| プレーンではない、または列挙不可なプロセス記述子 | `DefineSystemError` (`validateProcessTopology`) |
| `name` がないプロセス                         | `DefineSystemError('Every process must have a name')` |
| `module` がないプロセス                       | `DefineSystemError('Process X must have a module path')` |
| プロセス名の重複                              | `DefineSystemError('Duplicate process name X')` |
| HTTP ポートが 1〜65535 の整数ではない         | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket ポートが 1〜65535 の整数ではない    | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` での固定 HTTP/WS ポートの指定、またはバインドアドレスの重複（`0.0.0.0`、`[::]`、正規化された IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 不正なオートスケーリング範囲（`2 <= instances <= maxInstances` を満たす必要があります） | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` での `activation: 'after-ready'` の指定、`hooks.prepare` の欠落、または `afterStart` との併用 | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS ポートを持たないプロセスへの `rateLimit` の指定、またはシリアライズ不可能なポリシー | `DefineSystemError` (`validateRateLimits`) |

無効な設定は `import('bootstrap.js')` の時点で失敗し、デーモンがエラーを出力してアプリを `errored` 状態にします。

## ローダーの動作 {#loader-behaviour}

`loader.ts` の `loadEcosystemConfig(cwd)` は、**`cwd` の直下にある** `omnitron.config.ts`、`omnitron.config.js`、および `omnitron.config.mjs` を確認します。親ディレクトリを遡って探索することはありません。`omnitron up` を実行すると、解決処理は次の順序で確認を行います。

1. 明示的な `--config <path>`。
2. プロジェクトレジストリ内の明示的な `--project <name>`。
3. `cwd` に一致する登録済みプロジェクト（`cwd` 直下の `omnitron.config.ts`）。
4. 最初に登録されたプロジェクト、その後に `loadEcosystemConfig(cwd)`。

プロジェクトディレクトリの `omnitron.stacks.json` に保存されたユーザー定義スタックは、`omnitron.config.ts` の宣言の下にマージされます（名前が衝突した場合は `config.stacks` が優先されます）。`@omnitron-dev/omnitron/config` は、`createOmnitronConfigSchema(z)`（`config/default.json` 内の `omnitron` ブロック用の Zod バリデーター）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION`、および `DAEMON_SERVICE_ID` もエクスポートしています。

`IEcosystemAppEntry` の `cwd` には、そのアプリを宣言した設定ファイルのディレクトリが自動的に設定されます。アプリエントリ内の相対パスは、デーモンの作業ディレクトリではなくプロジェクトルートを基準に解決されます。手動で上書きする必要はほとんどありません。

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

- **`omnitron.config.ts` にシークレットを記述すること。** このファイルはコミットされます。`omnitron secret set` を使用し、アプリ内では `process.env` 経由で読み取ってください。
- **同じアプリで `bootstrap` と `script` を混在させること。** いずれか一方を選択してください。新規コードには `bootstrap`、レガシーなクラシックアプリにのみ `script` を使用します。
- **スタック間でポート番号をハードコードすること。** 1 台のホスト上で dev と staging が共存できるように `portOffsets` を使用してください。
- **`topology.expose` なしで `instances > 1` を指定すること。** `expose` がない場合、プールワーカーは兄弟プロセスから不可視になります。`expose` を追加するか、プール構成を取りやめてください。
- **いたるところに `critical: true` を設定すること。** これを行うと、どのアプリがクラッシュしてもデーモン全体が停止してしまいます。`critical` は、その不在がデプロイ全体を真に無効にする 1 つのアプリにのみ限定してください。
- **`OmnitronAppConfig` を使わずに `config/default.json` を手動編集してインフラストラクチャを追加すること。** スキーマはバリデーションされるため、宣言的な記述が正しいアプローチです。

## インタラクティブ SSH ポリシー {#interactive-ssh-policy}

`IDaemonConfig.terminal` は、プログラムからデーモンを構築または起動する際（`DaemonStartOptions`）に、`enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、および `disconnectTimeoutMs` を受け付けます。これらは `omnitron.config.ts` からは読み込まれません。詳細については、[SSH ポリシーの表とデフォルト値](./terminal.md#session-lifetime-and-limits)を参照してください。


## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` の `files` は、ノードごとの管理者ファイルアクセスを設定するものであり、プロジェクトのエコシステム設定ではありません。省略すると、デーモンの OS 権限の範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには、`enabled: false` または `roots: []` を設定してください。明示的な `roots` 配列を指定すると、デフォルト設定が `{ id, label, path, readOnly?, protectedPaths? }` エントリに置き換えられます（ルートごとに最大 128 個のルート相対の保護パスを指定可能）。設定例や境界については、[ファイルワークスペース](./files.md#configure-access-per-node)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定が駆動する仕組み
- [デーモン](./daemon.md) — デーモン自身の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` が変換される先
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細解説
- [CLI](./cli.md) — この設定を読み取るコマンド
