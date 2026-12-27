---
sidebar_position: 7
id: "ja/omnitron/configuration"
slug: "/ja/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem()、defineSystem() の全フィールド。"
locale: "ja"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# 設定 {#configuration}

1 つのリポジトリは 1 つの[複数のスタックを持つプロジェクト](./projects.md)に対応します。共有のアプリケーション定義にはルート設定を使用し、追加プロジェクトを作成せずに、追加設定から名前付きスタックを提供することもできます。

Omnitron は 2 つのファイルによって駆動されます。

| ファイル | 用途 | インポート |
| -------- | ---- | ---------- |
| `omnitron.config.ts`（リポジトリルート） | **Ecosystem** — 存在するアプリケーション、スタック、インフラストラクチャ | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（アプリごと） | **System** — アプリが実行するプロセス | `defineSystem({ ... })` |

エコシステムはデータまたはファクトリを `default` としてエクスポートし、ブートストラップは自身のシステム定義をエクスポートします。エコシステムローダーは、選択されたプロジェクトディレクトリ内で `omnitron.config.ts`、次に `.js`、次に `.mjs` の順に設定ファイルを探索します。`loadEcosystemConfigFile` を使用してファイルを明示的に選択することもできます。デーモンは起動時に各アプリのブートストラップを読み込みます。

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

### ファクトリと最新の設定読み込み {#factories-and-fresh-configuration-reads}

非同期ファクトリを使用すると、ビルド入力をランタイムシークレットから分離できます。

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

`runtime` がデフォルトのフェーズです。通常のリリースビルダーは `release` を指定するため、この例のトークンを読み取る必要はありません。選択されたアプリケーションは、引き続きブートストラップ、スクリプト、または正確なリリース参照のいずれかを宣言している必要があります。ビルド入力およびインポートされた登録情報は[ソースアドミッション](./releases.md)の対象となります。

すべての読み込みでは、実際のファイルとその完全なネイティブインポートグラフが、新しい短命プロセス内で評価されます。推移的なインポートを変更すると次のリロード時に反映され、以前の選択による ESM や CommonJS のキャッシュは保持されません。TypeScript、`import.meta.url`、`createRequire`、呼び出し元の作業ディレクトリ、および現在の環境は通常の意味を保持します。相対的なアプリパスはその後設定ディレクトリを基準に解決され、明示的な絶対パス `cwd` はそのまま維持されます。

ファクトリは、プレーンな宣言的オブジェクト、配列、および有限のプリミティブ値を返します。省略可能な `undefined` 値は保持されます。戻り値内の関数、アクセサ、クラスインスタンス、循環参照、シンボル、および bigint 値は、暗黙的に削除や型変換されることなく拒否されます。実行可能なライフサイクルフックはエコシステムの戻り値ではなく `defineSystem` に配置してください。ファクトリはサービスを起動したり、コントローラーの `process.env` を変更することに依存したりしてはなりません。プロセスは読み込み後に終了します。設定ファイル自体はファイルシステムやネットワークへのアクセス権を持つ信頼された実行可能コードのままですが、この分離によって権限ではなく鮮度とライフタイムを制御します。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` のデフォルトは 60 秒で、最大 10 分までの正の値を指定できます。定義およびエコシステムの読み込みは同じ子プロセスライフサイクルを使用します。呼び出し元は結果とプロセス終了を待機し、期限を超えるとリーダープロセスは強制終了され、親プロセスとの接続が切れると保留中の非同期読み込みは終了します。出力はプライベートであり 1 MiB に制限され、返却データは 16 MiB に制限されます。失敗時には、認証情報がマスクされた上限付きの理由と原因が保持されます。インポート時の出力が CLI JSON を汚染することはありません。

### トップレベルフィールド — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| フィールド | 型 | 必須 | デフォルト |
| ---------- | -- | :--: | ---------- |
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

`apps[]` の各エントリは以下のとおりです。

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| フィールド | 用途 |
| ---------- | ---- |
| `name` | 一意のアプリ ID — すべての CLI コマンドで使用されます |
| `bootstrap` | `cwd` からの相対パスまたは絶対パスで指定する、ソースまたはコンパイル済みブートストラップのパス |
| `script` | 従来の `main.ts` へのパス（レガシーな単一プロセスアプリ用） |
| `enabled` | `false` の場合、`startAll` 実行時にスキップされます |
| `critical` | `maxRestarts` を超えてクラッシュすると**デーモン**を停止させます |
| `dependsOn` | このアプリを起動する前に、指定したアプリが正常（healthy）と報告されるまで待機します |
| `env` | プロセス環境変数に上書きマージされるアプリレベルの環境変数 |
| `cwd` | 相対パスの基準ディレクトリ。設定ファイルのディレクトリに自動設定されます |
| `restartPolicy` | エコシステムの `supervision` に対するアプリ単位の上書き設定 |
| `startupTimeout` | 失敗と見なされるまでのレディハンドシェイクの最大ミリ秒数 |
| `watch` | 開発モードのファイル監視設定：文字列=ディレクトリ、完全な設定オブジェクト、または `false` |

エコシステムエントリは 1 つのアプリケーションを記述します。レプリカ数は、個々の `defineSystem` プロセスエントリの `processes[].instances` で宣言します。従来の `script` エントリは 1 つのプロセスを起動します。アプリケーション全体に対する `instances` の上書き設定はありません。既存の設定に 1 以外の乗数が指定されている場合は、要求より少ないプロセスを暗黙的に起動するのではなく、ライフサイクル変更の前に拒否されます。ランタイムプールのサイズ変更には `omnitron scale <app> <count> --process <pool>` を使用し、宣言されたトポロジ自体は書き換えられません。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` には、一意の名前を持つ 1〜16 個のチェックが含まれます。`intervalMs`（1〜300 秒、デフォルト 5 秒）は結果の再利用期間の上限を定め、`timeoutMs`（100 ms〜10 秒、デフォルト 3 秒）は各 HTTP チェックのタイムアウト上限を定めます。HTTP プローブでは `url`、オプションで成功ステータスを示す `expectedStatus`、およびオプションで 1〜16 個の厳密な JSON スカラーフィールドを持つ `expect` を宣言します。従来のアプリケーションごとに 1 つのハートビートプローブが `cwd` からの相対パス `file` と `maxAgeMs`（1 秒〜24 時間）を宣言します。複数のドメインチェックは、そのレポート内にまとめてください。ブートストラップアプリケーションは `hooks.onHealthCheck` を通じて完了した処理を報告します。[レディネスとハートビートの例](./diagnostics.md#classic-services-and-completed-work)を参照してください。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

ファイルシステムウォッチャーはパスセグメント全体を比較します。`['test']` は test ディレクトリを除外しますが、`['test/**']` は glob パターンではないため、どのセグメントにも一致しません。デフォルトの除外対象には `node_modules`、`dist`、`.git`、およびテストディレクトリが含まれます。ブートストラップのソース変更検知では、ワークスペースライブラリを含むコンパイラのインポートグラフが使用されます。両方のウォッチャーモードについては[開発レシピ](./recipes.md)を参照してください。

watch は共有オーナー内のアプリケーションポリシーです。インストール済みのリリースは、他のアプリケーションが開発モードを使用していても、ウォッチャーとソースコンパイルの両方から除外されます。それらの `releaseRoot` はインストール済みの実行境界を示し、起動レシートと整合性チェックによって引き続きファイルが認証されます。リリースアドミッションをバイパスする目的でソースエントリに `releaseRoot` を追加しないでください。

`watch: false` はソースエントリに対する自動リビルドと自動再起動を抑制しますが、明示的な再起動では現在の TypeScript ソースが引き続きコンパイルされます。watch を無効化するとウォッチャーの破棄を待機し、キューに入っている自動再起動をキャンセルします。有効化すると、再度ファイルを編集しなくても、無効化されていた間に行われた変更が調整・反映されます。

再起動処理によってアプリケーションが停止中のときに明示的に再定義された場合、同一内容の再定義であっても、先行する再起動リクエストはキャンセルされます。アプリケーションは現在の定義のまま停止状態を維持するため、状態を確認したうえで明示的に起動してください。アプリケーションの定義が変更されていない場合、グローバルの watch のみを無効にしても、すでに受け入れられた再起動は完了まで実行されます。

インストール済みスタックの停止および再開では、この watch ポリシーとは無関係に、検証済みのリリースが保持されます。これらの保証には更新された実行オーナーが必要であり、コントローラーのみを更新しても、古いオーナーにすでにロードされているウォッチャーを変更することはできません。

### `IStackConfig` {#istackconfig}

スタックはプロジェクト内の環境をスコープとして定義します。起動および自動リカバリは、有効化されたスタックを個別に受け入れます。ローカルの Docker の利用可否によって、リモートアタッチメントや外部インフラストラクチャを使用するスタックがブロックされることはありません。プロビジョニングの失敗は該当するスタックに紐づけられたままとなり、1 分から 15 分の独自の指数バックオフで再試行されます。実行中および縮退（degraded）状態のスタックはアプリケーションスーパービジョンの下に留まり、リカバリ処理によって全体が一括で再起動されることはありません。

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| フィールド | 効果 |
| ---------- | ---- |
| `type` | `local` — 単一ホスト、`remote` — 単一リモートホスト、`cluster` — マルチノード |
| `infrastructureOwnership` | `stack`（デフォルト）はプロビジョニングとマイグレーションを所有。`controller` は生成された非所有ノード割り当て。`external` は明示的に設定された既存サービスを使用 |
| `managedOrigin` | `controller` 割り当てに必須のソースプロジェクト/スタックのバインディング。プロジェクトのベース名から推測されることはありません |
| `watch` | マネージドソースアプリのデフォルトは `true`。必要に応じて明示的に無効化してください |
| `nodes` | `remote`/`cluster` 用：参加する `IStackNode` のリスト |
| `infrastructure` | エコシステム `infrastructure` のスタック単位の上書き設定 |
| `settings` | コンテナプレフィックス、ポートオフセット、env、ログレベル |
| `apps` | `'all'` または明示的なリスト — このスタックで実行するエコシステムアプリ |
| `portRange` | この範囲内でスタックサービスのポートを自動割り当て |
| `serviceOverrides` | 宣言されたインフラストラクチャのサービス単位の上書き（外部ホストの指定など） |

非所有モードはローカルアプリケーションの割り当てにのみ適用されます。明示的なアプリケーション接続設定を保持し、スタックレベルのインフラストラクチャ宣言および `serviceOverrides` を拒否し、他のスタックに属する可能性のあるエコシステムインフラストラクチャのデフォルトを無視します。要件検出によって、ノードに代替サービスの作成やマイグレーションの実行権限が付与されることはありません。[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

各リモートノードは、独自の omnitron デーモンを実行します（通常は **slave** として動作します）。マスターデーモンは、`OmnitronSync` サービスを介して状態のレプリケーションを調整します。

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

ポートオフセットを使用すると、`dev` スタックと `staging` スタックを同じホスト上で並べて実行できます。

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
| `one_for_one`   | クラッシュしたアプリのみを再起動し、他のアプリは継続します |
| `one_for_all`   | いずれか 1 つがクラッシュした場合にすべてのアプリを再起動します（アトミックなスタック再起動） |
| `rest_for_one`  | クラッシュしたアプリと、その後に起動されたすべてのアプリを再起動します（カスケード修復） |

デフォルト: `one_for_one` / 再起動 `5` 回 / `60 000` ms ウィンドウ / 指数バックオフ `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| フィールド | 効果 |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | プローブを実行する頻度（デフォルト 15 s） |
| `healthCheck.timeout`     | プローブごとのタイムアウト期限（デフォルト 5 s） |
| `metrics.interval`        | サンプリング間隔（デフォルト 5 s） |
| `metrics.historyMaxAge`   | 永続履歴の保持期間（デフォルトは `7d`）。Titan がこの期間を検証します |
| `metrics.retention`       | レガシーの数値設定。永続ストアは制御しません |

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

`maxSize` と `maxFiles` は、ディスク上のローテーションされる**ファイル**の上限を定めます。`databaseRetentionDays` は**テーブル**の上限を定めます。これは異なる障害モードを持つ別のストアであり、この設定が存在する以前はテーブルに上限がまったくなく、開発ホストの `logs` は 13 GB に達していました。2 週間という期間は、週末に発生したインシデントを調査するのに十分な長さであり、かつテーブルがディスク上で最大の占有物になり続けないほど短い期間です。

保持ポリシーは行を削除しますが、ファイルサイズは縮小しません。Postgres は解放されたページをテーブル内に保持して再利用するため、一度大きくなったテーブルはディスク上でも大きいまま残ります。`doctor` はこれを別途 `db.bloated` として報告し、`VACUUM FULL` または `pg_repack` で領域を回収するよう案内します。有効な行数に対して `logs` テーブルがはるかに大きい場合は、保持ポリシーが機能しており、単に領域が OS に返却されていないことを意味します。

デーモンは、受け取った設定にこのキーが存在しない場合、保持ポリシーを**オフ**にします。コレクター内部で誤ったデフォルト値が選ばれると、誰も削除を求めていない履歴を削除してしまうためです。通常の方法で読み込まれた設定には上記のデフォルト値が含まれますが、手動で組み立てられた設定には含まれません。

アプリごとの上書き設定は `IAppDefinition.observability.logging` に配置します（下記の `defineSystem` を参照してください）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定すると、Omnitron はスタックごとに OpenResty/Lua ゲートウェイコンテナをプロビジョニングします（リバースプロキシ、Redis 駆動のメンテナンスモード、レート制限、今後の PoW キャプチャ機能）。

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
| `processes`      | `IProcessEntry[]` — 1 つ以上含める必要があります                                                                                    |    ✓     |
| `requires`       | `IAppRequirements` *（非推奨。代わりに `config/default.json` の `omnitronConfig.infrastructure` を使用してください）*                |          |
| `auth`           | アプリレベルの認証マネージャー / JWT 設定                                                                                           |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — 宣言的インフラストラクチャ（database、redis、s3、カスタムサービス）                                           |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — `defineSystem` の中核 {#iprocessentry--the-heart-of-definesystem}

各エントリは、ちょうど 1 つのフォーク（または `instances > 1` の場合は N 個のフォークからなるプール）になります。

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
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
- `access: [...]` — このプロセスが必要とする Netron サービス名のリスト。ブートストラップ処理により、`createToken('topology:{ServiceName}')` の下でプロキシが DI に注入されます。

サービス名は 1 つのアプリケーション起動内で解決されます。別のプロジェクトやスタック内の同一名は独立しており、1 つのアプリケーション内でプロバイダーが重複すると起動に失敗します。[アプリケーションのサービス分離](./topology.md#application-service-isolation) を参照してください。

`access` は注入される兄弟プロキシを宣言します。1 つのアプリケーション内のプロセスはプライベートサービス名前空間を共有します。これにより、それらの兄弟プロセス間に OS レベルの分離やメソッドごとの認可が作成されるわけではありません。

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

この特定のプロセスから Netron を該当プロトコルで公開するには、`transports.http.port` または `.websocket.port` を設定します。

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

`auto` 戦略では `titan-pm` オートスケーラーを使用し、オーケストレーターがターゲット値に基づいてワーカーを追加・削除します。`fixed` では負荷にかかわらず、宣言された `instances` 数を維持します。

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`     |
| `redis`           | `boolean \| { prefix?, dedicated? }`                          |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, quotes? }`                 |
| `infrastructure`  | `Record<string, IServiceRequirement>` — カスタムコンテナ |

`services` は、デーモンがプロビジョニングするインフラストラクチャではなく、デーモンが自動的に配線する共有機能を有効にします。

| フラグ | 配線される内容 |
| ---- | ------------- |
| `discovery` | サービスディスカバリにアプリを登録します |
| `notifications` | 通知用の Redis データベースにアプリを接続します |
| `quotes` | `quotesRedis`（ホスト、ポート、パスワード、および **quotes アプリ自身の Redis データベースインデックス**）を注入し、このアプリが RPC 経由で quotes に問い合わせる代わりにソースから直接価格データを読み取れるようにします |

`quotes` は存在を知っておく価値のある設定です。設計上アプリをまたぐ仕組みになっており、データベースインデックスはユーザーが記述するのではなくデーモンによって割り当てられます。これ以外に、あるアプリから別のアプリの Redis へ接続する手段はありません。

Omnitron はこれらを読み取り、不足しているインフラストラクチャをプロビジョニングし、解決済みの環境変数（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）を起動時にアプリへ注入します。アプリ側でインフラストラクチャのアドレスをハードコードすることはありません。

→ 完全なリファレンス: [インフラストラクチャ](./infrastructure.md)。

### ライフサイクルフック {#lifecycle-hooks}

アプリレベルとプロセスレベルの `hooks` は同じ構造を持ちます。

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

プロセスレベルのフックはアプリレベルのフックを上書きします。スキーマの健全性チェックには `beforeStart`、キャッシュの事前ウォームアップには `afterStart`、ヘルスプローブにカスタムチェックを公開するには `onHealthCheck` を使用してください。アクション可能な `message` 値を持つ名前付きの `checks` を返すようにしてください。`details` などの任意のフィールドは、プロセスヘルスコントラクトの一部ではありません。デーモンは CLI と Console の両方に対してチェック名とメッセージを保持します。[ドメインレディネス](./diagnostics.md#domain-readiness) を参照してください。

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

デーモン自身の設定（パス、ポート、ロール、クラスター、シークレット、ヘルスモニターなど）は `omnitron.config.ts` には**含まれません**。デフォルト値はあらかじめ組み込まれています（[デーモン / 設定のデフォルト](./daemon.md#daemon-configuration)を参照してください）。サポートされているインスタンスポリシーは `~/.omnitron/config.json`（または選択した `OMNITRON_HOME`）に永続化します。CLI フラグと環境変数は、それらが明示的に公開している設定のみを上書きします。これらは起動時の設定であり、実行中のライブ変更ではありません。

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### データベースバックアップポリシー {#database-backup-policy}

他の設定やプライベートなファイルパーミッションを保持したまま、このフィールドをデーモンの既存の `config.json` にマージします：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

値はミリ秒単位の正の整数で、最大 `86400000`（24 時間）です。省略した場合は 30 分が選択されます。この同じ制限時間は、ストリーム、圧縮、および永続的なファイル公開を含む、ローカルまたは Docker の各 PostgreSQL ダンプとリストアに適用されます。無効な値を指定すると、バックアップ RPC およびスケジュールが利用可能になる前に起動が拒否されます。S3 オブジェクト転送と Tor アーカイブではこの設定は使用されません。

変更したポリシーは、計画された再起動またはレビュー済みの[バックエンド置換](./backend-handoff.md)を通じて読み込みます。有効な `databaseTimeoutMs` と前回のスケジュール実行パスは `omnitron backup schedules --json` で確認できます。制限時間には、増加するアーカイブの書き込みにかかる時間も含まれます。タイムアウトに達すると、診断情報にフェーズと処理済みアーカイブバイト数が報告されます。gzip ダンプの場合、このカウントは圧縮後のバイト数です。PostgreSQL は非圧縮の転送進捗を別途報告します。制限時間を増やす場合は、ストレージにアーカイブ全体を格納できる空き容量があることを確認してください。リストアがタイムアウトする前に適用された SQL はデータベース内に残る場合があります。[バックアップとリストア](./cli.md#backups)を参照してください。

#### スケジュールされたダンプからローカルデータベースを除外する {#scheduled-database-exclusions}

0.4.13 のソースでは、デーモンの `config.json` に `backups.scheduledDatabaseExclusions` が追加されています。正確な `project/stack/database` ターゲットのリストを設定してください。`project/stack` を指定したエントリは、このホスト上のそのスタック内のすべての PostgreSQL データベースを対象とします。たとえば、既存の毎時スケジュールで他のデータベースを保護し続けながら、開発者が再構築可能なキャッシュやスクラッチ環境を除外できます。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略された場合または空のリストを指定した場合は、対象となるすべてのデータベースが含まれます。デーモンは起動時に、スケジュールされた `all`、`full`、および単一データベースのパスにこのポリシーを適用します。コントロールプレーン、デーモン状態、およびその他のリソースのバックアップは通常のスコープを維持します。レビュー済みの再起動またはバックエンド置換の後、`omnitron backup schedules --json` には読み込まれた除外設定、それらが対象とする到達可能なデータベース、および各パスで記録された除外情報が表示されます。手動のバックアップとリストアでは、引き続き記録されたデータベースの生成元が使用されます。スケジュールされたローテーションでは、除外されたデータベースに属するアーカイブが保持されます。また、記録された生成元が除外設定に一致する可能性がある古いアーカイブも保持されます。その他のデータベースでは通常のローテーションが維持されます。

## ランタイム DTO（RPC によって返される型） {#runtime-dtos-returned-by-rpc}

これらの型構造は `omnitron status` の JSON 出力やウェブアプリのデータで使用されます。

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

`src/config/types.ts` で定義されています — 正確なフィールド構造についてはそちらを参照してください。CLI とウェブアプリは型付きの `DaemonClient` を通じてこれらを直接利用します。

## バリデーション {#validation}

`defineSystem()` はモジュール読み込み時に同期的にバリデーションを行います：

| チェック項目                                  | スローされるエラー                              |
| --------------------------------------------- | ----------------------------------------------- |
| `name` が未指定、または文字列ではない         | `DefineSystemError`                             |
| `processes` が空                              | `DefineSystemError('At least one process must be defined')` |
| `name` のないプロセス                         | `DefineSystemError('Every process must have a name')` |
| `module` のないプロセス                       | `DefineSystemError('Process X must have a module path')` |
| プロセス名の重複                              | `DefineSystemError('Duplicate process name X')` |
| HTTP ポートが 1–65535 の整数ではない          | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket ポートが 1–65535 の整数ではない     | `DefineSystemError('Process X has invalid WebSocket port N')` |

無効な設定は `import('bootstrap.js')` の時点で失敗し、デーモンはエラーを通知してアプリを `errored` としてマークします。

## ローダーの挙動 {#loader-behaviour}

`loader.ts` は CLI の実行時に CWD から上位ディレクトリに向かって `omnitron.config.ts` を自動検出します。解決順序は次のとおりです：

1. `omnitron up` での明示的な `--config <path>`。
2. CWD 内の `omnitron.config.ts`。
3. 親ディレクトリをファイルシステムルートまで遡って探索した `omnitron.config.ts`。

`IEcosystemAppEntry` の `cwd` には、そのアプリを宣言した設定ファイルのディレクトリが自動的に設定されます — アプリエントリ内の相対パスは、デーモンの作業ディレクトリではなくプロジェクトルートを基準に解決されます。手動での上書きが必要になることはほとんどありません。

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
- **同じアプリで `bootstrap` と `script` を混在させること。** どちらか一方を選択してください。新しいコードには `bootstrap`、レガシーなクラシックアプリにのみ `script` を使用します。
- **スタック間でポート番号をハードコードすること。** dev / staging が同一ホスト上で共存できるよう `portOffsets` を使用してください。
- **`topology.expose` なしで `instances > 1` を指定すること。** `expose` がないと、プールワーカーは兄弟プロセスから見えなくなります。追加するか、プール設定を削除してください。
- **どこにでも `critical: true` を設定すること。** これを行うと、どのアプリがクラッシュしてもデーモン全体が停止してしまいます。`critical` は、その不在がデプロイ全体を本当に無効にする 1 つのアプリにのみ限定してください。
- **`OmnitronAppConfig` を使用せず、手作業で `config/default.json` を編集してインフラストラクチャを追加すること。** スキーマはバリデーションされます — 宣言的な方法が正しいアプローチです。

## 対話型 SSH ポリシー {#interactive-ssh-policy}

`daemon.terminal` は `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs`、および `disconnectTimeoutMs` を受け付けます。[SSH ポリシーの表と設定例](./terminal.md#session-lifetime-and-limits)を参照してください。これはブラウザー設定とは独立してデーモンによって強制される起動時ポリシーです。

## ファイルワークスペースのエクスポート {#file-workspace-exports}

`~/.omnitron/config.json` の `files` はノードごとの管理者ファイルアクセスを設定するものであり、プロジェクトエコシステムの設定ではありません。省略すると、デーモンの OS パーミッションの範囲内で `/` ファイルシステムが公開されます。エクスポートを無効にするには `enabled: false` または `roots: []` を設定してください。明示的な `roots` 配列を指定すると、デフォルトの代わりに `{ id, label, path, readOnly? }` エントリが使用されます。設定例と境界条件については[ファイルワークスペース](./files.md#configure-access-per-node)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — これらの設定が駆動する仕組み
- [デーモン](./daemon.md) — 自身の設定とライフサイクル
- [オーケストレーター](./orchestrator.md) — 起動時に `defineSystem` がどのように変換されるか
- [インフラストラクチャ](./infrastructure.md) — `OmnitronAppConfig` の詳細解説
- [CLI](./cli.md) — これらの設定を読み取るコマンド
