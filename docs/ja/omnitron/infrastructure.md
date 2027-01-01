---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# インフラストラクチャ {#infrastructure}

Omnitron はインフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。アプリケーションは必要なもの（Postgres データベース、Redis インスタンス、カスタムのブロックチェーンデーモンなど、あらゆるもの）を宣言します。所有側のスタックが不足しているサービスをプロビジョニングし、接続パラメータを解決して、アプリケーションの起動時に注入します。ノード割り当てや外部管理スタックでは、それらのサービスを別途プロビジョニングすることなく、明示的な接続設定を使用します。

配置とバインディングの確認には[トポロジーワークスペース](./topology.md)をご使用ください。ノード間の修復、リソースを考慮した配置、およびデータ復旧は[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナをプロビジョニングするだけでは、それらの保証は実装されません。

`apps/omnitron/src/infrastructure/` にて検証済み：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — オーケストレーターサービス
- `service-resolver.ts` — スタックごとに適切なプロバイダーを選択
- `container-runtime.ts` — Docker プロバイダー
- `stack-infra-manager.ts` — スタック単位のライフサイクル
- `server-registry.ts` — ベアメタル接続レジストリ
- `config-normalizer.ts` — スキーマバリデーション
- `host-ingress.service.ts` — 共有ホスト Ingress ライフサイクル
- `host-ingress-config.ts` — ホストゲートウェイ設定
- `infrastructure-gate.ts` — レディネスバリア（依存関係が正常になるまでアプリ起動をブロック）
- `phantom-endpoint-janitor.ts` — 無効な解決結果のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイムコントラクト
- `types.ts` — 公開型定義
:::

## 2つの宣言レイヤー {#two-layers-of-declaration}

| レイヤー | 宣言内容 | 宣言場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステムレイヤーは「ポート 5432 でこれらのデータベースを持つ Postgres を実行する」と宣言し、アプリレイヤーは「これらの環境変数で `main` データベースへのアクセスが必要」と宣言します。リゾルバーはこの2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の検出はアプリケーションが何を必要としているかを明らかにしますが、すべてのノードにその依存関係をプロビジョニングしたりマイグレーションを実行したりする権限を与えるわけではありません。スタックの `infrastructureOwnership` がその責任を宣言します：

| モード | 責任範囲 |
| --- | --- |
| `stack`（デフォルト） | スタックが検出された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングしてマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当てが、コントローラーから供給された接続設定を使用してアプリケーションを起動します。`managedOrigin` がソースプロジェクト／スタックを識別します |
| `external` | スタックが明示的に設定された既存サービスに対してアプリケーションを起動します。プロビジョニングとマイグレーションは外部の運用者が所有します |

生成された割り当てには両方のフィールドが一緒に含まれます：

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

コントローラーが引き続きソーススタックのインフラストラクチャに対して責任を負います。ノード割り当てを再起動しても、アプリケーション要件を新しい `sample/deployed` コンテナとして再解釈したり、デフォルトのデータベース／Redis エンドポイントに置き換えたり、マイグレーションを再実行したりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定と明示的なソースバインディングを保持します。これは Omnitron のプロビジョニングおよびマイグレーション段階に適用されます。アプリケーション自身が所有する起動フックは引き続きアプリケーション独自の設定に従い、同じ所有権ポリシーを尊重する必要があります。

非所有モードはローカルのアプリケーション割り当てにのみ適用され、コントローラーのリモート／クラスタースタックには適用されません。非所有モードではスタックレベルのインフラストラクチャ宣言や `serviceOverrides` は拒否され、他のスタックに属するエコシステムのデフォルトは無視されます。アプリケーションの接続情報は明示的に指定してください。所有スタックであっても、一部の依存関係のみが外部にある場合は、サービスごとの外部オーバーライドを引き続き使用できます。所有権診断は、これらのケースを利用不可の Docker デーモンと区別します。外部サービスのレディネスは、適切なチェックによってエンドポイントの到達可能性、認証情報、およびスキーマが検証されるまで**不明（unknown）**のままです。プロビジョニングをスキップすることは、データベースの準備が整っていることの証明にはなりません。

スタックが非所有になった際、所有権の更新によって不要になったインプロセスモニターを解放できます。これによりコンテナの停止や削除、ボリュームの変更、マイグレーションの実行は行われません。`managedOrigin` を持つが明示的な所有権モードがないレガシー割り当ては、移行されるまでフェイルクローズとなります。古い未バインドの生成設定は名前から識別できないため、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは実行中のノードを遡って修正することはありません。

`--keep-infrastructure` を指定したメンテナンス停止では、永続的な保持ポリシーも維持されます。レビュー済みの保持起動（preservation start）は、プロビジョニングやセットアップおよびマイグレーションの再実行を行わずに、既存のネイティブリソースを再確認します。通常の起動や自動起動ではそのポリシーをバイパスできません。保持されたリリースを再開する際は[保持インフラストラクチャでの再起動レビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。変更が意図されている場合にのみ、別途レビューされた調整（reconciliation）を選択してください。

## レディネスに含まれる必須サービスセットアップ {#readiness-includes-required-service-setup}

実行中のコンテナ、成功したネイティブヘルスプローブ、および完了したサービスセットアップはそれぞれ別の事実です。Omnitron はこれら3つすべてを保持します。`postProvision` を持つプリセットは、インフラストラクチャがレディ状態になる前に正常に完了する必要があります。PostgreSQL のデータベース作成および必須拡張機能、ならびに匿名アクセスを無効にした MinIO バケットの作成は必須のセットアップです。部分的な成功ではスタックをレディとして報告することはできず、診断によって失敗した宣言が特定されます。

セットアップの状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用します。Console でも「Containers」およびスタックインフラストラクチャに同じ証跡が表示されます。Docker のヘルス列は引き続きネイティブプローブの結果を表示するため、失敗したセットアップの横に `healthy` と表示されることがあります。`pending` はセットアップが未完了であることを意味し、`ready` は観測されたコンテナ世代での完了を確認し、`failed` にはその理由が含まれます。セットアップの観測記録が欠如している場合は**未検証（not verified）**であり、古いデーモンやネイティブのみの一覧ではセットアップが成功したことを証明できません。ローカルデーモンが利用できない場合、スコープなしの `infra status` はネイティブのみのデータをラベル付けします。

`--stack` を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev` を指定すると、コントローラーがパブリックプロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、応答はそのノードから取得されます。0個のサービスを報告したノードは、インベントリを報告しなかったノードとは別に識別されます。ノードごとのカバレッジが不完全な場合はゼロ以外の終了コードを返し、応答したノードの行を保持します。コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブヘルスが許容する限り、上限付きのバックオフで再試行されます。これにより、それ以外の点で正常なコンテナが再起動されることはありません。新しいコンテナ ID、再起動時刻、またはセットアップ宣言の変更によって以前の確認は無効になります。バックエンドのハンドオフでは観測結果が保持され、ネイティブポーリングによって失敗したセットアップが消去されることはありません。古いバックエンドでは、ロールバック後にこれらの新しいセットアップ診断は強制されません。

カスタムプリセットフックは冪等である必要があり、必須ステップが失敗した場合は例外をスローする必要があります。PostgreSQL の拡張機能は、選択されたイメージ内に存在している必要があります。MinIO セットアップの再試行では、古い設定で作成されたバケットであっても `anonymous=none` を復元します。セットアップエラーは Titan 診断を使用し、テキストを制限する前に既知のサービス認証情報をマスク（redact）します。インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションヘルスを証明するものではありません。それらには個別のチェックがあります。

ネイティブリグレッションチェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュされた PostgreSQL および MinIO のプリセットイメージが必要です。これはネットワークや公開ポートを持たず、CPU／メモリが制限され、メモリバックエンドのデータを使用するプライベートコンテナのみを作成し、終了後にそれらのコンテナを正確に削除します。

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

- **プリセット短縮記法** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリが完全な `IServiceRequirement` に展開します。
- **完全な要件定義** — カスタムサービス向けの直接の `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | タイプ | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | cache | `6379` | maxmemory ポリシーを設定可能 |
| `minio` | storage | `9000` (API), `9001` (console) | バケット、クォータ、public/private 設定 |
| `openresty` | gateway | `8080` | `configDir` をマウント、ホットリロード可能な Lua |
| `tor` | daemon | 設定可能 | Hidden service サポート |

プリセットにはバージョンがあり、omnitron のバージョンを上げるとプリセットのデフォルト値が変更される場合がありますが、各プロジェクトは独自のエコシステム設定を固定できます。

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

リゾルバーがこれをエコシステムレベルの宣言とマージし、アプリごとの環境変数インジェクションを生成します。

### 短縮記法のブール値 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有 Postgres 内にこのアプリ用のデータベースを自動作成し、`DATABASE_URL` を注入 |
| `"database": { "dialect": "mysql" }` | ダイアレクトのヒント（プリセットアーキテクチャは代替手段をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | 共有 Redis コンテナ内の Redis DB インデックスを自動割り当てし、`REDIS_URL` を注入 |
| `"s3": true` | 共有 MinIO 上のデフォルトバケット（`image` / `docker.image` で固定されていない限り、同梱の MinIO Dockerfile からビルド） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated` および `redis.dedicated` は将来の互換性のために TypeScript インターフェース上に存在しますが、リゾルバーでは**読み取られません** — スタック内のすべてのアプリは1つの PostgreSQL コンテナ（個別のデータベース）と1つの Redis コンテナ（個別の DB インデックス）を共有します。アプリに独立したサーバーが必要な場合は、別のスタックまたは明示的な `serviceOverrides.external` ホストを使用してください。

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセットを超えるインフラストラクチャを必要とするアプリでは、`infrastructure: { <name>: {...} }` の配下に完全な `IServiceRequirement` を宣言してください。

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

### 環境変数のテンプレート展開 {#env-variable-templating}

`env` の値は3つのテンプレートプレースホルダーをサポートしています：

| テンプレート | 解決先 |
| -------- | ----------- |
| `${host}` | プロビジョナーによって解決されたホスト名 / IP |
| `${port:<name>}` | 名前付きポートに対して解決されたポート番号 |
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

アプリは起動時にリテラル値として `SEARCH_URL=http://localhost:9200` と `SEARCH_API_KEY=<decrypted value>` を受け取ります。

### ネットワークモード {#network-modes}

`networkMode` により、1つの宣言で環境ごとに異なるプロビジョニングが可能になります：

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

**インフラストラクチャゲート**（`infrastructure-gate.ts`）は、すべての `critical: true` サービスが正常になるまでアプリの起動をブロックします。非クリティカルなサービスはベストエフォートで処理されます。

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

- `external: { host, ports }` — プロビジョニングを無効化し、既存のサーバーを指定します。
- `docker: { ... }` — Docker 設定をオーバーライドします。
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

Docker は `dev` / `test` スタックのデフォルトです。プロバイダーは次の処理を行います。

1. イメージをプルします（ローカルにない場合）。
2. コンテナネットワークが存在しない場合は作成します。
3. 宣言されたポート / ボリューム / 環境変数でコンテナを起動します。
4. 健全になるまで（または `startupTimeout` まで）Docker のヘルスチェックをポーリングします。
5. リゾルバーに `ContainerState` を報告します。

コンテナのライフサイクルは調整（リコンサイル）されます。プロバイダーは宣言されたサービスが実行中のコンテナと一致しているかを定期的に検証します。ドリフトしたコンテナは再起動され、孤立したコンテナは削除されます。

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

`volumes` は配列ではなく**マップ**（`name → path | spec`）であり、コンテナの環境変数は（`env` ではなく）`environment` である点に注意してください。`privileged` / `capabilities` フィールドはありません。

### コンテナリソース制限 {#container-resource-limits}

`docker.resources` は、同じアロケーターを通じてサービスコンテナおよび Docker アプリケーションに適用されます。

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

メモリサイズは Docker のバイナリ単位を使用します。正の RAM 上限または予約は少なくとも 6 MiB である必要があり、予約はゼロ以外のハード上限を超えることはできません。予約はソフトターゲットであり、ハードキャップではありません。メモリまたは CPU にゼロを指定するとその制限は解除され、スワップは構成されません。CPU 値は有限かつ非負であり、ナノ CPU 単位で正確に表現可能である必要があります。共有メモリサイズにゼロを指定すると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が存在する場合、`docker.resources.shmSize` を上書きします。

検証はネットワーク、ボリューム、またはコンテナの作成前に実行されます。作成後、Omnitron は CPU クォータの上書きを含め、実際の Docker `HostConfig` を確認します。希望仕様（desired-spec）ラベルだけでは制限が適用されている証明にはなりません。同じ観測結果がインフラストラクチャの調整とハンドオフの採用にも使用されます。

**既存のデプロイ:** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持してしまう場合がありました。現在は調整によって、ステートフルサービスを含め、そうしたコンテナは再作成が必要として報告されます。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージピン、実際の上限を確認してください。バックエンドのハンドオフは、一致しないインフラストラクチャを暗黙的に受け入れるのではなく拒否する必要があり、再作成が必要な場合は置換コンテナ ID が想定されます。既存の名前付きボリュームは再利用されますが、コンテナの置換によってサービスは中断されます。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

名前付きボリュームはオンデマンドで作成され、コンテナの再起動後も保持されます。バインドマウントはホストパスをそのまま読み取ります。

## ベアメタルプロバイダー {#bare-metal-provider}

`prod` スタック（または Docker を使用したくない環境）では、ベアメタルのプロビジョニングヒントを宣言します。これにより、対象ホスト上でサービスをインストール / 特定 / 検証する方法を Omnitron に指示します。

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

自社で管理しない外部ホストの場合は、`external: { host, ports }` を指定したスタックの `serviceOverride`（後述）を使用してください。これによりプロビジョニングが無効になり、接続のみが構成されます。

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

ここにはサービスディスカバリー層（`consul` や `k8s` プロバイダー）はありません。ベアメタル設定はインストールとディスク上のレイアウトを記述します。稼働中の外部エンドポイントは `serviceOverrides.external` 経由で接続されます。

### ホストパッケージの追跡 {#tracking-host-packages}

ホストの依存関係は、それを利用するベアメタルバリアント配下で宣言します。たとえば、システムの Tor プロキシを使用するサービスでは、ホストディストリビューション向けの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

任意の HTTPS リポジトリは、その `<VERSION_CODENAME>/main` バイナリチャネルを選択します。ノード上でスコープ指定された `Signed-By` キーを使って構成してください。リポジトリを指定しない場合、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` のような systemd の依存関係はサービスの順序を制御するものであり、パッケージバージョンの制約は持ちません。

`omnitron infra inspect <project>/<stack>` はローカルインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージの保留（hold）、およびソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** でも同じ証跡を確認できます。スタックのプロビジョニングでは、バージョンを解決する前に非特権のプライベートな `0700` APT 状態ディレクトリでパッケージリストを更新します。プレビューには新しい推移的依存関係が一覧表示されます。プロビジョニングでは選択内容を再度確認し、削除、ダウングレード、他のインストール済みパッケージへの変更、または依存関係セットの変更がある場合は拒否します。パッケージのメンテナースクリプトがサービスを再起動する場合があるため、稼働中のアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックは検査時とプロビジョニング時に実行されます。デプロイ間に更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを構成してください。

ディストリビューションパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`、`sha256`、任意の `directory` を持つアーキテクチャごとの `archives[arch]`）を宣言します。プロビジョニングはホストの Python 3.9 以降の検証ツールを使用してアーカイブのダイジェストを検証し、実行可能ファイルを `/opt/omnitron/binaries/<name>/<version>` 配下に展開します。

Docker の `tor` プリセットには別個のパッケージライフサイクルがあります。その Alpine 3.24 エントリポイントは、コンテナにすでにパッケージがインストールされている場合を含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは再起動されるまで現在のバイナリを保持します。システムプロキシとオニオンゲートウェイはそれぞれ独立して検査してください。

## コンテナの状態 {#container-state}

`OmnitronInfra` RPC サービスは次を公開します。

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

`omnitron infra status` / `omnitron infra ps` がこれを出力します。

ヘルスは、コンテナが `running` の間のみ現在の Docker プローブとして扱われます。停止中、一時停止中、または再起動中のコンテナはライフサイクルステータスと `health: none` を報告し、前回の実行時に保存された Docker のプローブは現在の判定として再利用されません。`startedAt` および `healthCheck`（`{ completedAt, exitCode }`）が `IStackInfraStatus['services'][name]` に設定されるのは、コンテナが `running` であり、`exitCode` が安全な整数（safe integer）であり、かつナノ秒精度の比較によって `completedAt >= startedAt` が確認された場合のみです。同一ミリ秒内であっても、以前のコンテナインスタンスからのプローブは破棄されます。`healthCheck` は最後に完了したネイティブプローブの診断メタデータです（集約された `health` とは異なり、新しいプローブが完了するまでポーリング間で同じ値が繰り返されることがあります）。保持（preservation）アドミッションおよび `doctor`（`infra.health-probe`）は最新のネイティブプローブを強制します。現在の `(containerId, startedAt)` に対する最新の完了済みプローブが欠落している、古い（デフォルトで 60 秒以上、または `interval + timeout` より古い）、または失敗している（`exitCode !== 0` または `failingStreak > 0`）場合、Docker の集約文字列 `healthy` だけでは不十分となり、保持プリフライトは `probe-unverified` でブロックします。終了エラー、OOM キル、およびそれらの理由は引き続き `error` で確認できます。同じ読み取り値が CLI、Console（**Not ready**）、およびトポロジーに供給されます。

ローカルの Docker デーモン再起動後、終了コード `255` で終了し保持されている `always`/`unless-stopped` コンテナは、兄弟コンテナが 2 分以内に再起動された場合に自動的に復旧されます。また、リロードされたチェックアウトゲートウェイは、マウントされたツリーおよび Lua バイト列を置換ワーカーと照合して検証します（古いバックエンドを橋渡しするには `omnitron stack revalidate --checkout-restart` または `xec update revalidate` を使用してください）。

## リコンサイルループ {#reconcile-loop}

デーモン内では定期的なリコンサイラーが実行されています。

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

プロジェクトの設定を再読み込みした後、停止中または失敗状態のスタックを起動すると、
現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャーおよび
受信側ノードは、同じプロビジョニング経路を通じてこのプランを適用します。既存の
オブザーバーは再利用され、最初の宣言が永続的なキャッシュになることはありません。
すでに実行中のスタックを起動しても冪等性が保たれ、設定変更はデプロイされません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックに変更があった場合は、
通常の仕様リコンサイルが行われます。影響を受けるコンテナのみが再作成され、
変更のないサービスはネイティブ ID をそのまま維持します。名前付きボリュームも維持されます。
データベースまたはバケットのセットアップを変更すると、コンテナ仕様が変更されていなくても
以前のレディネス結果が無効になり、必要なセットアップが再度成功する必要があります。
コンテナの置換によって影響を受けるサービスが中断される可能性があるため、その中断を計画し、
変更された宣言を適用する前にデータやスキーマの互換性を確認してください。

前の定義を置き換える前に、完全な候補が解決されます。先行するヘルススイープ、
ネイティブリコンサイル、およびエンドポイントのクリーンアップが先にドレインされます。
並行するプロビジョニング、停止、所有権の更新、またはバックエンドのハンドオフによって、
同じスタックに対する競合操作が暗黙的に承認されることはありません。リトライに失敗した場合でも、
診断とリトライのためにオブザーバーと受理された希望状態（desired state）は保持されます。
解決が無効な場合は、前の定義がそのまま維持されます。

宣言を削除するとそのオブザーバーは解放されますが、そのコンテナやデータは**削除されません**。
明示的な削除を行うには、スタックが所有するリソースに対して通常どおりレビュー済みの停止手順を実行する必要があります。
監視専用の所有権更新も別個に扱われ、保持されているコンテナの仕様を変更することはできません。

ネイティブの再構成、冪等なリトライ、および保持されたボリュームセンチネルを用いたレビュー済みの停止／起動を検証するには、
ビルド後に `apps/omnitron` から `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` を
実行してください。このフィクスチャはキャッシュされた `alpine:3.24` から 2 つの隔離されたコンテナを使用し、
ポートを公開せず、検証後に自身のコンテナと一時ボリュームのみを削除します。

### 停止したコンテナが再び起動する理由 {#a-container-you-stopped-comes-back}

これは運用者が最初に直面する挙動であり、別の現象と誤解しやすい点です。
**実行されていない宣言済みサービスは、1 ティック以内に再起動されます**。つまり、
停止してから最大 30 秒後には `docker stop` が取り消されたように見えます。
このとき、デーモンは `Service not running — auto-restarting` とログに出力します。

インフラストラクチャに対して障害を再現しようとする前に把握しておくべき点として、
`docker stop sample-dev-redis` はサービスを停止し続けるのではなく、次のリコンサイルティックまでしか持続しません。
コンテナ自身の `RestartCount` は `0` のまま（Docker が再起動したわけではないため）ですが
`StartedAt` は更新されるため、Docker の再起動ポリシーによるものとは見分けることができます。
サービスを停止状態に保つには、`omnitron infra down` を通じて停止するか（これはリコンサイラーが修復すべきドリフトではなく宣言された意図として扱われます）、
デーモンが管理しない使い捨てコンテナを実行してください。

### リトライが停止する条件 {#when-it-stops-trying}

失敗した再起動は指数バックオフに入ります。30 秒から始まり、上限の 15 分まで倍増していきます。
実行中の **unhealthy** なコンテナの復旧でも同じ遅延が使用され、新しいコンテナがまだ
healthy になっていない成功した作成も含め、すべての再作成試行がカウントされます。
`starting`、不明なヘルス状態、および作成呼び出しの成功は、復旧完了とはみなされません。
実行中のコンテナが `healthy` として観測される（またはネイティブプローブが宣言されていない）場合で、
失敗した必須セットアップがないときに遅延がクリアされます。
バックオフの状態はデーモンの診断ログで確認できます。

unhealthy からの復旧には、以下のすべてが満たされる必要があります。

- 同一の完全コンテナ ID および `StartedAt` に対する、異なる完了済みの失敗した Docker プローブ
  （キャッシュされた結果を再読込しても別の失敗としてはカウントされません）。
- その unhealthy な実体（incarnation）の最初の有効な観測から少なくとも 60 秒が経過しており、
  期限以降に新たな失敗が発生していること。
- 最後のプローブが 60 秒以内のものであり、未来の日時や現在のコンテナ起動時刻より前でないこと。
  ネイティブの証跡が欠落または無効な場合、コンテナはそのまま残され、
  復旧が待機中である理由がログに記録されます。
- リトライ遅延が経過しており、削除の直前に最新のネイティブインスペクションが行われていること。
  コンテナが復旧、再起動、または置換されていた場合、その削除判断はキャンセルされます。

Docker 自身の `restarting` 状態は、ネイティブの再起動ポリシーに委ねられます。
自動ヘルス復旧と通常のプロビジョニングは同じコンテナ単位のミューテーションロックを使用し、
監視所有権がハンドオフされる前にどちらもドレインされます。一致する Omnitron 割り当てラベルを持つ
正確なネイティブ ID のみが削除可能です。プローブコマンドの出力は `healthCheck` から除外されており、
メタデータには完了時刻と終了コードのみが含まれるため、この診断フィールドを通じてコマンド出力が漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡とリトライ遅延が引き継がれます。
古いスナップショットをインポートすると、過去のポーリング回数では個別の失敗を証明できないため、
新しい確認ウィンドウが開始されます。古いバックエンドへロールバックするとそのバージョンの復旧ポリシーが復元され、
新しいバージョンの安全性保証は保持されません。

Docker の実際のプローブタイムスタンプと経過猶予時間を検証するには、ビルド後に `apps/omnitron` から
`node test/runtime/native-health-recovery.mjs dist` を実行してください。これはキャッシュされた `alpine:3.24` イメージを、
0.25 CPU、32 MiB メモリ、ネットワーク・ポート・ボリュームなしの 1 つの使い捨てコンテナで使用します。
少なくとも 60 秒間にわたって実際の失敗と復旧を観測し、その後自身のコンテナのみを削除します。

## ファントムエンドポイントのジャニター {#phantom-endpoint-janitor}

クラッシュしたアプリや削除されたアプリは、状態ストアに古い環境変数インジェクションを
残すことがあります。ファントムジャニターはこれらをスイープします。

- 削除されたアプリのみから参照されているエンドポイント → ファントムとしてマークされます。
- 保持ウィンドウを過ぎたファントムエンドポイントは状態ストアから削除されます。
- 基盤となる Docker コンテナは、明示的に要求されない限り削除されません
  （運用者がデータを保持しておきたい場合があるためです）。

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

`:` の前の文字列はテンプレートで使用される論理名であり、
`{ secret: 'X' }` はデーモンの暗号化シークレットストア内のキー
（`omnitron secret set X ...`）を参照します。シークレットは**インジェクション時に**解決され、
ディスクに書き込まれることはありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックは、ネストされたプローブブロックの集合ではなく、
単一の判別可能な `{ type, target }` ペアです。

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

プローブには `http`、`tcp`、`command`、および `jsonrpc`（JSON-RPC 2.0
デーモンおよび RPC ノード用）の 4 種類があります。インフラストラクチャゲートはこれらを使用して、
依存アプリの起動ゲートをいつ解除するかを判断します。

### 有界 JSON-RPC プローブとプライベートプローブアカウント {#bounded-jsonrpc-probes}

JSON-RPC ヘルスチェックは、`boundedProbe: true` をオプトインしない限り、既存の `CMD-SHELL` コマンドと
`containerSpecHash` を維持します（明示的な `docker.healthCheck` は常に優先されます）。
`boundedProbe` を切り替えると不変の Docker ヘルスチェックが変更されるため、
どちらの方向の変更であってもレビュー済みのコンテナ置換が必要になります（`--infrastructure preserve` は仕様の不一致を拒否します）。

- **予算化されたタイムアウトと安全な `curl` フラグ:** 外側の Docker `timeout >= 2ms`
  （デフォルト `'10s'`）が必要です。Omnitron は総転送時間を Docker タイムアウトの 80%、
  接続タイムアウトをその半分（最大 `2s`、最小 `1ms`。例: `10s`
  → 接続 `2s`、`--max-time` `8s`）として予算化し、`curl -q -sf --globoff --noproxy '*'` を実行します
  （`.curlrc`、プロキシ、URL グロビングを無効化）。`requireResult` がない場合、
  外側のシェルを `exec curl ... --output /dev/null` で置き換えます。
- **厳格な JSON-RPC 2.0 検証（`requireResult: true`）:**
  `boundedProbe: true`、およびコンテナ内の `curl` 8.4+ と `jq` が必要です。
  `--max-filesize 65536`（64 KiB）でレスポンスサイズを制限し、curl の終了コード `0`、HTTP `200`、
  および単一の JSON-RPC 2.0 オブジェクト（`jsonrpc == "2.0"`、`id == "health"`、
  `error` フィールドなし、`has("result")`、`.result != null` — `false` および `0` は有効 —
  かつ有限数値）であることを検証します。`jq` が欠落している場合はプローブが失敗し、
  プローブ出力が漏洩しないようレスポンスボディやパースエラーは破棄されます。
- **Vault でプロビジョニングされたプローブ認証情報（`probeNetrcFile` / `probeNetrcAuth`）:**
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) を使用して
  認証情報をプロビジョニングまたはローテーションします。これにより
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内に `0600`）が書き込まれます。
  `docker.volumes` で**親ディレクトリ**を読み取り専用でマウントし（`readonly: true` とし、
  アトミックなローテーション時に古い inode に固定されてしまう直接ファイルバインドは絶対に使用しないでください）、
  `probeNetrcFile: "<mountTarget>/health.netrc"`、
  `probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true` を設定して、インラインの
  `auth` は省略してください。Cookie 認証を使用するデーモンには、カスタムの `command` または `docker.healthCheck` が必要です。

## API ゲートウェイ統合 {#api-gateway-integration}

`gateway` が構成されている場合（プリセットまたはカスタム）、Omnitron は
`configDir` と自動生成されたアップストリームマップから OpenResty 設定を具体化します。
これは `gateway-generator.ts` によって行われます。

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

つまり、アプリのプロセスが別のポートへ移動しても、運用者が記述した
nginx 設定を変更する必要はありません。生成されたアップストリームマップが
常に現在の場所を指すためです。ローカルの Unix ドメインソケットへルーティングする場合は
`GATEWAY_UPSTREAM_TRANSPORT=unix` を設定してください。Omnitron は、
TCP アップストリームで必要な場合にのみ、条件付きのホスト TCP ファイアウォールルールを開放します。

## ホスト所有のパブリック Ingress {#host-owned-public-ingress}

マルチテナントの本番 Linux ホストでは、`OmnitronInfra` がアプリケーションスタックやデーモンの再起動とは独立して 1 つのパブリック OpenResty コンテナを所有します。このコンテナには専用の `omnitron.host-ingress.*` ラベルが付与され、スタックの破棄や通常の `infra down` で選択されないよう、`omnitron.managed`、project、および stack ラベルは意図的に省略されています。状態とプライベートなイミュータブル証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（厳格なパーミッションでバックアップしてください）。公開処理では、`@sha256:...` ダイジェストで固定されたイメージに対する `--pull never`、Linux の `flock` ロック、および制限されたコンテナリソース（ワーカー `1`、CPU `1`、RAM `256 MiB`、PID `64`、tmpfs `64 MiB`）が使用されます。

ホストを 1 度だけ設定します（設定後の構成はイミュータブルであり、コントロールリスナーは `127.0.0.1` のみにバインドされます）。

```bash
omnitron --json infra ingress configure host.json
```

`host.json` では、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` オーナー組をキーとするコンペア・アンド・スワップ方式の世代を通じてルートを公開します（`expectedGeneration: null` は初回公開時のみ指定でき、アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB`、範囲は `1–128 MiB` です）。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 読み取り専用ステータス：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用のアドミッションチェック（所有権、予約済みポート、スキーマ、証明書 SAN と鍵の一致を確認し、`nativeConfigValidated: false` を報告します） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更せずにイミュータブルなステージングと実際の `nginx -t` を実行します（`nativeConfigValidated: true`、`ownerRevision` を返します） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンク公開とループバック世代の確認応答を行います（`preparedOwnerRevision` および初期レガシー `takeover` をサポートします） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントを保持したまま、1 つの `(project, stack, app)` オーナーを削除します |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護された状態で 1 つのオーナーを `fromGeneration` にロールバックします |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 つ目のテナントが参加する前に、シーケンス 1 の初期レガシーオリジン引き継ぎをロールバックします |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバックします |

デプロイ中に他のテナントを妨げることなく 1 つのテナントをメンテナンス状態にするには、そのドメイン、TLS、および `reservedPorts` を保持したまま、ロケーションを `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリ所有のホストネットワークオリジンからの初回移行では、最初の `validate`/`apply` 時に `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER `certificateSha256` プローブ）を指定します。`stack start --infrastructure preserve --dry-run` は、検証済みの前任コンテナを `retainedIngress` の下で追跡します。完全な `stack stop` は、ルートが撤回された後に元のプロジェクトの削除を完了できるようになり、不完全な停止中の自動再作成をブロックしつつ、後続のサービング世代、アクティブなホストプロキシ、および廃止された前任の ID を検証します。詳細は [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md) を参照してください。

## ストレージルートとバッチ予約 {#storage-roots-and-batch-reservations}

ローカルボリュームや MinIO オブジェクトストレージを拡張する長時間実行ジョブは、空きディスク容量を奪い合う代わりに、コントローラー所有の SQLite 予約を通じて容量を調整できます。VM イメージ、バッキングストレージ、およびスクラッチディレクトリのインスタンスローカルなファイルシステム識別子（`device` + `inode`）は、`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` で保存します（初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` でシードでき、`SavedDaemonConfig.storageRoots` 配下に永続化され、RPC デーモン設定には公開されません）。

共有のアドミッションおよびバジェットヘルパーは、2 つのパブリックサブパスから公開されています。

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — 共有デバイス、マウントごとの制限、および VM/バッキング/スクラッチルート全体にわたるピーク増加量を予約し（`minio-data` の `2x` 増加を考慮）、最新の観測結果（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`）に基づいて各バッチを送信して、コントローラーの再起動後も未処理のチケットを保持します。応答が失われた場合は、再度精算または送信する前に `OmnitronInfra.storageStatus` を介して調整してください。
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — ファイルシステムごとの予約量（容量の 1/64 を 1–8 GiB にクランプ）と MinIO 書き込みヘッドルーム（下限 1% に加えてサイズ不明パートには 1 GiB、サイズ既知パートには `2x`）を計算します。Console の **Containers → Check space** および `omnitron doctor --volumes-only` も同じマージンを読み取ります。

## 保持されたインフラストラクチャバインディング {#retained-infrastructure-bindings}

レガシーなホスト所有インフラストラクチャ（`postgres`、`minio`、`nominatim`）からスタックを移行する際、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は双方向の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとしてローカル Unix ソケット上で動作します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 双方向シーリング用のカストディアン公開鍵 ID を出力します |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | レビュー済みのレガシーバインディングチケットを正確な宣言ダイジェストに対して承認します |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みのバインディングカプセルを新しい出力ファイルにシールまたは適用します |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前承認されたバインディングチケットを取り消します |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニングします |
| `omnitron infra down` | 観測された Docker ID によって所有されているスタンドアロンコンテナを停止して削除します。ボリュームは保持されます。レガシーの `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測済みコンテナとセットアップを表示します |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログを末尾から表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--dry-run]` | ワークスペースパッケージのマイグレーションスクリプトを依存関係順に解決して実行します。パッケージを確認するには `--dry-run` を使用します。 |
| `omnitron infra reset --yes` | 所有されているスタンドアロンコンテナを再作成し、既存のボリュームを再利用します。 |

1 つのホスト上に同じサービスを持つスタックが複数ある場合は、所有スタックを明示的に選択してください。CLI は project ラベルと stack ラベルを照合し、ID で調査対象のコンテナを開きます。スコープ指定されたアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開いてコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完全なリファレンス：[CLI / Infrastructure](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ------- | ----- | --- |
| アプリが "waiting for infrastructure" のまま進まない | 重要なサービスが非正常またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を引き上げる |
| `omnitron infra up` がポート競合を報告する | 2 つのスタックが同じポートを奪い合っている | スタック設定で `portOffsets` を使用する |
| リコンサイラーがコンテナの再作成を繰り返す | イメージは変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行する |
| アプリにファントム環境変数が残る | 古いサービス宣言がクリーンアップされていない | ファントムジャニターが自動的に処理します。保持期間後に再実行してください |
| ヘルスチェックは通るがアプリが接続できない | ネットワークファイアウォールまたは Docker ネットワークの不一致 | コンテナが正しいネットワークに接続されているか確認し、`omnitron infra logs <service>` を調べる |

## アンチパターン {#anti-patterns}

- **アプリコードに `DATABASE_URL` をハードコードすること。** このサブシステムの本来の目的はそれを注入することにあります。`process.env.DATABASE_URL` を読み取ってください。
- **必須サービスで `critical: true` を省略すること。** これがないと、データベースの準備が整う前にアプリが起動して激しくクラッシュします。デフォルトは `true` なので、そのままにしてください。
- **DB オフセットなしで dev と staging 間で `redis` インスタンスを共有すること。** キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースを消去するためにコンテナリセットを使用すること。** リセットは名前付きボリュームを保持します。内容を変更するには、データベース自身のレビュー済みメンテナンス手順を使用してください。
- **環境変数テンプレートにシークレットをリテラルとして埋め込むこと。** `${secret:X}` テンプレートを使用してください。デーモンが注入時に復号します。
- **リゾルバーをバイパスして Docker Compose を手書きすること。** `omnitron.config.ts` との乖離によりリコンサイラーのスラッシングが発生します。

## プロビジョニング前の準備状況確認 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これは観測処理であり、アプリケーションフックのドライラン実行ではありません。ポートを予約したり新しいオーナーを登録したりすることなく、プロビジョニング時と同じリゾルバーを使ってローカルのインフラストラクチャ計画を解決します。

自動的に推論されたデータベースおよびバケットの要件は、明示的なポートや認証情報の上書きを行っても維持されます。同じコンテナに対して競合する宣言がある場合は、最初のアプリケーションの仕様を暗黙的に選択するのではなく、計画を拒否します。無効なサービスプリセットは、別のレガシー計画にフォールバックするのではなく、解決を失敗させます。網羅範囲については [Console 準備状況レポート](./console.md#stacks)、自動化については [CLI 終了コード](./cli.md#stack-management) を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` が配置される場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` メソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体における位置づけ
