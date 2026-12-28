---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem()、defineSystem() の全フィールドについて説明します。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# 設定 {#configuration}

1つのリポジトリは、1つの[複数のスタックを持つプロジェクト](./projects.md)に対応します。共有のアプリケーション定義にはルート設定を使用します。追加の設定ファイルを使用すれば、新たなプロジェクトを作成することなく名前付きスタックを追加できます。

Omnitron は次の2つのファイルによって駆動されます。

| ファイル | 目的 | インポート |
| ---- | ------- | ------- |
| `omnitron.config.ts`（リポジトリルート） | **エコシステム** — 存在するアプリ、スタック、インフラストラクチャ | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（アプリごと） | **システム** — アプリが実行するプロセス | `defineSystem({ ... })` |

エコシステム設定はデータまたはファクトリー関数を `default` としてエクスポートし、ブートストラップはそのシステム定義をエクスポートします。エコシステムローダーは、選択されたプロジェクトディレクトリ内で `omnitron.config.ts`、`.js`、`.mjs` の順に検索します。`loadEcosystemConfigFile` を使用して明示的にファイルを選択することも可能です。デーモンは起動時に各アプリのブートストラップを読み込みます。

検証対象: `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）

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

### ファクトリーと最新設定の読み込み {#factories-and-fresh-configuration-reads}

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

`runtime` がデフォルトのフェーズです。通常のリリースビルダーは `release` を渡すため、この例のトークンを読み取る必要はありません。ただし、この例で選択されたアプリケーションは、`bootstrap`、`script`、または厳密なリリース参照のいずれかを宣言している必要があります。ビルド入力およびインポートされた登録情報は[ソースアドミッション](./releases.md)の対象となります。

読み込みのたびに、実際のファイルとその完全なネイティブインポートグラフが新しい短命プロセス内で評価されます。推移的なインポートを変更すると次回のリロード時に反映され、以前の選択による ESM や CommonJS のキャッシュは保持されません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境変数は通常の意味のまま維持されます。相対的なアプリパスはその後設定ディレクトリを基準に解決され、明示的な絶対パスの `cwd` はそのまま保持されます。

ファクトリーは、プレーンな宣言的オブジェクト、配列、および有限のプリミティブ値を返します。オプショナルな `undefined` 値は保持されます。戻り値に含まれる関数、アクセサー、クラスインスタンス、循環参照、シンボル、および bigint 値は、暗黙的に削除・型強制されるのではなく拒否されます。実行可能なライフサイクルフックはエコシステムの結果ではなく `defineSystem` に記述してください。ファクトリーは読み込み完了後にプロセスが終了するため、サービスを起動したり、コントローラーの `process.env` の変更に依存したりしてはなりません。設定ファイルは引き続きファイルシステムやネットワークへのアクセス権を持つ信頼済み実行コードであり、この分離は権限ではなく設定の鮮度とライフタイムを制御するためのものです。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒で、最大 10 分までの正の値を指定できます。定義の読み込みとエコシステムの読み込みは同じ子プロセスライフサイクルを使用します。呼び出し元は結果の返却とプロセス終了を待機し、期限を超えるとリーダープロセスが強制終了され、親プロセスが切断されると保留中の非同期読み込みが終了します。出力は非公開であり 1 MiB に制限され、返却データは 16 MiB に制限されます。失敗時にはサイズ制限および認証情報マスク済みの理由と原因が保持されます。インポート時の出力が CLI JSON を汚染することはありません。

### トップレベルフィールド — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| フィールド | 型 | 必須 | デフォルト |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | ポート `8080`、イメージ `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 ms / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 s / 5 s |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 MB / 10 / true / 14 日 |

`StackName` は `'dev' | 'test' | 'staging' | 'prod' | string` です。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` 内の各エントリ:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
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
| `name` | 一意のアプリ ID — すべての CLI コマンドで使用されます |
| `bootstrap` | ソースまたはコンパイル済みブートストラップへのパス（`cwd` からの相対パスまたは絶対パス） |
| `script` | 従来の `main.ts` へのパス（レガシーな単一プロセスアプリ用） |
| `enabled` | `false` の場合、`startAll` 実行時にスキップされます |
| `critical` | `maxRestarts` を超えてクラッシュすると**デーモン**を停止させます |
| `dependsOn` | このアプリを起動する前に、指定されたアプリがヘルシー状態になるまで待機します |
| `env` | プロセス環境変数にマージされるアプリレベルの環境変数 |
| `cwd` | 相対パスの基準ディレクトリ。設定ファイルのディレクトリに自動設定されます |
| `restartPolicy` | エコシステム `supervision` のアプリごとの上書き（`afterExhaustion: 'manual' \| 'retry'` を含む） |
| `releaseFrom` | 別の登録済みプロデューサープロジェクト/スタックから検証済みリリースアーティファクトをインポートします |
| `startupTimeout`| レディハンドシェイクが失敗とみなされるまでの最大時間（ミリ秒） |
| `watch` | 開発モードのファイル監視: 文字列=ディレクトリ、完全な設定、または `false` |

1つのエコシステムエントリは1つのアプリケーションを記述します。レプリカ数は、個別の `defineSystem` プロセスエントリで `processes[].instances` を使用して宣言します。従来の `script` エントリは1つのプロセスを起動します。アプリケーション全体に対する `instances` の上書き指定はありません。既存の設定で 1 以外の乗数が指定されている場合、要求より少ないプロセスを暗黙的に起動するのではなく、ライフサイクル変更の前に拒否されます。実行時のプールサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジ自体は書き換えられません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には、一意な名前を持つ 1〜16 個のチェックを指定します。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用期間の上限を、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウト上限を定めます。HTTP プローブでは `url`、成功とみなす任意の `expectedStatus`、および 1〜16 個の厳密な JSON スカラーフィールドを含む任意の `expect` を宣言します。従来のアプリケーションごとに1つのハートビートプローブを配置でき、`cwd` からの相対パスである `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。そのレポート内に複数のドメインチェックをまとめてください。ブートストラップアプリケーションは `hooks.onHealthCheck` を通じて完了した作業を報告します。[レディネスとハートビートの例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント単位で完全一致比較を行います。`['test']` は `test` ディレクトリを除外しますが、`['test/**']` は glob パターンではないためどのセグメントにも一致しません。デフォルトでは `node_modules`、`dist`、`.git`、およびテストディレクトリが除外されます。ブートストラップソースの変更検知には、ワークスペースライブラリを含むコンパイラのインポートグラフが使用されます。両方のウォッチャーモードについては[開発レシピ](./recipes.md)を参照してください。

ウォッチは共有オーナー内のアプリケーションポリシーです。インストール済みリリースは、他のアプリケーションが開発モードを使用していても、ウォッチャーとソースコンパイルの両方から除外されます。その `releaseRoot` はインストール済みの実行境界を示し、起動レシートと整合性チェックによって引き続きファイルが認証されます。リリースアドミッションをバイパスする目的でソースエントリに `releaseRoot` を追加しないでください。

`watch: false` はソースエントリに対する自動リビルドおよび自動再起動を抑制しますが、明示的な再起動を実行すると現在の TypeScript ソースがコンパイルされます。ウォッチを無効化すると、ウォッチャーの破棄完了を待機し、キューに入っている自動再起動をキャンセルします。有効化すると、別の編集を行わなくても、無効化中に行われた変更が調整・反映されます。

再起動処理によってすでに停止中のアプリケーションが明示的に再定義された場合、同一内容での再定義であっても、先行する再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態を維持するため、状態を確認したうえで明示的に起動してください。アプリケーション定義が変更されていない場合、グローバルウォッチを無効化するだけでは、すでに受理済みの再起動はそのまま完了します。

インストール済みスタックの停止および再開では、このウォッチポリシーとは無関係に検証済みリリースが保持されます。これらの保証を有効にするには実行オーナーの更新が必要です。コントローラーのみを更新しても、古いオーナーにすでにロードされているウォッチャーは変更できません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境をスコープします。起動および自動リカバリは、有効化されたスタックをそれぞれ独立して受け入れます。ローカルの Docker が利用可能かどうかによって、リモートアタッチや外部インフラストラクチャを使用するスタックが制限されることはありません。プロビジョニングの失敗は影響を受けたスタックに紐づいたままとなり、1 分から 15 分までの独自の指数バックオフで再試行されます。実行中および縮退状態のスタックはアプリケーションスーパービジョンの配下にとどまり、リカバリによってスタック全体が再起動されることはありません。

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
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニング/マイグレーションを所有します。`controller` は生成された非所有のノード割り当てです。`external` は明示的に設定された既存サービスを使用します |
| `managedOrigin` | `controller` 割り当てに必須のソースプロジェクト/スタックバインディング。プロジェクトのベースネームから推測されることはありません |
| `watch` | マネージドソースアプリのデフォルトは `true`。必要な場合は明示的に無効化してください |
| `nodes` | `remote`/`cluster` 用: 参加する `IStackNode` のリスト |
| `infrastructure` | エコシステム `infrastructure` のスタックごとの上書き |
| `settings` | コンテナプレフィックス、ポートオフセット、環境変数、ログレベル |
| `apps` | `'all'` または明示的なリスト — このスタックで実行するエコシステムアプリ |
| `portRange` | この範囲内でスタックサービスのポートを自動割り当てします |
| `serviceOverrides`| 宣言されたインフラストラクチャのサービスごとの上書き（外部ホストの指定など） |
| `release` | `StackReleaseRequirements`: `mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote` |
| `installedHandoff`| 受信側ローカルの検証済みリリースインストールポインタ（ハンドオフ RPC 経由では決して送信されません） |

非所有モードはローカルアプリケーションの割り当てにのみ適用されます。これらのモードでは明示的なアプリケーション接続設定が保持され、スタックレベルのインフラストラクチャ宣言および `serviceOverrides` は拒否され、他のスタックに属する可能性のあるエコシステムインフラストラクチャのデフォルト設定は無視されます。要件の検出によって、ノードに代替サービスの作成やマイグレーションの実行権限が付与されるわけではありません。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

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

| 戦略            | 動作                                                               |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | クラッシュしたアプリのみを再起動し、他のアプリは継続します         |
| `one_for_all`   | 1 つがクラッシュしたときにすべてのアプリを再起動します（アトミックなスタック再起動） |
| `rest_for_one`  | クラッシュしたアプリと、その後に起動されたすべてのアプリを再起動します（カスケード修復） |

デフォルト：`one_for_one` / 再起動 `5` 回 / `60 000` ms ウィンドウ /
指数バックオフ `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| フィールド                | 効果                                                                 |
| ------------------------- | -------------------------------------------------------------------- |
| `healthCheck.interval`    | プローブの実行間隔（デフォルト 15 秒）                               |
| `healthCheck.timeout`     | プローブごとのタイムアウト期限（デフォルト 5 秒）                    |
| `metrics.interval`        | サンプリング間隔（デフォルト 5 秒）                                  |
| `metrics.historyMaxAge`   | 永続履歴の保持期間（デフォルトは `7d`）。Titan が期間を検証します   |
| `metrics.retention`       | レガシーの数値設定。永続ストアは制御しません                         |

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

`maxSize` と `maxFiles` はディスク上でローテーションされる**ファイル**の上限を定めます。
`databaseRetentionDays` は**テーブル**の上限を定めます。テーブルはファイルとは異なる障害モードを持つ別のストアであり、この設定が存在するまで上限は一切ありませんでした。実際に開発ホストでは `logs` が 13 GB に達したこともあります。2 週間という期間は、週末に発生したインシデントを調査するには十分な長さであり、かつテーブルがディスク上で最大の占有領域にならなくなる程度に短い期間です。

リテンションは行を削除しますが、ファイル自体は縮小しません。Postgres は解放されたページをテーブル内に保持して再利用するため、一度大きくなったテーブルはディスク上でも大きいままになります。`doctor` はこれを `db.bloated` として別途報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう案内します。有効な行数に比べて `logs` テーブルがはるかに大きい場合は、リテンションは機能しており、単に領域が OS に返却されていないだけであることを意味します。

受け取った設定にこのキーが存在しない場合、デーモンはリテンションを**オフ**にします。コレクター内部で誤ったデフォルト値を選択すると、誰も削除を指示していない履歴が削除されてしまうためです。通常の方法で読み込まれた設定には上記のデフォルト値が含まれますが、手動で組み立てられた設定には含まれません。

アプリごとのオーバーライドは `IAppDefinition.observability.logging` に配置されます
（下記の `defineSystem` を参照）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定すると、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナをプロビジョニングします（リバースプロキシ、Redis 駆動のメンテナンスモード、レート制限、将来的な PoW キャプチャ）。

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
| `requires`       | `IAppRequirements` *（非推奨。`config/default.json` の `omnitronConfig.infrastructure` を使用してください）*                         |      |
| `auth`           | アプリレベルの認証マネージャー / JWT 設定                                                                                           |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |      |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 宣言的インフラ（database、redis、s3、カスタムサービス）                                                       |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` の中核 {#iprocessentry--the-heart-of-definesystem}

各エントリは厳密に 1 つのフォーク（または `instances > 1` の場合は N 個のフォークのプール）になります。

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
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### トポロジ — プロセス間サービスメッシュ {#topology--cross-process-service-mesh}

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
- `access: [...]` — このプロセスが必要とする Netron サービス名のリスト。ブートストラップは `createToken('topology:{ServiceName}')` として DI にプロキシを注入します。

サービス名は 1 つのアプリケーション起動内で解決されます。別のプロジェクトやスタック内の同一名は独立しており、1 つのアプリケーション内に重複するプロバイダーがあると起動に失敗します。[アプリケーションのサービス分離](./topology.md#application-service-isolation)を参照してください。

`access` は注入される兄弟プロキシを宣言します。1 つのアプリケーション内のプロセスはそのプライベートサービス名前空間を共有します。これにより、それらの兄弟プロセス間に OS レベルの分離やメソッド単位の認可が作成されるわけではありません。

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

この特定のプロセスからそれらのプロトコル上で Netron を公開するには、`transports.http.port` または `.websocket.port` を設定します。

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

`auto` 戦略は `titan-pm` オートスケーラーを使用し、オーケストレーターがターゲットに基づいてワーカーを追加・削除します。`fixed` は負荷に関係なく宣言された `instances` 数を維持します。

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

### `OmnitronAppConfig` — 宣言的インフラ（アプリごとの `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

（`bootstrap.ts` ではなく）`config/default.json` の `omnitron` キー配下に配置されます：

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

| フィールド        | 型                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリはスタックの共有 PostgreSQL コンテナ内に独自のデータベースを持ちます） |
| `redis`           | `boolean \| { prefix?, dedicated? }`（`dedicated` は読み取られません。すべてのアプリは割り当てられた DB インデックスを使用してスタックの Redis コンテナを共有します） |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                                                    |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                                           |
| `infrastructure`  | `Record<string, IServiceRequirement>` — カスタムコンテナ                                                                                             |

`services` は、デーモンがプロビジョニングするインフラではなく、デーモンが自動的に接続する共有機能を有効にします：

| フラグ | 接続される機能 |
| ---- | ------------- |
| `discovery` | アプリをサービスディスカバリに登録します |
| `notifications` | アプリを通知用 Redis データベースに接続します |
| `pricing` | `pricingRedis`（ホスト、ポート、パスワード、および **pricing アプリ自身の Redis データベースインデックス**）を注入し、このアプリが RPC 経由で問い合わせる代わりにソースから直接価格データを読み取れるようにします |

`pricing` はその存在を知っておく価値がある設定です。設計上アプリをまたぐ仕組みになっており、データベースインデックスはユーザーが記述するのではなくデーモンによって割り当てられます。他のアプリの Redis への接続をアプリに提供する手段はこれ以外にありません。

Omnitron はこれらを読み取り、不足しているインフラをプロビジョニングし、解決済みの環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）を起動時にアプリへ注入します。アプリがインフラのアドレスをハードコードすることはありません。

→ 完全なリファレンス：[インフラストラクチャ](./infrastructure.md)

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

プロセスレベルのフックはアプリレベルのフックをオーバーライドします。スキーマの健全性チェックには `beforeStart`、キャッシュの事前ウォームアップには `afterStart`、ヘルスプローブにカスタムチェックを公開するには `onHealthCheck` を使用してください。実用的な `message` 値を持つ名前付きの `checks` を返します。`details` などの任意のフィールドはプロセスヘルスコントラクトの一部ではありません。デーモンは CLI と Console の両方に対してチェック名とメッセージを保持します。[ドメインレディネス](./diagnostics.md#domain-readiness)を参照してください。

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

デーモン固有の設定（パス、ポート、ロール、クラスター、シークレット、ヘルスモニターなど）は、`omnitron.config.ts` には記述**されません**。デフォルト値はあらかじめ組み込まれています（[デーモン / 設定のデフォルト](./daemon.md#daemon-configuration)を参照してください）。サポートされているインスタンスポリシーは `~/.omnitron/config.json`（または選択した `OMNITRON_HOME`）に永続化します。CLI フラグや環境変数は、明示的に公開されている設定のみを上書きします。これらは起動時の設定であり、実行中のライブ変更には対応していません。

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### データベースバックアップポリシー {#database-backup-policy}

このフィールドをデーモンの既存の `config.json` にマージし、他の設定やプライベートなファイル権限を保持してください。

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

値はミリ秒単位の正の整数で、最大 `86400000`（24 時間）です。省略した場合は 30 分が選択されます。この同じタイムアウト予算は、ローカルまたは Docker PostgreSQL の各ダンプとリストア（ストリーム、圧縮、および永続ファイル公開を含む）に適用されます。無効な値を指定すると、バックアップ RPC やスケジュールが利用可能になる前に起動が拒否されます。S3 オブジェクト転送と Tor アーカイブではこの設定は使用されません。

変更したポリシーは、計画的な再起動またはレビュー済みの[バックエンド置換](./backend-handoff.md)を通じて読み込みます。有効な `databaseTimeoutMs` と前回のスケジュール実行結果は、`omnitron backup schedules --json` で確認できます。期限には、増大するアーカイブの書き込みにかかる時間も含まれます。期限切れになると、診断情報に処理中のフェーズと処理済みアーカイブバイト数が報告されます。gzip ダンプの場合、このカウントは圧縮後のバイト数です。PostgreSQL は非圧縮の転送進捗を別途報告します。予算を増やす際は、アーカイブ全体を保存できる十分な空き容量がストレージにあることを確認してください。リストアの期限切れ前に適用された SQL はデータベースに残る場合があります。[バックアップとリストア](./cli.md#backups)を参照してください。

#### ローカルデータベースをスケジュールダンプから除外する {#scheduled-database-exclusions}

0.4.13 のソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されています。ここには、正確な `project/stack/database` ターゲットのリストを設定します。`project/stack` を指定したエントリは、このホスト上のそのスタック内にあるすべての PostgreSQL データベースを対象とします。たとえば、開発者は再現可能なキャッシュやスクラッチ環境を除外しつつ、既存の 1 時間ごとのスケジュールで他のデータベースの保護を継続できます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

リストを省略するか空にすると、対象となるすべてのデータベースが含まれます。デーモンは起動時にこのポリシーをスケジュールされた `all`、`full`、および単一データベースのパスに適用します。コントロールプレーン、デーモン状態、およびその他のリソースバックアップは通常のスコープを維持します。レビュー済みの再起動またはバックエンド置換の後、`omnitron backup schedules --json` を実行すると、読み込まれた除外設定、それらがカバーする到達可能なデータベース、および各パスで記録された除外対象が表示されます。手動のバックアップおよびリストアでは、引き続き記録されたデータベースのオリジンが使用されます。スケジュールによるローテーションでは、除外されたデータベースに属するアーカイブが保持されます。また、記録されたオリジンが除外設定に一致する可能性がある古いアーカイブも保持されます。その他のデータベースでは通常のローテーションが維持されます。

## ランタイム DTO（RPC によって返却） {#runtime-dtos-returned-by-rpc}

これらの型構造は、`omnitron status` の JSON 出力や Web アプリのデータに現れます。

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
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts` で定義されています。正確なフィールド形状についてはそちらを参照してください。CLI と Web アプリは、型付けされた `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` はモジュールの読み込み時に同期的にバリデーションを実行します。

| チェック項目 | スローされるエラー |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が欠落しているか文字列ではない | `DefineSystemError` |
| `processes` が空である | `DefineSystemError('At least one process must be defined')` |
| `name` のないプロセスがある | `DefineSystemError('Every process must have a name')` |
| `module` のないプロセスがある | `DefineSystemError('Process X must have a module path')` |
| プロセス名が重複している | `DefineSystemError('Duplicate process name X')` |
| HTTP ポートが 1–65535 の整数ではない | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket ポートが 1–65535 の整数ではない | `DefineSystemError('Process X has invalid WebSocket port N')` |

無効な設定は `import('bootstrap.js')` の時点で失敗し、デーモンがエラーを出力してアプリを `errored` としてマークします。

## ローダーの動作 {#loader-behaviour}

CLI の実行時、`loader.ts` は現在の作業ディレクトリ（CWD）から上位に向かって `omnitron.config.ts` を自動検出します。解決順序は次のとおりです。

1. `omnitron up` で明示的に指定された `--config <path>`。
2. CWD 内の `omnitron.config.ts`。
3. ファイルシステムのルートまで親ディレクトリを遡って見つかった `omnitron.config.ts`。

`IEcosystemAppEntry` の `cwd` には、そのアプリを宣言した設定ファイルのディレクトリが自動的に設定されます。そのため、アプリエントリ内の相対パスはデーモンの作業ディレクトリではなくプロジェクトルートを基準に解決されます。手動での上書きが必要になることはほとんどありません。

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
  - `nginx/` — ゲートウェイ設定（ecosystem.gateway によって参照）
- `package.json`
:::

## アンチパターン {#anti-patterns}

- **シークレットを `omnitron.config.ts` に記述する。** このファイルはリポジトリにコミットされます。`omnitron secret set` を使用し、アプリ内では `process.env` 経由で読み取ってください。
- **同じアプリで `bootstrap` と `script` を混在させる。** いずれか一方を選択してください。新しいコードには `bootstrap`、レガシーなクラシックアプリにのみ `script` を使用します。
- **スタック間でポート番号をハードコードする。** dev と staging を 1 台のホスト上で共存させられるよう、`portOffsets` を使用してください。
- **`topology.expose` なしで `instances > 1` を指定する。** `expose` がないと、プールワーカーは兄弟プロセスから見えなくなります。`expose` を追加するか、プールを廃止してください。
- **あらゆる場所に `critical: true` を設定する。** そうすると、どのクラッシュでもデーモン全体が停止してしまいます。`critical` は、そのアプリが存在しないことでデプロイメントが本質的に成り立たなくなる唯一のアプリにのみ限定してください。
- **`OmnitronAppConfig` を使わずに `config/default.json` を手編集してインフラを追加する。** スキーマは検証されるため、宣言的な記述が正しい方法です。

## インタラクティブ SSH ポリシー {#interactive-ssh-policy}

プログラムからデーモンを構築または起動する際（`DaemonStartOptions`）、`IDaemonConfig.terminal` は `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、および `disconnectTimeoutMs` を受け付けます。これは `omnitron.config.ts` からは読み取られません。[SSH ポリシーの表とデフォルト値](./terminal.md#session-lifetime-and-limits)を参照してください。

## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` 内の `files` はノードごとの管理者ファイルアクセスを設定するものであり、プロジェクトのエコシステム設定ではありません。省略すると、デーモンの OS 権限の範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには `enabled: false` または `roots: []` を設定してください。明示的な `roots` 配列を指定すると、デフォルトが `{ id, label, path, readOnly? }` の各エントリに置き換わります。設定例と境界条件については、[ファイルワークスペース](./files.md#configure-access-per-node)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定が駆動する対象
- [デーモン](./daemon.md) — 独自の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` が変換される先
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細解説
- [CLI](./cli.md) — これらの設定を読み取るコマンド
