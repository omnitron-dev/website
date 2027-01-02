---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# インフラストラクチャ {#infrastructure}

Omnitronは、インフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。
アプリケーションは必要なもの（Postgresデータベース、Redisインスタンス、カスタムのブロックチェーンデーモンなど、あらゆるもの）を宣言します。
所有するスタックは不足しているサービスをプロビジョニングし、接続パラメーターを解決して、アプリケーション起動時にそれらを注入します。
ノード割り当てや外部管理スタックは、それらのサービスの別コピーをプロビジョニングすることなく、明示的な接続設定を使用します。

配置とバインディングを検査するには、[トポロジワークスペース](./topology.md)を使用してください。
クロスノード修復、リソース認識型の配置、およびデータリカバリは[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナを単体でプロビジョニングするだけでは、これらの保証は実装されません。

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
- `infrastructure-gate.ts` — レディネスバリア（依存関係が健全になるまでアプリ起動をブロック）
- `phantom-endpoint-janitor.ts` — 無効な解決結果のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイム契約
- `types.ts` — パブリック型定義
:::

## 2つの宣言レイヤー {#two-layers-of-declaration}

| レイヤー | 宣言内容 | 場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステムレイヤーは「ポート5432でこれらのデータベースを持つPostgresを実行する」と定義し、
アプリレイヤーは「これらの環境変数を使用して `main` データベースへのアクセスが必要である」と定義します。
リゾルバーがこの2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の発見は、アプリケーションが何を必要とするかに答えるものです。これは、すべてのノードにその依存関係をプロビジョニングしたりマイグレーションを実行したりする権限を付与するものではありません。
スタックの `infrastructureOwnership` がその責任を宣言します：

| モード | 責任 |
| --- | --- |
| `stack`（デフォルト） | スタックは発見された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングしてそれらのマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当ては、コントローラーが提供する接続設定を使用してアプリケーションを起動します。その `managedOrigin` がソースプロジェクト/スタックを識別します |
| `external` | スタックは、明示的に設定された既存のサービスに対してアプリケーションを起動します。外部オペレーターがプロビジョニングとマイグレーションを所有します |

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

コントローラーは引き続きソーススタックのインフラストラクチャに対して責任を負います。
そのノード割り当てを再起動しても、アプリケーション要件を新しい `sample/deployed` コンテナとして再解釈したり、デフォルトのデータベース/Redisエンドポイントに置き換えたり、マイグレーションを再実行したりしてはなりません。
生成された割り当ては、解決済みのアプリケーション設定とその明示的なソースバインディングを保持します。
これはOmnitronのプロビジョニングおよびマイグレーションステージを規定するものであり、アプリケーションが所有する起動フックは引き続きアプリケーション独自の設定に従い、同じ所有権ポリシーを尊重する必要があります。

非所有モードはローカルアプリケーション割り当てにのみ適用され、コントローラーのリモート/クラスタースタックには適用されません。
これらはスタックレベルのインフラストラクチャ宣言および `serviceOverrides` を拒否し、他のスタックに属するエコシステムのデフォルトを無視します。アプリケーションの接続は明示的に指定してください。
一部の依存関係のみが外部にある場合、所有スタックは引き続きサービスごとの外部オーバーライドを使用できます。
所有権の診断機能は、これらのケースを利用不可なDockerデーモンと区別します。
外部のレディネスは、適切なチェックによってエンドポイントの到達可能性、認証情報、およびスキーマが検証されるまで**不明（unknown）**のままです。プロビジョニングをスキップすることは、データベースの準備が整っていることの証明にはなりません。

所有権のリフレッシュにより、スタックが非所有になった際に不要になったインプロセスモニターを解放できます。
これにより、コンテナの停止や削除、ボリュームの変更、またはマイグレーションの実行は行われません。
`managedOrigin` を持つが明示的な所有権モードを持たないレガシー割り当ては、移行されるまでフェイルクローズします。
バインドされていない古い生成設定は名前から識別できないため、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは実行中のノードを遡及的に修正しません。

`--keep-infrastructure` を指定したメンテナンス停止では、永続的な保持ポリシーも維持されます。
レビュー済みの保持起動（preservation start）は、プロビジョニングやセットアップ・マイグレーションの再実行を行わずに既存のネイティブリソースを再チェックします。
通常の起動や自動起動はこのポリシーをバイパスできません。
保持されたリリースを再開する際は、[保持されたインフラストラクチャでの再起動](./cli.md#restart-with-preserved-infrastructure)に従ってください。個別にレビューされた調整（reconciliation）は、それらの変更が意図されている場合にのみ選択してください。

## レディネスには必須サービスのセットアップが含まれます {#readiness-includes-required-service-setup}

実行中のコンテナ、成功したネイティブヘルスプローブ、および完了したサービスセットアップはそれぞれ別の事実です。Omnitronはこれら3つすべてを保持します。
`postProvision` を持つプリセットは、インフラストラクチャが準備完了（ready）になる前に正常に完了する必要があります。
PostgreSQLデータベースの作成と必須拡張機能、および匿名アクセスを無効にしたMinIOバケットの作成は必須のセットアップです。
部分的な成功ではスタックが準備完了を報告することは許可されず、診断情報によって失敗した宣言が特定されます。

セットアップ状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用してください。
ConsoleのContainersおよびスタックインフラストラクチャにも同じ証跡が表示されます。
Dockerヘルス列は引き続きネイティブプローブの結果であり、セットアップ失敗の隣に `healthy` と表示されることがあります。
`pending` はセットアップが完了していないことを意味し、`ready` は観測されたコンテナ世代での完了を確認し、`failed` にはその理由が含まれます。
セットアップ観測が欠落している場合は**未検証（not verified）**となります。古いデーモンやネイティブのみのリストではセットアップの成功を証明できません。
ローカルデーモンが利用できない場合、スコープなしの `infra status` はネイティブのみのデータをラベル付けします。

`--stack` を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev` を指定すると、コントローラーはパブリックプロジェクトとスタックを解決し、登録済みの所有権ラベルによってローカルコンテナを選択します。
リモートまたはクラスタースタックの場合、応答はそのノードから取得されます。
0個のサービスを報告するノードは、インベントリを報告しなかったノードとは別に識別されます。
ノードごとのカバレッジが不完全な場合はゼロ以外の終了コードを返し、応答したノードからの行を保持します。
コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブヘルスが許可する限り、制限付きバックオフで再試行されます。
これにより、それ以外の点で健全なコンテナが再起動されることはありません。
新しいコンテナID、再起動時刻、または変更されたセットアップ宣言により、以前の確認は無効になります。
バックエンドのハンドオフでは観測結果が保持され、ネイティブポーリングによって失敗したセットアップが消去されることはありません。
古いバックエンドでは、ロールバック後にこれらの新しいセットアップ診断は強制されません。

カスタムプリセットフックはべき等（idempotent）であり、必須ステップが失敗した場合は例外をスローする必要があります。
PostgreSQLの拡張機能は、選択したイメージ内に存在している必要があります。
MinIOセットアップの再試行では、古い設定で作成されたバケットであっても `anonymous=none` が復元されます。
セットアップエラーはTitan診断を使用し、テキストを制限する前に既知のサービス認証情報をマスク（redact）します。
インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションヘルスを証明するものではありません。それらには個別のチェックがあります。

ネイティブ回帰チェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュされたPostgreSQLおよびMinIOプリセットイメージが必要です。
これはネットワークや公開ポートのないプライベートコンテナのみを、制限されたCPU/メモリとメモリバックドデータで作成し、終了後にそれらのコンテナを正確に削除します。

## エコシステムレイヤー — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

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

- **プリセット短縮形** — `{ preset: 'postgres', config?: {...} }`。
  プリセットレジストリが完全な `IServiceRequirement` に展開します。
- **完全な要件** — カスタムサービス向けの直接的な `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | タイプ | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 設定可能な拡張機能、データベース、バージョン |
| `redis` | cache | `6379` | 設定可能なmaxmemoryポリシー |
| `minio` | storage | `9000`（API）、`9001`（コンソール） | バケット、クォータ、public/private |
| `openresty` | gateway | `8080` | `configDir` をマウント、ホットリロード可能なLua |
| `tor` | daemon | 設定可能 | Hidden Serviceのサポート |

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

## アプリレイヤー — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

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

リゾルバーはこれをエコシステムレベルの宣言とマージし、アプリごとの環境変数注入を生成します。

### 短縮形ブール値 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有Postgres内にこのアプリ用のデータベースを1つ自動作成し、`DATABASE_URL` を注入 |
| `"database": { "dialect": "mysql" }` | ダイアレクトのヒント（プリセットアーキテクチャは代替をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | 共有Redisコンテナ内でRedis DBインデックスを自動割り当てし、`REDIS_URL` を注入 |
| `"s3": true` | 共有MinIO上のデフォルトバケット（`image` / `docker.image` で固定されていない限り、同梱のMinIO Dockerfileからビルド） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated` および `redis.dedicated` は将来の互換性のためにTypeScriptインターフェース上に存在しますが、リゾルバーによって**読み取られません** — スタック内のすべてのアプリは1つのPostgreSQLコンテナ（個別のデータベース）と1つのRedisコンテナ（個別のDBインデックス）を共有します。アプリに分離されたサーバーが必要な場合は、別のスタックまたは明示的な `serviceOverrides.external` ホストを使用してください。

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセットを超えたインフラストラクチャを必要とするアプリの場合は、`infrastructure: { <name>: {...} }` の下に完全な `IServiceRequirement` を宣言します。

## `IServiceRequirement` — 汎用的な形式 {#iservicerequirement--the-universal-shape}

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
| `${port:<name>}` | 指定されたポート名の解決済みポート |
| `${secret:<name>}` | 実行時に復号化されたシークレット値 |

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

アプリは起動時に、リテラルな `SEARCH_URL=http://localhost:9200` と `SEARCH_API_KEY=<decrypted value>` を受け取ります。

### ネットワークモード {#network-modes}

`networkMode` により、1つの宣言で環境ごとに異なるプロビジョニングを行えます：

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

スタックレベルまたは環境変数経由で `networkMode` を設定すると、リゾルバーが一致するバリアントを選択します。
スタックのオーバーライドによって、すでにデフォルトの `networkMode` を宣言しているサービスの `networkMode` を切り替える場合、アクティブなプロビジョナー（`docker` または `bareMetal`）に対して宣言されたバリアントが必要となり、ベースブロックに存在するすべてのコマンドまたはテンプレートフィールド（Dockerの場合は `command`/`entrypoint`、ベアメタルの場合は `unitTemplate`/`configTemplate`/`installCommand`）は、元のネットワークのコマンドを暗黙的に継承するのではなく、バリアントまたはオーバーライドによって明示的に指定する必要があります。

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

**インフラストラクチャゲート**（`infrastructure-gate.ts`）は、すべての `critical: true` サービスが健全になるまでアプリの起動をブロックします。非クリティカルなサービスはベストエフォートで処理されます。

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — プロビジョニングを無効にし、既存のサーバーを指定します。
- `docker: { ... }` — Docker 設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `startupTimeout?: number` — 起動完了のタイムアウト期限（ミリ秒）をオーバーライドします。
- `critical?: true` — このスタックにおいて、オプションのサービスを必須に昇格させます。アプリスコープのオーバーライド（`app/service`）では、共有の `critical: true` を緩和することはできません。
- `internalProbeAuth?: 'basic' | 'digest'` — `/run/probe/health.netrc` にマウントされた専用の読み取り専用 `probe-netrc` ボリュームを使用して、[境界付き JSON-RPC ヘルスプローブ](#bounded-jsonrpc-probes)を強制します（`boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`、インラインの `jsonrpc.auth` なし）。アプリスコープのオーバーライドでは、共有の `internalProbeAuth` を変更できません。
- `disabled: true` — このスタックではこのサービスを完全にスキップします。

オーバーライドは、`<appName>/<serviceName>` キーを使用してアプリスコープにすることもできます。

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker プロバイダー {#docker-provider}

`dev` / `test` スタックでは Docker がデフォルトです。プロバイダーは次の処理を行います。

1. イメージをプルします（ローカルに存在しない場合）。
2. コンテナネットワークが存在しない場合は作成します。
3. 宣言されたポート、ボリューム、環境変数でコンテナを起動します。
4. コンテナが正常になるまで（または `startupTimeout` まで）Docker のヘルスチェックをポーリングします。
5. リゾルバーに `ContainerState` を報告します。

コンテナのライフサイクルは調整（reconcile）されます。プロバイダーは宣言されたサービスが実行中のコンテナと一致しているかを定期的に検証し、構成から逸脱したコンテナは再起動され、孤立したコンテナは削除されます。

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

`volumes` は配列ではなく**マップ**（`name → path | spec`）であり、コンテナの環境変数は `env` ではなく `environment` である点に注意してください。`privileged` や `capabilities` フィールドはありません。

#### 分離された内部サービスグループ {#isolated-internal-service-groups}

`docker.network: { name: '<group>', internal: true }` を設定すると、サービスは所有権ラベル（`omnitron.network-group`、`omnitron.network-id`）付きの `omni-internal-<sha256([project, stack, group])>` という名前のスタックローカルな分離された Docker ブリッジに参加します。通常のネットワークや短縮された Docker ネットワーク ID は、内部グループへの参加が拒否されます。内部サービスでは厳格な強化（ハードニング）が適用されます。

- **無人の自動再起動および権限昇格の禁止:** `restart` のデフォルトは `'no'` であり `'no'` が必須となります（また、保持された終了コード 255 の無人再起動は無効になります）。`critical` を `false` にすることはできず、`extraHosts`、`docker.sock` マウント、ホスト名前空間、および権限昇格は禁止され、公開リスナーはループバックのみ（`127.0.0.1`）に制限されます。
- **明示的なポート公開（`publishPorts`）:** ループバックリスナーを、重複しない名前付きポートの空でないリストに制限します。アプリケーションの環境変数テンプレート `${port:<name>}` は公開されたポートのみを参照でき、コンテナのヘルスチェックは引き続き内部コンテナポートを使用し、アプリスコープのオーバーライドでは共有の `publishPorts` リストを削除または拡張することはできません。
- **Rootless プライベートボリュームの固定:** 新しい名前付きボリュームは、ローカルの rootless Docker エンジン（`name=rootless`）上の空の `_data` ディレクトリからのみ割り当てられ、`omnitron.volume-owner`、新規の UUIDv4 である `omnitron.volume-creation`、および検証済みの先行コンテナの再作成時にのみ引き継がれる SHA-256 の `omnitron.internal-volumes` レシートを記録します。
- **ワーカーの監視:** コントローラーは `managedServiceGroups` をノード割り当てに伝播し、起動前にコンテナ、プロセス、およびエンドポイントの ID を固定し、そのアプリ内の監視対象プロセスを強制的に `critical: true` に設定して、`RUNTIME_CONTEXT.observeInternalGroup(group)` を公開します（すべてのワーカーとその起動リリースがオンラインであることが確認された場合にのみ `workersReady: true` を返します）。詳細は [Orchestrator — 内部サービス監視](./orchestrator.md#internal-service-group-observation) を参照してください。

### コンテナのリソース制限 {#container-resource-limits}

`docker.resources` は、同じアロケーターを通じてサービスコンテナおよび Docker アプリケーションに適用されます。

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

メモリサイズには Docker の 2 進接頭辞単位（binary units）を使用します。正の RAM 上限または予約量は少なくとも 6 MiB である必要があり、予約量は 0 以外のハードリミットを超えることはできません。予約量はハードキャップではなくソフトターゲットです。メモリまたは CPU に 0 を指定するとその制限は解除されます（スワップは構成されません）。CPU 値は有限かつ非負であり、ナノ CPU 単位で正確に表現可能である必要があります。共有メモリサイズに 0 を指定すると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が存在する場合、`docker.resources.shmSize` をオーバーライドします。

検証はネットワーク、ボリューム、またはコンテナの作成前に実行されます。作成後、Omnitron は CPU クォータのオーバーライドを含む実際の Docker `HostConfig` を確認します。望ましい仕様（desired-spec）ラベルだけでは制限が適用されている証拠にはなりません。この同じ監視処理は、インフラストラクチャの調整（reconciliation）およびハンドオフの受け入れ（adoption）にも組み込まれています。

**既存のデプロイ:** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持している場合がありました。現在、調整（reconciliation）ではステートフルなサービスを含め、それらのコンテナを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージピン、および実際の上限を確認してください。バックエンドのハンドオフでは、一致しないインフラストラクチャを暗黙的に受け入れるのではなく拒否する必要があります。再作成が必要な場合、置換後のコンテナ ID が期待されます。既存の名前付きボリュームは再利用されますが、コンテナの置換によりサービスは中断されます。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

名前付きボリュームはオンデマンドで作成され、コンテナの再起動後も保持されます。バインドマウントはホストのパスをそのまま読み取ります。

## ベアメタルプロバイダー {#bare-metal-provider}

`prod` スタック（または Docker を使用したくない環境）では、ベアメタルのプロビジョニングヒントを宣言します。これにより、ターゲットホスト上でサービスをインストール・検出・検証する方法を Omnitron に指示します。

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

管理対象外の外部ホストの場合は、`external: { host, ports }` を指定したスタックの `serviceOverride` を使用することを推奨します（下記参照）。これによりプロビジョニングが無効になり、接続の配線のみが行われます。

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

ここにはサービスディスカバリー層（`consul` や `k8s` プロバイダーなど）はありません。ベアメタル設定ではインストールとディスク上のレイアウトを記述します。稼働中の外部エンドポイントは `serviceOverrides.external` 経由で接続されます。

### ホストパッケージの追跡 {#tracking-host-packages}

ホストの依存関係は、それを利用するベアメタルバリアント配下に宣言します。たとえば、システムの Tor プロキシを使用するサービスは、ホストディストリビューションの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは `<VERSION_CODENAME>/main` バイナリチャネルを選択します。スコープ限定の `Signed-By` キーを使用してノード上に構成してください。リポジトリを指定しない場合は、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` のような systemd 依存関係はサービスの起動順序を指定するものであり、パッケージバージョンの制約は持ちません。

`omnitron infra inspect <project>/<stack>` はローカルインデックスを読み取り、インストール済みバージョン、候補バージョン、パッケージの保留（hold）、およびソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** から同じ証跡を確認できます。スタックのプロビジョニングでは、バージョンを解決する前に非特権のプライベートな `0700` APT 状態ディレクトリでパッケージリストを更新します。プレビューには新しい推移的依存関係がすべて一覧表示されます。プロビジョニングは選択結果を再確認し、削除、ダウングレード、他のインストール済みパッケージへの変更、または依存関係セットの変更を拒否します。パッケージメンテナースクリプトがサービスを再起動する可能性があるため、稼働環境でのアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックは検査時およびプロビジョニング時に実行されます。デプロイ間に更新が必要な場合は、ホスト上でスケジュールされたパッチメンテナンスを構成してください。

ディストリビューションパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`、`sha256`、オプションの `directory` を含むアーキテクチャごとの `archives[arch]`）を宣言します。プロビジョニングではアーカイブのダイジェストを検証し、ホストの Python 3.9+ ベリファイアを使用して `/opt/omnitron/binaries/<name>/<version>` 配下に実行ファイルを展開します。

Docker の `tor` プリセットには別個のパッケージライフサイクルがあります。その Alpine 3.24 エントリポイントは、コンテナにすでにパッケージがインストールされている場合も含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは、再起動されるまで現在のバイナリを保持します。システムプロキシと onion ゲートウェイは個別に検査してください。

## コンテナの状態 {#container-state}

`OmnitronInfra` RPC サービスは以下を公開します。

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

`omnitron infra status` / `omnitron infra ps` がこれを出力します。

ヘルス状態は、コンテナが `running` の間のみ現在の Docker プローブ結果となります。停止中、一時停止中、または再起動中のコンテナは、そのライフサイクル状態と `health: none` を報告します。前回の実行時に Docker が保存したプローブ結果は現在の判定として再利用されません。`IStackInfraStatus['services'][name]` の `startedAt` および `healthCheck`（`{ completedAt, exitCode }`）は、コンテナが `running` であり、`exitCode` が安全な整数で、かつナノ秒精度の比較で `completedAt >= startedAt` が確認された場合にのみ設定されます。同じミリ秒内であっても、以前のコンテナインスタンスからのプローブは破棄されます。`healthCheck` は最後に完了したネイティブプローブの診断メタデータです（集約された `health` とは別のものであり、新しいプローブが完了するまではポーリング間で同じ値が繰り返されることがあります）。保持（preservation）の受け入れ判定および `doctor`（`infra.health-probe`）は最新のネイティブプローブを強制します。現在の `(containerId, startedAt)` に対する最新の完了済みプローブが欠落している場合、古い場合（デフォルトで 60 秒または `interval + timeout` を超過）、または失敗している場合（`exitCode !== 0` または `failingStreak > 0`）、Docker の集約文字列 `healthy` だけでは不十分となります。保持のプリフライトチェックでは、他の点では正常で変更のないコンテナ世代に古いまたは失敗したプローブが残っている場合に `probe-pending` を報告し（起動後の受け入れ判定が監視期限内で待機できるようにします）、プローブの証跡を確立できない場合は `probe-unverified` でブロックします。終了失敗、OOM キル、およびその理由は引き続き `error` で確認できます。この同じ読み取り結果が CLI、Console（**Not ready**）、およびトポロジーに供給されます。

ローカルの Docker デーモン再起動後、終了コード `255` で終了した保持済みの `always`/`unless-stopped` コンテナは、兄弟コンテナが 2 分以内に再起動された場合に自動的に復旧されます。また、リロードされたチェックアウトゲートウェイは、マウントされたツリーおよび Lua バイトを置換ワーカーと照合して検証します（古いバックエンドを橋渡しするには `omnitron stack revalidate --checkout-restart` または `xec update revalidate` を使用してください）。

## リコンサイルループ {#reconcile-loop}

デーモン内では定期的なリコンサイラーが動作しています。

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

リコンサイラーは 30 秒ごとに実行されるほか、オンデマンド（`omnitron infra up` /
`infra down`）でも実行されます。

### 変更された宣言の適用 {#applying-changed-declarations}

プロジェクトの設定を再読み込みした後、停止中または失敗したスタックを起動すると、
現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャーと受信側ノードは、
同じプロビジョニングパスを通じてこのプランを適用します。既存のオブザーバーは再利用され、
最初の宣言が永続的なキャッシュになることはありません。すでに実行中のスタックを起動する操作は
引き続き冪等であり、設定変更はデプロイされません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックが変更された場合は、
通常の仕様リコンサイルが行われます。影響を受けるコンテナのみが再作成され、変更のないサービスは
ネイティブの識別情報を維持します。名前付きボリュームはそのまま維持されます。データベースや
バケットのセットアップを変更すると、コンテナ仕様が変更されていなくても以前のレディネス結果が無効になり、
必須のセットアップが再度成功する必要があります。コンテナの置き換えは影響を受けるサービスを中断させる
可能性があるため、変更された宣言を適用する前にその中断を計画し、データやスキーマの互換性を確認してください。

以前の定義を置き換える前に、完全な候補が解決されます。先行するヘルススイープ、ネイティブ
リコンサイル、およびエンドポイントのクリーンアップが先にドレインされます。同時実行中の
プロビジョニング、停止、所有権の更新、またはバックエンドのハンドオフは、同じスタックに対する
競合する操作を暗黙的に承認することはできません。リトライが失敗した場合でも、診断と再試行のために
オブザーバーおよび承認済みの望ましい状態が保持されます。解決が無効な場合は、以前の定義がそのまま維持されます。

宣言を削除するとオブザーバーは解放されますが、そのコンテナやデータは削除**されません**。
明示的な削除を行うには、スタックが所有するリソースに対して通常のレビュー済み停止パスを実行する
必要があります。また、監視専用の所有権更新も分離されており、保持されているコンテナの仕様を変更することはできません。

ビルド後に `apps/omnitron` から `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
を実行すると、保持されたボリュームセンチネルを用いたネイティブ再構成、冪等なリトライ、およびレビュー済みの
停止／起動を検証できます。このフィクスチャは、キャッシュされた `alpine:3.24` から 2 つの分離された
コンテナを使用し、ポートは公開せず、検証後に自身のコンテナと一時ボリュームのみを削除します。

### 停止したコンテナが自動的に再起動する仕組み {#a-container-you-stopped-comes-back}

これは運用者が最初に遭遇する分岐であり、別の現象と誤認しやすい点です。
**宣言されたサービスが実行中でない場合、1 ティック以内に再び起動されます** — 停止してから
最大 30 秒後には、`docker stop` が取り消されたように見えます。デーモンは
`Service not running — auto-restarting` というログを出力します。

インフラストラクチャに対して障害を再現しようとする前に知っておくべき点として、
`docker stop sample-dev-redis` はサービスを停止し続けるのではなく、次のリコンサイルティックまでの
間しか有効ではありません。コンテナ自身の `RestartCount` は `0` のまま（Docker による再起動ではないため）
である一方、`StartedAt` が更新されるため、Docker の再起動ポリシーによるものと見分けることができます。
サービスを停止状態に保つには、`omnitron infra down` を通じて停止するか（これはリコンサイラーが
修正すべきドリフトではなく宣言された意図として扱われます）、デーモンが管理しない使い捨てのコンテナを実行してください。

### 再試行を停止する条件 {#when-it-stops-trying}

再起動に失敗するとエクスポネンシャルバックオフに入ります。待機時間は 30 秒から始まり、
上限の 15 分まで倍増していきます。実行中の **unhealthy** なコンテナの復旧でも同じ遅延が使用され、
作成には成功したものの新しいコンテナが healthy になっていない場合を含め、すべての再作成の試みが
カウントされます。`starting`、不明なヘルス状態、および作成呼び出しの成功だけでは復旧とはみなされません。
実行中のコンテナが `healthy` と観測され（またはネイティブプローブを宣言しておらず）、必須のセットアップに
失敗がない場合、遅延はクリアされます。バックオフの状態はデーモンの診断ログで確認できます。

unhealthy 状態からの復旧には、以下のすべてが必要です。

- 同一の完全なコンテナ ID および `StartedAt` に対する、完了して失敗した異なる Docker
  プローブ結果（キャッシュされた 1 つの結果を再読み込みしても、別の失敗としてはカウントされません）。
- その unhealthy なインスタンスの最初の有効な観測から少なくとも 60 秒が経過しており、
  その期限以降に新しい失敗が発生していること。
- 最後のプローブが 60 秒より古いものではなく、未来の日付でも現在のコンテナ開始時刻より前でもないこと。
  ネイティブの証跡が欠落または無効な場合は、コンテナをそのまま残し、復旧を待機している理由をログに記録します。
- 削除の直前に、リトライ遅延が満了していること、および最新のネイティブインスペクションが行われていること。
  コンテナが復旧、再起動、または置換された場合、その削除決定はキャンセルされます。

Docker 自身の `restarting` 状態は、Docker ネイティブの再起動ポリシーに委ねられます。自動ヘルス復旧と
通常のプロビジョニングは同じコンテナ単位の変更ロックを使用し、どちらも監視所有権がハンドオフされる前に
ドレインされます。一致する Omnitron 割り当てラベルを持つ正確なネイティブ ID のみが削除可能です。
プローブコマンドの出力は `healthCheck` から除外されており、メタデータには完了時刻と終了コードのみが
含まれるため、この診断フィールドを通じてコマンド出力が漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡とリトライ遅延が引き継がれます。古いスナップショットを
インポートすると新しい確認ウィンドウが開始されます。過去のポーリング回数だけでは個別の失敗を証明できないためです。
古いバックエンドへロールバックすると、そのバージョンの復旧ポリシーが復元され、新しい安全保証は維持されません。

Docker の実際のプローブタイムスタンプと経過猶予時間を検証するには、ビルド後に `apps/omnitron` から
`node test/runtime/native-health-recovery.mjs dist` を実行してください。このテストは、0.25 CPU、
32 MiB メモリ、ネットワーク・ポート・ボリュームなしの 1 つの使い捨てコンテナでキャッシュ済みの
`alpine:3.24` イメージを使用します。少なくとも 60 秒間、実際の失敗と復旧を観測した後、自身のコンテナのみを削除します。

## ファントムエンドポイント・ジャニター {#phantom-endpoint-janitor}

クラッシュまたは削除されたアプリは、状態ストアに古い環境変数インジェクションを残します。
ファントムジャニターはこれらを掃き出します。

- 削除されたアプリのみから参照されているエンドポイント → ファントムとしてマークされます。
- 保持ウィンドウより古いファントムエンドポイントは、状態ストアから破棄されます。
- 基盤となる Docker コンテナは、明示的に要求されない限り削除されません
  （運用者がデータを残しておきたい場合があるため）。

## インフラストラクチャにおけるシークレット {#secrets-in-infrastructure}

サービスごとに `secrets` を介して宣言します。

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

`:` の前の文字列はテンプレートで使用される論理名であり、`{ secret: 'X' }` は
デーモンの暗号化シークレットストア内のキー（`omnitron secret set X ...`）を参照します。
シークレットは**インジェクション時に解決され**、ディスクに書き込まれることはありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックは、ネストされたプローブブロックの集合ではなく、
判別可能な単一の `{ type, target }` ペアです。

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

プローブタイプは `http`、`tcp`、`command`、および `jsonrpc`（JSON-RPC 2.0 デーモンおよび
RPC ノード向け）の 4 種類です。インフラストラクチャゲートはこれらを使用して、依存するアプリの
スタートゲートをいつ解放するかを決定します。

### 境界付き JSON-RPC プローブとプライベートプローブアカウント {#bounded-jsonrpc-probes}

JSON-RPC ヘルスチェックは、`boundedProbe: true` をオプトインしない限り、既存の `CMD-SHELL` コマンドと
`containerSpecHash` を維持します（明示的な `docker.healthCheck` は常に優先されます）。`boundedProbe` を
切り替えると不変の Docker ヘルスチェックが変更されるため、どちらの方向の変更でもレビュー済みのコンテナ置換が
必要になります（`--infrastructure preserve` は仕様の不一致を拒否します）。

- **予算配分されたタイムアウトと安全な `curl` フラグ:** 外側の Docker の `timeout >= 2ms`
  （デフォルトは `'10s'`）が必要です。Omnitron は総転送時間を Docker タイムアウトの 80%、
  接続タイムアウトをその半分（上限 `2s`、最小 `1ms`。例: `10s` → 接続 `2s`、`--max-time` `8s`）に
  割り当て、`curl -q -sf --globoff --noproxy '*'`（`.curlrc`、プロキシ、URL グロビングを無効化）を
  実行します。`requireResult` がない場合、外側のシェルを `exec curl ... --output /dev/null` で置き換えます。
- **厳格な JSON-RPC 2.0 検証（`requireResult: true`）:** コンテナ内に `boundedProbe: true`、
  `curl` 8.4 以降、および `jq` が必要です。レスポンスサイズの上限を `--max-filesize 65536`（64 KiB）に
  制限し、curl の終了コード `0`、HTTP `200`、および単一の JSON-RPC 2.0 オブジェクト（`jsonrpc == "2.0"`、
  `id == "health"`、`error` フィールドなし、`has("result")`、`.result != null` — `false` と `0` は有効 —
  かつ有限数値）であることを検証します。`jq` が存在しない場合プローブは失敗し、レスポンスボディと
  パースエラーは破棄されるためプローブ出力が漏洩することはありません。
- **厳格なストリーミングプロファイル（`resultProfile: 'strict-v1'`）:** オプトインのハードニング設定であり、
  `boundedProbe: true`、`requireResult: true`、外側の Docker `timeout >= 1s`、POSIX `/bin/sh`、
  `curl` 8.4 以降、`jq` 1.7 以降（`--stream`）、GNU coreutils `timeout`（`--foreground` なしの
  プロセスグループシグナル送信）、および終了した子孫プロセスを回収するコンテナ init が必要です。`curl` には
  Docker タイムアウトの 70%（`--max-filesize 65536`）が割り当てられ、80% 地点で動作する独立した
  `LC_ALL=C timeout --signal=KILL` ウォッチドッグが（ストールした `jq` パーサーを含め）プロセスグループ全体を
  終了させます。また、`jq -ne --stream` は、`jq` が値を統合してしまう前に、重複したトップレベルエンベロープ
  フィールド（エスケープ表記や分離されたオブジェクト値を含む）、`> 64` のネスト深度、および非有限数／NaN を
  拒否します。`resultProfile` を省略した場合、既存の生成コマンドがバイト単位でそのまま維持されます。
- **Vault プロビジョニング済みプローブ認証情報（`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`）:**
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  を使用して認証情報をプロビジョニングまたはローテーションします。これにより、
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600` ファイル）が
  書き込まれます。`docker.volumes` には（アトミックローテーションを跨いで古い inode を固定してしまう直接の
  ファイルバインドではなく）**親ディレクトリ**を読み取り専用（`readonly: true`）でマウントし、
  `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、
  `boundedProbe: true` を設定して、インラインの `auth` は省略してください。分離されたサービスグループでは、
  スタックオーバーライド `internalProbeAuth: 'basic' | 'digest'` を設定すると、`boundedProbe: true`、
  `requireResult: true`、`resultProfile: 'strict-v1'`、および `/run/probe/health.netrc` にマウントされる
  専用の読み取り専用 `probe-netrc` ボリューム（ダイジェストやレシートに認証情報を書き込むことなく、コンテナ作成後に
  固定されたローカルの `health.netrc` inode から設定されます。インラインの `jsonrpc.auth` は禁止されます）が
  自動的に強制されます。Cookie 認証を使用するデーモンには、カスタムの `command` または `docker.healthCheck` が必要です。

## API ゲートウェイ統合 {#api-gateway-integration}

`gateway`（プリセットまたはカスタム）が設定されている場合、Omnitron は `configDir` と自動生成された
アップストリームマップ（`gateway-render.ts` および `presets/gateway-openresty.ts` によってレンダリングされます）
から OpenResty 設定を具象化します。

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

これにより、アプリプロセスのポートが移動しても、運用者が記述した nginx 設定を変更する必要がなくなります。
生成されたアップストリームマップが常に現在の場所を指すためです。ローカルの Unix ドメインソケットへ
ルーティングする場合は `GATEWAY_UPSTREAM_TRANSPORT=unix` を設定してください。Omnitron は
TCP アップストリームで必要な場合にのみ、条件付きのホスト TCP ファイアウォールルールを開放します。

## ホスト所有のパブリック Ingress {#host-owned-public-ingress}

マルチテナントの本番 Linux ホスト向けに、`OmnitronInfra` はアプリケーションスタックやデーモンの再起動とは独立して、単一のパブリック OpenResty コンテナを所有します。このコンテナには専用の `omnitron.host-ingress.*` ラベルが付与され、`omnitron.managed`、project、および stack ラベルは意図的に省略されているため、スタックの解体や通常の `infra down` で選択されることはありません。状態とプライベートのイミュータブルな証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（制限の厳しいパーミッションでバックアップしてください）。公開処理では、`@sha256:...` ダイジェストで固定されたイメージに対して `--pull never` を使用し、Linux の `flock` ロックおよび制限付きコンテナリソース（`1` ワーカー、`1` CPU、`256 MiB` RAM、`64` PID、`64 MiB` tmpfs）を適用します。

ホストの設定は一度だけ行います（設定後の変更は不可で、制御リスナーは `127.0.0.1` にのみバインドされます）。

```bash
omnitron --json infra ingress configure host.json
```

`host.json` では、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` 所有者タプルをキーとしたコンペア・アンド・スワップ（compare-and-swap）方式の世代管理を通じてルートを公開します（`expectedGeneration: null` は初回公開時のみ指定し、アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB` で `1–128 MiB` の範囲内となります）。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 読み取り専用ステータス：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用のアドミッションチェック（所有権、予約済みポート、スキーマ、証明書 SAN と鍵の一致を確認し、`nativeConfigValidated: false` を報告します） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更せずにイミュータブルなステージングと実際の `nginx -t` を実行します（`nativeConfigValidated: true`、`ownerRevision` を返します） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンク公開とループバックによる世代確認応答を行います（`preparedOwnerRevision` および初回のレガシー `takeover` をサポートします） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントを維持したまま、1 つの `(project, stack, app)` 所有者を削除します |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護された状態で 1 つの所有者を `fromGeneration` にロールバックします |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 つ目のテナントが参加する前に、最初のシーケンス 1 のレガシーオリジン引き継ぎをロールバックします |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバックします |

他のテナントに影響を与えずにデプロイ中に 1 つのテナントをメンテナンス状態にするには、そのドメイン、TLS、および `reservedPorts` を保持したまま、locations を `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリ所有のホストネットワークオリジンからの初回移行では、最初の `validate` / `apply` 時に `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER の `certificateSha256` プローブ）を指定します。`stack start --infrastructure preserve --dry-run` は、検証済みの前任コンテナを `retainedIngress` の下で追跡します。完全な `stack stop` は、ルートが撤回された後に元のプロジェクトの削除を完了できるようになり、不完全な停止中の自動再作成をブロックしながら、後続のサービング世代、アクティブなホストプロキシ、および廃止された前任者の ID を検証します。詳細は [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md) を参照してください。

## ストレージルートとバッチ予約 {#storage-roots-and-batch-reservations}

ローカルボリュームや MinIO オブジェクトストレージを拡張する長時間実行ジョブは、空きディスク容量を競合する代わりに、コントローラーが所有する SQLite 予約を通じて容量を調整できます。VM イメージ、バッキングストレージ、およびスクラッチディレクトリに対するインスタンスローカルのファイルシステム ID（`device` + `inode`）は、`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` で保存します（初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` でシードでき、`SavedDaemonConfig.storageRoots` の下に永続化され、RPC デーモン設定では公開されません）。仮想ストレージルートが設定されたマネージドマスターデーモンでは、これと同じルートによって[コントローラーメトリクス予約保護](./observability.md#metric-persistence-and-confirmation)も有効になります。

共有のアドミッション、バジェット、および信頼済みワーカーのアタッチ用ヘルパーは、次の 3 つのパブリックサブパスで公開されています。

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`readStorageHeadroom`、`storageTopology`、`storageSuccessor`、`storageRecoveryDigest`、`StorageJournalFullError`、および型 `StorageHeadroom`、`StoragePeak`、`StoragePeakHeadroom`、`StorageDeclineGuard`、`StorageDeclineGuardRequest`、`StorageDeclineRelease`、`StorageUnapprovedDecline`、`StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageRecoveryPermit`、`StorageRecoveryReceipt`、`StorageRecoveryGuardRequest`、`StorageCommitReceipt`、`StorageCommitReadOptions`、`StorageJobKey`、`StorageRecovery`、`StorageObligation`）— 共有デバイス、マウントごとの上限、および VM/バッキング/スクラッチルート全体でのピーク増加量を予約し（`minio-data` では `2x` の増加を考慮）、最新の観測結果に対して各バッチを送信し（`OmnitronInfra.observeStorage`、`storageStatus`、`guardStorageDecline`、`guardStorageRecovery`、`readStorageRecovery`、`reserveStorage`、`submitStorage`、`settleStorage`、`acknowledgeStorageCommit`）、コントローラーの再起動を跨いでも未完了のチケットを保持します。`StorageBatch` に `observedSettlement: true` を渡すと、`submitStorage` / `settleStorage` におけるチケットの厳密な深い等価性（`isDeepStrictEqual`）チェック、ディスパッチ前の**すべて**のアクティブなホールドの完全な再確認（最新の観測実行中にホールドが変更された場合は失敗）、および容量解放前の現在の所有者とトポロジに一致する書き込み後の最新観測（`settleStorage({ ticket, outcome, snapshot })`）が必須となります（レガシーコントローラーが返却されたリースに `observedSettlement: true` を含めない場合、`runStorageBatch` は保護されていない書き込みへフォールバックせず、未送信の予約をキャンセルして `{ state: 'reconcile', batch }` を返します）。`readStorageHeadroom(authority, policy, observation)`（オプションで第 4 引数 `peak: StoragePeak` を指定可能）を呼び出すと、インベントリを更新したり領域を予約したりすることなく、アドミッションとまったく同じプールバジェットモデルを使用して、所有者確認済みのパッシブなベースライン余裕容量（`StorageHeadroom`）または計画ピークとの合算余裕容量（`requiredBytes`、`deficitBytes`、`fitsPeak` を含む `StoragePeakHeadroom`）を計算できます（`storageStatus({ ...scope, headroom: snapshotId })` は、所有者が保持するスナップショットとライブのホールドベースラインに対して `StorageStatus.headroom` をバインドします）。`storageTopology(snapshot)` および `storageSuccessor(previous, successor)` を使用すると、トポロジキーの検査やインスタンス切り替え時の新しい実行エポックの検証を行えます。バージョン管理されたバッチは `reserveStorage` 時に 64 桁の 16 進数である `jobVersion` と `withdrawalDigest` を送信し（`withdrawalDigest` が設定されている場合は `snapshot.readyDecline === true` が必須）、要求/実行または決済の前に `reserveStorage` と `submitStorage` の両方の後に `storageStatus` 経由で `outstandingVersionDigest`、`withdrawalDigest`、および `outstandingTopology` を検証します。`withdrawalDigest` が設定されている場合、容量拒否（`insufficient` / `expired` を含む `paused_capacity`）、返却リースでの `observedSettlement: true` 欠落、またはディスパッチ前のチケット有効期限切れが発生すると、`declineReady` が撤回を検証してリビジョンを進めるまで、予約を保持したまま `{ state: 'reconcile', batch }` を返します。ランタイム再起動の準備、ロールバックホールド、またはバックエンド引き継ぎの前に、`OmnitronDaemon` は `StorageAdmission.assertDrained()` を呼び出し、ストレージホールド、アクティブな拒否またはリカバリガード、あるいは未確認の `retainCommit` 決済（`commits.pending`）が未決済のまま残っている間は引き継ぎを拒否します。応答が失われた後は、再度決済または送信する前に `OmnitronInfra.storageStatus` 経由で照合してください。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`、`RuntimeCopyRefused`）— ファイルシステムごとの予約領域（容量の 1/64 を 1–8 GiB の範囲にクランプ）および MinIO 書き込み余裕容量（下限 1% に加え、サイズ不明パートは 1 GiB、サイズ既知パートは `2x`）を計算し、コピー作成前の予約チェックで拒否された際に `omnitron --json backend install` が送出する `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）を公開します。Console の **Containers → Check space** および `omnitron doctor --volumes-only` も同じマージン値を読み取ります。
- **`@omnitron-dev/omnitron/storage-bootstrap`**（`startStorageBootstrap`、`StorageBootstrapOptions<Approval>`、`StorageExecutor<Approval>`）— 既存のワーカーに参加したり、ワーカーのエクスポートや設定からエグゼキュータを探索したりすることなく、信頼済み所有者プロセス内で**新しい**専用の単一インスタンスのインストール済み `BootstrapProcess` を起動し、単一クレームの `StorageExecutor` を 1 つインストール済み Titan インスタンスにアタッチします。厳格な 9 キーのオプションオブジェクト（元のアクティブエントリとしての `bootstrapPath`、`processName`、リリースエイリアスが `defineSystem().name` と異なる場合のオプションの `definitionName`、正確な `root` コンストラクタ、`entry.mode === 'bootstrap'` を持つライブ検証済みの `InstalledRuntimeContext`、単一クレームの `executor`、non-nullish の `approval`、オプションの `recoveryId`、およびすべての起動境界で呼び出される `current()` 生存/リースチェック）を検証します。スタンバイ、`requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、マルチインスタンスプール、または `afterCreate` フックの欠落は拒否されます。`afterCreate(app, ModuleClass)` の前に `executor.prepareAttachment(app, root, approval, recoveryId)` を実行し、`{ staged: true }` の場合は常に `finally` で `cancel()` を呼び出して `attached` を待機し、`attached === true` が確認された場合にのみエグゼキュータを開いたまま維持し、拒否・失敗・`shutdown()` 時のべき等な単一クローズの解体を保証します。

### 信頼済みストレージジョブと有界ローカルジャーナル {#trusted-storage-jobs}

二重実行や予約済み容量の早期解放を行わずにワーカーのクラッシュを乗り切る必要がある信頼済みスケジューラーでは、`openStorageJournal` と `bindStorageJob` を組み合わせて使用します（[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md) を参照してください）。

- **ポリシーのピン留め（`StorageJobPolicy`）とカバレッジの事前検証（`doctor --storage-job`）**:
  `project`、`stack`、`job`、`expectedOwner`、最大 `32` 個の一意な `(service, role)` 宛先（`role` は `'postgres-data' | 'postgres-wal' | 'minio-data'`、64桁の16進数 `containerId`、`startedAt`、絶対パスの `mount`、正の値の `maxBytes`）、および任意の `maxScratchBytes` をピン留めします。`'postgres-data'` のピン留めには同じ `service` に対する対になる `'postgres-wal'` のピン留めが必要であり、その逆も同様です。`omnitron --json doctor --storage-job <policy.json>`（`<= 128 KiB`、呼び出し元が所有、リンクおよびグループ／ワールドへの書き込み権限なし、`--compare-volumes` とは排他）を実行すると、領域の予約や書き込みの送信を行わずに 1 回の `OmnitronInfra.observeStorage()` 呼び出しに対してポリシーのカバレッジを検証できます（1始まりの宛先序数、`'scratch'`、`writeVerified: false` を含む `data.jobCoverage`、およびカバレッジが不完全な場合の検出結果 `infra.storage-job` を返します）。
- **ランタイムおよびファイルシステムの不変条件（`openStorageJournal`）**: `node:sqlite` を遅延読み込みし、**POSIX + `enableDefensive` および `StatementSync.prototype.iterate` を備えた `node:sqlite`** が必要です（テスト済みベースライン：**Node.js 24.13.0**）。ジャーナルパスは、`process.getuid()` が所有する `0700` ディレクトリ内のシンボリックリンクを含まない正規パスであり、`0600` の単一リンクファイル（`umask 077` 推奨）と、SQLite の外部に保存された安定した 32 バイトの `integrityKey`（`close()` 時にゼロクリア）を備えている必要があります。プロビジョニング時に**一度だけ** `create: true` を渡し、通常の起動時には省略してください。すべてのメタデータとスロットごとのレコードは固定長パディングおよび HMAC-SHA256 で封印されるため、終端状態の更新によって容量上限に達したデータベースが肥大化することはなく、平文のビジネス ID、所有者、マウントパス、ハッシュがディスク上に現れることもありません。
- **有界容量（`StorageJournalFullError`）**: `maxEntries` のデフォルトは生涯 ID 数 `1024` です（精算済みおよびロールバック済みのエントリを含みます）。`store.capacity()` は `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` を報告します。`maxEntries = 1024` の場合、`maxDatabaseBytes` は `8.25 MiB`（`(maxEntries + 32) * 8192`）、`settlementReserveBytes` は `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`）、`quotaBytes` は `25.75 MiB` となります。ID バジェットまたはファイルシステムクォータを使い切ると、`StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）がスローされます。
- **実行、取り下げ、およびフェンス付きリカバリ**: これまで未処理の認可済み操作に対してのみ `store.approve(approval)` を呼び出し、返された `StorageJobKey` を永続化して `jobs.run(key.id)` を実行します。`run(id)` は `observedSettlement: true` を使用し、実行前に現在の所有者、永続化されたジョブバージョン、取り下げ証明、およびストレージトポロジーを検証し、不確実な結果となった場合は `{ state: 'reconcile', batch }` を返します。再起動後は、`create: true` を指定せずにジャーナルを再度開き、`store.matchesApproval(reconstructed, savedKey)` を検証してから `jobs.reconcile(savedKey.id)` を呼び出してください。`reconcile` は新しい作業の予約、送信、実行を決して行わず、`approve()` も呼び出しません。
  - **`StorageApproval.evidence` と読み取り専用の義務／クレーム参照**: 任意の `evidence: { proofSha256, review }`（どちらも小文字64桁16進数の SHA-256）を付与すると、承認をスキーマ `'storage-job/2'` にバインドできます（予約済みスロットバイト `+192`、また `matchesApproval` では完全一致が必須となります。レガシー承認は `'storage-job/1'` のままです）。発行、クレーム、送信、または精算を行わずに未解決の証拠付き `StorageObligation`（期限切れだが未処理の予約を含む）を検査するには `store.readObligation(id, authority)`（`authority`: `storageStatus` + `observeStorage`）を使用し、所有者がチケットをクローズした後でもローカルの `{ deadlineMs, dispatched }` スナップショットを取得するには `store.readClaim(key, approval)` を使用します（期限切れによってクレームが消去されることはなく、どちらの値もアプリケーションのコミットを証明するものではありません）。
  - **承認前拒否ガード（`OmnitronInfra.guardStorageDecline` および `TrustedJournal.declineUnapproved`）**: `approve()` がコミットされる前に候補を却下する場合、`guardStorageDecline`（`attemptId`、`guardId`、`owner`、`revision`、`versionDigest`、`topology`、および SHA-256 `guardBinding` にバインドされた `StorageDeclineGuard`）を介して永続的な名前空間排他を取得し、`result: 'declined-unapproved' | 'approval-won'` と `receiptDigest` によって解放されるまで（または `recovery: { successor, fenceDigest }` の下で回収されるまで）、`reserve`、`submit`、`declineReady`、および所有者引き継ぎをブロックします。ローカルジャーナルでは、`store.unapprovedKey(input)`、`store.declineUnapproved(input)`（`approve()` とアトミックに競合するよう同じジャーナルスロットに終端状態 `'storage-job/declined-unapproved/1'` を書き込みます）、および `store.readUnapprovedDecline(input)` により、応答が失われた場合でも承認前の拒否を記録・確認できます。
  - **`store.declineReady(options: StorageDeclineOptions)`**: 未クレームの `'ready'` エントリをアトミックに `'withdrawn'`（`StorageJobEntry['state']`）へ遷移させ、`storageStatus({ ...scope, declineId })`（`declineCheck: { id, released, sampledAfterMs }`）を確認します。取り下げ観測の `measuredAt` が `sampledAfterMs`（所有者クロック）より厳密に大きいことを要求し、`release?: Readonly<StorageDeclineRelease>` を介して先行する `approval-won` ガードをバインドし、`settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` を送信して、コントローラーがアプリケーションレシートなしで `revision + 1` に `declined` を記録したことを確認した後にのみ `true` を返します（`StorageJobJournal.withdrawalDigest?` が証明ダイジェストを提供します）。確認応答が欠落している場合、義務は未解決のまま維持されます。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` と排他的リカバリセッション割り当て（`guardStorageRecovery` / `readStorageRecovery`）**: 予期せぬ所有者喪失の後、厳密に新しい `successor` 実行グラント（より高いエポックおよび同一のルートポリシーダイジェスト）の下で、コミット済みであることが証明された期限切れ・送信済み・バージョン付きジョブに対する緊急の単一試行精算を行います。`readFence(key)` が `StorageRecovery`（`outcome: 'committed'`、`successor`、64桁の16進数 `fenceDigest`、およびリカバリセッションが割り当てられた場合は `permitDigest`）を返すこと、`successor` の下でチケット期限切れ後に2つの新しい観測が行われること、ストレージトポロジーが変更されていないことが必要であり、台帳に永続的な `minimumEpoch` 下限が記録されます。リカバリ中に受信セッションが作成される場合は、`OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })` を呼び出す前に新しい UUIDv4 と完全な `StorageRecoveryPermit`（小文字 SHA-256 `effectDigest` と完全精度の `sessionDigest` を含む）を永続化し、`readStorageRecovery(permit)` を通じて `state: 'assigned'` と `storageRecoveryDigest(permit)` を確認し、`readFence(key)` に `permitDigest` をバインドして `store.recoverCommitted` に `permit` を渡し（`recoveryAcquiredMs` より厳密に後の観測が必要です）、`state: 'settled'` を確認して受信側で永続化した後、`readStorageRecovery(permit)` が `state: 'released'` を報告するまで精算後の新しい観測を用いて `{ action: 'release', permit, recovery, snapshot }` で解放します。リカバリガードが有効な間は、アドミッション、拒否ガード、`declineReady`（`declineCheck` は保留されます）、および所有者引き継ぎはブロックされたままとなり、並行するリカバリリーダーはパッシブ状態に留まります。
  - **保持コミットレシート（`retainCommit: true`、`store.readCommitted`、`acknowledgeStorageCommit`）**: **新しい**ジャーナルで、`StorageJobPolicy` と `openStorageJournal` の両方に `retainCommit: true` を設定してオプトインします（ポリシーシールとジョブバージョンが変更され、`snapshot.commitReceipts === true` および `proofSha256` + `review` を含む `StorageApproval.evidence` が必要になります）。コントローラーは、実行中の保持ホールドおよび未確認の精算全体で共有される **256** 個のコミットスロットのうち 1 つを予約します（満杯時はエビクションなしで `reason: 'busy'`、`resource: 'commit limit'` を伴う `paused_capacity` となります。ロールバックまたはキャンセルでスロットが解放される一方、通常のコミットはアトミックに精算ダイジェストへ置き換わり、確認応答されるまで `assertDrained()` をブロックします）。後続のバッチが開始された後や所有者のクラッシュ後（明示的な `successor` グラントあり）であっても、`store.readCommitted({ key, approval, authority, successor? })` は 2 回のパッシブな完全一致キー `storageStatus` チェック（最新の容量サンプルを変更せずに実行）と 2 回の独立した `readReceipt` チェックを実行し、`{ key, outcome: 'committed', settledRevision, successor?, proofSha256, review }` を返します。まずローカルのアプリケーショントランザクションをコミットし、その後に `authority.acknowledgeStorageCommit(receipt)` を直列に呼び出してください（応答が失われた場合は、スコープごとに最後の正確な ACK のみを再送します）。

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

## 保持インフラストラクチャバインディング {#retained-infrastructure-bindings}

レガシーのホスト所有インフラストラクチャ（`postgres`、`minio`、`nominatim`）からスタックを移行する際、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は、双方向の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとしてローカル Unix ソケット経由で実行されます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 双方向シーリング用のカストディアン公開鍵 ID を出力します |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | レビュー済みのレガシーバインディングチケットを、その正確な宣言ダイジェストに対して承認します |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みのバインディングカプセルを新しい出力ファイルに封印または適用します |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前に承認されたバインディングチケットを取り消します |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニングします |
| `omnitron infra down` | 観測された Docker ID に基づいて、所有するスタンドアロンコンテナを停止・削除します。ボリュームは保持されます。レガシーの `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測済みコンテナとセットアップを表示します |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログをリアルタイムに追跡します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を一度実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 登録済みスタックのマイグレーションをレビュー、実行、または検査します（`--release --ledger` を用いた準備済みローカルリリースマイグレーションを含む）。あるいはスタンドアロンのワークスペースマイグレーションスクリプトを依存関係順に実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis) を参照してください。 |
| `omnitron infra reset --yes` | 所有するスタンドアロンコンテナを再作成し、既存のボリュームを再利用します。 |

1 つのホスト上に同じサービスを持つ複数のスタックがある場合は、所有スタックを明示的に選択してください。CLI はプロジェクトとスタックのラベルを照合し、検査されたコンテナを ID で開きます。スコープ指定されたアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開いてコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完全なリファレンス：[CLI / インフラストラクチャ](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ---- | ---- | ------ |
| アプリが "waiting for infrastructure" のまま停止する | 必須（critical）サービスが異常またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を引き上げる |
| `omnitron infra up` でポート競合が報告される | 2つのスタックが同じポートを奪い合っている | スタック設定で `portOffsets` を使用する |
| Reconciler がコンテナを再作成し続ける | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行する |
| アプリに不要な環境変数（ファントム環境変数）が残る | 古いサービス宣言がクリーンアップされていない | Phantom Janitor が自動的に処理するため、保持期間後に再実行する |
| ヘルスチェックは成功するがアプリが接続できない | ネットワークファイアウォールまたは Docker ネットワークの不一致 | コンテナが正しいネットワーク上にあるか確認し、`omnitron infra logs <service>` を確認する |

## アンチパターン {#anti-patterns}

- **アプリコード内に `DATABASE_URL` をハードコーディングする。** このサブシステムの本来の目的は、これを自動注入することにあります。`process.env.DATABASE_URL` を読み取るようにしてください。
- **必須サービスで `critical: true` を省略する。** これがないと、データベースの準備が整う前にアプリが起動し、重大なクラッシュを引き起こします。デフォルトは `true` ですので、そのままにしておいてください。
- **DB オフセットなしで dev と staging 間で `redis` インスタンスを共有する。** キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースのクリアにコンテナのリセットを使用する。** リセットは名前付きボリュームを保持します。内容を変更するには、データベース固有のレビュー済みメンテナンス手順を使用してください。
- **環境変数テンプレートにシークレットをリテラルとして埋め込む。** `${secret:X}` テンプレートを使用してください。注入時にデーモンが復号します。
- **リゾルバーを迂回して Docker Compose を手書きする。** `omnitron.config.ts` との乖離により、Reconciler のスラッシングが発生します。

## プロビジョニング前の準備状況確認 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これは状況確認（observation）であり、アプリケーションフックのドライラン実行ではありません。プロビジョニングと同じリゾルバーを使用してローカルインフラストラクチャ計画を解決しますが、ポートの予約や新しいオーナーの登録は行いません。

自動的に推論されたデータベースおよびバケットの要件は、明示的なポートまたは認証情報の上書き設定があっても維持されます。同じコンテナに対する競合する宣言がある場合は、最初のアプリケーションの仕様を暗黙的に選択するのではなく、計画を拒否します。無効なサービスプリセットが指定された場合、別のレガシープランにフォールバックするのではなく、解決に失敗します。対象範囲については [Console の準備状況レポート](./console.md#stacks)、自動化については [CLI の終了コード](./cli.md#stack-management) を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` の記述場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` のメソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体構成における位置づけ
