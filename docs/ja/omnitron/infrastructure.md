---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# インフラストラクチャ {#infrastructure}

Omnitronは、インフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。アプリケーションは、必要なもの（Postgresデータベース、Redisインスタンス、カスタムのブロックチェーンデーモンなど、あらゆるもの）を宣言します。所有側のスタックは不足しているサービスをプロビジョニングし、接続パラメータを解決して、アプリケーションの起動時にそれらを注入します。ノード割り当てや外部管理スタックでは、それらのサービスの別コピーをプロビジョニングすることなく、明示的な接続設定を使用します。

配置やバインディングを検査するには、[トポロジワークスペース](./topology.md)を使用してください。ノード間の修復、リソースを考慮した配置、およびデータ復旧は[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナをプロビジョニングするだけでは、それらの保証は実装されません。

`apps/omnitron/src/infrastructure/` に対して検証済み：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — オーケストレーターサービス
- `service-resolver.ts` — スタックごとに適切なプロバイダーを選択
- `container-runtime.ts` — Dockerプロバイダー
- `stack-infra-manager.ts` — スタックごとのライフサイクル
- `server-registry.ts` — ベアメタル接続レジストリ
- `config-normalizer.ts` — スキーマ検証
- `host-ingress.service.ts` — 共有ホストIngressライフサイクル
- `host-ingress-config.ts` — ホストゲートウェイ設定
- `infrastructure-gate.ts` — レディネスバリア（依存関係が正常になるまでアプリ起動をブロック）
- `phantom-endpoint-janitor.ts` — 無効になった解決結果をクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイムコントラクト
- `types.ts` — パブリック型定義
:::

## 2層の宣言 {#two-layers-of-declaration}

| レイヤー | 宣言する内容 | 場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステム層は「ポート5432でこれらのデータベースを持つPostgresを実行する」と宣言し、アプリ層は「これらの環境変数を使って `main` データベースへのアクセスが必要である」と宣言します。リゾルバーがこの2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の検出は、アプリケーションが何を必要としているかに答えるものです。すべてのノードにその依存関係をプロビジョニングしたり、マイグレーションを実行したりする権限を付与するわけではありません。スタックの `infrastructureOwnership` がその責任を宣言します：

| モード | 責任 |
| --- | --- |
| `stack`（デフォルト） | スタックは検出された要件をインフラストラクチャ宣言とマージし、サービスをプロビジョニングして、そのマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当ては、コントローラーが提供する接続設定を使用してアプリケーションを起動します。その `managedOrigin` がソースのプロジェクト/スタックを識別します |
| `external` | スタックは、明示的に設定された既存のサービスに対してアプリケーションを起動します。外部のオペレーターがプロビジョニングとマイグレーションを所有します |

生成された割り当てには、両方のフィールドが一緒に含まれます：

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

コントローラーは、引き続きソーススタックのインフラストラクチャに対して責任を負います。ノード割り当てを再起動しても、アプリケーション要件を新しい `sample/deployed` コンテナとして再解釈したり、デフォルトのデータベース/Redisエンドポイントに置き換えたり、マイグレーションを再実行したりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定とその明示的なソースバインディングを保持します。これはOmnitronのプロビジョニングおよびマイグレーションのステージを規定します。アプリケーションが所有する起動フックは引き続きアプリケーション自身の設定に従い、同じ所有権ポリシーを尊重する必要があります。

非所有モードは、コントローラーのリモート/クラスタースタックではなく、ローカルのアプリケーション割り当てにのみ適用されます。これらはスタックレベルのインフラストラクチャ宣言や `serviceOverrides` を拒否し、他のスタックに属するエコシステムのデフォルトを無視します。アプリケーションの接続は明示的に指定してください。所有側のスタックであっても、一部の依存関係のみが外部にある場合は、サービス単位の外部オーバーライドを引き続き使用できます。所有権診断は、これらのケースをDockerデーモンが利用できない状態と区別します。エンドポイントへの到達可能性、認証情報、およびスキーマが適切なチェックによって検証されるまで、外部サービスのレディネスは**不明（unknown）**のままとなります。プロビジョニングをスキップすることは、データベースの準備が整っていることの証明にはなりません。

スタックが非所有になると、所有権のリフレッシュによって不要になったインプロセスモニターが解放される場合があります。これにより、コンテナの停止や削除、ボリュームの変更、またはマイグレーションの実行が行われることはありません。`managedOrigin` を持つものの明示的な所有権モードがないレガシーの割り当ては、移行されるまでフェイルクローズ（安全側に失敗）となります。古い未バインドの生成済み設定は名前から識別できないため、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは、実行中のノードを遡って修正することはありません。

`--keep-infrastructure` を指定したメンテナンス停止も、永続的な保持ポリシーを保持します。レビュー済みの保持起動（preservation start）は、プロビジョニングやセットアップ・マイグレーションの再実行を行うことなく、既存のネイティブリソースを再チェックします。通常の起動や自動起動では、そのポリシーをバイパスできません。保持されたリリースを再開する際は、[保持起動のレビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。変更が意図されたものである場合にのみ、別途レビュー済みのリコンシリエーション（reconciliation）を選択してください。

## レディネスには必須サービスのセットアップが含まれます {#readiness-includes-required-service-setup}

実行中のコンテナ、ネイティブヘルスプローブの成功、およびサービスセットアップの完了はそれぞれ別個の事実です。Omnitronはこれら3つすべてを保持します。`postProvision` を持つプリセットは、インフラストラクチャが準備完了（ready）になる前に正常に終了する必要があります。PostgreSQLのデータベース作成と必須拡張機能、および匿名アクセスを無効にしたMinIOバケットの作成は必須のセットアップです。部分的な成功ではスタックが準備完了を報告することは許可されず、診断情報によって失敗した宣言が特定されます。

セットアップの状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用してください。Consoleでも、Containersおよびスタックのインフラストラクチャ画面に同じ証跡が表示されます。Dockerのhealth列はネイティブプローブの結果のままであるため、セットアップが失敗していてもその横に `healthy` と表示されることがあります。`pending` はセットアップが完了していないことを意味し、`ready` は観測されたコンテナ世代に対する完了を確認し、`failed` にはその理由が含まれます。セットアップの観測結果が欠落している場合は**未検証（not verified）**であり、古いデーモンやネイティブのみの一覧ではセットアップが成功したことを証明できません。ローカルデーモンが利用できない場合、スコープ指定なしの `infra status` はネイティブのみのデータとしてラベル付けします。

`--stack` を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev` を指定すると、コントローラーはパブリックプロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、応答はそのノードから取得されます。サービス数がゼロであると報告したノードは、インベントリを報告しなかったノードとは別に識別されます。ノードごとのカバレッジが不完全な場合はゼロ以外の終了コードを返し、応答したノードからの行は保持します。コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブヘルスが許容する限り、上限付きバックオフで再試行されます。これにより、それ以外の点では正常なコンテナが再起動されることはありません。新しいコンテナID、再起動時刻、または変更されたセットアップ宣言は、以前の確認結果を無効にします。バックエンドのハンドオフでは観測結果が保持され、ネイティブポーリングによって失敗したセットアップが消去されることはありません。ロールバック後の古いバックエンドでは、これらの新しいセットアップ診断は強制されません。

カスタムプリセットフックはべき等であり、必須ステップが失敗した場合は例外をスローする必要があります。PostgreSQL拡張機能は、選択したイメージ内に存在している必要があります。MinIOセットアップの再試行は、古い設定で作成されたバケットに対しても `anonymous=none` を復元します。セットアップエラーはTitanの診断機能を使用し、テキスト長を制限する前に既知のサービス認証情報をマスクします。インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションヘルスを証明するものではありません。それらには個別のチェックがあります。

ネイティブリグレッションチェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュされたPostgreSQLおよびMinIOのプリセットイメージが必要です。これは、ネットワークや公開ポートがなく、CPU/メモリが制限され、メモリバックドのデータを持つプライベートコンテナのみを作成し、実行後にそれらのコンテナを確実に削除します。

## エコシステム層 — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

エントリごとに2つの形式がサポートされています：

- **プリセット短縮記法** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリによって完全な `IServiceRequirement` に展開されます。
- **完全な要件定義** — カスタムサービス向けの直接的な `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | 種別 | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | cache | `6379` | maxmemoryポリシーを設定可能 |
| `minio` | storage | `9000` (API), `9001` (console) | バケット、クォータ、public/private |
| `openresty` | gateway | `8080` | `configDir` をマウント、ホットリロード可能なLua |
| `tor` | daemon | 設定可能 | Hidden Serviceサポート |

プリセットはバージョン管理されています。omnitronのバージョンを上げるとプリセットのデフォルト値が変更される場合がありますが、各プロジェクトは独自のエコシステム設定を固定します。

### レガシー形式 {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

後方互換性のために引き続き動作しますが、今後は統合された `services: { ... }` マップが正規の形式となります。

## アプリ層 — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

各アプリの `config/default.json` 内：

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

リゾルバーはこれをエコシステムレベルの宣言とマージし、アプリごとの環境変数インジェクションを生成します。

### 短縮記法のブール値 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有Postgres内にこのアプリ用のデータベースを1つ自動作成し、`DATABASE_URL` を注入します |
| `"database": { "dialect": "mysql" }` | ダイアレクトのヒント（プリセットアーキテクチャは代替手段をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | 共有Redisコンテナ内のRedis DBインデックスを自動割り当てし、`REDIS_URL` を注入します |
| `"s3": true` | 共有MinIO上のデフォルトバケット（`image` / `docker.image` で固定されていない限り、同梱のMinIO Dockerfileからビルドされます） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated` と `redis.dedicated` は将来の互換性のためにTypeScriptインターフェース上に存在しますが、リゾルバーによって**読み取られません** — スタック内のすべてのアプリは1つのPostgreSQLコンテナ（別々のデータベース）と1つのRedisコンテナ（別々のDBインデックス）を共有します。アプリに独立したサーバーが必要な場合は、別のスタックを使用するか、明示的な `serviceOverrides.external` ホストを指定してください。

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセット以外のインフラストラクチャを必要とするアプリでは、`infrastructure: { <name>: {...} }` の下に完全な `IServiceRequirement` を宣言してください。

## `IServiceRequirement` — 汎用的な定義形式 {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### 環境変数のテンプレート化 {#env-variable-templating}

`env` の値は3つのテンプレートプレースホルダーをサポートしています：

| テンプレート | 解決先 |
| -------- | ----------- |
| `${host}` | プロビジョナーによって解決されたホスト名 / IP |
| `${port:<name>}` | 指定されたポート名に対して解決されたポート |
| `${secret:<name>}` | 実行時に復号されたシークレット値 |

例：

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

アプリは起動時に、リテラル値として `SEARCH_URL=http://localhost:9200` および `SEARCH_API_KEY=<decrypted value>` を受け取ります。

### ネットワークモード {#network-modes}

`networkMode` を使用すると、1つの宣言で環境ごとに異なるプロビジョニングを行えます：

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

`networkMode` はスタックレベルまたは環境変数で設定します。リゾルバーは一致するバリアントを選択します。すでにデフォルトの `networkMode` を宣言しているサービスに対してスタックのオーバーライドで `networkMode` を切り替える場合、アクティブなプロビジョナー（`docker` または `bareMetal`）用に宣言されたバリアントが必要となり、ベースブロックに存在するすべてのコマンドまたはテンプレートフィールド（Dockerの場合は `command`/`entrypoint`、ベアメタルの場合は `unitTemplate`/`configTemplate`/`installCommand`）は、元のネットワークのコマンドを暗黙的に継承するのではなく、バリアントまたはオーバーライドによって明示的に指定する必要があります。

## プロビジョニングフロー {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

**インフラストラクチャゲート**（`infrastructure-gate.ts`）は、すべての `critical: true` サービスが正常になるまでアプリの起動をブロックします。重要ではない（non-critical）サービスはベストエフォートで処理されます。

## スタックレベルのオーバーライド {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

`IServiceOverride` の構造：

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — プロビジョニングを無効化し、既存のサーバーを参照します。
- `docker: { ... }` — Docker 設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `startupTimeout?: number` — 起動準備完了のタイムアウト（ミリ秒）をオーバーライドします。
- `critical?: true` — オプションのサービスをこのスタックの必須サービスに昇格させます。アプリスコープのオーバーライド（`app/service`）で共有の `critical: true` を緩和することはできません。
- `internalProbeAuth?: 'basic' | 'digest'` — `/run/probe/health.netrc` にマウントされた専用の読み取り専用 `probe-netrc` ボリュームを使用して、[境界付き JSON-RPC ヘルスプローブ](#bounded-jsonrpc-probes)を強制します（`boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`、インラインの `jsonrpc.auth` はなし）。アプリスコープのオーバーライドで共有の `internalProbeAuth` を変更することはできません。
- `disabled: true` — このスタックで当該サービスを完全にスキップします。

オーバーライドは `<appName>/<serviceName>` キーを使用してアプリスコープにすることもできます：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker プロバイダー {#docker-provider}

Docker は `dev` / `test` スタックのデフォルトです。プロバイダーは次の処理を行います：

1. イメージをプルします（ローカルにない場合）。
2. コンテナーネットワークが存在しない場合は作成します。
3. 宣言されたポート / ボリューム / 環境変数を指定してコンテナーを起動します。
4. 正常（healthy）になるまで（または `startupTimeout` まで）Docker のヘルスチェックをポーリングします。
5. `ContainerState` をリゾルバーに報告します。

コンテナーのライフサイクルはリコンサイル（調整）されます。プロバイダーは宣言されたサービスと実行中のコンテナーが一致しているかを定期的に検証します。ドリフトしたコンテナーは再起動され、孤立したコンテナーは削除されます。

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

`volumes` は配列ではなく**マップ**（`name → path | spec`）であり、コンテナーの環境変数は（`env` ではなく）`environment` であることに注意してください。`privileged` / `capabilities` フィールドはありません。

#### 分離された内部サービスグループ {#isolated-internal-service-groups}

`docker.network: { name: '<group>', internal: true }` を設定すると、サービスは所有権ラベル（`omnitron.network-group`、`omnitron.network-id`）を持つ `omni-internal-<sha256([project, stack, group])>` という名前のスタックローカルな分離された Docker ブリッジに参加します。通常のネットワークや短縮された Docker ネットワーク ID は、内部グループへの参加が拒否されます。内部サービスでは厳格なハードニングが強制されます：

- **無人再起動や権限昇格の禁止：** `restart` のデフォルトは `'no'` であり、`'no'` の指定が必須です（保持された終了コード 255 の無人再起動も無効化されます）。`critical` を `false` にすることはできず、`extraHosts`、`docker.sock` マウント、ホスト名前空間、および権限昇格は禁止されており、公開リスナーはループバックのみ（`127.0.0.1`）に制限されます。
- **明示的なポート公開（`publishPorts`）：** ループバックリスナーを、重複しない名前付きポートの空でないリストに制限します。アプリケーションの環境変数テンプレート `${port:<name>}` は公開されたポートのみを参照でき、コンテナーのヘルスチェックは引き続き内部コンテナーポートを使用します。また、アプリスコープのオーバーライドで共有の `publishPorts` リストを削除または拡張することはできません。
- **ルートレスなプライベートボリュームの固定：** 新しい名前付きボリュームは、ローカルのルートレス Docker エンジン（`name=rootless`）上の空の `_data` ディレクトリからのみ割り当てられ、`omnitron.volume-owner`、新しい UUIDv4 の `omnitron.volume-creation`、および検証済みの先行コンテナー再作成間でのみ引き継がれる SHA-256 の `omnitron.internal-volumes` レシートを記録します。
- **ワーカーの監視：** コントローラーは `managedServiceGroups` をノード割り当てに伝播し、起動前にコンテナー・プロセス・エンドポイントの ID を固定し、そのアプリ内の監視対象プロセスを強制的に `critical: true` に設定して、`RUNTIME_CONTEXT.observeInternalGroup(group)` を公開します（すべてのワーカーとその起動リリースがオンラインであることが確認された場合にのみ `workersReady: true` を返します）。詳細は [Orchestrator — 内部サービスの監視](./orchestrator.md#internal-service-group-observation) を参照してください。

### コンテナーのリソース制限 {#container-resource-limits}

`docker.resources` は、同じアロケーターを通じてサービスコンテナーと Docker アプリケーションに適用されます：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

メモリサイズには Docker のバイナリ単位を使用します。正の RAM 上限または予約量は 6 MiB 以上である必要があり、予約量は 0 以外のハードリミットを超えることはできません。予約量はハードキャップではなくソフトターゲットです。メモリまたは CPU に 0 を指定するとその制限は解除されます（スワップを設定するわけではありません）。CPU 値は有限かつ非負であり、ナノ CPU 単位で正確に表現可能である必要があります。共有メモリサイズに 0 を指定すると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が存在する場合は、`docker.resources.shmSize` をオーバーライドします。

検証はネットワーク、ボリューム、またはコンテナーを作成する前に実行されます。作成後、Omnitron は CPU クォータのオーバーライドを含む実際の Docker `HostConfig` をチェックします。望ましい仕様（desired-spec）のラベルだけでは、制限が適用されている証明にはなりません。同じ監視結果がインフラストラクチャのリコンサイルとハンドオフの受け入れ（adoption）にも利用されます。

**既存のデプロイメント：** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持してしまうことがありました。現在のリコンサイルでは、ステートフルサービスを含め、それらのコンテナーを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージの固定、および実際の上限を確認してください。バックエンドのハンドオフは、不一致のインフラストラクチャを黙って受け入れるのではなく拒否する必要があり、再作成が必要な場合は置換後のコンテナー ID が期待されます。既存の名前付きボリュームは再利用されますが、コンテナーの置換によりサービスは中断されます。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

名前付きボリュームはオンデマンドで作成され、コンテナーの再起動後も維持されます。バインドマウントはホストパスをそのまま読み取ります。

## ベアメタルプロバイダー {#bare-metal-provider}

`prod` スタック（または Docker を使用したくない環境）では、ベアメタルのプロビジョニングヒントを宣言します。これにより、ターゲットホスト上でサービスをインストール、特定、検証する方法を Omnitron に指示します：

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

管理対象外の外部ホストの場合は、`external: { host, ports }` を指定したスタックの `serviceOverride` を使用することをおすすめします（下記参照）。これによりプロビジョニングが無効になり、接続のみが構成されます。

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

ここにはサービスディスカバリーレイヤー（`consul` / `k8s` プロバイダーなど）はなく、ベアメタル設定はインストールとディスク上のレイアウトを記述します。稼働中の外部エンドポイントは `serviceOverrides.external` を介して接続されます。

### ホストパッケージの追跡 {#tracking-host-packages}

ホスト依存関係は、それを利用するベアメタルバリアント配下で宣言します。たとえば、システムの Tor プロキシを使用するサービスでは、ホストディストリビューションの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは `<VERSION_CODENAME>/main` バイナリチャネルを選択します。スコープ付きの `Signed-By` キーを指定してノード上に設定してください。リポジトリを指定しない場合、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` のような systemd 依存関係はサービスの起動順序を定義するものであり、パッケージバージョンの制約は持ちません。

`omnitron infra inspect <project>/<stack>` はローカルインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージのホールド、およびソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** でも同じ証跡を確認できます。スタックのプロビジョニングでは、バージョンを解決する前に非特権のプライベートな `0700` APT 状態ディレクトリでパッケージリストを更新します。プレビューには新しい推移的依存関係が一覧表示されます。プロビジョニングでは選択内容を再チェックし、削除、ダウングレード、他のインストール済みパッケージへの変更、または依存関係セットの変更を拒否します。パッケージのメンテナースクリプトによってサービスが再起動される場合があるため、稼働中のアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックは検査時およびプロビジョニング時に実行されます。デプロイメント間に更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを設定してください。

ディストリビューションパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`、`sha256`、オプションの `directory` を含むアーキテクチャごとの `archives[arch]`）を宣言します。プロビジョニングでは、ホストの Python 3.9+ ベリファイアを使用してアーカイブのダイジェストを検証し、実行可能ファイルを `/opt/omnitron/binaries/<name>/<version>` 配下に展開します。

Docker の `tor` プリセットは別個のパッケージライフサイクルを持ちます。その Alpine 3.24 エントリーポイントは、コンテナーにすでにパッケージがインストールされている場合も含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは、再起動されるまで現在のバイナリを保持します。システムプロキシとオニオンゲートウェイは個別に検査してください。

## コンテナーの状態 {#container-state}

`OmnitronInfra` RPC サービスは以下を公開します：

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` はこれを出力します。

ヘルス状態は、コンテナーが `running` の間のみ現在の Docker プローブ結果となります。停止中（stopped）、一時停止中（paused）、または再起動中（restarting）のコンテナーはライフサイクルステータスと `health: none` を報告し、前回の実行時に Docker が保存したプローブ結果が現在の判定として再利用されることはありません。`startedAt` および `healthCheck`（`{ completedAt, exitCode }`）は、コンテナーが `running` であり、`exitCode` が安全な整数（safe integer）で、かつナノ秒精度の比較によって `completedAt >= startedAt` が確認された場合にのみ `IStackInfraStatus['services'][name]` に設定されます。同じミリ秒内であっても、以前のコンテナーインスタンスからのプローブ結果は破棄されます。`healthCheck` は最後に完了したネイティブプローブの診断メタデータです（集約された `health` とは異なり、新しいプローブが完了していない間はポーリング間で同じ値が繰り返されることがあります）。Preservation アドミッションおよび `doctor`（`infra.health-probe`）は最新のネイティブプローブを強制します。現在の `(containerId, startedAt)` に対する最新の完了済みプローブが欠落している場合、古くなっている場合（デフォルトで 60 秒以上経過、または `interval + timeout` 超過）、あるいは失敗している場合（`exitCode !== 0` または `failingStreak > 0`）、Docker の集約 `healthy` 文字列だけでは不十分となります。Preservation プリフライトは、他の点では正常で変更のないコンテナー世代に古いプローブまたは失敗したプローブが残っている場合に `probe-pending` を報告し（起動後の受け入れ処理が観測期限内で待機できるようにします）、プローブの証跡を確立できない場合は `probe-unverified` でブロックします。終了エラー、OOM キル、およびその理由は `error` で引き続き参照できます。同じ読み取り結果が CLI、Console（**Not ready**）、およびトポロジーに供給されます。

ローカルの Docker デーモンが再起動された後、終了コード `255` で終了し保持されていた `always`/`unless-stopped` コンテナーは、兄弟コンテナーが 2 分以内に再起動された場合に自動的に復旧されます。また、リロードされたチェックアウトゲートウェイは、置換後のワーカーに対してマウントされたツリーと Lua バイトコードを検証します（古いバックエンドとの橋渡しには `omnitron stack revalidate --checkout-restart` または `xec update revalidate` を使用してください）。

## リコンサイルループ {#reconcile-loop}

デーモン内部では定期的なリコンサイラが実行されています。

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

リコンサイラは 30 秒ごとに実行されるほか、オンデマンド（`omnitron infra up` /
`infra down`）でも実行されます。

### 変更された宣言の適用 {#applying-changed-declarations}

プロジェクトの設定を再読み込みした後、停止または失敗したスタックを起動すると、
現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャおよび
受信側ノードは、同じプロビジョニングパスを通じてこのプランを適用します。既存の
オブザーバは再利用され、最初の宣言が永続的なキャッシュになることはありません。
すでに実行中のスタックを起動する操作はべき等性を保ち、設定変更をデプロイしません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックが変更された場合は、
通常の仕様リコンシリエーションが行われます。影響を受けるコンテナのみが再作成され、
変更のないサービスはネイティブ ID を保持します。名前付きボリュームもそのまま維持されます。
データベースまたはバケットのセットアップを変更すると、コンテナ仕様に変更がなくても
前回のレディネス結果が無効化され、必須のセットアップが再度成功する必要があります。
コンテナの置き換えは対象サービスを中断させる可能性があるため、変更された宣言を適用する前に
中断の計画を立て、データおよびスキーマの互換性を確認してください。

前回の定義を置き換える前に、完全な候補が解決されます。先行するヘルススイープ、
ネイティブリコンシリエーション、およびエンドポイントのクリーンアップが先にドレインされます。
同一スタックに対する並行のプロビジョニング、停止、所有権のリフレッシュ、または
バックエンドのハンドオフが、競合する操作を暗黙的に承認することはありません。
リトライに失敗した場合でも、診断と再試行のためにオブザーバと受け入れ済みの目標状態
（desired state）は保持されます。解決が無効な場合、前回の定義はそのまま維持されます。

宣言を削除するとそのオブザーバは解放されますが、該当するコンテナやそのデータは
削除**されません**。明示的な削除には、スタックが所有するリソースに対する通常の
レビュー済み停止パスが引き続き必要です。監視専用の所有権リフレッシュも分離されたままであり、
保持されているコンテナの仕様を変更することはできません。

ビルド後、`apps/omnitron` から
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
を実行すると、ネイティブの再構成、べき等リトライ、およびボリュームセンチネルを
保持した状態でのレビュー済み停止／起動を検証できます。このフィクスチャは
キャッシュ済みの `alpine:3.24` から 2 つの分離されたコンテナを使用し、ポートは公開せず、
検証後に自身のコンテナと一時ボリュームのみを削除します。

### 停止したコンテナが再び起動する仕組み {#a-container-you-stopped-comes-back}

これは運用担当者が最初に直面する挙動であり、別の事象と誤解しやすい点です。
**宣言されているにもかかわらず実行されていないサービスは、1 ティック以内に
再起動されます**。つまり、`docker stop` を実行してから最大 30 秒後には
停止が取り消されたように見えます。デーモンは `Service not running — auto-restarting`
というログを出力します。

インフラストラクチャに対して障害を再現しようとする前に、この仕様を把握しておくことが
重要です。`docker stop sample-dev-redis` はサービスを停止状態に維持するのではなく、
次のリコンシリエーションティックまでしか持続しません。コンテナ自身の
`RestartCount` は `0` のまま（Docker による再起動ではないため）である一方、
`StartedAt` は更新されます。これにより、Docker の再起動ポリシーと区別できます。
サービスを停止状態に維持するには、`omnitron infra down` を通じて停止するか
（これはリコンサイラが修正するドリフトではなく、宣言された意図として扱われます）、
デーモンが管理しない使い捨てコンテナを実行してください。

### 再試行を停止する条件 {#when-it-stops-trying}

再起動に失敗すると、30 秒から始まり上限 15 分まで倍増する指数バックオフに入ります。
実行中かつ **unhealthy** なコンテナのリカバリでも同じ遅延が使用され、新しいコンテナの
作成には成功したもののまだ健全になっていないケースを含め、すべての再作成試行が
カウントされます。`starting`、不明なヘルス状態、および作成呼び出しの成功だけでは、
リカバリ完了とはみなされません。実行中のコンテナが `healthy` として観測された場合
（またはネイティブプローブが宣言されていない場合）、必須のセットアップに失敗がなければ
遅延はクリアされます。バックオフの状態はデーモンの診断ログで確認できます。

unhealthy 状態からのリカバリには、以下のすべてが必要です。

- 同一の完全なコンテナ ID および `StartedAt` に対する、完了済みかつ失敗した
  個別の Docker プローブ結果（1 つのキャッシュ済み結果を再読み込みしても、
  別の失敗としてはカウントされません）。
- その unhealthy なコンテナインスタンスの最初の有効な観測から少なくとも 60 秒が
  経過しており、その期限以降に新たな失敗が発生していること。
- 最後のプローブが 60 秒以内のものであり、未来の日時や現在のコンテナ起動時刻より
  前でないこと。ネイティブな証跡が欠落または無効な場合、コンテナはそのまま維持され、
  リカバリが待機している理由がログに記録されます。
- リトライ遅延が満了しており、削除直前に最新のネイティブインスペクションが行われること。
  回復、再起動、または置き換えられたコンテナに対しては、その削除判断はキャンセルされます。

Docker 自身の `restarting` 状態は、ネイティブの再起動ポリシーに委ねられます。
自動ヘルスリカバリと通常のプロビジョニングは同じコンテナ単位の変更ロックを使用し、
監視の所有権がハンドオフされる前に両方がドレインされます。一致する Omnitron
割り当てラベルを持つ正確なネイティブ ID のみが削除可能です。プローブコマンドの出力は
`healthCheck` から除外され、メタデータには完了時刻と終了コードのみが含まれるため、
この診断フィールドを通じてコマンド出力が漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡とリトライ遅延が引き継がれます。
古いスナップショットをインポートすると新しい確認ウィンドウが開始されます。過去の
ポーリング回数では個別の失敗を証明できないためです。古いバックエンドへロールバックすると
そのバージョンのリカバリポリシーが復元され、新しい安全保証は維持されません。

Docker の実際のプローブタイムスタンプと経過猶予時間を検証するには、ビルド後に
`apps/omnitron` から `node test/runtime/native-health-recovery.mjs dist` を
実行します。このテストはキャッシュ済みの `alpine:3.24` イメージを 0.25 CPU・
32 MiB メモリ・ネットワーク／ポート／ボリュームなしの 1 つの使い捨てコンテナで使用し、
実際の失敗とリカバリを少なくとも 60 秒間観測した後、自身のコンテナのみを削除します。

## ファントムエンドポイント・ジャニタ {#phantom-endpoint-janitor}

クラッシュまたは削除されたアプリは、ステートストアに古い環境変数インジェクションを
残します。ファントムジャニタはこれらを次のように掃引します。

- 削除されたアプリからのみ参照されているエンドポイント → ファントムとしてマークされます。
- 保持ウィンドウを超えたファントムエンドポイントは、ステートストアから削除されます。
- 基盤となる Docker コンテナは、明示的に要求されない限り削除されません
  （運用担当者がデータを残しておきたい場合があるためです）。

## インフラストラクチャにおけるシークレット {#secrets-in-infrastructure}

サービスごとに `secrets` で宣言します。

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

`:` の前の文字列はテンプレート内で使用される論理名であり、`{ secret: 'X' }` は
デーモンの暗号化シークレットストア（`omnitron secret set X ...`）内のキーを
参照します。シークレットは**インジェクション時に**解決され、ディスクに書き込まれることは
決してありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックは、ネストされたプローブブロックの集合ではなく、判別された単一の
`{ type, target }` ペアです。

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

プローブには `http`、`tcp`、`command`、および `jsonrpc`（JSON-RPC 2.0
デーモンおよび RPC ノード向け）の 4 種類があります。インフラストラクチャゲートは
これらを使用して、依存アプリの起動ゲートをいつ解放するかを決定します。

### バウンデッド JSON-RPC プローブとプライベートプローブアカウント {#bounded-jsonrpc-probes}

JSON-RPC ヘルスチェックは、`boundedProbe: true` をオプトインしない限り、既存の
`CMD-SHELL` コマンドおよび `containerSpecHash` を保持します（明示的な
`docker.healthCheck` が常に優先されます）。`boundedProbe` を切り替えると不変の
Docker ヘルスチェックが変更されるため、有効化・無効化のどちらの方向でもレビュー済みの
コンテナ置き換えが必要になります（`--infrastructure preserve` は仕様の不一致を
拒否します）。

- **バジェット化されたタイムアウトと安全な `curl` フラグ:** 外側の Docker
  `timeout >= 2ms`（デフォルト `'10s'`）が必要です。Omnitron は総転送時間を
  Docker タイムアウトの 80%、接続タイムアウトをその半分（最大 `2s`、最小 `1ms`。
  例：`10s` → 接続 `2s`、`--max-time` `8s`）に設定し、
  `curl -q -sf --globoff --noproxy '*'`（`.curlrc`、プロキシ、URL グロブ展開を
  無効化）を実行します。`requireResult` がない場合は、外側のシェルを
  `exec curl ... --output /dev/null` で置き換えます。
- **厳格な JSON-RPC 2.0 検証（`requireResult: true`）:**
  `boundedProbe: true`、ならびにコンテナ内に `curl` 8.4+ と `jq` が必要です。
  レスポンスサイズを `--max-filesize 65536`（64 KiB）に制限し、curl 終了コード
  `0`、HTTP `200`、および単一の JSON-RPC 2.0 オブジェクト（`jsonrpc == "2.0"`、
  `id == "health"`、`error` フィールドなし、`has("result")`、`.result != null`
  — `false` や `0` は有効 — かつ有限数値）であることを検証します。`jq` が
  欠落している場合はプローブが失敗し、レスポンスボディとパースエラーは破棄されるため、
  プローブ出力が漏洩することはありません。
- **厳格なストリーミングプロファイル（`resultProfile: 'strict-v1'`）:** オプトインの
  強化設定であり、`boundedProbe: true`、`requireResult: true`、外側の Docker
  `timeout >= 1s`、POSIX `/bin/sh`、`curl` 8.4+、`jq` 1.7+（`--stream`）、GNU
  coreutils の `timeout`（`--foreground` なしのプロセスグループシグナル送信）、および
  終了した子孫プロセスを回収するコンテナ init が必要です。`curl` には Docker
  タイムアウトの 70%（`--max-filesize 65536`）が割り当てられ、80% に設定された
  独立の `LC_ALL=C timeout --signal=KILL` ウォッチドッグがプロセスグループ全体
  （ストールした `jq` パーサーを含む）を強制終了します。さらに、`jq -ne --stream`
  により、`jq` が値を統合する前に、重複したトップレベルのエンベロープフィールド
  （エスケープ表記や互いに素なオブジェクト値を含む）、ネスト深度 `> 64`、および
  非有限数／NaN が拒否されます。`resultProfile` を省略すると、既存の生成コマンドが
  バイト単位で完全に維持されます。
- **Vault プロビジョニング済みプローブ認証情報（`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`）:**
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  を使用して認証情報をプロビジョニングまたはローテーションします。これにより、
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の
  `0600` ファイル）が書き込まれます。`docker.volumes` で**親ディレクトリ**を
  読み取り専用（`readonly: true`。アトミックなローテーションをまたいで古い inode を
  固定してしまうため、ファイルへの直接バインドは絶対に使用しないでください）で
  マウントし、`probeNetrcFile: "<mountTarget>/health.netrc"`、
  `probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true` を設定して、
  インラインの `auth` は省略します。分離されたサービスグループでスタックオーバーライド
  `internalProbeAuth: 'basic' | 'digest'` を設定すると、`boundedProbe: true`、
  `requireResult: true`、`resultProfile: 'strict-v1'`、および
  `/run/probe/health.netrc` にマウントされた専用の読み取り専用 `probe-netrc`
  ボリュームが自動的に強制されます（このボリュームはコンテナ作成後にローカルの固定された
  `health.netrc` の inode からデータが投入され、ダイジェストやレシートに認証情報が
  書き込まれることはありません。インラインの `jsonrpc.auth` は禁止されます）。Cookie
  認証を使用するデーモンには、カスタムの `command` または `docker.healthCheck` が必要です。

## API ゲートウェイ統合 {#api-gateway-integration}

（プリセットまたはカスタムで）`gateway` が構成されている場合、Omnitron は
`configDir` の設定と自動生成されたアップストリームマップ（`gateway-render.ts`
および `presets/gateway-openresty.ts` によってレンダリングされます）から
OpenResty 設定を実体化します。

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

つまり、アプリプロセスのポートが変更されても、運用担当者が記述した nginx 設定を
変更する必要はありません。生成されたアップストリームマップが常に現在のロケーションを
指し示します。ローカルの Unix ドメインソケットへルーティングする場合は
`GATEWAY_UPSTREAM_TRANSPORT=unix` を設定してください。Omnitron は TCP
アップストリームで必要な場合にのみ、条件付きでホストの TCP ファイアウォールルールを開放します。

## ホスト所有のパブリック Ingress {#host-owned-public-ingress}

マルチテナントの本番 Linux ホスト向けに、`OmnitronInfra` はアプリケーションスタックやデーモン再起動から独立した 1 つのパブリック OpenResty コンテナを所有します。このコンテナには専用の `omnitron.host-ingress.*` ラベルが付与され、`omnitron.managed`、project、stack の各ラベルは意図的に省略されているため、スタックの破棄や通常の `infra down` によって選択されることはありません。状態および非公開の不変証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（制限の厳しいパーミッションでバックアップしてください）。公開処理では、`@sha256:...` ダイジェストで固定されたイメージに対する `--pull never`、Linux の `flock` ロック、および制限付きのコンテナリソース上限（`1` ワーカー、`1` CPU、`256 MiB` RAM、`64` PID、`64 MiB` tmpfs）を使用します。

ホストの設定は一度だけ行います（設定後の変更は不可であり、コントロールリスナーは `127.0.0.1` にのみバインドされます）。

```bash
omnitron --json infra ingress configure host.json
```

`host.json` では、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` 所有者タプルをキーとする compare-and-swap 世代管理を通じてルートを公開します（`expectedGeneration: null` は初回公開時のみ指定し、アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB` で、`1–128 MiB` の範囲に制限されます）。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 読み取り専用のステータス取得: `generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用のアドミッションチェック（所有権、予約ポート、スキーマ、証明書の SAN/鍵の一致を検証し、`nativeConfigValidated: false` を報告） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更せずに不変ステージングと実際の `nginx -t` を実行（`nativeConfigValidated: true`、`ownerRevision` を返却） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンク公開とループバック世代確認応答（`preparedOwnerRevision` および初回のレガシー `takeover` をサポート） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントを維持したまま、1 つの `(project, stack, app)` 所有者を削除 |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護しながら 1 つの所有者を `fromGeneration` にロールバック |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 番目のテナントが参加する前に、初回シーケンス 1 のレガシーオリジン引き継ぎをロールバック |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバック |

他のテナントに影響を与えずにデプロイ中の 1 つのテナントをメンテナンス状態にするには、ドメイン、TLS、および `reservedPorts` を維持したまま、locations を `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリ所有のホストネットワークオリジンからの初回移行では、最初の `validate`/`apply` で `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER `certificateSha256` プローブ）を指定します。`stack start --infrastructure preserve --dry-run` は、検証済みの前任コンテナを `retainedIngress` の下で追跡します。完全な `stack stop` は、ルートが取り下げられた後に元のプロジェクトの削除を完了できるようになり、後のサービング世代、アクティブなホストプロキシ、および退役した前任コンテナの ID を検証しつつ、不完全な停止中の自動再作成をブロックします。詳細は [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md) をご覧ください。

## ストレージルートとバッチ予約 {#storage-roots-and-batch-reservations}

ローカルボリュームや MinIO オブジェクトストレージを拡張する長時間実行ジョブは、空きディスク容量を奪い合う代わりに、コントローラー所有の SQLite 予約を通じて容量を調整できます。VM イメージ、バッキングストレージ、およびスクラッチディレクトリのインスタンスローカルなファイルシステム識別子（`device` + `inode`）は、`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` で保存します（初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` でシードでき、`SavedDaemonConfig.storageRoots` に永続化され、RPC デーモン設定には一切公開されません）。仮想ストレージルートが設定されたマネージドマスターデーモンでは、これらの同じルートによって [コントローラーメトリクスのリザーブ保護](./observability.md#metric-persistence-and-confirmation) も有効化されます。

共有のアドミッション、予算、および信頼済みワーカーアタッチメントのヘルパーは、以下の 3 つのパブリックサブパスで公開されています。

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`readStorageHeadroom`、`storageTopology`、`storageSuccessor`、`StorageJournalFullError`、および型 `StorageHeadroom`、`StoragePeak`、`StoragePeakHeadroom`、`StorageDeclineGuard`、`StorageDeclineGuardRequest`、`StorageDeclineRelease`、`StorageUnapprovedDecline`、`StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageJobKey`、`StorageRecovery`、`StorageObligation`）— 共有デバイス、マウントごとの上限、および VM/バッキング/スクラッチルート全体にわたるピーク増加量を予約し（`minio-data` では `2x` の増加を考慮）、最新の観測結果に対して各バッチを送信し（`OmnitronInfra.observeStorage`、`storageStatus`、`guardStorageDecline`、`reserveStorage`、`submitStorage`、`settleStorage`）、コントローラーの再起動をまたいで未処理のチケットを保持します。`StorageBatch` に `observedSettlement: true` を渡すと、`submitStorage`/`settleStorage` での厳密なディープチケット一致（`isDeepStrictEqual`）、ディスパッチ前の**すべて**のアクティブなホールドに対する完全な再チェック（最新の観測の実行中にいずれかのホールドが変更された場合は失敗）、および容量を解放する前に現在の所有者とトポロジに一致する最新の書き込み後観測（`settleStorage({ ticket, outcome, snapshot })`）が要求されます（レガシーコントローラーが返却されるリースで `observedSettlement: true` を省略した場合、`runStorageBatch` は保護なしの書き込みにフォールバックせず、未送信の予約をキャンセルして `{ state: 'reconcile', batch }` を返します）。`readStorageHeadroom(authority, policy, observation)`（オプションで第 4 引数 `peak: StoragePeak` を渡すことが可能）を呼び出すと、インベントリの更新や領域の予約を行わずに、アドミッションとまったく同じプール予算モデルを使用して、パッシブな所有者チェック済みベースラインヘッドルーム（`StorageHeadroom`）または計画ピーク統合ヘッドルーム（`requiredBytes`、`deficitBytes`、`fitsPeak` を含む `StoragePeakHeadroom`）を計算できます（`storageStatus({ ...scope, headroom: snapshotId })` は、所有者が保持するスナップショットとライブホールドのベースラインに対して `StorageStatus.headroom` をバインドします）。`storageTopology(snapshot)` および `storageSuccessor(previous, successor)` を使用すると、トポロジキーの検査やインスタンス切り替えをまたぐ新しい実行エポックの検証を行えます。バージョン管理されたバッチは、`reserveStorage` で 64 桁の 16 進数 `jobVersion` と `withdrawalDigest` を送信し（`withdrawalDigest` が設定されている場合は `snapshot.readyDecline === true` が必須）、要求・実行または精算の前に、`reserveStorage` と `submitStorage` の両方の後で `storageStatus` を介して `outstandingVersionDigest`、`withdrawalDigest`、および `outstandingTopology` を検証します。`withdrawalDigest` が設定されている場合、容量拒否（`insufficient` / `expired` を含む `paused_capacity`）、返却リースでの `observedSettlement: true` の欠落、またはディスパッチ前のチケット期限切れが発生すると、`declineReady` が取り下げを検証してリビジョンを進めるまで予約を保持し、`{ state: 'reconcile', batch }` を返します。ランタイム再起動の準備、ロールバックホールド、またはバックエンドのハンドオフの前に、`OmnitronDaemon` は `StorageAdmission.assertDrained()` を呼び出し、未精算のストレージホールドまたはアクティブな拒否ガードが残っている間はハンドオフを拒否します。応答が失われた場合は、再度精算または送信する前に `OmnitronInfra.storageStatus` を通じて調整を行ってください。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`、`RuntimeCopyRefused`）— ファイルシステムごとのリザーブ（容量の 1/64 を 1〜8 GiB の範囲にクランプ）および MinIO 書き込みヘッドルーム（不明サイズのパートには下限 1% プラス 1 GiB、既知サイズのパートには `2x`）を計算し、コピー作成前にリザーブチェックが拒否した際に `omnitron --json backend install` が出力する `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）を公開します。Console の **Containers → Check space** および `omnitron doctor --volumes-only` もこれらと同じマージンを読み取ります。
- **`@omnitron-dev/omnitron/storage-bootstrap`**（`startStorageBootstrap`、`StorageBootstrapOptions<Approval>`、`StorageExecutor<Approval>`）— 信頼済み所有者プロセス内に**新しい**専用の単一インスタンスのインストール済み `BootstrapProcess` を起動し、既存のワーカーに参加したりワーカーのエクスポートや設定からエグゼキューターを検出したりすることなく、インストール済み Titan インスタンスに単一クレームの `StorageExecutor` を 1 つアタッチします。厳密な 9 キーのオプションオブジェクト（元のアクティブエントリとしての `bootstrapPath`、`processName`、リリースエイリアスが `defineSystem().name` と異なる場合のオプションの `definitionName`、正確な `root` コンストラクタ、`entry.mode === 'bootstrap'` を持つライブ検証済み `InstalledRuntimeContext`、単一クレームの `executor`、non-nullish の `approval`、オプションの `recoveryId`、およびすべての起動境界で呼び出される `current()` の生存確認/リースチェック）を検証します。スタンバイ、`requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、マルチインスタンスプール、または `afterCreate` フックの欠落は拒否されます。`afterCreate(app, ModuleClass)` の前に `executor.prepareAttachment(app, root, approval, recoveryId)` を実行し、`finally` で常に `cancel()` を呼び出して `{ staged: true }` の場合は `attached` を待機し、`attached === true` が確認された場合にのみエグゼキューターを開いたまま維持し、拒否・失敗・`shutdown()` の際にはべき等な単一クローズのティアダウンを保証します。

### 信頼済みストレージジョブと有界ローカルジャーナル {#trusted-storage-jobs}

ワーカーのクラッシュが発生しても二重実行や予約済み容量の早期解放を起こさずに処理を継続する必要がある信頼済みスケジューラでは、`openStorageJournal` と `bindStorageJob` を組み合わせて使用します（[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md) を参照してください）。

- **ポリシーの固定（`StorageJobPolicy`）とカバレッジの事前チェック（`doctor --storage-job`）**:
  `project`、`stack`、`job`、`expectedOwner`、最大 `32` 個の一意な `(service, role)` 宛先（`role` は `'postgres-data' | 'postgres-wal' | 'minio-data'` のいずれか、64 桁の 16 進数 `containerId`、`startedAt`、絶対パスの `mount`、正の値の `maxBytes`）、および任意の `maxScratchBytes` を固定します。`'postgres-data'` の固定には、同じ `service` に対する対となる `'postgres-wal'` の固定が必須です（逆も同様です）。`omnitron --json doctor --storage-job <policy.json>`（`<= 128 KiB`、呼び出し元が所有し、リンクおよびグループ／その他ユーザーへの書き込み権限がないこと、`--compare-volumes` とは相互排他）を実行すると、容量の予約や書き込みの送信を行うことなく、1 回の `OmnitronInfra.observeStorage()` 呼び出しに対してポリシーのカバレッジを検証できます（1 始まりの宛先序数と `'scratch'` を含む `data.jobCoverage`、`writeVerified: false`、およびカバレッジが不完全な場合の検出結果 `infra.storage-job` が出力されます）。
- **ランタイムおよびファイルシステムの不変条件（`openStorageJournal`）**:
  `node:sqlite` を遅延読み込みし、**`enableDefensive` と `StatementSync.prototype.iterate` を備えた POSIX + `node:sqlite`** が必要です（テスト済みベースライン: **Node.js 24.13.0**）。ジャーナルパスは、`process.getuid()` が所有する `0700` ディレクトリ内にあり、シンボリックリンクを含まない正規パスでなければならず、単一リンクの `0600` ファイル（`umask 077` 推奨）と SQLite 外に保存された安定した 32 バイトの `integrityKey`（`close()` 時にゼロクリアされます）が必要です。プロビジョニング時に**1 回だけ** `create: true` を渡し、通常の起動時には省略してください。すべてのメタデータとスロットごとのレコードは固定幅でパディングされ、HMAC-SHA256 で封印されるため、終端状態の更新時に上限に達したデータベースのサイズが増えることはなく、平文のビジネス ID、所有者、マウント、またはハッシュがディスク上に記録されることもありません。
- **有界容量（`StorageJournalFullError`）**:
  `maxEntries` のデフォルトは累計 `1024` ID です（決済済みおよびロールバック済みのエントリを含みます）。`store.capacity()` は `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` を報告します。`maxEntries = 1024` の場合、`maxDatabaseBytes` は `8.25 MiB`（`(maxEntries + 32) * 8192`）、`settlementReserveBytes` は `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`）、`quotaBytes` は `25.75 MiB` です。ID の上限またはファイルシステムのクォータを使い切ると、`StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）がスローされます。
- **実行、取り下げ、およびフェンス保護付きリカバリ**:
  未確認の認可済み操作に対してのみ `store.approve(approval)` を呼び出し、返された `StorageJobKey` を永続化して、`jobs.run(key.id)` を実行します。`run(id)` は `observedSettlement: true` を使用し、実行前に現在の所有者、永続化されたジョブバージョン、取り下げ証明、およびストレージトポロジを検証し、結果が不確定な場合は `{ state: 'reconcile', batch }` を返します。再起動後は、`create: true` を指定せずにジャーナルを再度開き、`store.matchesApproval(reconstructed, savedKey)` を検証した上で `jobs.reconcile(savedKey.id)` を呼び出してください。`reconcile` は新しい作業の予約、送信、実行を決して行わず、`approve()` も呼び出しません。
  - **`StorageApproval.evidence` と読み取り専用の義務／クレーム参照**:
    任意の `evidence: { proofSha256, review }`（どちらも小文字の 64 桁 16 進数 SHA-256）を添付して、承認をスキーマ `'storage-job/2'` にバインドします（スロットの予約バイト数は `+192` となり、`matchesApproval` では完全一致が必須です。レガシーの承認は `'storage-job/1'` のままです）。未解決の証拠付き `StorageObligation`（期限切れだが未処理の予約を含む）を、発行、クレーム、送信、または決済を行わずに検査するには `store.readObligation(id, authority)`（`authority`: `storageStatus` + `observeStorage`）を使用します。また、所有者がチケットをクローズした後でもローカルの `{ deadlineMs, dispatched }` スナップショットを取得するには `store.readClaim(key, approval)` を使用します（有効期限が切れてもクレームが消去されることはなく、どちらの値もアプリケーションのコミットを証明するものではありません）。
  - **承認前拒否ガード（`OmnitronInfra.guardStorageDecline` および `TrustedJournal.declineUnapproved`）**:
    `approve()` がコミットされる前に候補を却下する場合は、`guardStorageDecline` を通じて永続的な名前空間排他ロック（`attemptId`、`guardId`、`owner`、`revision`、`versionDigest`、`topology`、および SHA-256 の `guardBinding` にバインドされた `StorageDeclineGuard`）を取得します。これにより、`result: 'declined-unapproved' | 'approval-won'` と `receiptDigest` を指定して解放される（または `recovery: { successor, fenceDigest }` の下で回収される）まで、`reserve`、`submit`、`declineReady`、および所有者の引き継ぎがブロックされます。ローカルジャーナルでは、`store.unapprovedKey(input)`、`store.declineUnapproved(input)`（`approve()` とアトミックに競合するよう、同じジャーナルスロットに終端状態 `'storage-job/declined-unapproved/1'` を書き込みます）、および `store.readUnapprovedDecline(input)` によって、応答が失われた場合でも承認前の拒否を記録および確認します。
  - **`store.declineReady(options: StorageDeclineOptions)`**:
    未クレームの `'ready'` エントリをアトミックに `'withdrawn'`（`StorageJobEntry['state']`）へ遷移させ、`storageStatus({ ...scope, declineId })`（`declineCheck: { id, released, sampledAfterMs }`）を確認します。取り下げ観測の `measuredAt` が `sampledAfterMs`（所有者クロック）より厳密に大きいことを要求し、以前の `approval-won` ガードがあれば `release?: Readonly<StorageDeclineRelease>` 経由でバインドし、`settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` を送信します。そして、コントローラがアプリケーションレシートなしで `revision + 1` に `declined` を記録したことを確認した後にのみ `true` を返します（`StorageJobJournal.withdrawalDigest?` が証明ダイジェストを提供します）。確認応答が欠落している場合、義務は未解決のまま維持されます。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**:
    予期せぬ所有者の喪失後、厳密に新しい `successor` 実行グラント（より高いエポックかつ同一のルートポリシーダイジェスト）の下で、コミット済み・期限切れ・送信済み・バージョン管理済みであることが証明されたジョブに対する緊急の単一試行決済を行います。`readFence(key)` が `StorageRecovery`（`outcome: 'committed'`、`successor`、64 桁 16 進数 `fenceDigest`）を返すこと、`successor` の下でチケット期限切れ後に 2 回の新しい観測を行うこと、ストレージトポロジが変更されていないことが必要であり、台帳に永続的な `minimumEpoch` 下限を記録します。

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## 保持されたインフラストラクチャバインディング {#retained-infrastructure-bindings}

レガシーなホスト所有のインフラストラクチャ（`postgres`、`minio`、`nominatim`）からスタックを移行する場合、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は、双方向の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとしてローカルの Unix ソケット上で実行されます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 双方向シーリング用のカストディアン公開鍵 ID を出力します |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | レビュー済みのレガシーバインディングチケットを、正確な宣言ダイジェストに対して承認します |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みのバインディングカプセルを新しい出力ファイルへ封印または適用します |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前に承認されたバインディングチケットを取り消します |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニングします |
| `omnitron infra down` | 所有されているスタンドアロンコンテナを、観測された Docker ID に基づいて停止および削除します。ボリュームは保持されます。レガシーな `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測済みコンテナとセットアップを表示します |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログを末尾から追跡表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 登録済みスタックのマイグレーションをレビュー・実行・検査します（`--release --ledger` を指定して準備されたローカルリリースマイグレーションを含む）。または、スタンドアロンワークスペースのマイグレーションスクリプトを依存関係順に実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 所有されているスタンドアロンコンテナを再作成し、既存のボリュームを再利用します。 |

1 台のホスト上で複数のスタックが同じサービスを実行している場合は、所有するスタックを明示的に選択してください。CLI はプロジェクトとスタックのラベルを照合し、検査されたコンテナを ID で開きます。スコープ対象のアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開いてコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完全なリファレンス: [CLI / インフラストラクチャ](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ------- | ----- | --- |
| アプリが「waiting for infrastructure」で停止する | 必須サービスが異常状態またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を増やす |
| `omnitron infra up` がポート競合を報告する | 2 つのスタックが同じポートを奪い合っている | スタック設定で `portOffsets` を使用する |
| リコンサイラがコンテナを再作成し続ける | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行する |
| アプリにファントム環境変数が残る | 古いサービス宣言がクリーンアップされていない | ファントムジャニターが自動的に処理するため、保持期間経過後に再実行する |
| ヘルスチェックは通るがアプリが接続できない | ネットワークファイアウォール／Docker ネットワークの不一致 | コンテナが正しいネットワーク上にあるか確認し、`omnitron infra logs <service>` をチェックする |

## アンチパターン {#anti-patterns}

- **アプリコード内に `DATABASE_URL` をハードコードすること。** このサブシステムの存在意義は環境変数を注入することにあります。`process.env.DATABASE_URL` を読み取ってください。
- **必須サービスで `critical: true` を省略すること。** これがないと、データベースの準備ができる前にアプリが起動して激しくクラッシュします。デフォルトは `true` なので、そのままにしてください。
- **DB オフセットなしで dev と staging の間で `redis` インスタンスを共有すること。** キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースを消去するためにコンテナリセットを使用すること。** リセットは名前付きボリュームを保持します。内容を変更するには、データベース自体のレビュー済みメンテナンス手順を使用してください。
- **環境テンプレートにシークレットをリテラルとして埋め込むこと。** `${secret:X}` テンプレートを使用してください。注入時にデーモンが復号します。
- **リゾルバを迂回して Docker Compose を手書きすること。** `omnitron.config.ts` との乖離により、リコンサイラのスラッシングが発生します。

## プロビジョニング前の準備状態 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これは観測処理であり、アプリケーションフックのドライラン実行ではありません。ポートを予約したり新しい所有者を登録したりすることなく、プロビジョニング時と同じリゾルバを使用してローカルのインフラストラクチャプランを解決します。

自動的に推論されるデータベースおよびバケットの要件は、明示的なポートや認証情報の上書きがあっても維持されます。同じコンテナに対して競合する宣言がある場合、最初のアプリケーションの仕様を暗黙的に選択するのではなく、プランを拒否します。無効なサービスプリセットが指定された場合は、別のレガシープランにフォールバックするのではなく解決に失敗します。カバレッジについては[Console の準備状態レポート](./console.md#stacks)、自動化については[CLI 終了コード](./cli.md#stack-management)を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` の記述場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` メソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体の位置づけ
