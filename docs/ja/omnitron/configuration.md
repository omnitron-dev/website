---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem()、defineSystem() の全フィールド。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# 設定 {#configuration}

1 つのリポジトリは、[多数のスタックを持つ 1 つのプロジェクト](./projects.md)に対応します。共有のアプリケーション定義にはルート設定を使用し、追加の設定によって別のプロジェクトを作成せずに名前付きスタックを追加できます。

Omnitron は次の 2 つのファイルによって駆動されます。

| ファイル | 目的 | インポート |
| ---- | ------- | ------- |
| `omnitron.config.ts`（リポジトリルート） | **Ecosystem** — 存在するアプリケーション、スタック、インフラストラクチャ | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（アプリケーションごと） | **System** — アプリケーションが実行するプロセス | `defineSystem({ ... })` |

エコシステムはデータまたはファクトリを `default` としてエクスポートし、ブートストラップはそのシステム定義をエクスポートします。エコシステムローダーは、選択されたプロジェクトディレクトリ内で `omnitron.config.ts`、次に `.js`、次に `.mjs` の順に検索します。`loadEcosystemConfigFile` を使用して明示的にファイルを選択することもできます。デーモンは起動時に各アプリケーションのブートストラップを読み込みます。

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

スーパーバイザー、監視、およびロギングは、それぞれの設定セクションが省略された場合にデフォルト値を使用します。

### ファクトリと設定の新規読み込み {#factories-and-fresh-configuration-reads}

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

`runtime` がデフォルトのフェーズです。通常のリリースビルダーは `release` を渡すため、例のトークンを読み取る必要はありません。例の選択されたアプリケーションは、引き続きブートストラップ、スクリプト、または正確なリリース参照を宣言する必要があります。ビルド入力とインポートされた登録情報は[ソースアドミッション](./releases.md)に関与します。

読み込みのたびに、実際のファイルとその完全なネイティブインポートグラフが新しい短命のプロセスで評価されます。推移的なインポートを変更すると次回のリロード時に反映され、以前の選択による ESM や CommonJS のキャッシュは保持されません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境は通常の意味を保持します。相対的なアプリケーションパスはその後設定ディレクトリを基準に解決され、明示的な絶対パスの `cwd` はそのまま維持されます。

ファクトリは、プレーンな宣言的オブジェクト、配列、および有限のプリミティブ値を返します。オプショナルな `undefined` 値は保持されます。戻り値内の関数、アクセサ、クラスインスタンス、循環参照、シンボル、および bigint 値は、暗黙的に削除または型変換されるのではなく拒否されます。実行可能なライフサイクルフックはエコシステムの戻り値ではなく、`defineSystem` に記述してください。ファクトリはサービスを起動したり、コントローラーの `process.env` の変更に依存したりしてはなりません。ファクトリのプロセスは読み込み後に終了します。設定はファイルシステムおよびネットワークアクセス権を持つ信頼された実行可能コードのままですが、この分離は権限ではなく鮮度とライフタイムを制御します。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒で、最大 10 分までの正の値を受け付けます。定義の読み込みとエコシステムの読み込みは同じ子プロセスライフサイクルを使用します。呼び出し元は結果とプロセス終了を待機し、デッドラインに達するとリーダーが終了され、親プロセスの切断によって保留中の非同期読み込みが終了します。出力はプライベートであり 1 MiB に制限され、返されるデータは 16 MiB に制限されます。失敗時にはサイズ制限され認証情報がマスクされた理由と原因が保持されます。インポート時の出力が CLI の JSON を汚染することはありません。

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
  readiness?:     AppReadinessConfig;
}
```

| フィールド | 目的 |
| --------------- | ------------------------------------------------------------------------- |
| `name` | 一意のアプリケーション ID — すべての CLI コマンドで使用されます |
| `bootstrap` | ソースまたはコンパイル済みのブートストラップパス（`cwd` からの相対パスまたは絶対パス） |
| `script` | 従来の `main.ts` へのパス（レガシーな単一プロセスアプリケーション向け） |
| `enabled` | `false` の場合、`startAll` 実行時にスキップされます |
| `critical` | `maxRestarts` を超えてクラッシュすると**デーモン**を停止させます |
| `dependsOn` | このアプリケーションを起動する前に、指定したアプリケーションがヘルシーと報告されるまで待機します |
| `env` | プロセス環境変数に上書きマージされるアプリケーションレベルの環境変数 |
| `cwd` | 相対パスの基準ディレクトリ。設定ファイルのディレクトリに自動設定されます |
| `restartPolicy` | エコシステム `supervision` のアプリケーション単位のオーバーライド（`afterExhaustion: 'manual' \| 'retry'` を含む） |
| `releaseFrom` | 検証済みのプロデューサーリリースアーティファクトをインポートする `ReleaseArtifactReference`（`{ release, manifestSha256, app }`） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | リリースベースアプリケーション向けのコンパイル済みエントリポイント、リクエスト専用検証エントリ、およびインストール済み境界ルート |
| `startupTimeout` | 準備完了ハンドシェイクが失敗と見なされるまでの最大時間（ms）。デフォルトはブートストラップ子プロセスが `60_000` ms、従来の `script` アプリケーションが `30_000` ms |
| `watch` | 開発モードのファイル監視。文字列＝ディレクトリ、詳細設定オブジェクト、または `false` |

エコシステムエントリは 1 つのアプリケーションを記述します。レプリカ数は、個々の `defineSystem` プロセスエントリで `processes[].instances` を使用して宣言します。従来の `script` エントリは 1 つのプロセスを起動します。アプリケーション全体の `instances` オーバーライドはありません。既存の設定で 1 以外の乗数が指定されている場合、要求より少ないプロセスを暗黙的に起動するのではなく、ライフサイクル変更前に拒否されます。ランタイムプールのサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジは書き換えられません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には一意な名前を持つ 1〜16 個のチェックが含まれます。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用間隔を制限し、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウトを制限します。HTTP プローブでは、`url`、成功とみなす任意の `expectedStatus`、および 1〜16 個の完全一致 JSON スカラーフィールドを含む任意の `expect` を宣言します。従来のアプリケーションごとに 1 つのハートビートプローブで、`cwd` からの相対パスとしての `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。複数のドメインチェックは、そのレポート内にまとめてください。ブートストラップアプリケーションは `hooks.onHealthCheck` を通じて完了した処理を報告します。[レディネスとハートビートの例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント単位で完全比較を行います。`['test']` はテストディレクトリを除外しますが、`['test/**']` は glob ではなくどのセグメントにも一致しません。デフォルトでは `node_modules`、`dist`、`.git`、およびテストディレクトリが含まれます。ブートストラップソースの変更検知には、ワークスペースライブラリを含むコンパイラのインポートグラフが使用されます。両方のウォッチャーモードについては[開発レシピ](./recipes.md)を参照してください。

監視（watch）は共有オーナー内のアプリケーションポリシーです。他のアプリケーションが開発モードを使用していても、インストール済みリリースはウォッチャーおよびソースコンパイルの両方から除外されます。その `releaseRoot` はインストール済みの実行境界を示し、起動レシートと整合性チェックによって引き続きファイルが認証されます。リリースアドミッションをバイパスする目的でソースエントリに `releaseRoot` を追加しないでください。

`watch: false` はソースエントリの自動再ビルドと自動再起動を抑制しますが、明示的な再起動では引き続き現在の TypeScript ソースがコンパイルされます。監視を無効にするとウォッチャーの破棄を待機し、キューに入っている自動再起動をキャンセルします。監視を有効にすると、再度の編集を必要とせずに無効化中に行われた変更が反映されます。

再起動によってアプリケーションがすでに停止中のときに明示的に再定義された場合、同一内容の再定義を含め、それ以前の再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態で維持されるため、状態を確認して明示的に起動してください。グローバルな監視のみを無効にした場合、アプリケーションの定義が変更されていなければ、すでに受け付けられた再起動は完了まで実行されます。

インストール済みスタックの停止および再開では、この監視ポリシーとは独立して検証済みリリースが保持されます。これらの保証には更新された実行オーナーが必要であり、コントローラーのみを更新しても古いオーナーにすでに読み込まれているウォッチャーを変更することはできません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境のスコープを定義します。起動および自動復旧は有効なスタックを個別に受け付けます。ローカルの Docker が利用可能かどうかは、リモートアタッチや外部インフラストラクチャを使用するスタックの制限にはなりません。プロビジョニングの失敗は該当するスタックに紐づけられたままとなり、1 分から 15 分の独自の指数バックオフでリトライされます。実行中および縮退状態のスタックはアプリケーションのスーパービジョン下に留まり、復旧処理によってスタック全体が再起動されることはありません。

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
  release?:           StackReleaseRequirements;
}
```

| フィールド | 効果 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` — 単一ホスト、`remote` — 単一リモートホスト、`cluster` — マルチノード |
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニングやマイグレーションを所有、`controller` は生成された非所有ノード割り当て、`external` は明示的に設定された既存サービスを使用 |
| `managedOrigin` | `controller` 割り当てに必須のソースプロジェクト／スタックバインディング。プロジェクトのベース名から推測されることはありません |
| `watch` | マネージドソースアプリケーションのデフォルトは `true`。必要に応じて明示的に無効化してください |
| `nodes` | `remote`／`cluster` 用：参加する `IStackNode` のリスト |
| `infrastructure` | エコシステム `infrastructure` のスタック単位オーバーライド |
| `settings` | コンテナプレフィックス、ポートオフセット、環境変数、ログレベル |
| `apps` | `'all'` または明示的なリスト — このスタックで実行するエコシステムアプリケーション |
| `portRange` | この範囲内でスタックサービスのポートを自動割り当て |
| `serviceOverrides` | 宣言されたインフラストラクチャのサービス単位オーバーライド（外部ホストへの向き先変更など） |
| `release` | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 受信側ローカルの検証済みリリースインストールポインタ（ハンドオフ RPC 経由では提供されません） |

非所有モードはローカルのアプリケーション割り当てにのみ適用されます。これらは明示的なアプリケーション接続設定を保持し、スタックレベルのインフラストラクチャ宣言および `serviceOverrides` を拒否し、他のスタックに属する可能性のあるエコシステムのインフラストラクチャデフォルトを無視します。要件検出によって、ノードに代替サービスを作成したりマイグレーションを実行したりする権限が付与されることはありません。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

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

各リモートノードは独自の omnitron デーモン（通常は **slave** として）を実行します。master デーモンは `OmnitronSync` サービスを介して状態のレプリケーションを調整します。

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

ポートオフセットを使用すると、同じホスト上で `dev` スタックと `staging` スタックを並べて実行できます：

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
| ---- | ---- |
| `one_for_one` | クラッシュしたアプリのみを再起動し、他のアプリはそのまま継続します |
| `one_for_all` | 1 つのアプリがクラッシュしたときにすべてのアプリを再起動します（アトミックなスタック再起動） |
| `rest_for_one` | クラッシュしたアプリと、それより後に起動されたすべてのアプリを再起動します（カスケード修復） |

デフォルト値：`one_for_one` / 再起動回数 `5` 回 / `60 000` ms ウィンドウ /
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
| ---------- | ---- |
| `healthCheck.interval` | プローブの実行間隔（デフォルト 15 s） |
| `healthCheck.timeout` | プローブごとのタイムアウト期限（デフォルト 5 s） |
| `metrics.interval` | サンプリング間隔（デフォルト 5 s） |
| `metrics.historyMaxAge` | 永続履歴の保持期間（デフォルトは `7d`）。Titan が期間の形式を検証します |
| `metrics.retention` | レガシーな数値設定。永続ストアは制御しません |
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

`maxSize` と `maxFiles` はディスク上のローテーションされた**ファイル**の上限を定めます。
`databaseRetentionDays` は**テーブル**の上限を定めます。これは異なる障害モードを持つ別のストアであり、この設定が存在する前はテーブルに上限がまったくありませんでした。実際に開発ホストでは `logs` が 13 GB に達しました。2 週間という期間は、週末に発生したインシデントを調査するには十分な長さであり、かつテーブルがディスク上で最大の占有物になり続けないようにするには十分な短さです。

リテンションは行を削除しますが、ファイルサイズは縮小しません。Postgres は解放されたページをテーブル内に保持して再利用するため、一度大きくなったテーブルはディスク上でも大きいまま残ります。`doctor` はこれを `db.bloated` として個別に報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう案内します。ライブ行数に対して `logs` テーブルがはるかに大きい場合、リテンションは機能しており、単に領域が OS に返却されていないだけであることを意味します。

デーモンは、受け取った設定にこのキーが存在しない場合、リテンションを**オフ**にします。コレクター内部で誤ったデフォルト値を選択してしまうと、誰も削除を求めていない履歴を削除してしまうためです。通常の方法で読み込まれた設定には上記のデフォルト値が含まれますが、手動で組み立てられた設定には含まれません。

アプリごとのオーバーライドは `IAppDefinition.observability.logging` に配置します（下記の `defineSystem` を参照してください）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定されている場合、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナ（リバースプロキシ、Redis 駆動のメンテナンスモード、レート制限、将来の PoW キャプチャ）をプロビジョニングします。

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
| ---------- | -- | :--: |
| `name` | `string` | ✓ |
| `version` | `string` | ✓ |
| `processes` | `IProcessEntry[]` — 1 件以上を含める必要があります | ✓ |
| `requires` | `IAppRequirements` *（非推奨。`config/default.json` の `omnitronConfig.infrastructure` を使用してください）* | |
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
  hooks?:          /* same shape as IAppDefinition.hooks */;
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

サービス名は 1 つのアプリケーション起動内で解決されます。別のプロジェクトやスタックにある同じ名前は独立しており、1 つのアプリケーション内でプロバイダーが重複すると起動に失敗します。[アプリケーションサービスの分離](./topology.md#application-service-isolation)を参照してください。

`access` は注入される兄弟プロセスのプロキシを宣言します。1 つのアプリケーション内のプロセスはそのプライベートサービス名前空間を共有します。これにより、兄弟プロセス間で OS レベルの分離やメソッド単位の認可が作成されるわけではありません。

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

この特定のプロセスからそれらのプロトコルで Netron を公開するには、`transports.http.port` または `.websocket.port` を設定します。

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

`auto` 戦略では `titan-pm` のオートスケーラーを使用し、オーケストレーターがターゲット値に基づいてワーカーを追加・削除します。`fixed` は負荷に関係なく宣言された `instances` 数を維持します。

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

（`bootstrap.ts` ではなく）`config/default.json` の `omnitron` キー配下に記述します：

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
| ---------- | -- |
| `database` | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリはスタックの共有 PostgreSQL コンテナ内に独自のデータベースを取得します） |
| `redis` | `boolean \| { prefix?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリは割り当てられた DB インデックスを使用してスタックの Redis コンテナを共有します） |
| `s3` | `boolean \| { bucket?, quota? }` |
| `services` | `{ discovery?, notifications?, pricing? }` |
| `infrastructure` | `Record<string, IServiceRequirement>` — カスタムコンテナ |

`services` は、インフラストラクチャをプロビジョニングするのではなく、デーモンが自動的に接続を構成する共有機能を有効にします：

| フラグ | 構成される接続 |
| ------ | -------------- |
| `discovery` | アプリをサービスディスカバリーに登録します |
| `notifications` | アプリを通知用 Redis データベースに接続します |
| `pricing` | `pricingRedis`（ホスト、ポート、パスワード、および **pricing アプリ自身の Redis データベースインデックス**）を注入し、このアプリが RPC 経由で問い合わせる代わりにソースから直接価格データを読み取れるようにします |

`pricing` はその存在を知っておく価値がある設定です。設計上アプリ横断的であり、データベースインデックスはユーザーが記述するのではなくデーモンによって割り当てられます。他の機能では、あるアプリから別のアプリの Redis への接続は提供されません。

Omnitron はこれらを読み取り、不足しているインフラストラクチャをプロビジョニングし、解決済みの環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）を起動時にアプリへ注入します。アプリがインフラストラクチャのアドレスをハードコードすることはありません。

→ 完全なリファレンス：[インフラストラクチャ](./infrastructure.md)。

### ライフサイクルフック {#lifecycle-hooks}

アプリレベルおよびプロセスレベルの `hooks` は同じ構造を持ちます：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

プロセスレベルのフックはアプリレベルのフックをオーバーライドします。スキーマの健全性チェックには `beforeStart`、キャッシュのプライミングには `afterStart`、ヘルスプローブにカスタムチェックを公開するには `onHealthCheck` を使用してください。名前付きの `checks` を実用的な `message` 値とともに返してください。`details` などの任意のフィールドはプロセスヘルスコントラクトの一部ではありません。デーモンは CLI と Console の両方のためにチェック名とメッセージを保持します。[ドメインのレディネス](./diagnostics.md#domain-readiness)を参照してください。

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

デーモン自体の設定（パス、ポート、ロール、クラスター、シークレット、ヘルスモニターなど）は `omnitron.config.ts` に**含まれません**。デフォルト値は組み込まれています（[デーモン / 設定のデフォルト値](./daemon.md#daemon-configuration) を参照してください）。サポートされるインスタンスポリシーは `~/.omnitron/config.json`（または選択された `OMNITRON_HOME`）に永続化されます。CLI フラグと環境変数は、明示的に公開されている設定のみを上書きします。これらは起動時設定であり、実行中のライブ変更ではありません。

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

`IDaemonConfig` 自体ではなく `SavedDaemonConfig`（`~/.omnitron/config.json`）に保存される追加のインスタンスレベル設定が 2 つあります。`webapp?: boolean`（Console サーバーを自動的に起動するかどうか）と、`releaseStore?: ReleaseStoreConfig`（S3 互換のアーティファクトストア `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`）です。

### データベースのバックアップポリシー {#database-backup-policy}

このフィールドを、他の設定やプライベートなファイル権限を保持したまま、デーモン既存の `config.json` にマージします。

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

値はミリ秒単位の正の整数で、最大値は `86400000`（24 時間）です。省略した場合は 30 分が選択されます。この同じタイムアウト予算が、ストリーム、圧縮、永続的なファイル公開を含む、ローカルまたは Docker の各 PostgreSQL ダンプおよびリストアに適用されます。無効な値の場合、バックアップ RPC およびスケジュールが利用可能になる前に起動が拒否されます。S3 オブジェクト転送と Tor アーカイブはこの設定を使用しません。

変更されたポリシーは、計画的な再起動またはレビュー済みの[バックエンドの置き換え](./backend-handoff.md)によって読み込みます。有効な `databaseTimeoutMs` と最新のスケジュール実行パスは `omnitron backup schedules --json` で確認できます。デッドラインには、増加していくアーカイブの書き込みにかかる時間も含まれます。期限切れ時には、診断情報にフェーズと処理済みアーカイブバイト数が報告されます。gzip ダンプの場合、このカウントは圧縮後のバイト数です。PostgreSQL は非圧縮の転送進捗を別途報告します。タイムアウト予算を増やす際は、アーカイブ全体を保存できる十分な空き容量がストレージにあることを確認してください。リストアのタイムアウト前に適用された SQL はデータベースに残る場合があります。[バックアップとリストア](./cli.md#backups)を参照してください。

#### スケジュールダンプからローカルデータベースを除外する {#scheduled-database-exclusions}

0.4.13 のソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されています。ここには、正確な `project/stack/database` ターゲットのリストを設定します。`project/stack` を指定したエントリは、このホスト上のそのスタック内のすべての PostgreSQL データベースを対象とします。たとえば、開発者は再現可能なキャッシュと一時的な検証環境を除外しつつ、既存の 1 時間ごとのスケジュールで他のデータベースの保護を継続できます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

リストを省略するか空にすると、対象となるすべてのデータベースが含まれます。デーモンはこのポリシーを起動時に、スケジュールされた `all`、`full`、および単一データベースのパスに適用します。コントロールプレーン、デーモン状態、およびその他のリソースバックアップは通常の範囲を維持します。レビュー済みの再起動またはバックエンドの置き換え後、`omnitron backup schedules --json` を実行すると、読み込まれた除外設定、それらが対象とする到達可能なデータベース、および各パスで記録された除外情報が表示されます。手動のバックアップとリストアでは、引き続き記録されたデータベースのオリジンが使用されます。スケジュールされたローテーションでは、除外されたデータベースに属するアーカイブが保持されます。また、記録されたオリジンが除外設定に一致する可能性がある古いアーカイブも保持されます。その他のデータベースは通常のローテーションを維持します。

## ランタイム DTO（RPC によって返される型） {#runtime-dtos-returned-by-rpc}

これらのデータ構造は、`omnitron status` の JSON 出力や Web アプリデータに表示されます。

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

`src/config/types.ts` で定義されています。正確なフィールド構造についてはそちらを参照してください。CLI と Web アプリは、型付きの `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` はモジュール読み込み時に同期的にバリデーションを行います。

| チェック項目                                         | スローされるエラー                                          |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が欠落しているか文字列でない                  | `DefineSystemError`                             |
| `processes` が空である                             | `DefineSystemError('At least one process must be defined')` |
| プロセスに `name` がない                        | `DefineSystemError('Every process must have a name')` |
| プロセスに `module` がない                      | `DefineSystemError('Process X must have a module path')` |
| プロセス名が重複している                        | `DefineSystemError('Duplicate process name X')` |
| HTTP ポートが 1〜65535 の整数でない                 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket ポートが 1〜65535 の整数でない            | `DefineSystemError('Process X has invalid WebSocket port N')` |
| HTTP/WS ポートを持たないプロセスでの `rateLimit` 設定、またはシリアライズ不可能なポリシー | `DefineSystemError` (`validateRateLimits`) |

無効な設定は `import('bootstrap.js')` 時点で失敗し、デーモンはエラーを表出してアプリを `errored` とマークします。

## ローダーの挙動 {#loader-behaviour}

`loader.ts` の `loadEcosystemConfig(cwd)` は、**`cwd` 直下**の `omnitron.config.ts`、`omnitron.config.js`、`omnitron.config.mjs` を確認します。親ディレクトリをさかのぼって探索することはありません。`omnitron up` を実行すると、解決は次の順序で行われます。

1. 明示的な `--config <path>`。
2. プロジェクトレジストリ内の明示的な `--project <name>`。
3. `cwd` に一致する登録済みプロジェクト（`cwd` 直下の `omnitron.config.ts`）。
4. 最初の登録済みプロジェクト、その後 `loadEcosystemConfig(cwd)`。

プロジェクトディレクトリの `omnitron.stacks.json` に保存されたユーザー定義スタックは、`omnitron.config.ts` の宣言の下にマージされます（名前が衝突した場合は `config.stacks` が優先されます）。`@omnitron-dev/omnitron/config` は、`createOmnitronConfigSchema(z)`（`config/default.json` 内の `omnitron` ブロック用 Zod バリデータ）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION`、`DAEMON_SERVICE_ID` もエクスポートします。

`IEcosystemAppEntry` の `cwd` には、そのアプリを宣言した設定ファイルのディレクトリが自動的に設定されます。アプリエントリ内の相対パスは、デーモンの作業ディレクトリではなく、プロジェクトルートを基準に解決されます。手動での上書きが必要になることはほとんどありません。

## 推奨されるディレクトリ構成 {#recommended-layout}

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

- **`omnitron.config.ts` にシークレットを記述すること。** このファイルはコミット対象です。`omnitron secret set` を使用し、アプリ内では `process.env` 経由で読み取ってください。
- **同じアプリで `bootstrap` と `script` を混在させること。** どちらか一方を選択してください。新しいコードには `bootstrap` を、レガシーなクラシックアプリにのみ `script` を使用します。
- **スタック間でポート番号をハードコードすること。** dev や staging が同一ホスト上で共存できるよう、`portOffsets` を使用してください。
- **`topology.expose` なしで `instances > 1` を設定すること。** `expose` がないと、プールワーカーは兄弟プロセスから認識されません。`expose` を追加するか、プール構成を取りやめてください。
- **あらゆる場所に `critical: true` を設定すること。** 設定すると、いずれかのクラッシュによってデーモン全体が停止してしまいます。`critical` は、そのアプリが存在しないことでデプロイメントが本当に成立しなくなる 1 つのアプリに限定してください。
- **`OmnitronAppConfig` を使用せずに、インフラストラクチャを追加するため `config/default.json` を手動で編集すること。** スキーマはバリデーションされるため、宣言的な記述が正しいアプローチです。

## インタラクティブ SSH ポリシー {#interactive-ssh-policy}

`IDaemonConfig.terminal` は、プログラムからデーモンを構築または起動する際（`DaemonStartOptions`）に `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、`disconnectTimeoutMs` を受け取ります。これは `omnitron.config.ts` からは読み込まれません。[SSH ポリシーの表とデフォルト値](./terminal.md#session-lifetime-and-limits)を参照してください。


## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` の `files` はノードごとの管理者ファイルアクセスを設定するものであり、プロジェクトエコシステムの設定ではありません。省略すると、デーモンの OS 権限の範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには `enabled: false` または `roots: []` を設定してください。明示的な `roots` 配列を指定すると、デフォルトの公開設定が `{ id, label, path, readOnly? }` エントリの配列に置き換えられます。設定例と境界条件については、[ファイルワークスペース](./files.md#configure-access-per-node)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定が駆動する仕組み
- [デーモン](./daemon.md) — 自身の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` が変換される対象
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細解説
- [CLI](./cli.md) — この設定を読み取るコマンド
