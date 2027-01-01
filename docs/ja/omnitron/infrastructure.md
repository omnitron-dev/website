---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# インフラストラクチャ {#infrastructure}

Omnitronは、インフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。アプリケーションは必要なもの（Postgresデータベース、Redisインスタンス、カスタムブロックチェーンデーモンなど、あらゆるもの）を宣言します。所有側のスタックが不足しているサービスをプロビジョニングし、接続パラメータを解決して、アプリケーションの起動時に注入します。ノード割り当てや外部管理のスタックは、それらのサービスを別途プロビジョニングすることなく、明示的な接続設定を使用します。

配置やバインディングを確認するには、[トポロジワークスペース](./topology.md)を使用してください。ノード間の修復、リソースを考慮した配置、およびデータ復旧は[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナをプロビジョニングするだけでは、それらの保証は実装されません。

検証対象：`apps/omnitron/src/infrastructure/`

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — オーケストレーターサービス
- `service-resolver.ts` — スタックごとに適切なプロバイダーを選択
- `container-runtime.ts` — Dockerプロバイダー
- `stack-infra-manager.ts` — スタックごとのライフサイクル
- `server-registry.ts` — ベアメタル接続レジストリ
- `config-normalizer.ts` — スキーマ検証
- `host-ingress.service.ts` — 共有ホストIngressのライフサイクル
- `host-ingress-config.ts` — ホストゲートウェイ設定
- `infrastructure-gate.ts` — レディネスバリア（依存関係が正常になるまでアプリ起動をブロック）
- `phantom-endpoint-janitor.ts` — 無効になった解決結果のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイムコントラクト
- `types.ts` — 公開型定義
:::

## 2つの宣言レイヤー {#two-layers-of-declaration}

| レイヤー | 宣言内容 | 記述場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定アプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステムレイヤーでは「ポート5432でこれらのデータベースを持つPostgresを実行する」と宣言し、アプリレイヤーでは「これらの環境変数を使用して`main`データベースへのアクセスが必要」と宣言します。リゾルバーがこれら2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の発見はアプリケーションが何を必要としているかを明らかにしますが、すべてのノードにその依存関係をプロビジョニングしたりマイグレーションを実行したりする権限を与えるわけではありません。スタックの`infrastructureOwnership`がその責任を宣言します：

| モード | 責任 |
| --- | --- |
| `stack`（デフォルト） | スタックは発見された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングしてマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当てが、コントローラーから提供された接続設定を使用してアプリケーションを起動します。`managedOrigin`がソースのプロジェクト／スタックを識別します |
| `external` | スタックは明示的に設定された既存サービスに対してアプリケーションを起動します。外部の運用者がプロビジョニングとマイグレーションを所有します |

生成された割り当てには両方のフィールドが同時に含まれます：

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

コントローラーは引き続きソーススタックのインフラストラクチャに対して責任を負います。そのノード割り当てを再起動しても、アプリケーション要件を新しい`sample/deployed`コンテナとして再解釈したり、デフォルトのデータベース／Redisエンドポイントに置き換えたり、マイグレーションを再実行したりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定と明示的なソースバインディングを保持します。これはOmnitronのプロビジョニングおよびマイグレーションステージを制御します。アプリケーション自身が所有する起動フックは引き続きアプリケーション自身の設定に従い、同じ所有権ポリシーを遵守する必要があります。

非所有モードはローカルのアプリケーション割り当てにのみ適用され、コントローラーのリモート／クラスタースタックには適用されません。これらはスタックレベルのインフラストラクチャ宣言および`serviceOverrides`を拒否し、他のスタックに属するエコシステムのデフォルトを無視します。アプリケーションの接続情報は明示的に指定してください。一部の依存関係のみが外部にある場合は、所有側のスタックでもサービスごとの外部オーバーライドを引き続き使用できます。所有権診断では、これらのケースと利用できないDockerデーモンとを区別します。適切なチェックによってエンドポイントの到達可能性、資格情報、およびスキーマが検証されるまで、外部サービスのレディネスは**不明**のままとなります。プロビジョニングをスキップすることは、データベースの準備が整っている証明にはなりません。

所有権の更新により、スタックが非所有になった際に不要になったプロセス内モニターを解放できます。ただし、コンテナの停止や削除、ボリュームの変更、マイグレーションの実行は行いません。`managedOrigin`を持つが明示的な所有権モードを持たないレガシー割り当ては、移行されるまでフェイルクローズします。バインディングのない古い生成済み設定はその名前から識別することはできず、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは実行中のノードを遡って修正しません。

`--keep-infrastructure`を指定したメンテナンス停止でも、永続的な保持ポリシーが維持されます。レビュー済みの保持開始は、プロビジョニングやセットアップおよびマイグレーションの再実行を行わずに既存ネイティブリソースを再確認します。通常のstartやautostartでこのポリシーをバイパスすることはできません。保持されたリリースを再開する際は、[保持されたインフラストラクチャでの再開レビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。変更を意図している場合にのみ、別途レビューされたリコンシリエーションを選択してください。

## レディネスには必須サービスセットアップが含まれる {#readiness-includes-required-service-setup}

実行中のコンテナ、ネイティブヘルスプローブの成功、およびサービスセットアップの完了はそれぞれ別個の事実です。Omnitronはこれら3つすべてを保持します。`postProvision`を持つプリセットは、インフラストラクチャがレディ状態になる前に正常に完了する必要があります。PostgreSQLのデータベース作成および必須拡張機能、ならびに匿名アクセスを無効にしたMinIOバケットの作成は必須セットアップです。部分的な成功ではスタックはレディを報告できず、診断結果によって失敗した宣言が特定されます。

セットアップの状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>`または`omnitron stack status <project> <stack>`を使用してください。ConsoleのContainersおよびスタックインフラストラクチャにも同じ証跡が表示されます。Dockerのhealth列は引き続きネイティブプローブの結果を表すため、セットアップ失敗の横で`healthy`と表示されることがあります。`pending`はセットアップが完了していないことを意味し、`ready`は観測されたコンテナ世代での完了を確認し、`failed`はその理由を含みます。セットアップの観測記録がない場合は**未検証**となります。古いデーモンやネイティブのみの一覧表示では、セットアップが成功したことを証明できません。ローカルデーモンが利用できない場合、スコープなしの`infra status`はネイティブのみのデータをラベル付けします。

`--stack`を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev`を指定すると、コントローラーは公開プロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、応答はそのノードから取得されます。サービス数ゼロを報告したノードは、インベントリを報告しなかったノードとは別に識別されます。ノードごとのカバレッジが不完全な場合はゼロ以外の終了コードを返し、応答したノードからの行を保持します。コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブヘルスが許可する限り、上限付きのバックオフで再試行されます。これにより、それ以外の点で正常なコンテナが再起動されることはありません。新しいコンテナID、再起動時刻、またはセットアップ宣言の変更により、以前の確認は無効になります。バックエンドの引き継ぎでは観測記録が保持され、ネイティブポーリングによって失敗したセットアップが消去されることはありません。ロールバック後の古いバックエンドでは、これらの新しいセットアップ診断は強制されません。

カスタムプリセットフックは冪等であり、必須ステップが失敗した際には例外をスローする必要があります。PostgreSQLの拡張機能は選択されたイメージ内に存在している必要があります。MinIOセットアップの再試行では、古い設定で作成されたバケットであっても`anonymous=none`が復元されます。セットアップエラーはTitan診断を使用し、テキストを制限する前に既知のサービス資格情報をマスキングします。インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションヘルスを証明するものではありません。それらには個別のチェックがあります。

ネイティブ回帰チェック`node test/runtime/preset-readiness.mjs dist`（ビルド後に`apps/omnitron`から実行）には、キャッシュされたPostgreSQLおよびMinIOのプリセットイメージが必要です。このチェックは、ネットワークや公開ポートを持たず、CPU/メモリが制限されメモリバックエンドデータを使用するプライベートコンテナのみを作成し、実行後にそれらのコンテナを正確に削除します。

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

- **プリセットの短縮記法** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリが完全な`IServiceRequirement`に展開します。
- **完全な要件** — カスタムサービス向けの直接的な`IServiceRequirement`オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | 種類 | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | cache | `6379` | maxmemoryポリシーを設定可能 |
| `minio` | storage | `9000` (API)、`9001` (コンソール) | バケット、クォータ、公開/非公開設定 |
| `openresty` | gateway | `8080` | `configDir`をマウント、ホットリロード可能なLua |
| `tor` | daemon | 設定可能 | Hidden Serviceサポート |

プリセットはバージョン管理されています。omnitronのバージョンを上げるとプリセットのデフォルト値が変更される場合がありますが、各プロジェクトは独自のエコシステム設定を固定できます。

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

後方互換性のために引き続き動作しますが、今後は統合された`services: { ... }`マップが正規の形式となります。

## アプリレイヤー — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

各アプリの`config/default.json`内：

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

### 短縮記法の真偽値 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有Postgres内にこのアプリ用のデータベースを自動作成し、`DATABASE_URL`を注入 |
| `"database": { "dialect": "mysql" }` | 方言ヒント（プリセットアーキテクチャは代替をサポートしていますが、現在組み込みで提供されているのは`postgres`のみです） |
| `"redis": true` | 共有Redisコンテナ内にRedis DBインデックスを自動割り当てし、`REDIS_URL`を注入 |
| `"s3": true` | 共有MinIO上のデフォルトバケット（`image` / `docker.image`で固定しない限り同梱のMinIO Dockerfileからビルド） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated`および`redis.dedicated`は将来の互換性のためにTypeScriptインターフェース上に存在しますが、リゾルバーによって**読み取られません** — スタック内のすべてのアプリは1つのPostgreSQLコンテナ（データベースを分離）と1つのRedisコンテナ（DBインデックスを分離）を共有します。アプリに独立したサーバーが必要な場合は、別のスタックを使用するか、明示的な`serviceOverrides.external`ホストを使用してください。

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセット以外のインフラストラクチャを必要とするアプリの場合は、`infrastructure: { <name>: {...} }`の下に完全な`IServiceRequirement`を宣言します。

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

### 環境変数のテンプレート展開 {#env-variable-templating}

`env`の値は3つのテンプレートプレースホルダーをサポートしています：

| テンプレート | 解決先 |
| -------- | ----------- |
| `${host}` | プロビジョナーが解決したホスト名 / IP |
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

アプリは起動時に、リテラルの`SEARCH_URL=http://localhost:9200`および`SEARCH_API_KEY=<decrypted value>`を受け取ります。

### ネットワークモード {#network-modes}

`networkMode`により、1つの宣言で環境ごとに異なるプロビジョニングを行うことができます：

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

スタックレベルまたは環境変数で`networkMode`を設定すると、リゾルバーが一致するバリアントを選択します。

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

**インフラストラクチャゲート**（`infrastructure-gate.ts`）は、すべての`critical: true`サービスが正常（healthy）になるまでアプリの起動をブロックします。非クリティカルなサービスはベストエフォートで処理されます。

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

`IServiceOverride`の形式：

- `external: { host, ports }` — プロビジョニングを無効化し、既存のサーバーを指定します。
- `docker: { ... }` — Docker設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `disabled: true` — このスタックではこのサービスを完全にスキップします。

オーバーライドは`<appName>/<serviceName>`キーを使用してアプリスコープにすることもできます：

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
4. healthy になるまで（または `startupTimeout` に達するまで）Docker のヘルスチェックをポーリングします。
5. `ContainerState` をリゾルバーに報告します。

コンテナのライフサイクルは調整（reconcile）されます。プロバイダーは定期的に、宣言されたサービスが実行中のコンテナと一致しているか検証します。ドリフトしたコンテナは再起動され、孤立したコンテナは削除されます。

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

`volumes` は配列ではなく **マップ**（`name → path | spec`）であり、コンテナの環境変数は `env` ではなく `environment` である点に注意してください。`privileged` や `capabilities` フィールドはありません。

### コンテナのリソース制限 {#container-resource-limits}

`docker.resources` は、同じアロケーターを通じてサービスコンテナと Docker アプリケーションに適用されます。

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

メモリサイズには Docker の 2 進単位を使用します。正の RAM 上限または予約（reservation）は少なくとも 6 MiB 以上である必要があり、予約はゼロ以外のハード上限を超えることはできません。予約はソフトターゲットであり、ハードキャップではありません。メモリまたは CPU にゼロを指定するとその制限が解除されます（スワップは設定されません）。CPU 値は有限かつ非負であり、ナノ CPU 単位で正確に表現できる値である必要があります。共有メモリサイズにゼロを指定すると、Docker のデフォルト値が選択されます。トップレベルの `docker.shmSize` が指定されている場合は、`docker.resources.shmSize` より優先されます。

検証はネットワーク、ボリューム、コンテナを作成する前に実行されます。作成後、Omnitron は CPU クォータのオーバーライドを含め、実際の Docker `HostConfig` を確認します。desired-spec ラベルだけでは制限が適用されている証明にはなりません。この同じ観測結果は、インフラストラクチャの調整およびハンドオフの受け入れ（adoption）にも使用されます。

**既存のデプロイメント:** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持している場合がありました。現在、調整処理はステートフルサービスを含め、それらのコンテナを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージピン、および実際の上限を確認してください。バックエンドのハンドオフでは、一致しないインフラストラクチャを暗黙的に受け入れるのではなく拒否する必要があり、再作成が必要な場合は置き換え後のコンテナ ID が想定されます。既存の名前付きボリュームは再利用されますが、コンテナの置き換えによりサービスは中断されます。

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

`prod` スタック（または Docker を使用したくない環境）では、ベアメタルのプロビジョニングヒントを宣言します。これにより、Omnitron に対象ホスト上でのサービスのインストール、検出、および検証方法を指示します。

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

管理対象外の外部ホストの場合は、スタックの `serviceOverride` で `external: { host, ports }` を使用することをお勧めします（後述）。これによりプロビジョニングが無効になり、接続の配線のみが行われます。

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

ここにはサービスディスカバリー層（`consul` や `k8s` プロバイダーなど）はありません。ベアメタル設定はインストールとディスク上のレイアウトを記述します。稼働中の外部エンドポイントは `serviceOverrides.external` を介して配線されます。

### ホストパッケージの追跡 {#tracking-host-packages}

ホストの依存関係は、それを使用するベアメタルバリアントの下に宣言します。たとえば、システムの Tor プロキシを使用するサービスは、ホストディストリビューションの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは `<VERSION_CODENAME>/main` バイナリチャネルを選択します。ノード上でスコープ付きの `Signed-By` キーを使って設定してください。リポジトリを指定しない場合は、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` のような systemd の依存関係はサービスの順序を制御するものであり、パッケージバージョンの制約は持ちません。

`omnitron infra inspect <project>/<stack>` はローカルインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージのホールド、およびソースの不一致を報告します。管理者は、Console の **Stacks → Diagnose → Inspect hosts** でも同じ証跡を確認できます。スタックのプロビジョニングは、バージョンを解決する前に非特権のプライベートな `0700` APT 状態ディレクトリでパッケージ一覧を更新します。プレビューには新しい推移的依存関係がすべて表示されます。プロビジョニングは選択内容を再度チェックし、削除、ダウングレード、他のインストール済みパッケージの変更、または依存関係セットの変更を拒否します。パッケージメンテナースクリプトによってサービスが再起動される可能性があるため、稼働環境でのアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックは検査時とプロビジョニング時に実行されます。デプロイメント間で更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを構成してください。

ディストリビューションパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`・`sha256`・オプションの `directory` を含むアーキテクチャごとの `archives[arch]`）を宣言します。プロビジョニングはホストの Python 3.9+ 検証ツールを使用してアーカイブのダイジェストを検証し、実行ファイルを `/opt/omnitron/binaries/<name>/<version>` 配下に展開します。

Docker の `tor` プリセットには独立したパッケージライフサイクルがあります。その Alpine 3.24 エントリーポイントは、コンテナにすでにパッケージがインストールされている場合を含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは、再起動されるまで現在のバイナリを保持します。システムプロキシとオニオンゲートウェイは個別に検査してください。

## コンテナの状態 {#container-state}

`OmnitronInfra` RPC サービスは次の情報を公開します。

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
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` はこれを出力します。

ヘルス状態は、コンテナが `running` である間の現在の Docker プローブ結果のみを反映します。停止中、一時停止中、または再起動中のコンテナはライフサイクル状態と `health: none` を報告し、前回の実行から Docker に保存されているプローブ結果が現在の判定として再利用されることはありません。`IStackInfraStatus['services'][name]` の `startedAt` と `healthCheck`（`{ completedAt, exitCode }`）は、コンテナが `running` であり、`exitCode` が安全な整数であり、かつナノ秒精度の比較で `completedAt >= startedAt` が確認された場合にのみ設定されます。同じミリ秒内であっても、以前のコンテナインスタンスからのプローブは破棄されます。`healthCheck` は最後に完了したネイティブプローブの診断メタデータです（集約された `health` とは異なり、新しいプローブが完了していない間はポーリング間で同じ値が繰り返されることがあります）。保全（preservation）アドミッションおよび `doctor`（`infra.health-probe`）は最新のネイティブプローブを強制します。現在の `(containerId, startedAt)` に対する最新の完了済みプローブが欠落している、古い（デフォルトで 60 秒または `interval + timeout` を超えている）、または失敗している（`exitCode !== 0` または `failingStreak > 0`）場合、Docker の集約文字列 `healthy` だけでは不十分となり、保全プリフライトは `probe-unverified` でブロックします。終了失敗、OOM キル、およびその理由は引き続き `error` で確認できます。この同じ読み取り値が CLI、Console（**Not ready**）、およびトポロジーに供給されます。

ローカルの Docker デーモン再起動後、終了コード `255` で終了し保持されている `always`/`unless-stopped` コンテナは、兄弟コンテナが 2 分以内に再起動された場合に自動的に復旧されます。また、リロードされたチェックアウトゲートウェイは、マウントされたツリーおよび Lua バイト列を置き換え後のワーカーに対して検証します（古いバックエンドを橋渡しするには `omnitron stack revalidate --checkout-restart` または `xec update revalidate` を使用してください）。

## リコンサイルループ {#reconcile-loop}

デーモン内部では定期的なリコンサイラが動作します：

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

リコンサイラは 30 秒ごとに実行されるほか、オンデマンド（`omnitron infra up` / `infra down`）でも実行されます。

### 変更された宣言の適用 {#applying-changed-declarations}

プロジェクトの設定を再読み込みした後、停止中または失敗状態のスタックを起動すると、現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャと受信側ノードは、同じプロビジョニングパスを通じてこのプランを適用します。既存のオブザーバは再利用され、最初の宣言が永続的なキャッシュになることはありません。すでに実行中のスタックを起動する操作は引き続きべき等であり、設定変更はデプロイされません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックが変更された場合は、通常どおり仕様のリコンシリエーションが行われます。影響を受けるコンテナのみが再作成され、変更のないサービスはネイティブ ID を維持します。名前付きボリュームはそのまま残ります。データベースやバケットのセットアップを変更すると、コンテナ仕様が変更されていなくても以前のレディネス結果は無効化され、必須セットアップを再度成功させる必要があります。コンテナの置き換えは対象サービスを中断させる可能性があるため、変更された宣言を適用する前に中断を計画し、データおよびスキーマの互換性を確認してください。

以前の定義を置き換える前に、候補全体が解決されます。先行するヘルススイープ、ネイティブリコンシリエーション、エンドポイントのクリーンアップは最初にドレインされます。プロビジョニング、停止、所有権の更新、またはバックエンドのハンドオフが同時に発生しても、同じスタックに対する競合する操作を暗黙のうちに承認することはありません。リトライが失敗した場合、診断と再試行のためにオブザーバと承認済みの望ましい状態（desired state）が保持されます。解決が無効な場合、以前の定義はそのまま維持されます。

宣言を削除するとそのオブザーバは解放されますが、コンテナやそのデータは削除**されません**。明示的に削除するには、スタックが所有するリソースに対して通常のレビュー済み停止パスを実行する必要があります。監視のみの所有権更新も別扱いとなっており、保持されたコンテナの仕様を変更することはできません。

ビルド後に `apps/omnitron` から `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` を実行すると、保持されたボリュームセンチネルを用いたネイティブ再構成、べき等なリトライ、およびレビュー済みの停止・起動を検証できます。このフィクスチャはキャッシュされた `alpine:3.24` から 2 つの隔離されたコンテナを起動し、ポートを公開せず、検証後に自身のコンテナと一時ボリュームのみを削除します。

### 停止したコンテナが自動的に再起動する理由 {#a-container-you-stopped-comes-back}

これは運用者が最初に遭遇しやすい挙動であり、別の現象と誤解されやすいポイントです。**宣言されたサービスが実行されていない場合、1 ティック以内に再起動されます** — `docker stop` を実行してから最大 30 秒後には停止が取り消されたように見えます。デーモンは `Service not running — auto-restarting` とログに記録します。

インフラストラクチャに対して障害を再現しようとする前に、この仕様を把握しておくことが重要です。`docker stop sample-dev-redis` はサービスを停止状態に維持するのではなく、次のリコンシリエーションティックまでしか持続しません。コンテナ自体の `RestartCount` は `0` のまま（Docker が再起動したわけではないため）ですが、`StartedAt` は更新されます。これにより Docker の再起動ポリシーと見分けることができます。サービスを停止状態に保つには、`omnitron infra down`（これはリコンサイラが修正すべきドリフトではなく宣言された意図として扱われます）で停止するか、デーモンが管理しない使い捨てコンテナを実行してください。

### 再試行が停止するタイミング {#when-it-stops-trying}

再起動に失敗すると指数バックオフに入ります。待機時間は 30 秒から始まり、上限の 15 分に達するまで倍増します。実行中の **unhealthy** コンテナの復旧でも同じ遅延が適用され、作成自体は成功したものの新しいコンテナがまだ healthy になっていない場合を含め、すべての再作成の試みがカウントされます。`starting`、不明なヘルス状態、および作成呼び出しの成功だけでは復旧とはみなされません。実行中のコンテナが `healthy` として観測される（またはネイティブプローブが宣言されていない）状態であり、かつ必須セットアップの失敗がなければ、遅延はクリアされます。バックオフの状態はデーモンの診断ログで確認できます。

unhealthy 状態からの復旧を実行するには、次の条件をすべて満たす必要があります：

- 同じ完全なコンテナ ID および `StartedAt` に対する、異なる完了済みかつ失敗した Docker プローブがあること。キャッシュされた 1 つの結果を再読み込みしても、別の失敗としてはカウントされません。
- その unhealthy なコンテナインスタンスが最初に有効に観測されてから少なくとも 60 秒が経過しており、その期限以降に新たな失敗が発生していること。
- 直近のプローブが 60 秒以内のものであり、未来の日時や現在のコンテナ起動時刻より前の日時ではないこと。ネイティブの証跡が欠落または無効な場合はコンテナをそのまま維持し、復旧を待機している理由をログに記録します。
- リトライ遅延が経過しており、削除直前に最新のネイティブインスペクションが行われていること。すでに復旧、再起動、または置き換えられたコンテナに対してはその決定がキャンセルされます。

Docker 自身の `restarting` 状態は、ネイティブの再起動ポリシーに委ねられます。自動ヘルス復旧と通常のプロビジョニングはコンテナごとの同じミューテーションロックを使用し、監視の所有権がハンドオフされる前にどちらもドレインされます。一致する Omnitron 割り当てラベルを持つ正確なネイティブ ID のみが削除可能です。プローブコマンドの出力は `healthCheck` から除外されており、メタデータには完了時刻と終了コードのみが含まれるため、この診断フィールドを通じてコマンド出力が漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡とリトライ遅延が引き継がれます。古いスナップショットをインポートすると新しい確認ウィンドウが開始されます（過去のポーリング回数では個別の失敗を証明できないためです）。古いバックエンドへのロールバックはそのバージョンの復旧ポリシーを復元しますが、新しいバージョンの安全性保証は保持されません。

Docker の実際のプローブタイムスタンプと経過猶予時間を検証するには、ビルド後に `apps/omnitron` から `node test/runtime/native-health-recovery.mjs dist` を実行してください。これはキャッシュされた `alpine:3.24` イメージを 0.25 CPU、32 MiB メモリ、ネットワーク・ポート・ボリュームなしの使い捨てコンテナ 1 つで実行し、少なくとも 60 秒間実際の失敗と復旧を観測した後、自身のコンテナのみを削除します。

## ファントムエンドポイントジャニター {#phantom-endpoint-janitor}

クラッシュしたアプリや削除されたアプリは、状態ストア内に古い環境変数インジェクションを残すことがあります。ファントムジャニターはこれらを次のようにスイープします：

- 削除済みアプリからのみ参照されているエンドポイント → ファントムとしてマークされます。
- 保持期間を超えたファントムエンドポイントは状態ストアから削除されます。
- 明示的に要求されない限り、基盤となる Docker コンテナ自体は削除されません（運用者がデータを残しておきたい場合があるためです）。

## インフラストラクチャにおけるシークレット {#secrets-in-infrastructure}

サービスごとに `secrets` を通じて宣言します：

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

`:` の前の文字列はテンプレート内で使用される論理名であり、`{ secret: 'X' }` はデーモンの暗号化シークレットストア（`omnitron secret set X ...`）内のキーを参照します。シークレットは**インジェクション時に**解決され、ディスクに書き込まれることはありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックはネストされたプローブブロックの集合ではなく、単一の判別可能な `{ type, target }` ペアとして定義します：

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
    auth?: { user: string; password: string };
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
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

プローブタイプは `http`、`tcp`、`command`、および `jsonrpc`（JSON-RPC 2.0 デーモンおよび RPC ノード向け）の 4 種類です。インフラストラクチャゲートはこれらを使用して、依存するアプリの起動ゲートをいつ解除するかを判断します。

### バウンデッド JSON-RPC プローブとプライベートプローブアカウント {#bounded-jsonrpc-probes}

JSON-RPC ヘルスチェックは、`boundedProbe: true` をオプトインしない限り既存の `CMD-SHELL` コマンドと `containerSpecHash` を維持します（明示的な `docker.healthCheck` が常に優先されます）。`boundedProbe` を切り替えるとイミュータブルな Docker ヘルスチェックが変更されるため、有効化・無効化のどちらの方向でもレビュー済みのコンテナ置き換えが必要になります（`--infrastructure preserve` は仕様の不一致を拒否します）：

- **バジェット化されたタイムアウトと安全な `curl` フラグ:** 外側の Docker の `timeout >= 2ms`（デフォルト `'10s'`）が必要です。Omnitron は総転送時間を Docker タイムアウトの 80%、接続タイムアウトをその半分（最大 `2s`、最小 `1ms`。例: `10s` → 接続 `2s`、`--max-time` `8s`）にバジェット配分し、`curl -q -sf --globoff --noproxy '*'` を実行します（`.curlrc`、プロキシ、URL グロビングを無効化）。`requireResult` がない場合は、外側のシェルを `exec curl ... --output /dev/null` で置き換えます。
- **厳格な JSON-RPC 2.0 検証（`requireResult: true`）:** コンテナ内に `boundedProbe: true`、`curl` 8.4 以上、および `jq` が必要です。レスポンスサイズの上限を `--max-filesize 65536`（64 KiB）に制限し、curl の終了コード `0`、HTTP `200`、および単一の JSON-RPC 2.0 オブジェクト（`jsonrpc == "2.0"`、`id == "health"`、`error` フィールドなし、`has("result")`、`.result != null`（`false` と `0` は有効）、かつ有限数値）であることを検証します。`jq` が存在しない場合プローブは失敗し、レスポンスボディやパースエラーはプローブ出力が漏洩しないよう破棄されます。
- **Vault からプロビジョニングされるプローブ認証情報（`probeNetrcFile` / `probeNetrcAuth`）:** [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) を使用して認証情報をプロビジョニングまたはローテーションします。これにより `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600` ファイル）が書き込まれます。`docker.volumes` に**親ディレクトリ**を読み取り専用でマウントし（`readonly: true` とし、アトミックなローテーション後も古い inode を固定し続けてしまう直接ファイルバインドは絶対に使用しないでください）、`probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true` を設定して、インラインの `auth` は省略します。Cookie 認証を使用するデーモンには、カスタムの `command` または `docker.healthCheck` が必要です。

## API ゲートウェイ統合 {#api-gateway-integration}

`gateway`（プリセットまたはカスタム）が設定されている場合、Omnitron は `configDir` と自動生成されたアップストリームマップから OpenResty 設定を実体化します。この処理は `gateway-generator.ts` が行います。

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

これにより、アプリプロセスがポートを変更しても運用者が記述した nginx 設定を変更する必要がなくなり、生成されたアップストリームマップが常に現在の接続先を指すようになります。ローカルの Unix ドメインソケットへルーティングする場合は `GATEWAY_UPSTREAM_TRANSPORT=unix` を設定してください。Omnitron は TCP アップストリームで必要な場合にのみ、条件付きのホスト TCP ファイアウォールルールを開放します。

## ホスト所有のパブリック Ingress {#host-owned-public-ingress}

マルチテナントの本番 Linux ホスト向けに、`OmnitronInfra` はアプリケーションスタックやデーモンの再起動とは独立した 1 つのパブリック OpenResty コンテナを所有します。このコンテナには専用の `omnitron.host-ingress.*` ラベルが付与され、`omnitron.managed` やプロジェクト・スタックの各ラベルは意図的に省略されているため、スタックの破棄や通常の `infra down` の対象になることはありません。状態データおよびプライベートのイミュータブルな証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（制限的なパーミッションでバックアップしてください）。公開処理では、`@sha256:...` ダイジェストで固定されたイメージに対して `--pull never` を使用し、Linux の `flock` ロックおよび制限されたコンテナリソース上限（ワーカー `1`、`1` CPU、`256 MiB` RAM、`64` PIDs、`64 MiB` tmpfs）のもとで実行されます。

ホストを一度設定します（設定後の値はイミュータブルであり、制御リスナーは `127.0.0.1` のみにバインドされます）。

```bash
omnitron --json infra ingress configure host.json
```

`host.json` には、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` 所有者タプルをキーとしたコンペア・アンド・スワップ方式の世代管理によってルートを公開します（`expectedGeneration: null` は初回公開時のみ指定可能、アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB`、許容範囲は `1–128 MiB` です）。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 読み取り専用ステータスの取得：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用のアドミッションチェック（所有権、予約済みポート、スキーマ、証明書の SAN/鍵の一致。`nativeConfigValidated: false` を報告） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更せずにイミュータブルなステージングおよび実際の `nginx -t` を実行（`nativeConfigValidated: true`、`ownerRevision` を返却） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンクの公開およびループバックでの世代確認（`preparedOwnerRevision` と初期レガシー `takeover` をサポート） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントを維持したまま 1 つの `(project, stack, app)` 所有者を削除 |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護された状態で 1 つの所有者を `fromGeneration` へロールバック |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 つ目のテナントが参加する前に、シーケンス 1 の初期レガシーオリジン引き継ぎをロールバック |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバック |

他のテナントに影響を与えずにデプロイ中の 1 つのテナントをメンテナンス状態にするには、そのドメイン、TLS、および `reservedPorts` を維持したまま、locations を `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリ所有のホストネットワークオリジンからの初回移行時には、最初の `validate`/`apply` で `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER `certificateSha256` プローブ）を指定します。`stack start --infrastructure preserve --dry-run` は検証済みの前任コンテナを `retainedIngress` の下で追跡します。ルートが撤回された後は、完全な `stack stop` によって元のプロジェクトの削除を完了できるようになり、より新しい配信世代、アクティブなホストプロキシ、および退役した前任コンテナの識別情報を検証しつつ、不完全な停止処理中の自動再作成をブロックします。詳細は [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md) を参照してください。

## ストレージルートとバッチ予約 {#storage-roots-and-batch-reservations}

ローカルボリュームや MinIO オブジェクトストレージを拡張する長時間実行ジョブは、空きディスク容量を競合し合う代わりに、コントローラ所有の SQLite 予約を通じて容量を調整できます。VM イメージ、バッキングストレージ、およびスクラッチディレクトリに対するインスタンスローカルのファイルシステム識別情報（`device` + `inode`）は、`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` で保存します（初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` でシードでき、`SavedDaemonConfig.storageRoots` に永続化され、RPC デーモン設定には決して公開されません）。仮想ストレージルートが設定されたマネージドマスターデーモンでは、同じルートによって [コントローラメトリクスのリザーブ保護](./observability.md#metric-persistence-and-confirmation) も有効になります。

2 つのパブリックサブパスが、共通のアドミッションおよびバジェットヘルパーを公開しています。

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`）— 共有デバイス、マウントごとの上限、および VM/バッキング/スクラッチの各ルート全体のピーク増加分を予約し（`minio-data` では `2x` の増加を考慮）、最新の観測結果（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`）に対して各バッチをサブミットし、コントローラの再起動をまたいで未決済のチケットを保持します。`StorageBatch` に `observedSettlement: true` を渡すと、`submitStorage`/`settleStorage` でのチケットの完全一致と、容量を解放する前に現在の所有者およびトポロジに一致する書き込み後の最新観測結果（`settleStorage({ ticket, outcome, snapshot })`）が必須になります（レガシーコントローラが返却されたリースで `observedSettlement: true` を省略した場合、`runStorageBatch` は未保護の書き込みにフォールバックせず、未サブミットの予約をキャンセルして `{ state: 'reconcile', batch }` を返します）。応答が失われた場合は、再度決済またはサブミットする前に `OmnitronInfra.storageStatus` を介して調整してください。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`）— ファイルシステムごとのリザーブ（容量の 1/64 を 1–8 GiB の範囲にクランプ）および MinIO 書き込みヘッドルーム（下限 1% に加え、サイズ不明のパートでは 1 GiB、サイズ既知のパートでは `2x`）を計算します。Console の **Containers → Check space** および `omnitron doctor --volumes-only` も同じマージンを参照します。

### 信頼されたストレージジョブと有界ローカルジャーナル {#trusted-storage-jobs}

ワーカーのクラッシュが発生しても二重実行や予約済み容量の早期解放を起こさずに継続する必要がある信頼されたスケジューラには、`openStorageJournal` と `bindStorageJob` を組み合わせて使用します（[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md) を参照してください）。

- **ポリシーの固定（`StorageJobPolicy`）**: `project`、`stack`、`job`、`expectedOwner`、最大 `32` 個の一意な `(service, role)` 宛先（`role` は `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 文字の 16 進数 `containerId`、`startedAt`、絶対パスの `mount`、正の値の `maxBytes`）、および任意の `maxScratchBytes` を固定します。`'postgres-data'` を固定する場合は、同じ `service` に対して対応する `'postgres-wal'` の固定が必要です（逆も同様です）。
- **ランタイムおよびファイルシステムの不変条件（`openStorageJournal`）**: `node:sqlite` を遅延読み込みし、**POSIX + `enableDefensive` および `StatementSync.prototype.iterate` を備えた `node:sqlite`** を必要とします（検証済みベースライン: **Node.js 24.13.0**）。ジャーナルパスは、`process.getuid()` が所有する `0700` ディレクトリ内にあるシンボリックリンクを含まない正規パスで、単一リンクの `0600` ファイル（`umask 077` 推奨）であり、SQLite の外部に保存された安定した 32 バイトの `integrityKey`（`close()` 時にゼロクリア）を持つ必要があります。プロビジョニング時に `create: true` を**一度だけ**渡し、通常の起動時には省略してください。すべてのメタデータとスロット単位のレコードは固定幅パディングされ HMAC-SHA256 で封印されるため、上限到達時の終端更新でもデータベースが肥大化せず、平文のビジネス ID、所有者、マウント、またはハッシュがディスク上に現れることはありません。
- **有界容量（`StorageJournalFullError`）**: `maxEntries` のデフォルトは累計 `1024` ID（決済済みおよびロールバック済みのエントリを含む）です。`store.capacity()` は `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` を報告します。`maxEntries = 1024` の場合、`maxDatabaseBytes` は `8.25 MiB`（`(maxEntries + 32) * 8192`）、`settlementReserveBytes` は `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`）、`quotaBytes` は `25.75 MiB` です。ID 予算またはファイルシステムクォータを使い切ると、`StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）がスローされます。
- **実行とリカバリの対比**: 以前に確認されていない承認済み操作に対してのみ `store.approve(approval)` を呼び出し、返却された `StorageJobKey` を永続化して、`jobs.run(key.id)` を実行します。`run(id)` は `observedSettlement: true` を使用し、単一の永続的な決済クレームを消費する前に現在の所有者とレシートを検証し（最終レシート読み取り中にアクセス権が期限切れになった場合でも決済適格性を保持）、不確実な結果となった場合は `{ state: 'reconcile', batch }` を返します。再起動後は `create: true` を指定せずにジャーナルを再度開き、`store.matchesApproval(reconstructed, savedKey)` を検証したうえで `jobs.reconcile(savedKey.id)` を呼び出します。`reconcile` は新しい作業の予約、サブミット、実行を行わず、`approve()` を呼び出すこともありません。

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

レガシーのホスト所有インフラストラクチャ（`postgres`、`minio`、`nominatim`）からスタックを移行する際、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は、双方向の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとしてローカル Unix ソケット上で動作します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 双方向シーリング用のカストディアン公開鍵 ID を出力 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | レビュー済みのレガシーバインディングチケットを、その正確な宣言ダイジェストに対して承認 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みバインディングカプセルを新しい出力ファイルに封印または適用 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前に承認されたバインディングチケットを取り消し |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニング |
| `omnitron infra down` | 観測された Docker ID によって所有されているスタンドアロンコンテナを停止および削除。ボリュームは保持されます。レガシーの `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測済みコンテナとセットアップを表示 |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログを末尾から追跡表示 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行。 |
| `omnitron infra migrate [app] [--dry-run]` | ワークスペースパッケージのマイグレーションスクリプトを依存関係順に解決して実行。パッケージを確認するには `--dry-run` を使用します。 |
| `omnitron infra reset --yes` | 所有されているスタンドアロンコンテナを再作成し、既存のボリュームを再利用。 |

1 つのホスト上で複数のスタックが同じサービスを持っている場合は、所有しているスタックを明示的に選択してください。CLI はプロジェクトラベルとスタックラベルを照合し、検査されたコンテナを ID で開きます。スコープ対象のアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開いてコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完全なリファレンス：[CLI / インフラストラクチャ](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ------- | ----- | --- |
| アプリが「waiting for infrastructure」のまま停止する | 重要なサービスが異常またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を増やす |
| `omnitron infra up` でポート競合が報告される | 2つのスタックが同じポートを奪い合っている | スタック設定で `portOffsets` を使用する |
| リコンサイラーがコンテナの再作成を繰り返す | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行する |
| アプリにファントム環境変数が残る | 古いサービス宣言がクリーンアップされていない | Phantom janitor が自動的に処理するため、保持期間の経過後に再実行する |
| ヘルスチェックは通過するがアプリが接続できない | ネットワークファイアウォールまたは Docker ネットワークの不一致 | コンテナが正しいネットワークに接続されているか確認し、`omnitron infra logs <service>` を確認する |

## アンチパターン {#anti-patterns}

- **アプリコードに `DATABASE_URL` をハードコードする。**
  サブシステムの目的はこれを注入することにあります。`process.env.DATABASE_URL` を読み取るようにしてください。
- **必須サービスで `critical: true` を省略する。**
  これがないと、データベースの準備ができる前にアプリが起動して異常終了します。デフォルトは `true` のため、そのままにしてください。
- **DB オフセットなしで開発環境とステージング環境の間で `redis` インスタンスを共有する。**
  キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースを消去するためにコンテナのリセットを使用する。** リセットは名前付きボリュームを保持します。内容を変更するには、データベース固有のレビュー済みメンテナンス手順を使用してください。
- **環境変数テンプレートにシークレットをリテラルとして埋め込む。**
  `${secret:X}` テンプレートを使用してください。デーモンが注入時に復号します。
- **リゾルバーをバイパスして Docker Compose を手書きする。**
  `omnitron.config.ts` との乖離により、リコンサイラーのスラッシングが発生します。

## プロビジョニング前の準備状況確認 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これはアプリケーションフックのドライラン実行ではなく、状態の観測です。ポートを予約したり新しいオーナーを登録したりすることなく、プロビジョニングと同じリゾルバーを使用してローカルインフラストラクチャ計画を解決します。

自動的に推測されたデータベースおよびバケットの要件は、明示的なポートまたは認証情報の上書きがあっても維持されます。同じコンテナに対して競合する宣言がある場合、最初のアプリケーションの仕様を暗黙的に選択するのではなく、計画を拒否します。無効なサービスプリセットは、別のレガシープランにフォールバックするのではなく、解決エラーとして失敗します。詳細と自動化については、[Console の準備状況レポート](./console.md#stacks)および[CLI 終了コード](./cli.md#stack-management)を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` の記述場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` メソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体における位置づけ
