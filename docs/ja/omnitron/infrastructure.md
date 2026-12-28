---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e480dc93dd20f4b7"
---

# インフラストラクチャ {#infrastructure}

Omnitronはインフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。アプリケーションは必要なもの（Postgresデータベース、Redisインスタンス、カスタムのブロックチェーンデーモンなど、あらゆるもの）を宣言します。所有するスタックは不足しているサービスをプロビジョニングし、接続パラメータを解決して、アプリケーションの起動時にそれらを注入します。ノード割り当てや外部管理スタックでは、それらのサービスの別のコピーをプロビジョニングすることなく、明示的な接続設定を使用します。

配置とバインディングを検査するには、[トポロジワークスペース](./topology.md)を使用してください。ノード間の修復、リソースを考慮した配置、およびデータ復旧は[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナをプロビジョニングするだけでは、これらの保証は実装されません。

`apps/omnitron/src/infrastructure/` に基づいて検証済み：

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
- `phantom-endpoint-janitor.ts` — 無効な解決結果のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイムコントラクト
- `types.ts` — パブリック型定義
:::

## 宣言の2つのレイヤー {#two-layers-of-declaration}

| レイヤー | 宣言内容 | 場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステムレイヤーは「ポート5432でこれらのデータベースを持つPostgresを実行する」と定義し、アプリレイヤーは「これらの環境変数を使用して `main` データベースへのアクセスが必要である」と定義します。リゾルバーがこの2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の検出は、アプリケーションが何を必要としているかを明らかにするものです。すべてのノードにその依存関係をプロビジョニングしたり、マイグレーションを実行したりする権限を付与するわけではありません。スタックの `infrastructureOwnership` がその責任を宣言します：

| モード | 責任 |
| --- | --- |
| `stack`（デフォルト） | スタックは検出された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングして、それらのマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当ては、コントローラーが提供する接続設定を使用してアプリケーションを起動します。その `managedOrigin` がソースのプロジェクト／スタックを識別します |
| `external` | スタックは明示的に設定された既存サービスに対してアプリケーションを起動します。外部オペレーターがプロビジョニングとマイグレーションを所有します |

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

コントローラーは引き続きソーススタックのインフラストラクチャに対して責任を負います。そのノード割り当てを再起動しても、アプリケーションの要件が新しい `sample/deployed` コンテナとして再解釈されたり、デフォルトのデータベース／Redisエンドポイントに置き換えられたり、マイグレーションが再実行されたりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定と明示的なソースバインディングを保持します。これはOmnitronのプロビジョニングおよびマイグレーション段階を制御します。アプリケーションが所有する起動フックは引き続きアプリケーション自身の設定に従い、同じ所有権ポリシーを遵守する必要があります。

非所有モードはローカルのアプリケーション割り当てにのみ適用され、コントローラーのリモート／クラスタースタックには適用されません。これらはスタックレベルのインフラストラクチャ宣言や `serviceOverrides` を拒否し、他のスタックに属するエコシステムのデフォルト設定を無視するため、アプリケーションの接続設定を明示的に指定してください。所有スタックであっても、一部の依存関係のみが外部にある場合はサービス単位の外部オーバーライドを使用できます。所有権診断では、これらのケースとDockerデーモンが利用できないケースを区別します。適切なチェックによってエンドポイントの到達可能性、認証情報、スキーマが検証されるまで、外部サービスの準備状態は**不明**のままとなります。プロビジョニングをスキップすることは、データベースの準備が整っていることの証明にはなりません。

スタックが非所有になった場合、所有権の更新によって不要になったインプロセスモニターを解放できます。これによりコンテナが停止・削除されたり、ボリュームが変更されたり、マイグレーションが実行されたりすることはありません。`managedOrigin` を持つが明示的な所有権モードがないレガシー割り当ては、移行されるまでフェイルクローズで失敗します。バインドされていない古い生成設定は名前から識別できないため、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは実行中のノードを遡及的に修正しません。

`--keep-infrastructure` を指定したメンテナンス停止も、永続的な保持ポリシーを保持します。レビュー済みの保持起動では、プロビジョニングやセットアップおよびマイグレーションの再実行を行わずに、既存のネイティブリソースを再確認します。通常の起動や自動起動ではそのポリシーをバイパスできません。保持されたリリースを再開する際は[保持されたインフラストラクチャでの再起動レビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。これらの変更が意図されたものである場合にのみ、個別にレビューされたリコンシリエーションを選択してください。

## レディネスには必須サービスのセットアップが含まれる {#readiness-includes-required-service-setup}

実行中のコンテナ、ネイティブヘルスプローブの成功、および完了したサービスセットアップはそれぞれ別の事実です。Omnitronはこれら3つすべてを保持します。`postProvision` を持つプリセットは、インフラストラクチャがレディ状態になる前に正常に完了する必要があります。PostgreSQLのデータベース作成と必須拡張機能、および匿名アクセスを無効にしたMinIOバケットの作成は必須のセットアップです。部分的な成功ではスタックをレディとして報告できず、診断メッセージによって失敗した宣言が特定されます。

セットアップの状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用してください。Consoleでも「Containers」およびスタックインフラストラクチャに同じエビデンスが表示されます。Dockerのヘルス列はネイティブプローブの結果のまま維持されるため、セットアップが失敗していても `healthy` と表示される場合があります。`pending` はセットアップが未完了であることを意味し、`ready` は観測されたコンテナ世代に対して完了が確認されたことを示し、`failed` にはその理由が含まれます。セットアップの観測結果が欠落している場合は**未検証**となります。古いデーモンやネイティブのみの一覧表示では、セットアップが成功したことを証明できません。ローカルデーモンが利用できない場合、スコープなしの `infra status` にはネイティブのみのデータとしてラベル付けされます。

`--stack` を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev` を指定すると、コントローラーは公開プロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、応答はそのノードから取得されます。サービスをゼロ個として報告するノードは、インベントリを報告しなかったノードとは別個に識別されます。ノード単位のカバレッジが不完全な場合はゼロ以外の終了コードを返し、応答したノードからの行を保持します。コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブヘルスが許容する範囲で制限付きバックオフを伴ってリトライされます。これにより、それ以外の点で正常なコンテナが再起動されることはありません。新しいコンテナID、再起動時刻、またはセットアップ宣言の変更によって以前の確認は無効化されます。バックエンドのハンドオフでは観測結果が保持され、ネイティブポーリングによって失敗したセットアップが消去されることはありません。古いバックエンドでは、ロールバック後にこれらの新しいセットアップ診断は強制されません。

カスタムプリセットのフックはべき等であり、必須ステップが失敗した際には例外をスローする必要があります。PostgreSQLの拡張機能は選択されたイメージ内に存在している必要があります。MinIOのセットアップリトライでは、古い設定で作成されたバケットであっても `anonymous=none` が復元されます。セットアップエラーはTitan診断を使用し、テキストを制限する前に既知のサービス認証情報をマスク（redact）します。インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションヘルスを保証するものではなく、それらには個別のチェックが存在します。

ネイティブのリグレッションチェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュされたPostgreSQLおよびMinIOのプリセットイメージが必要です。これはネットワークや公開ポートを持たないプライベートコンテナのみを作成し、CPU／メモリの上限とメモリベースのデータを設定して、実行後にそのコンテナを正確に削除します。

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

- **プリセット省略形** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリが完全な `IServiceRequirement` に展開します。
- **完全な要件定義** — カスタムサービス向けの直接的な `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | 種類 | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | cache | `6379` | maxmemoryポリシーを設定可能 |
| `minio` | storage | `9000` (API), `9001` (console) | バケット、クォータ、public/privateを設定可能 |
| `openresty` | gateway | `8080` | `configDir` をマウント、ホットリロード可能なLua |
| `tor` | daemon | 設定可能 | Hidden serviceサポート |

プリセットにはバージョン管理があり、omnitronのバージョンを上げるとプリセットのデフォルト値が変更される場合がありますが、各プロジェクトは独自のエコシステム設定を固定できます。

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

後方互換性のために引き続き動作しますが、今後は統一された `services: { ... }` マップが正規の形式となります。

## アプリレイヤー — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

各アプリの `config/default.json` にて：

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

### 省略形のブール値設定 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有Postgres内にこのアプリ用のデータベースを1つ自動作成し、`DATABASE_URL` を注入します |
| `"database": { "dialect": "mysql" }` | ダイアレクトのヒント（プリセットアーキテクチャは代替手段をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | 共有Redisコンテナ内にRedis DBインデックスを自動割り当てし、`REDIS_URL` を注入します |
| `"s3": true` | 共有MinIO上のデフォルトバケット（`image` / `docker.image` で固定されていない限り、同梱のMinIO Dockerfileからビルドされます） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated` および `redis.dedicated` は将来の互換性のためにTypeScriptインターフェース上に存在しますが、リゾルバーによって**読み取られません** — スタック内のすべてのアプリは1つのPostgreSQLコンテナ（別々のデータベース）と1つのRedisコンテナ（別々のDBインデックス）を共有します。アプリに分離されたサーバーが必要な場合は、別のスタックまたは明示的な `serviceOverrides.external` ホストを使用してください。

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセット以外のインフラストラクチャを必要とするアプリでは、`infrastructure: { <name>: {...} }` の下に完全な `IServiceRequirement` を宣言します。

## `IServiceRequirement` — 汎用形式 {#iservicerequirement--the-universal-shape}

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

### 環境変数テンプレート {#env-variable-templating}

`env` の値では3つのテンプレートプレースホルダーがサポートされています：

| テンプレート | 解決先 |
| -------- | ----------- |
| `${host}` | プロビジョナーによって解決されたホスト名／IP |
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

起動時、アプリはリテラルの `SEARCH_URL=http://localhost:9200` と `SEARCH_API_KEY=<decrypted value>` を受け取ります。

### ネットワークモード {#network-modes}

`networkMode` により、1つの宣言で環境ごとに異なるプロビジョニングを行うことができます：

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

スタックレベルまたは環境変数で `networkMode` を設定すると、リゾルバーが一致するバリアントを選択します。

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

**インフラストラクチャゲート**（`infrastructure-gate.ts`）は、すべての `critical: true` サービスが正常（healthy）になるまでアプリの起動をブロックします。重要でない（non-critical）サービスはベストエフォートで処理されます。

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

`IServiceOverride` の形式：

- `external: { host, ports }` — プロビジョニングを無効にし、既存のサーバーを指定します。
- `docker: { ... }` — Docker設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `disabled: true` — このスタックではこのサービスを完全にスキップします。

オーバーライドは `<appName>/<serviceName>` キーを使用してアプリ単位でスコープ指定することもできます：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker プロバイダー {#docker-provider}

Docker は `dev` / `test` スタックのデフォルトです。このプロバイダーは次の処理を行います。

1. イメージをプルします（ローカルに存在しない場合）。
2. コンテナネットワークが存在しない場合は作成します。
3. 宣言されたポート / ボリューム / 環境変数を指定してコンテナを起動します。
4. healthy になるまで（または `startupTimeout` まで）Docker のヘルスチェックをポーリングします。
5. リゾルバーに `ContainerState` を報告します。

コンテナのライフサイクルはリコンサイルされます。プロバイダーは宣言されたサービスが実行中のコンテナと一致しているかを定期的に検証し、ドリフトしたコンテナは再起動され、孤立したコンテナは削除されます。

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

`volumes` は配列ではなく**マップ**（`name → path | spec`）であり、コンテナの環境変数は `environment`（`env` ではない）である点にご注意ください。また、`privileged` / `capabilities` フィールドはありません。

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

メモリサイズには Docker の 2 進単位を使用します。正の RAM 制限または予約量は少なくとも 6 MiB 以上である必要があり、予約量はゼロ以外のハード制限を超えることはできません。予約量はソフトターゲットであり、ハード上限ではありません。メモリまたは CPU にゼロを指定するとその制限が解除されます（スワップは設定されません）。CPU 値は有限かつ非負であり、ナノ CPU 単位で正確に表現可能である必要があります。共有メモリサイズにゼロを指定すると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が存在する場合は、`docker.resources.shmSize` を上書きします。

検証はネットワーク、ボリューム、またはコンテナを作成する前に実行されます。作成後、Omnitron は CPU クォータの上書きを含め、実際の Docker の `HostConfig` を確認します。望ましい仕様（desired-spec）ラベルだけでは制限が適用されている証明にはなりません。この同じ観測結果は、インフラストラクチャのリコンサイルやハンドオフの引き継ぎにも使用されます。

**既存のデプロイメント:** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持することがありました。現在、リコンサイルではステートフルなサービスを含め、それらのコンテナを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージピン留め、および実際の制限を確認してください。バックエンドのハンドオフでは、不一致なインフラストラクチャを暗黙的に受け入れるのではなく拒否する必要があります。再作成が必要な場合は、置き換え後のコンテナ ID が期待されます。既存の名前付きボリュームは再利用されますが、コンテナの置き換えによりサービスは中断されます。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

名前付きボリュームはオンデマンドで作成され、コンテナを再起動しても保持されます。バインドマウントはホストパスをそのまま読み取ります。

## ベアメタルプロバイダー {#bare-metal-provider}

`prod` スタック（または Docker を使用したくない環境）では、ベアメタルのプロビジョニングヒントを宣言します。これにより、ターゲットホスト上でサービスをどのようにインストール・検出・検証するかを Omnitron に指示できます。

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

管理対象外の外部ホストの場合は、`external: { host, ports }` を指定したスタックの `serviceOverride` を使用してください（後述）。これによりプロビジョニングが無効になり、接続の配線のみが行われます。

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

ここにはサービスディスカバリー層（`consul` / `k8s` プロバイダーなど）はありません。ベアメタル設定はインストールとディスク上のレイアウトを記述するものです。ライブの外部エンドポイントは `serviceOverrides.external` 経由で接続されます。

### ホストパッケージの追跡 {#tracking-host-packages}

ホストの依存関係は、それを利用するベアメタルバリアント配下に宣言します。たとえば、システムの Tor プロキシを使用するサービスでは、ホストディストリビューションの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは、その `<VERSION_CODENAME>/main` バイナリチャネルを選択します。ノード上でスコープ付き `Signed-By` キーを使用して設定してください。リポジトリを指定しない場合、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` のような systemd の依存関係はサービスの起動順序を制御するものであり、パッケージバージョンの制約は含みません。

`omnitron infra inspect <project>/<stack>` はローカルのインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージのホールド状態、およびソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** でも同じ証跡を確認できます。スタックのプロビジョニングでは、バージョンを解決する前に、非特権のプライベートな `0700` APT 状態ディレクトリ内でパッケージリストを更新します。プレビューには新しい推移的依存関係が一覧表示されます。プロビジョニングは選択結果を再検証し、削除、ダウングレード、他のインストール済みパッケージへの変更、または依存関係セットの変更を拒否します。パッケージメンテナースクリプトによってサービスが再起動される可能性があるため、稼働環境でのアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックはインスペクション時およびプロビジョニング時に実行されます。デプロイ間に更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを設定してください。

ディストリビューションのパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`、`sha256`、オプションの `directory` を含むアーキテクチャごとの `archives[arch]`）を宣言します。プロビジョニングではアーカイブのダイジェストを検証し、ホストの Python 3.9+ 検証ツールを使用して `/opt/omnitron/binaries/<name>/<version>` 配下に実行可能ファイルを展開します。

Docker の `tor` プリセットは独立したパッケージライフサイクルを持ちます。その Alpine 3.24 エントリーポイントは、コンテナにすでにパッケージがインストールされている場合を含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは、再起動されるまで現在のバイナリを保持します。システムプロキシと onion ゲートウェイはそれぞれ独立して確認してください。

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
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` でこれが出力されます。

ヘルス状態はコンテナが `running` である間のみ現在の Docker プローブ結果となります。停止中、一時停止中、または再起動中のコンテナは自身のライフサイクルステータスと `health: none` を報告し、Docker に保存された前回実行時のプローブ結果は現在の判定として再利用されません。終了エラー、OOM キル、およびそれらの理由は `error` 内で引き続き参照できます。この同じ読み取り結果が CLI、Console、およびトポロジーに提供されます。

## リコンサイルループ {#reconcile-loop}

デーモン内部では定期的なリコンサイラーが動作しています。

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

リコンサイラーは 30 秒ごと、およびオンデマンド（`omnitron infra up` / `infra down`）で実行されます。

### 変更された宣言の適用 {#applying-changed-declarations}

プロジェクトの設定を再読み込みした後、停止中または失敗したスタックを起動すると、現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャーおよび受信ノードは、同じプロビジョニングパスを通じてこのプランを適用します。既存のオブザーバーは再利用され、最初の宣言が永続的なキャッシュになることはありません。すでに実行中のスタックを起動する操作は引き続きべき等であり、設定変更はデプロイされません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックが変更された場合は、通常の仕様リコンサイルを経由します。影響を受けるコンテナのみが再作成され、変更のないサービスはネイティブの ID を維持します。名前付きボリュームはそのまま残ります。データベースやバケットのセットアップを変更すると、コンテナ仕様に変更がなくても以前のレディネス結果が無効化され、必須セットアップが再度成功する必要があります。コンテナの置き換えは対象サービスを中断させる可能性があるため、変更された宣言を適用する前に中断の計画を立て、データとスキーマの互換性を確認してください。

以前の定義を置き換える前に、候補全体が解決されます。先行するヘルススイープ、ネイティブリコンサイル、およびエンドポイントクリーンアップが先にドレインされます。同時実行中のプロビジョニング、停止、所有権更新、またはバックエンドハンドオフが、同じスタックに対する競合操作を暗黙的に承認することはありません。リトライに失敗した場合でも、診断と再試行のためにオブザーバーと受理済みの望ましい状態（desired state）が保持されます。解決が無効な場合は、以前の定義がそのまま維持されます。

宣言を削除するとそのオブザーバーは解放されますが、そのコンテナやデータは削除**されません**。明示的な削除を行うには、スタックが所有するリソースに対して通常のレビュー済み停止パスを実行する必要があります。監視のみの所有権更新も別個に扱われ、保持されたコンテナの仕様を変更することはできません。

ビルド後に `apps/omnitron` から `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` を実行すると、ネイティブ再構成、べき等リトライ、およびボリュームセンチネルを保持したレビュー済み停止・起動を検証できます。このフィクスチャはキャッシュ済みの `alpine:3.24` から 2 つの隔離されたコンテナを使用し、ポートは公開せず、検証後に自身のコンテナと一時ボリュームのみを削除します。

### 停止したコンテナが自動的に再起動される場合 {#a-container-you-stopped-comes-back}

これは運用担当者が最初に直面しやすく、別の現象と誤解されやすい挙動です。**宣言されたサービスが実行されていない場合、1 ティック以内に再起動されます**。つまり、停止してから最大 30 秒後には `docker stop` が元に戻されたように見えます。このときデーモンは `Service not running — auto-restarting` というログを出力します。

インフラストラクチャに対して障害を再現しようとする前に知っておくと役立ちます。`docker stop sample-dev-redis` はサービスを停止状態に維持するのではなく、次のリコンサイルティックまでの間しか持続しません。コンテナ自身の `RestartCount` は `0` のままで（Docker が再起動したわけではないため）、`StartedAt` だけが更新されることから、Docker の再起動ポリシーによるものとは見分けられます。サービスを停止状態に保つには、`omnitron infra down` で停止する（これは宣言された意図であり、リコンサイラーが修正するドリフトではありません）か、デーモンが管理しない使い捨てのコンテナを実行してください。

### 再試行を停止する条件 {#when-it-stops-trying}

再起動に失敗すると指数バックオフに入り、30 秒から始まって最大 15 分まで倍増します。実行中の **unhealthy** コンテナのリカバリでも同じ遅延が使用され、新しいコンテナがまだ healthy になっていない場合の作成成功を含め、すべての再作成の試みがカウントされます。`starting`、不明なヘルス状態、および作成呼び出しの成功だけではリカバリ完了とはみなされません。実行中のコンテナが `healthy` として観測され（またはネイティブプローブが宣言されておらず）、かつ必須セットアップの失敗がない場合にのみ遅延がクリアされます。バックオフの状態はデーモンの診断ログで確認できます。

unhealthy 状態からのリカバリには、以下のすべてが満たされる必要があります。

- 同一の完全なコンテナ ID および `StartedAt` に対して、完了して失敗した異なる Docker プローブが存在すること。1 つのキャッシュ結果を再読み取りしても別の失敗としてはカウントされません。
- その unhealthy 状態のインスタンスに対する最初の有効な観測から少なくとも 60 秒が経過しており、その期限以降に新たな失敗が発生していること。
- 最後のプローブが 60 秒以内のものであり、未来の日時や現在のコンテナ起動前の日時ではないこと。ネイティブ証跡が欠落または無効な場合はコンテナをそのまま維持し、リカバリが待機している理由をログに記録します。
- リトライ遅延が期限切れであり、削除直前に最新のネイティブインスペクションが行われていること。コンテナが回復、再起動、または置き換えられた場合、その削除決定はキャンセルされます。

Docker 自身の `restarting` 状態は、そのネイティブの再起動ポリシーに委ねられます。自動ヘルスリカバリと通常のプロビジョニングは同じコンテナ単位の変更ロックを使用し、監視の所有権がハンドオフされる前に両方がドレインされます。一致する Omnitron 割り当てラベルを持つ完全一致のネイティブ ID のみが削除可能です。プローブコマンドの出力は `healthCheck` から除外され、メタデータには完了時刻と終了コードのみが含まれるため、コマンド出力がこの診断フィールドを通じて漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡とリトライ遅延が保持されます。古いスナップショットをインポートした場合は新しい確認ウィンドウが開始されます。過去のポーリング回数では個別の失敗を証明できないためです。古いバックエンドへのロールバックはそのバージョンのリカバリポリシーを復元し、新しいバージョンの安全性保証は保持しません。

Docker の実際のプローブタイムスタンプと経過猶予時間を確認するには、ビルド後に `apps/omnitron` から `node test/runtime/native-health-recovery.mjs dist` を実行してください。これはキャッシュ済みの `alpine:3.24` イメージを 0.25 CPU、32 MiB メモリ、ネットワーク・ポート・ボリュームなしの使い捨てコンテナ 1 つで使用し、実際の失敗と回復を少なくとも 60 秒間観測した後、自身のコンテナのみを削除します。

## ファントムエンドポイントジャニター {#phantom-endpoint-janitor}

クラッシュまたは削除されたアプリは、ステートストアに古い環境変数インジェクションを残すことがあります。ファントムジャニターはこれらをスイープします。

- 削除されたアプリのみから参照されているエンドポイント → ファントムとしてマークされます。
- 保持期間を過ぎたファントムエンドポイントはステートストアから削除されます。
- 基盤となる Docker コンテナは、明示的に要求されない限り削除されません（運用者がデータを保持したい場合があるためです）。

## インフラストラクチャ内のシークレット {#secrets-in-infrastructure}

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

`:` の前の文字列はテンプレート内で使用される論理名であり、`{ secret: 'X' }` はデーモンの暗号化シークレットストア内のキー（`omnitron secret set X ...`）を参照します。シークレットは**インジェクション時に**解決され、ディスクに書き込まれることは決してありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックは、ネストされたプローブブロックの集合ではなく、単一の判別共用体 `{ type, target }` ペアです：

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

`http`、`tcp`、`command`、および（ブロックチェーンデーモン向けの）`jsonrpc` という 4 種類のプローブタイプがあります。インフラストラクチャゲートはこれらを使用して、依存アプリの起動ゲートをいつ解放するかを判断します。

## API ゲートウェイ統合 {#api-gateway-integration}

`gateway` が構成されている場合（プリセットまたはカスタム）、Omnitron は `configDir` と自動生成されたアップストリームマップから OpenResty 設定を実体化します。この処理は `gateway-generator.ts` が行います。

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

つまり、アプリプロセスのポートが移動しても、オペレーターが記述した nginx 設定は変更されません。生成されたアップストリームマップが常に現在の場所を指すためです。ローカルの Unix ドメインソケットへルーティングする場合は `GATEWAY_UPSTREAM_TRANSPORT=unix` を設定してください。Omnitron は、TCP アップストリームが条件付きホスト TCP ファイアウォールルールを必要とする場合にのみそれらを開放します。

## ホスト所有のパブリック Ingress {#host-owned-public-ingress}

マルチテナントの本番 Linux ホストでは、`OmnitronInfra` がアプリケーションスタックやデーモン再起動から独立した 1 つのパブリック OpenResty コンテナを所有します。このコンテナには専用の `omnitron.host-ingress.*` ラベルが付与されており、スタックの解体や通常の `infra down` で選択されないよう、`omnitron.managed`、プロジェクト、およびスタックラベルは意図的に省略されています。状態および非公開の不変な証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（制限されたパーミッションでバックアップしてください）。公開処理では、`@sha256:...` ダイジェストで固定されたイメージに対する `--pull never`、Linux の `flock` ロック、および制限されたコンテナリソース上限（`1` ワーカー、`1` CPU、`256 MiB` RAM、`64` PID、`64 MiB` tmpfs）が使用されます。

ホストを一度構成します（構成後の設定は不変であり、制御リスナーは `127.0.0.1` にのみバインドされます）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` では、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` 所有者タプルをキーとしたコンペア・アンド・スワップ（CAS）世代を通じてルートを公開します（`expectedGeneration: null` は初回公開時のみ指定でき、アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB` で `1–128 MiB` の範囲内となります）：

| コマンド | 効果 |
| ------- | ---- |
| `omnitron --json infra ingress status` | 読み取り専用ステータス：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用のアドミッションチェック（所有権、予約済みポート、スキーマ、証明書 SAN/キーの一致。`nativeConfigValidated: false` を報告） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更せずに不変ステージングと実際の `nginx -t` を実行（`nativeConfigValidated: true`、`ownerRevision` を返却） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンク公開とループバック世代確認（`preparedOwnerRevision` および初期のレガシー `takeover` をサポート） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントを維持したまま 1 つの `(project, stack, app)` 所有者を削除 |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護された `fromGeneration` へ 1 つの所有者をロールバック |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 番目のテナントが参加する前に、初期シーケンス 1 のレガシーオリジン引き継ぎをロールバック |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバック |

デプロイ中に他のテナントを妨げることなく 1 つのテナントをメンテナンス状態にするには、そのドメイン、TLS、および `reservedPorts` を保持したまま、ロケーションを `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリ所有のホストネットワークオリジンから初期移行を行う場合は、最初の `validate`/`apply` 時に `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER `certificateSha256` プローブ）を指定してください。`stack start --infrastructure preserve --dry-run` は、検証済みの先行コンテナを `retainedIngress` の下で追跡します。詳細は [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-INGRESS.md) を参照してください。

## 保持されたインフラストラクチャバインディング {#retained-infrastructure-bindings}

スタックをレガシーなホスト所有のインフラストラクチャ（`postgres`、`minio`、`nominatim`）から移行する際、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は、双方向の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとして、ローカルの Unix ソケット上で動作します：

| コマンド | 効果 |
| ------- | ---- |
| `omnitron retained-bindings identity` | 双方向シーリング用のカストディアン公開鍵 ID を出力 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | レビュー済みのレガシーバインディングチケットを、その正確な宣言ダイジェストに対して承認 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みバインディングカプセルを新しい出力ファイルにシールまたは適用 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前に承認されたバインディングチケットを取り消し |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ---- |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニング |
| `omnitron infra down` | 観測された Docker ID に基づいて、所有しているスタンドアロンコンテナを停止および削除します。ボリュームは保持されます。レガシーの `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測されたコンテナおよびセットアップ |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログを末尾から追跡表示 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--dry-run]` | ワークスペースパッケージのマイグレーションスクリプトを依存関係順に解決して実行します。パッケージを確認するには `--dry-run` を使用してください。 |
| `omnitron infra reset --yes` | 所有しているスタンドアロンコンテナを再作成し、既存のボリュームを再利用します。 |

1 つのホスト上で複数のスタックが同じサービスを実行している場合は、所有するスタックを明示的に選択してください。CLI は project と stack のラベルを照合し、ID によって検査対象のコンテナを開きます。スコープ指定されたアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開き、そこでコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完全なリファレンス：[CLI / Infrastructure](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| --- | --- | ------ |
| アプリが「waiting for infrastructure」のまま進まない | クリティカルなサービスが異常またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を増やす |
| `omnitron infra up` がポート競合を報告する | 2 つのスタックが同じポートで競合している | スタック設定で `portOffsets` を使用する |
| リコンサイラーがコンテナを再作成し続ける | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行する |
| アプリにファントム環境変数が残る | 古いサービス宣言がクリーンアップされていない | ファントム・ジャニターが自動的に処理するため、保持期間後に再実行する |
| ヘルスチェックは通るがアプリが接続できない | ネットワークファイアウォールまたは Docker ネットワークの不一致 | コンテナが正しいネットワーク上にあるか確認し、`omnitron infra logs <service>` を確認する |

## アンチパターン {#anti-patterns}

- **アプリコード内に `DATABASE_URL` をハードコーディングする。** このサブシステムの目的自体がそれを注入することにあります。`process.env.DATABASE_URL` を読み取ってください。
- **必須サービスで `critical: true` を省略する。** これがないと、データベースの準備が整う前にアプリが起動して異常終了します。デフォルトは `true` ですので、そのままにしてください。
- **DB オフセットなしで dev と staging 間で `redis` インスタンスを共有する。** キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースをクリアするためにコンテナリセットを使用する。** リセットは名前付きボリュームを保持します。内容を変更するには、データベース独自のレビュー済みメンテナンス手順を使用してください。
- **環境変数テンプレートにシークレットをリテラルとして埋め込む。** `${secret:X}` テンプレートを使用してください。デーモンが注入時に復号します。
- **リゾルバーをバイパスして Docker Compose を手書きする。** `omnitron.config.ts` との乖離により、リコンサイラーがスラッシングを起こします。

## プロビジョニング前の準備状況確認 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これはアプリケーションフックのドライラン実行ではなく、観測処理です。ポートを予約したり新しい所有者を登録したりすることなく、プロビジョニングと同じリゾルバーを使用してローカルのインフラストラクチャプランを解決します。

自動的に推論されたデータベースおよびバケットの要件は、明示的なポートや認証情報の上書きを行っても維持されます。同じコンテナに対する宣言が競合する場合、最初のアプリケーションの仕様を暗黙的に選択するのではなく、プランを拒否します。無効なサービスプリセットは、別のレガシープランへフォールバックするのではなく解決に失敗します。網羅範囲については [Console の準備状況レポート](./console.md#stacks) を、自動化については [CLI 終了コード](./cli.md#stack-management) を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` が配置される場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` のメソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体構成における位置づけ
