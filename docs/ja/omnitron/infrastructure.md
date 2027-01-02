---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# インフラストラクチャ {#infrastructure}

Omnitron は、インフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。アプリケーションは必要なもの（Postgres データベース、Redis インスタンス、カスタムのブロックチェーンデーモンなど、あらゆるもの）を宣言します。所有するスタックは不足しているサービスをプロビジョニングし、接続パラメータを解決してアプリケーションの起動時に注入します。ノード割り当てまたは外部管理スタックは、それらのサービスの別のコピーをプロビジョニングすることなく、明示的な接続設定を使用します。

配置やバインディングを確認するには、[トポロジーワークスペース](./topology.md)を使用してください。ノード間の修復、リソースを考慮した配置、およびデータ復旧は[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナをプロビジョニングするだけでは、それらの保証は実装されません。

`apps/omnitron/src/infrastructure/` に基づいて検証済みです：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — オーケストレーターサービス
- `service-resolver.ts` — スタックごとに適切なプロバイダーを選択
- `container-runtime.ts` — Docker プロバイダー
- `stack-infra-manager.ts` — スタックごとのライフサイクル
- `server-registry.ts` — ベアメタル接続レジストリ
- `config-normalizer.ts` — スキーマ検証
- `host-ingress.service.ts` — 共有ホスト Ingress ライフサイクル
- `host-ingress-config.ts` — ホストゲートウェイ設定
- `infrastructure-gate.ts` — レディネスバリア（依存関係が正常になるまでアプリ起動をブロック）
- `phantom-endpoint-janitor.ts` — 無効な名前解決のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイムコントラクト
- `types.ts` — 公開型定義
:::

## 2つの宣言レイヤー {#two-layers-of-declaration}

| レイヤー | 宣言する内容 | 場所 |
| ----- | ---------------- | ----- |
| **エコシステム（Ecosystem）** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ（App）** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステムレイヤーでは「これらのデータベースを含めてポート 5432 で Postgres を実行する」と宣言し、アプリレイヤーでは「これらの環境変数を使用して `main` データベースにアクセスする必要がある」と宣言します。リゾルバーがこの2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の検出は、アプリケーションが何を必要としているかを明らかにするものです。すべてのノードにその依存関係をプロビジョニングしたり、マイグレーションを実行したりする権限を付与するわけではありません。スタックの `infrastructureOwnership` がその責任を宣言します：

| モード | 責任範囲 |
| --- | --- |
| `stack`（デフォルト） | スタックが検出された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングしてそのマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当てが、コントローラーから提供された接続設定を使用してアプリケーションを起動します。その `managedOrigin` がソースとなるプロジェクト/スタックを識別します |
| `external` | スタックは明示的に設定された既存サービスに対してアプリケーションを起動します。外部の運用者がプロビジョニングとマイグレーションを所有します |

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

コントローラーは引き続きソーススタックのインフラストラクチャに対する責任を負います。ノード割り当てを再起動しても、アプリケーション要件を新しい `sample/deployed` コンテナとして再解釈したり、デフォルトのデータベース/Redis エンドポイントに置き換えたり、マイグレーションを再実行したりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定とその明示的なソースバインディングを保持します。これは Omnitron のプロビジョニングおよびマイグレーションのステージを制御します。アプリケーションが所有する起動フックは引き続きアプリケーション独自の設定に従い、同じ所有権ポリシーを尊重する必要があります。

非所有モードはローカルのアプリケーション割り当てにのみ適用され、コントローラーのリモート/クラスタースタックには適用されません。非所有モードではスタックレベルのインフラストラクチャ宣言や `serviceOverrides` が拒否され、他のスタックに属するエコシステムのデフォルト値は無視されるため、アプリケーションの接続設定を明示的に指定してください。所有スタックであっても、一部の依存関係のみが外部にある場合は、サービスごとの external オーバーライドを引き続き使用できます。所有権診断は、これらのケースを Docker デーモンが利用できない場合と区別します。外部サービスの準備状態は、エンドポイントへの到達可能性、認証情報、およびスキーマが適切なチェックによって検証されるまで**不明（unknown）**のままとなります。プロビジョニングをスキップすることは、データベースの準備が整っている証明にはなりません。

スタックが非所有になった場合、所有権の更新によって不要になったインプロセスモニターを解放できます。これによりコンテナの停止や削除、ボリュームの変更、マイグレーションの実行は行われません。`managedOrigin` を持つものの明示的な所有権モードがないレガシーな割り当ては、移行されるまでフェイルクローズ（安全側に失敗）します。バインディングされていない古い生成済み設定はその名前からは識別できないため、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは、実行中のノードを遡及的に修正することはありません。

`--keep-infrastructure` を指定したメンテナンス停止でも、永続的な保持ポリシーが維持されます。レビュー済みの保持起動は、プロビジョニングやセットアップ・マイグレーションの再実行を行わずに、既存のネイティブリソースを再確認します。通常の起動や自動起動でこのポリシーをバイパスすることはできません。保持されたリリースを再開する際は[保持起動レビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。変更を意図している場合にのみ、別途レビューされたリコンシリエーションを選択してください。

## レディネスには必須サービスのセットアップが含まれます {#readiness-includes-required-service-setup}

実行中のコンテナ、成功したネイティブヘルスプローブ、および完了したサービスセットアップは、それぞれ別の事実です。Omnitron はこれら3つすべてを保持します。`postProvision` を持つプリセットは、インフラストラクチャが準備完了になる前に正常に終了する必要があります。PostgreSQL のデータベース作成と必須拡張機能、および匿名アクセスを無効にした MinIO バケットの作成は必須のセットアップです。部分的な成功ではスタックを準備完了として報告することはできず、診断によって失敗した宣言が特定されます。

セットアップの状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用してください。Console の Containers およびスタックインフラストラクチャにも同じ証跡が表示されます。Docker の health 列は引き続きネイティブプローブの結果を表すため、失敗したセットアップの横に `healthy` と表示されることがあります。`pending` はセットアップが未完了であることを意味し、`ready` は観測されたコンテナ世代で完了が確認されたことを示し、`failed` にはその理由が含まれます。セットアップの観測結果がない場合は**未検証（not verified）**となります。古いデーモンやネイティブのみの一覧表示では、セットアップが成功したことを証明できません。ローカルデーモンが利用できない場合、スコープ指定なしの `infra status` はネイティブのみのデータとしてラベル付けします。

`--stack` を指定しない場合、インベントリはこのマシン全体を対象とします。`--stack example/dev` を指定すると、コントローラーが公開プロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、応答はそのノードから取得されます。サービス数を 0 と報告したノードは、インベントリを報告しなかったノードとは区別して識別されます。ノードごとのカバレッジが不完全な場合、ゼロ以外の終了コードを返し、応答したノードの行を保持します。コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブのヘルス状態が許す限り、上限付きバックオフで再試行されます。これにより、それ以外の点で正常なコンテナが再起動されることはありません。新しいコンテナ ID、再起動時刻、またはセットアップ宣言の変更があると、以前の確認は無効になります。バックエンドのハンドオフは観測結果を保持するため、ネイティブポーリングによって失敗したセットアップが消去されることはありません。ロールバック後の古いバックエンドでは、これらの新しいセットアップ診断は強制されません。

カスタムプリセットのフックはべき等でなければならず、必須ステップが失敗した場合は例外をスローする必要があります。PostgreSQL の拡張機能は、選択したイメージ内に存在している必要があります。MinIO のセットアップ再試行では、古い設定で作成されたバケットであっても `anonymous=none` を復元します。セットアップエラーには Titan 診断が使用され、テキストを制限する前に既知のサービス認証情報が墨消しされます。インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションヘルスを保証するものではありません。それらには個別のチェックがあります。

ネイティブリグレッションチェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュされた PostgreSQL および MinIO のプリセットイメージが必要です。このチェックは、ネットワークや公開ポートを持たず、CPU/メモリが制限され、メモリバックエンドのデータを使用するプライベートコンテナのみを作成し、その後それらのコンテナを確実に削除します。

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

各エントリでは、次の2つの形式がサポートされています：

- **プリセット省略形（Preset shorthand）** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリが完全な `IServiceRequirement` に展開します。
- **完全な要件定義（Full requirement）** — カスタムサービス向けの直接的な `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | 種別 | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | データベース | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | キャッシュ | `6379` | maxmemory ポリシーを設定可能 |
| `minio` | ストレージ | `9000`（API）、`9001`（コンソール） | バケット、クォータ、公開/非公開を設定可能 |
| `openresty` | ゲートウェイ | `8080` | `configDir` をマウント、Lua のホットリロードに対応 |
| `tor` | デーモン | 設定可能 | Hidden service をサポート |

プリセットにはバージョン管理が行われています。omnitron のバージョンを上げるとプリセットのデフォルト値が変更される場合がありますが、各プロジェクトは独自のエコシステム設定を固定できます。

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

各アプリの `config/default.json` 内で次のように定義します：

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

### 省略形のブール値設定 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有 Postgres 内にこのアプリ用のデータベースを1つ自動作成し、`DATABASE_URL` を注入します |
| `"database": { "dialect": "mysql" }` | ダイアレクトのヒント（プリセットアーキテクチャは代替手段をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | 共有 Redis コンテナ内の Redis DB インデックスを自動割り当てし、`REDIS_URL` を注入します |
| `"s3": true` | 共有 MinIO 上のデフォルトバケット（`image` / `docker.image` で固定されていない限り、同梱の MinIO Dockerfile からビルドされます） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated` と `redis.dedicated` は将来の互換性のために TypeScript インターフェース上に存在しますが、リゾルバーによって**読み取られることはありません**。スタック内のすべてのアプリは1つの PostgreSQL コンテナ（データベースは分離）と1つの Redis コンテナ（DB インデックスは分離）を共有します。アプリに独立したサーバーが必要な場合は、別のスタックまたは明示的な `serviceOverrides.external` ホストを使用してください。

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセット以外のインフラストラクチャを必要とするアプリの場合は、`infrastructure: { <name>: {...} }` の下に完全な `IServiceRequirement` を宣言してください。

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

`env` の値は3つのテンプレートプレースホルダーをサポートしています：

| テンプレート | 解決結果 |
| -------- | ----------- |
| `${host}` | プロビジョナーによって解決されたホスト名 / IP |
| `${port:<name>}` | 指定されたポート名に対して解決されたポート番号 |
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

アプリは起動時にリテラル値として `SEARCH_URL=http://localhost:9200` および `SEARCH_API_KEY=<decrypted value>` を受け取ります。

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

**インフラストラクチャゲート**（`infrastructure-gate.ts`）は、すべての `critical: true` サービスが正常になるまでアプリの起動をブロックします。重要ではないサービスはベストエフォートで処理されます。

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — プロビジョニングを無効化し、既存のサーバーを参照します。
- `docker: { ... }` — Docker 設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `startupTimeout?: number` — 起動レディネスの期限（ミリ秒）をオーバーライドします。
- `disabled: true` — このスタックではこのサービスを完全にスキップします。

`<appName>/<serviceName>` キーを使用して、アプリスコープのオーバーライドを指定することもできます：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker プロバイダー {#docker-provider}

Docker は `dev` / `test` スタックのデフォルトです。このプロバイダーは次の処理を行います。

1. イメージをプルします（ローカルにない場合）。
2. コンテナーネットワークが存在しない場合は作成します。
3. 宣言されたポート / ボリューム / 環境変数でコンテナーを起動します。
4. 正常になる（または `startupTimeout` に達する）まで Docker のヘルスチェックをポーリングします。
5. `ContainerState` をリゾルバーに報告します。

コンテナーのライフサイクルは調整（reconcile）されます — プロバイダーは宣言されたサービスが実行中のコンテナーと一致しているかを定期的に検証します。ドリフトしたコンテナーは再起動され、孤立したコンテナーは削除されます。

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

`volumes` は配列ではなく**マップ**（`name → path | spec`）であり、コンテナーの環境変数は `env` ではなく `environment` である点に注意してください。`privileged` や `capabilities` フィールドはありません。

### コンテナーのリソース制限 {#container-resource-limits}

`docker.resources` は、同じアロケーターを通じてサービスコンテナーと Docker アプリケーションの両方に適用されます。

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

メモリサイズには Docker の2進単位（binary units）を使用します。正の RAM 上限（limit）または予約（reservation）は 6 MiB 以上である必要があり、予約はゼロ以外のハード上限を超えることはできません。予約はハードキャップではなくソフトターゲットです。メモリまたは CPU にゼロを指定するとその制限が解除されます（スワップは設定されません）。CPU 値は有限かつ非負であり、ナノ CPU 単位で正確に表現可能である必要があります。共有メモリサイズにゼロを指定すると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が指定されている場合は、`docker.resources.shmSize` を上書きします。

検証はネットワーク、ボリューム、またはコンテナーを作成する前に実行されます。作成後、Omnitron は CPU クォータの上書きを含め実際の Docker `HostConfig` を確認します。希望スペック（desired-spec）ラベルだけでは制限が適用されている証明にはなりません。この同じ観測結果は、インフラストラクチャの調整（reconciliation）とハンドオフの引き継ぎ（handoff adoption）にも使用されます。

**既存のデプロイメント:** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持し続ける場合がありました。現在、調整処理はステートフルサービスを含め、それらのコンテナーを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージのピン留め、および実際の上限値を確認してください。バックエンドのハンドオフは、不一致のあるインフラストラクチャを暗黙的に受け入れるのではなく拒否する必要があり、再作成が必要な場合は置き換え先のコンテナー ID が想定されます。既存の名前付きボリュームは再利用されますが、コンテナーの置き換え中はサービスが中断します。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

名前付きボリュームはオンデマンドで作成され、コンテナーの再起動後も維持されます。バインドマウントはホストパスからそのまま読み取ります。

## ベアメタルプロバイダー {#bare-metal-provider}

`prod` スタック（または Docker を使用したくない環境）では、ベアメタルプロビジョニングのヒントを宣言します。これにより、対象ホスト上でサービスをインストール / 特定 / 検証する方法を Omnitron に指示します。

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

管理対象外の外部ホストについては、`external: { host, ports }` を指定したスタックの `serviceOverride` の使用を推奨します（後述） — これによりプロビジョニングが無効になり、接続の配線のみが行われます。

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

ここにはサービスディスカバリー層（`consul` や `k8s` プロバイダー）はありません — ベアメタル設定はインストールとディスク上のレイアウトを記述するものです。稼働中の外部エンドポイントは `serviceOverrides.external` を介して接続します。

### ホストパッケージの追跡 {#tracking-host-packages}

ホストの依存関係は、それらを利用するベアメタルバリアント配下に宣言します。たとえば、システムの Tor プロキシを使用するサービスでは、ホストディストリビューション向けの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは `<VERSION_CODENAME>/main` バイナリチャネルを選択します。スコープ指定された `Signed-By` キーを使ってノード上に設定してください。リポジトリを指定しない場合、ホストの APT ポリシーによって候補パッケージが選択されます。`Requires=tor@default.service` のような systemd の依存関係はサービスの起動順序を制御するものであり、パッケージのバージョン制約は持ちません。

`omnitron infra inspect <project>/<stack>` はローカルのインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージのホールド状態、およびソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** から同じ証跡を確認できます。スタックのプロビジョニングでは、バージョンを解決する前に、非特権のプライベート `0700` APT 状態ディレクトリ内でパッケージリストを更新します。プレビューには新しい推移的依存関係がすべて一覧表示されます。プロビジョニングは選択内容を再度検証し、削除、ダウングレード、他のインストール済みパッケージの変更、または依存関係セットの変化を拒否します。パッケージメンテナースクリプトがサービスを再起動する場合があるため、稼働中のアップグレードはメンテナンスウィンドウで確認してください。パッケージチェックはインスペクション時とプロビジョニング時に実行されます。デプロイメント間に更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを構成してください。

ディストリビューションパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`、`sha256`、オプションの `directory` を含むアーキテクチャごとの `archives[arch]`）を宣言します。プロビジョニングはアーカイブのダイジェストを検証し、ホストの Python 3.9 以降のベリファイアを使用して `/opt/omnitron/binaries/<name>/<version>` 配下に実行可能ファイルを展開します。

Docker の `tor` プリセットは別のパッケージライフサイクルを持ちます。その Alpine 3.24 エントリーポイントは、コンテナーにパッケージが既にインストールされている場合を含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは再起動されるまで現在のバイナリを保持します。システムプロキシとオニオンゲートウェイは個別に検査してください。

## コンテナーの状態 {#container-state}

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
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` はこれを出力します。

ヘルス状態は、コンテナーが `running` の間のみ現在の Docker プローブの結果となります。停止中、一時停止中、または再起動中のコンテナーは、そのライフサイクル状態と `health: none` を報告します。前回の実行時に Docker が保存したプローブ結果は現在の判定として再利用されません。`IStackInfraStatus['services'][name]` の `startedAt` と `healthCheck`（`{ completedAt, exitCode }`）は、コンテナーが `running` であり、`exitCode` が安全な整数（safe integer）で、ナノ秒精度の比較によって `completedAt >= startedAt` が確認された場合にのみ設定されます — 同じミリ秒内であっても以前のコンテナー実体からのプローブは破棄されます。`healthCheck` は最後に完了したネイティブプローブの診断メタデータです（集約された `health` とは別であり、新しいプローブが完了していない間はポーリング間で同じ値が繰り返されることがあります）。保全アドミッション（preservation admission）と `doctor`（`infra.health-probe`）は最新のネイティブプローブを強制します。現在の `(containerId, startedAt)` に対する最新の完了プローブが欠落している、古い（デフォルトで 60 秒または `interval + timeout` を超えている）、または失敗している（`exitCode !== 0` または `failingStreak > 0`）場合、Docker の集約 `healthy` 文字列だけでは十分ではなくなりました。保全プリフライトは、それ以外の点では正常な変更されていないコンテナー世代に古いまたは失敗したプローブが残っている場合に `probe-pending` を報告し（起動後の受け入れが観測期限内で待機できるようにします）、プローブの証跡を確立できない場合は `probe-unverified` でブロックします。終了エラー、OOM kill、およびそれらの理由は引き続き `error` で確認できます。同じ読み取り値が CLI、Console（**Not ready**）、およびトポロジーに供給されます。

ローカルの Docker デーモンの再起動後、終了コード `255` で終了した保持済みの `always`/`unless-stopped` コンテナーは、兄弟コンテナーが 2 分以内に再起動された場合に自動的に回復され、リロードされたチェックアウトゲートウェイはマウントされたツリーと Lua バイトを置き換え先のワーカーと照合して検証します（古いバックエンドを橋渡しするには `omnitron stack revalidate --checkout-restart` または `xec update revalidate` を使用してください）。

## リコンサイルループ {#reconcile-loop}

デーモン内では定期的なリコンサイラが実行されています：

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

リコンサイラは 30 秒ごと、およびオンデマンド（`omnitron infra up` / `infra down`）で実行されます。

### 変更された宣言の適用 {#applying-changed-declarations}

プロジェクトの設定を再読み込みした後、停止中または失敗したスタックを起動すると、現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャーと受信側ノードは、同じプロビジョニングパスを通じてこのプランを適用します。既存のオブザーバーは再利用され、最初の宣言が永続的なキャッシュになることはありません。すでに実行中のスタックを起動する操作はべき等であり、設定変更のデプロイは行われません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックが変更された場合は、通常の仕様リコンシリエーションが行われます。影響を受けるコンテナのみが再作成され、変更のないサービスはネイティブ ID を維持します。名前付きボリュームはそのまま残ります。データベースやバケットのセットアップを変更すると、コンテナ仕様に変更がなくても以前のレディネス結果が無効になり、必須セットアップが再び成功する必要があります。コンテナの置換は影響を受けるサービスを中断させる可能性があるため、変更された宣言を適用する前にその中断を計画し、データおよびスキーマの互換性を確認してください。

以前の定義を置き換える前に、候補全体が解決されます。先行するヘルススイープ、ネイティブリコンシリエーション、およびエンドポイントのクリーンアップが最初にドレインされます。同一スタックに対する並行したプロビジョニング、停止、所有権のリフレッシュ、またはバックエンドのハンドオフによって、競合する操作が暗黙的に承認されることはありません。再試行が失敗した場合は、診断および再試行のためにオブザーバーと受け入れ済みの望ましい状態が保持されます。解決が無効な場合は、以前の定義がそのまま維持されます。

宣言を削除するとそのオブザーバーは解放されますが、そのコンテナやデータは**削除されません**。明示的な削除には、スタックが所有するリソースに対する通常のレビュー済み停止パスが必要です。監視のみの所有権リフレッシュも独立しており、保持されているコンテナの仕様を変更することはできません。

ネイティブの再構成、べき等な再試行、および保持されたボリュームセンチネルを用いたレビュー済み停止/起動を確認するには、ビルド後に `apps/omnitron` から `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` を実行してください。このフィクスチャはキャッシュされた `alpine:3.24` から 2 つの隔離されたコンテナを使用し、ポートは公開せず、検証後に自身のコンテナと一時ボリュームのみを削除します。

### 停止したコンテナが再起動する {#a-container-you-stopped-comes-back}

これは運用者が最初に遭遇する挙動であり、別の事象と誤解しやすい点です。**実行中でない宣言済みサービスは、1 ティック以内に再起動されます** — 停止してから最大 30 秒後には、`docker stop` が取り消されたように見えます。デーモンは `Service not running — auto-restarting` とログに出力します。

インフラストラクチャに対して障害を再現しようとする前に知っておくと役立ちます：`docker stop sample-dev-redis` はサービスを停止状態に保つのではなく、次のリコンシリエーションティックまでしか持続しません。コンテナ自身の `RestartCount` は `0` のまま（Docker が行ったわけではないため）ですが、`StartedAt` は更新されるため、Docker の再起動ポリシーによるものと区別できます。サービスを停止状態に保つには、`omnitron infra down` を通じて停止する（これはリコンサイラが修正するドリフトではなく、宣言された意図として扱われます）か、デーモンが管理しない使い捨てコンテナを実行してください。

### 再試行を停止する条件 {#when-it-stops-trying}

再起動に失敗するとエクスポネンシャルバックオフに入り、30 秒から始まって上限 15 分まで倍増していきます。実行中の **unhealthy** なコンテナの復旧でも同じ遅延が使用され、新しいコンテナがまだ healthy になっていない場合の作成成功も含め、すべての再作成試行がカウントされます。`starting`、不明なヘルス状態、および作成呼び出しの成功だけでは復旧とはみなされません。実行中のコンテナが `healthy` として観測され（またはネイティブプローブが宣言されておらず）、必須セットアップの失敗もない場合、遅延はクリアされます。バックオフはデーモンの診断ログで確認できます。

unhealthy からの復旧には、次のすべてが必要です：

- 同一の完全コンテナ ID および `StartedAt` に対する、完了して失敗した異なる Docker プローブ結果であること（キャッシュされた 1 つの結果を再読み込みしても、別の失敗としてはカウントされません）。
- その unhealthy なインスタンスが最初に有効に観測されてから少なくとも 60 秒が経過しており、期限以降に新しい失敗が発生していること。
- 最後のプローブが 60 秒以内のものであり、未来の時刻や現在のコンテナ起動時刻より前の日付でないこと。ネイティブな証跡が欠落または無効な場合、コンテナはその場に残され、復旧を待機している理由がログに記録されます。
- 再試行遅延が期限切れであり、削除直前に最新のネイティブインスペクションが行われること。復旧、再起動、または置換されたコンテナがある場合は、その判断がキャンセルされます。

Docker 自身の `restarting` 状態は、ネイティブの再起動ポリシーに委ねられます。自動ヘルス復旧と通常のプロビジョニングは同じコンテナ単位のミューテーションロックを使用し、監視の所有権がハンドオフされる前にどちらもドレインされます。一致する Omnitron 割り当てラベルを持つ正確なネイティブ ID のみが削除可能です。プローブコマンドの出力は `healthCheck` から除外され、メタデータには完了時刻と終了コードのみが含まれるため、この診断フィールドを通じてコマンド出力が漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡と再試行遅延が保持されます。古いスナップショットをインポートすると新しい確認ウィンドウが開始されます（過去のポーリング回数では個別の失敗を証明できないためです）。古いバックエンドへのロールバックはそのバージョンの復旧ポリシーを復元し、新しい安全保証は維持されません。

Docker の実際のプローブタイムスタンプと経過グレース期間を検証するには、ビルド後に `apps/omnitron` から `node test/runtime/native-health-recovery.mjs dist` を実行してください。これはキャッシュされた `alpine:3.24` イメージを 0.25 CPU、32 MiB メモリ、ネットワーク・ポート・ボリュームなしの 1 つの使い捨てコンテナで使用します。少なくとも 60 秒間、実際の失敗と復旧を観測し、その後自身のコンテナのみを削除します。

## ファントムエンドポイントジャニター {#phantom-endpoint-janitor}

クラッシュまたは削除されたアプリは、ステートストアに古い環境変数インジェクションを残すことがあります。ファントムジャニターはこれらを掃き出します：

- 削除されたアプリによってのみ参照されているエンドポイント → ファントムとしてマークされます。
- 保持ウィンドウを過ぎたファントムエンドポイントはステートストアから削除されます。
- 基盤となる Docker コンテナは、明示的に要求されない限り削除されません（運用者がデータを保持したい場合があるためです）。

## インフラストラクチャにおけるシークレット {#secrets-in-infrastructure}

サービスごとに `secrets` で宣言します：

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

`:` の前の文字列がテンプレート内で使用される論理名であり、`{ secret: 'X' }` がデーモンの暗号化シークレットストア内のキー（`omnitron secret set X ...`）を参照します。シークレットは**インジェクション時に**解決され、ディスクに書き込まれることは決してありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックはネストされたプローブブロックの集合ではなく、単一の判別可能な `{ type, target }` ペアです：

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

プローブタイプは 4 種類 — `http`、`tcp`、`command`、および `jsonrpc`（JSON-RPC 2.0 デーモンおよび RPC ノード向け）です。インフラストラクチャゲートはこれらを使用して、依存アプリの起動ゲートをいつ解放するかを判断します。

### 境界付き JSON-RPC プローブとプライベートプローブアカウント {#bounded-jsonrpc-probes}

JSON-RPC ヘルスチェックは、`boundedProbe: true` をオプトインしない限り既存の `CMD-SHELL` コマンドと `containerSpecHash` を維持します（明示的な `docker.healthCheck` は常に優先されます）。`boundedProbe` を切り替えると不変の Docker ヘルスチェックが変更されるため、双方向でレビュー済みのコンテナ置換が必要になります（`--infrastructure preserve` は仕様の不一致を拒否します）：

- **予算化されたタイムアウトと安全な `curl` フラグ：** 外側の Docker `timeout >= 2ms`（デフォルトは `'10s'`）が必要です。Omnitron は総転送時間を Docker タイムアウトの 80%、接続タイムアウトをその半分かつ最大 `2s`（最小 `1ms`、例：`10s` → 接続 `2s`、`--max-time` `8s`）として予算配分し、`curl -q -sf --globoff --noproxy '*'`（`.curlrc`、プロキシ、URL グロビングを無効化）を実行します。`requireResult` がない場合、外側のシェルを `exec curl ... --output /dev/null` で置き換えます。
- **厳格な JSON-RPC 2.0 検証（`requireResult: true`）：** `boundedProbe: true`、およびコンテナ内の `curl` 8.4+ と `jq` が必要です。レスポンスサイズの上限を `--max-filesize 65536`（64 KiB）に設定し、curl の終了コード `0`、HTTP `200`、および単一の JSON-RPC 2.0 オブジェクト（`jsonrpc == "2.0"`、`id == "health"`、`error` フィールドなし、`has("result")`、`.result != null` — `false` および `0` は有効 — かつ有限数値）であることを検証します。`jq` が欠落している場合はプローブが失敗し、プローブ出力が漏洩しないようボディおよびパースエラーは破棄されます。
- **厳格なストリーミングプロファイル（`resultProfile: 'strict-v1'`）：** `boundedProbe: true`、`requireResult: true`、外側の Docker `timeout >= 1s`、POSIX `/bin/sh`、`curl` 8.4+、`jq` 1.7+（`--stream`）、GNU coreutils の `timeout`（`--foreground` なしのプロセスグループシグナル送信）、および終了した子孫プロセスを回収するコンテナ init を必要とするオプトインの強化設定です。`curl` は Docker タイムアウトの 70%（`--max-filesize 65536`）を受け取り、80% で動作する独立した `LC_ALL=C timeout --signal=KILL` ウォッチドッグがプロセスグループ全体（ストールした `jq` パーサーを含む）を終了させ、`jq -ne --stream` は `jq` が折りたたむ前に重複したトップレベルエンベロープフィールド（エスケープされた表記や分離されたオブジェクト値を含む）、ネスト深度 `> 64`、および非有限/NaN 数値を拒否します。`resultProfile` を省略すると、既存の生成コマンドがバイト単位で維持されます。
- **Vault からプロビジョニングされるプローブ認証情報（`probeNetrcFile` / `probeNetrcAuth`）：** [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) を使用して認証情報をプロビジョニングまたはローテーションすると、`$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内に `0600`）が書き込まれます。`docker.volumes` に**親ディレクトリ**を読み取り専用（`readonly: true`）でマウントし（直接のファイルバインドはアトミックローテーション後も古い inode を固定してしまうため禁止です）、そのうえで `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true` を設定して、インラインの `auth` は省略します。Cookie 認証のデーモンには、カスタム `command` または `docker.healthCheck` が必要です。

## API ゲートウェイ統合 {#api-gateway-integration}

`gateway`（プリセットまたはカスタム）が設定されている場合、Omnitron は `configDir` と自動生成されたアップストリームマップ（`gateway-render.ts` および `presets/gateway-openresty.ts` によってレンダリング）から OpenResty 設定を具体化します。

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

これにより、アプリプロセスのポートが移動しても、運用者が記述した nginx 設定を変更する必要はありません — 生成されたアップストリームマップが常に現在の場所を指します。ローカルの Unix ドメインソケットへルーティングする場合は `GATEWAY_UPSTREAM_TRANSPORT=unix` を設定してください。Omnitron は TCP アップストリームが必要とする場合にのみ、条件付きのホスト TCP ファイアウォールルールを開放します。

## ホスト所有のパブリック Ingress {#host-owned-public-ingress}

マルチテナントの本番 Linux ホストでは、`OmnitronInfra` がアプリケーションスタックやデーモンの再起動とは独立して 1 つのパブリック OpenResty コンテナを所有します。このコンテナには専用の `omnitron.host-ingress.*` ラベルが付与され、`omnitron.managed`、プロジェクトラベル、およびスタックラベルは意図的に省略されているため、スタックのティアダウンや通常の `infra down` で選択されることはありません。状態ファイルおよびプライベートなイミュータブル証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（制限の厳しいパーミッションでバックアップしてください）。公開では、`@sha256:...` ダイジェストで固定されたイメージに対して `--pull never` を使用し、Linux の `flock` ロックと制限付きコンテナリソース（`1` ワーカー、`1` CPU、`256 MiB` RAM、`64` PID、`64 MiB` tmpfs）で実行されます。

ホストを一度だけ構成します（構成後の設定はイミュータブルです。制御リスナーは `127.0.0.1` のみにバインドされます）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` では、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` オーナーのタプルをキーとする compare-and-swap 世代（generation）を通じてルートを公開します（`expectedGeneration: null` は初回公開時のみ指定します。アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB` で `1–128 MiB` の範囲内となります）：

| コマンド | 効果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 読み取り専用のステータス：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用のアドミッションチェック（所有権、予約ポート、スキーマ、証明書の SAN/鍵の一致を確認し、`nativeConfigValidated: false` を報告） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更せずにイミュータブルなステージングと実際の `nginx -t` を実行（`nativeConfigValidated: true`、`ownerRevision` を返却） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンクの公開とループバック世代の確認応答（`preparedOwnerRevision` および初回のレガシー `takeover` をサポート） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントをそのまま維持したまま、1 つの `(project, stack, app)` オーナーを削除 |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護された状態で 1 つのオーナーを `fromGeneration` にロールバック |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 番目のテナントが参加する前に、初回のシーケンス 1 のレガシーオリジン引き継ぎをロールバック |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバック |

他のテナントを妨げることなくデプロイ中に 1 つのテナントをメンテナンス状態にするには、そのドメイン、TLS、および `reservedPorts` を保持したまま、`locations` を `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリ所有のホストネットワークオリジンから初期移行を行う場合は、最初の `validate`/`apply` 時に `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER の `certificateSha256` プローブ）を指定します。`stack start --infrastructure preserve --dry-run` は、検証済みの前任を `retainedIngress` の下で追跡します。ルートが取り下げられた後、完全な `stack stop` は元のプロジェクトの削除を完了できるようになり、不完全な停止中の自動再作成をブロックしつつ、後続のサービス提供世代、アクティブなホストプロキシ、および廃止された前任の ID を検証します。詳細は [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md) を参照してください。

## ストレージルートとバッチ予約 {#storage-roots-and-batch-reservations}

ローカルボリュームや MinIO オブジェクトストレージを拡張する長時間実行ジョブは、空きディスク容量を奪い合う代わりに、コントローラー所有の SQLite 予約を通じて容量を調整できます。VM イメージ、バッキングストレージ、スクラッチディレクトリに対するインスタンスローカルなファイルシステム ID（`device` + `inode`）は、`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` で保存します（初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` で設定でき、`SavedDaemonConfig.storageRoots` 配下に永続化され、RPC デーモン設定には公開されません）。仮想ストレージルートが設定されたマネージドマスターデーモンでは、これらの同じルートによって[コントローラーメトリクスのリザーブ保護](./observability.md#metric-persistence-and-confirmation)も有効になります。

共有アドミッション、バジェット、および信頼済みワーカーアタッチメントのヘルパーは、以下の 3 つのパブリックサブパスから公開されています：

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`、および型
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation`) — 共有デバイス、マウントごとの制限、および VM/バッキング/スクラッチルートにまたがるピーク増加量を予約し（`minio-data` の `2x` 増加を考慮）、最新の観測結果（`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`）に対して各バッチを送信して、コントローラーの再起動後も未決済チケットを保持します。`StorageBatch` に `observedSettlement: true` を渡すと、容量を解放する前に `submitStorage`/`settleStorage` での厳密なチケット一致と、現在のオーナーおよびトポロジに一致する書き込み後の最新観測（`settleStorage({ ticket, outcome, snapshot })`）が必要になります（レガシーコントローラーが返却リースで `observedSettlement: true` を省略した場合、`runStorageBatch` は未送信の予約をキャンセルし、無保護の書き込みにフォールバックせず `{ state: 'reconcile', batch }` を返します）。バージョン付きバッチは `reserveStorage` 時に 64 桁 16 進数の `jobVersion` と `withdrawalDigest` を送信し（`withdrawalDigest` が設定されている場合は `snapshot.readyDecline === true` が必要）、クレーム/実行または決済の前に `reserveStorage` と `submitStorage` の両方の後に `storageStatus` 経由で `outstandingVersionDigest`、`withdrawalDigest`、および `outstandingTopology` を検証します。`withdrawalDigest` が設定されている場合、容量拒否（`insufficient` / `expired` を含む `paused_capacity`）、返却リースでの `observedSettlement: true` の欠落、またはディスパッチ前のチケット期限切れが発生すると、予約は保持されたまま `{ state: 'reconcile', batch }` が返され、`declineReady` が取り下げを検証してリビジョンを進めるまで待機します。
  ランタイムの再起動準備、ロールバック保留、またはバックエンド引き継ぎの前に、`OmnitronDaemon` は `StorageAdmission.assertDrained()` を呼び出し、未決済のストレージ保留が残っている間は引き継ぎを拒否します。応答が失われた場合は、再度決済または送信する前に `OmnitronInfra.storageStatus` 経由で照合してください。
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — ファイルシステムごとのリザーブ（容量の 1/64 を 1–8 GiB の範囲にクランプ）と MinIO 書き込みヘッドルーム（1% の下限に加え、サイズ不明のパートには 1 GiB、サイズ既知のパートには `2x`）を計算し、コピー作成前にリザーブチェックが拒否した場合に `omnitron --json backend install` から送出される `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）を公開します。Console の **Containers → Check space** および `omnitron doctor --volumes-only` も同じマージンを読み取ります。
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — 信頼済みオーナープロセス内で**新しい**専用のシングルインスタンス・インストール済み `BootstrapProcess` を起動し、既存のワーカーに参加したりワーカーのエクスポートや設定からエグゼキューターを検出したりすることなく、インストール済み Titan インスタンスに 1 つのシングルクレーム `StorageExecutor` をアタッチします。厳格な 9 キーのオプションオブジェクト（元のアクティブエントリとしての `bootstrapPath`、`processName`、リリースエイリアスが `defineSystem().name` と異なる場合の省略可能な `definitionName`、正確な `root` コンストラクタ、`entry.mode === 'bootstrap'` を持つライブ検証済みの `InstalledRuntimeContext`、シングルクレームの `executor`、非 nullish の `approval`、省略可能な `recoveryId`、およびすべての起動境界で呼び出される `current()` 生存性/リースチェック）を検証します。スタンバイ、`requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、マルチインスタンスプール、または `afterCreate` フックの欠落は拒否されます。`afterCreate(app, ModuleClass)` の前に `executor.prepareAttachment(app, root, approval, recoveryId)` を実行し、`finally` で常に `cancel()` を呼び出し、`{ staged: true }` の場合は `attached` を待機し、確認済みの `attached === true` の場合にのみエグゼキューターを開いたまま維持し、拒否・失敗・または `shutdown()` 時にはべき等な単一クローズのティアダウンを保証します。

### 信頼されたストレージジョブと有界ローカルジャーナル {#trusted-storage-jobs}

ワーカーのクラッシュ後も二重実行や予約済み容量の早すぎる解放を起こさずに処理を継続する必要がある信頼済みスケジューラーには、`openStorageJournal` と `bindStorageJob` を組み合わせて使用します（[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md) を参照してください）：

- **ポリシー固定（`StorageJobPolicy`）とカバレッジ事前確認（`doctor --storage-job`）**：
  `project`、`stack`、`job`、`expectedOwner`、最大 `32` 個の一意な `(service, role)` 宛先（`role` は `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 桁 16 進数の `containerId`、`startedAt`、絶対パスの `mount`、正の `maxBytes`）、および省略可能な `maxScratchBytes` を固定します。いずれかの `'postgres-data'` ピンには、同じ `service` に対する一致する `'postgres-wal'` ピンが必要です（逆も同様です）。`omnitron --json doctor --storage-job <policy.json>`（`<= 128 KiB`、呼び出し元所有、リンクやグループ/その他書き込み権限なし、`--compare-volumes` とは排他的）を実行すると、容量を予約したり書き込みを送信したりすることなく、1 回の `OmnitronInfra.observeStorage()` 呼び出しに対してポリシーのカバレッジを検証できます（1 始まりの宛先序数を含む `data.jobCoverage`、`'scratch'`、`writeVerified: false`、およびカバレッジ不完全時のファインディング `infra.storage-job` を返します）。
- **ランタイムおよびファイルシステムの不変条件（`openStorageJournal`）**：`node:sqlite` を遅延ロードし、**POSIX + `enableDefensive` および `StatementSync.prototype.iterate` を備えた `node:sqlite`** が必要です（テスト済みベースライン：**Node.js 24.13.0**）。ジャーナルパスは、`process.getuid()` が所有する `0700` ディレクトリ内のシンボリックリンクを含まない正規パスであり、`0600` の単一リンクファイル（`umask 077` を推奨）と SQLite 外部に保存された安定した 32 バイトの `integrityKey`（`close()` 時にゼロクリア）を持つ必要があります。プロビジョニング時に**1 回だけ** `create: true` を渡し、通常の起動時には省略してください。すべてのメタデータとスロットごとのレコードは固定幅にパディングされ HMAC-SHA256 で封印されているため、終端更新時にデータベースが容量上限を超えて増大することはなく、平文のビジネス ID、オーナー、マウント、またはハッシュがディスク上に現れることもありません。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` のデフォルトは生涯で `1024` ID（決済済みおよびロールバック済みエントリを含む）です。`store.capacity()` は `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` を報告します — `maxEntries = 1024` のとき、`maxDatabaseBytes` は `8.25 MiB`（`(maxEntries + 32) * 8192`）、`settlementReserveBytes` は `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`）、`quotaBytes` は `25.75 MiB` です。ID バジェットまたはファイルシステムクォータを使い切ると `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）がスローされます。
- **実行、取り下げ、およびフェンス付きリカバリ**：以前は未処理だった認可済み操作に対してのみ `store.approve(approval)` を呼び出し、返された `StorageJobKey` を永続化して `jobs.run(key.id)` を実行します。`run(id)` は `observedSettlement: true` を使用し、実行前に現在のオーナー、永続化されたジョブバージョン、取り下げ証明、およびストレージトポロジを検証し、不確かな結果になった場合は `{ state: 'reconcile', batch }` を返します。再起動後は `create: true` を指定せずにジャーナルを再度開き、`store.matchesApproval(reconstructed, savedKey)` を検証して `jobs.reconcile(savedKey.id)` を呼び出します — `reconcile` は決して新しい作業を予約、送信、または実行せず、`approve()` も呼び出しません。
  - **`StorageApproval.evidence` と読み取り専用の義務/クレーム参照**：省略可能な `evidence: { proofSha256, review }`（いずれも小文字 64 桁 16 進数の SHA-256）を添付すると、承認をスキーマ `'storage-job/2'` にバインドします（`+192` 予約スロットバイト、`matchesApproval` でそのまま一致が必要；レガシー承認は引き続き `'storage-job/1'` です）。`store.readObligation(id, authority)`（`authority`: `storageStatus` + `observeStorage`）を使用すると、発行・クレーム・送信・決済を行うことなく未解決の証拠付き `StorageObligation`（期限切れだが未決済の予約を含む）を検査できます。また、`store.readClaim(key, approval)` を使用すると、オーナーがチケットをクローズした後でもローカルの `{ deadlineMs, dispatched }` スナップショットを取得できます（期限切れによってクレームが消去されることはなく、いずれの値もアプリケーションのコミットを証明するものではありません）。
  - **`store.declineReady(options: StorageDeclineOptions)`**：未クレームの `'ready'` エントリをアトミックに `'withdrawn'`（`StorageJobEntry['state']`）へ遷移させ、`settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` を送信し、コントローラーがアプリケーション受領なしで `revision + 1` に `declined` を記録したことを確認した後にのみ `true` を返します（`StorageJobJournal.withdrawalDigest?` が証明ダイジェストを提供します）。確認応答が欠落している場合は義務が開いたまま維持されます。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**：予期せぬオーナー喪失の後、厳密に新しい `successor` 実行グラント（より高いエポックかつ同一のルートポリシーダイジェスト）の下で、コミット済みであることが証明された期限切れ・送信済み・バージョン付きジョブに対する緊急時の単一試行決済です。`StorageRecovery`（`outcome: 'committed'`、`successor`、64 桁 16 進数の `fenceDigest`）を返す `readFence(key)`、`successor` の下でチケット期限切れ後に行われた 2 回の新しい観測、および変更されていないストレージトポロジを必要とし、台帳に永続的な `minimumEpoch` 下限を記録します。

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

スタックをレガシーなホスト所有インフラストラクチャ（`postgres`、`minio`、`nominatim`）から移行する際、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は、双方向の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとしてローカル Unix ソケット上で実行されます：

| コマンド | 効果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 双方向シーリング用のカストディアン公開鍵 ID を出力します |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | レビュー済みのレガシーバインディングチケットを正確な宣言ダイジェストに対して承認します |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みのバインディングカプセルを新しい出力ファイルへ封印または適用します |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前に承認されたバインディングチケットを取り消します |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニングします |
| `omnitron infra down` | 観測された Docker ID によって所有されているスタンドアロンコンテナを停止して削除します。ボリュームは保持されます。レガシーの `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測されたコンテナとセットアップを表示します |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログを末尾から追跡表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 登録済みスタックのマイグレーションを確認、実行、または検査します（`--release --ledger` を指定した準備済みローカルリリースのマイグレーションを含みます）。または、スタンドアロンのワークスペースマイグレーションスクリプトを依存関係順に実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 所有されているスタンドアロンコンテナを再作成し、既存のボリュームを再利用します。 |

1 台のホスト上に同じサービスを持つ複数のスタックがある場合は、所有スタックを明示的に選択してください。CLI はプロジェクトとスタックのラベルを照合し、検査対象のコンテナを ID で開きます。スコープ指定されたアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開いてコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完全なリファレンス：[CLI / インフラストラクチャ](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ------- | ----- | --- |
| アプリが「waiting for infrastructure」のまま停止している | クリティカルなサービスが異常（unhealthy）またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を増やす |
| `omnitron infra up` でポート競合が報告される | 2 つのスタックが同じポートを奪い合っている | スタック設定で `portOffsets` を使用する |
| リコンサイラーがコンテナを再作成し続ける | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行する |
| アプリにファントム環境変数が残っている | 古いサービス宣言がクリーンアップされていない | ファントム・ジャニター（Phantom janitor）が自動的に処理するため、保持期間の経過後に再実行する |
| ヘルスチェックは通るがアプリが接続できない | ネットワークファイアウォールまたは Docker ネットワークの不一致 | コンテナが正しいネットワーク上にあることを確認し、`omnitron infra logs <service>` をチェックする |

## アンチパターン {#anti-patterns}

- **アプリコード内に `DATABASE_URL` をハードコードする。** このサブシステムの最大の目的は、それを自動で注入することです。`process.env.DATABASE_URL` を読み取るようにしてください。
- **必須サービスで `critical: true` を省略する。** これがないと、データベースの準備が整う前にアプリが起動して即座にクラッシュします。デフォルトは `true` ですので、そのままにしてください。
- **DB オフセットなしで dev と staging の間で `redis` インスタンスを共有する。** キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースを消去する目的でコンテナのリセットを使用する。** リセットを実行しても名前付きボリュームは保持されます。内容を変更する場合は、データベース自体に用意されたレビュー済みのメンテナンス手順を使用してください。
- **シークレットを環境変数テンプレートにリテラルとして直接埋め込む。** `${secret:X}` テンプレートを使用してください。デーモンが注入時に復号します。
- **リゾルバーをバイパスして Docker Compose を手書きする。** `omnitron.config.ts` との乖離（ドリフト）が生じ、リコンサイラーによるスラッシングを引き起こします。

## プロビジョニング前の準備状態確認 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これは状態の観測（observation）であり、アプリケーションフックのドライラン実行ではありません。ポートの予約や新しい所有者の登録を行うことなく、プロビジョニング時と同じリゾルバーを使用してローカルのインフラストラクチャプランを解決します。

自動的に推論されたデータベースおよびバケットの要件は、ポートや認証情報が明示的に上書きされた場合でも維持されます。同じコンテナに対して競合する宣言がある場合、最初のアプリケーションの仕様を黙って選択するのではなく、プラン自体が拒否されます。無効なサービスプリセットが指定された場合は、別のレガシープランにフォールバックするのではなく解決に失敗します。カバレッジについては[Console の準備状態レポート](./console.md#stacks)を、自動化については[CLI の終了コード](./cli.md#stack-management)を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` が配置される場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` のメソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — サブシステムの全体像と位置づけ
