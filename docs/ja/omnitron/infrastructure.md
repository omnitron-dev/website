---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# インフラストラクチャ {#infrastructure}

Omnitron はインフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。アプリケーションは自身が必要とするもの（Postgres データベース、Redis インスタンス、カスタムブロックチェーンデーモンなどあらゆるもの）を宣言します。所有側のスタックは不足しているサービスをプロビジョニングし、接続パラメーターを解決して、アプリケーションの起動時にそれらを注入します。ノード割り当てや外部管理スタックでは、それらのサービスの別のコピーをプロビジョニングすることなく、明示的な接続設定を使用します。

配置とバインディングを検査するには、[トポロジーワークスペース](./topology.md)を使用してください。ノード間の修復、リソースを考慮した配置、およびデータ復旧は[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナをプロビジョニングするだけでは、それらの保証は実装されません。

`apps/omnitron/src/infrastructure/` で検証済み:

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
- `phantom-endpoint-janitor.ts` — 無効になった解決結果のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイムコントラクト
- `types.ts` — 公開型定義
:::

## 2つの宣言レイヤー {#two-layers-of-declaration}

| レイヤー | 宣言する内容 | 場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステムレイヤーは「ポート 5432 でこれらのデータベースを持つ Postgres を実行する」と定義し、アプリレイヤーは「これらの環境変数を使用して `main` データベースへのアクセスが必要である」と定義します。リゾルバーがこの2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の検出は、アプリケーションが何を必要としているかを明らかにするものです。すべてのノードに対して、その依存関係をプロビジョニングしたりマイグレーションを実行したりする権限を付与するわけではありません。スタックの `infrastructureOwnership` がその責任を宣言します。

| モード | 責任 |
| --- | --- |
| `stack`（デフォルト） | スタックが検出された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングして、それらのマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当てが、コントローラーから提供された接続設定を使用してアプリケーションを起動します。その `managedOrigin` がソースのプロジェクト／スタックを識別します |
| `external` | スタックは、明示的に設定された既存のサービスに対してアプリケーションを起動します。外部の運用者がプロビジョニングとマイグレーションを所有します |

生成された割り当てには、両方のフィールドが同時に含まれます。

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

コントローラーは引き続きソーススタックのインフラストラクチャに対して責任を負います。ノード割り当てを再起動しても、アプリケーションの要件が新しい `sample/deployed` コンテナとして再解釈されたり、デフォルトのデータベース／Redis エンドポイントに置き換えられたり、マイグレーションが再実行されたりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定とその明示的なソースバインディングを保持します。これは Omnitron のプロビジョニングおよびマイグレーションステージに適用されます。アプリケーション所有の起動フックは引き続きアプリケーション独自の設定に従い、同じ所有権ポリシーを尊重する必要があります。

非所有モードはローカルのアプリケーション割り当てにのみ適用され、コントローラーのリモート／クラスタースタックには適用されません。非所有モードではスタックレベルのインフラストラクチャ宣言および `serviceOverrides` が拒否され、他のスタックに属するエコシステムデフォルトも無視されるため、アプリケーションの接続設定は明示的に指定してください。所有スタックであっても、一部の依存関係のみが外部にある場合は、サービスごとの外部オーバーライドを引き続き使用できます。所有権診断は、これらのケースを利用不可能な Docker デーモンと区別します。外部サービスの準備状態（readiness）は、エンドポイントの到達可能性、認証情報、およびスキーマが適切なチェックによって検証されるまで**不明（unknown）**のままとなります。プロビジョニングをスキップすることは、データベースの準備が完了していることの証明にはなりません。

所有権の更新により、スタックが非所有になった際に不要になったインプロセスモニターが解放される場合があります。ただし、コンテナの停止や削除、ボリュームの変更、またはマイグレーションの実行は行いません。`managedOrigin` を持つが明示的な所有権モードがないレガシー割り当ては、移行されるまでフェイルクローズ（安全側で失敗）します。バインディングされていない古い生成済み設定は名前からは識別できないため、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは実行中のノードを遡及的に修正しません。

`--keep-infrastructure` を指定したメンテナンス停止も、永続的な保持ポリシーを残します。レビュー済みの保持起動（preservation start）は、プロビジョニングやセットアップ・マイグレーションの再実行を行うことなく、既存のネイティブリソースを再チェックします。通常の起動や自動起動（autostart）はこのポリシーをバイパスできません。保持されたリリースを再開する際は、[保持起動のレビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。変更を意図している場合にのみ、個別にレビューされたリコンシリエーションを選択してください。

## レディネスには必須サービスのセットアップが含まれます {#readiness-includes-required-service-setup}

実行中のコンテナ、成功したネイティブヘルスプローブ、および完了したサービスセットアップはそれぞれ別の事実であり、Omnitron はこれら3つをすべて保持します。`postProvision` を持つプリセットは、インフラストラクチャが準備完了（ready）になる前に正常に完了している必要があります。PostgreSQL のデータベース作成および必須拡張機能、ならびに匿名アクセスを無効にした MinIO バケットの作成は必須のセットアップです。部分的な成功ではスタックを準備完了として報告できず、診断情報によって失敗した宣言が特定されます。

セットアップの状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用してください。Console の Containers およびスタックインフラストラクチャにも同じ証跡が表示されます。Docker のヘルス列はネイティブプローブの結果のままとなるため、セットアップが失敗していても `healthy` と表示されることがあります。`pending` はセットアップが完了していないことを意味し、`ready` は観測されたコンテナ世代に対する完了を確認し、`failed` にはその理由が含まれます。セットアップの観測結果が欠落している場合は**未検証（not verified）**となります。古いデーモンやネイティブのみの一覧表示では、セットアップが成功したことを証明できません。ローカルデーモンが利用できない場合、スコープなしの `infra status` はネイティブのみのデータとしてラベル付けします。

`--stack` を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev` を指定すると、コントローラーは公開プロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、回答はそのノードから取得されます。0 件のサービスを報告したノードは、インベントリを報告しなかったノードとは別に識別されます。ノードごとのカバレッジが不完全な場合は非ゼロの終了コードを返し、応答したノードの行を保持します。コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブヘルスが許容する限り、制限付きバックオフで再試行されます。これにより、それ以外の点で正常なコンテナが再起動されることはありません。新しいコンテナ ID、再起動時刻、または変更されたセットアップ宣言により、以前の確認は無効になります。バックエンドのハンドオフでは観測結果が保持され、ネイティブポーリングによって失敗したセットアップが消去されることはありません。古いバックエンドでは、ロールバック後にこれらの新しいセットアップ診断が強制されません。

カスタムプリセットフックはべき等（idempotent）であり、必須ステップのいずれかが失敗した際には例外をスローする必要があります。PostgreSQL の拡張機能は選択されたイメージ内に存在していなければなりません。MinIO のセットアップ再試行では、古い設定で作成されたバケットに対しても `anonymous=none` を復元します。セットアップエラーは Titan 診断を使用し、テキストを制限する前に既知のサービス認証情報をマスク（redact）します。インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションヘルスを保証するものではありません。それらには個別のチェックが用意されています。

ネイティブリグレッションチェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュされた PostgreSQL および MinIO プリセットイメージが必要です。このチェックは、ネットワークや公開ポートを持たず、CPU／メモリおよびメモリバックエンドデータが制限されたプライベートコンテナのみを作成し、終了後にそれらのコンテナを正確に削除します。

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

各エントリでは次の2つの形式がサポートされています。

- **プリセット省略記法** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリによって完全な `IServiceRequirement` に展開されます。
- **完全な要件指定** — カスタムサービス向けの直接的な `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | 種類 | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | cache | `6379` | maxmemory ポリシーを設定可能 |
| `minio` | storage | `9000`（API）、`9001`（コンソール） | バケット、クォータ、公開／非公開設定 |
| `openresty` | gateway | `8080` | `configDir` をマウント、ホットリロード可能な Lua |
| `tor` | daemon | 設定可能 | Hidden Service サポート |

プリセットはバージョン管理されています。omnitron のバージョンを上げるとプリセットのデフォルト値が変更される場合がありますが、各プロジェクトは独自のエコシステム設定を固定（pin）します。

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

各アプリの `config/default.json` 内:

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

### ブール値の省略記法 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有 Postgres 内にこのアプリ用のデータベースを1つ自動作成し、`DATABASE_URL` を注入します |
| `"database": { "dialect": "mysql" }` | ダイアレクトのヒント（プリセットアーキテクチャは代替をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | 共有 Redis コンテナ内の Redis DB インデックスを自動割り当てし、`REDIS_URL` を注入します |
| `"s3": true` | 共有 MinIO 上のデフォルトバケット（`image` / `docker.image` で固定されていない限り、同梱の MinIO Dockerfile からビルドされます） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated` および `redis.dedicated` は将来の互換性のために TypeScript インターフェース上に存在しますが、リゾルバーでは**読み取られません** — スタック内のすべてのアプリは 1 つの PostgreSQL コンテナ（個別のデータベース）と 1 つの Redis コンテナ（個別の DB インデックス）を共有します。アプリに分離されたサーバーが必要な場合は、別のスタックを使用するか、明示的な `serviceOverrides.external` ホストを使用してください。

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセット以外のインフラストラクチャを必要とするアプリでは、`infrastructure: { <name>: {...} }` の配下に完全な `IServiceRequirement` を宣言します。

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

`env` の値では3つのテンプレートプレースホルダーがサポートされています。

| テンプレート | 解決先 |
| -------- | ----------- |
| `${host}` | プロビジョナーによって解決されたホスト名 / IP |
| `${port:<name>}` | 指定されたポート名に対して解決されたポート |
| `${secret:<name>}` | 実行時に復号されたシークレット値 |

例:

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

`networkMode` を使用すると、1つの宣言を環境ごとに異なる方法でプロビジョニングできます。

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

**インフラストラクチャゲート**（`infrastructure-gate.ts`）は、`critical: true` が設定されたすべてのサービスが正常（healthy）になるまでアプリの起動をブロックします。重要でない（non-critical）サービスはベストエフォートで処理されます。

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

`IServiceOverride` の形式:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — プロビジョニングを無効化し、既存のサーバーを指定します。
- `docker: { ... }` — Docker 設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `startupTimeout?: number` — 起動レディネスの期限（ms）をオーバーライドします。
- `disabled: true` — このスタックではこのサービスを完全にスキップします。

オーバーライドは `<appName>/<serviceName>` キーを使用してアプリ単位にスコープ設定することもできます。

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker プロバイダー {#docker-provider}

`dev` / `test` スタックでは Docker がデフォルトです。このプロバイダーは次の処理を行います。

1. イメージをプルします（ローカルにない場合）。
2. コンテナネットワークが存在しない場合は作成します。
3. 宣言されたポート / ボリューム / 環境変数でコンテナを起動します。
4. 正常になるまで（または `startupTimeout` まで）Docker のヘルスチェックをポーリングします。
5. `ContainerState` をリゾルバーに報告します。

コンテナのライフサイクルは調整（reconcile）されます — プロバイダーは宣言されたサービスが実行中のコンテナと一致しているかを定期的に検証します。構成から外れた（drifted）コンテナは再起動され、孤立したコンテナは削除されます。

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

`volumes` は配列ではなく **マップ**（`name → path | spec`）であり、コンテナの環境変数は `environment`（`env` ではない）である点に注意してください。`privileged` や `capabilities` フィールドはありません。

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

メモリサイズは Docker のバイナリ単位を使用します。正の RAM 上限または予約量は 6 MiB 以上である必要があり、予約量はゼロでないハード上限を超えることはできません。予約量はハードキャップではなくソフトターゲットです。メモリまたは CPU に 0 を指定するとその制限は解除されますが、スワップは設定されません。CPU 値は有限かつ非負であり、nano CPU で正確に表現可能である必要があります。共有メモリサイズに 0 を指定すると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が存在する場合、`docker.resources.shmSize` を上書きします。

検証はネットワーク、ボリューム、またはコンテナを作成する前に実行されます。作成後、Omnitron は CPU クォータの上書きを含めて実際の Docker `HostConfig` を確認します。Desired-spec ラベルだけでは制限が適用されている証明にはなりません。同じ観測結果がインフラストラクチャの調整およびハンドオフの引き継ぎ（adoption）にも利用されます。

**既存のデプロイメント:** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持する場合がありました。現在、調整処理はステートフルサービスを含め、そのようなコンテナを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージのピン留め、および実際の上限値を確認してください。バックエンドのハンドオフは、不一致のあるインフラストラクチャを黙って受け入れるのではなく拒否する必要があります。再作成が必要な場合は、置換後のコンテナ ID が想定されます。既存の名前付きボリュームは再利用されますが、コンテナの置換によってサービスは中断されます。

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

自社で管理しない外部ホストの場合は、`external: { host, ports }` を指定したスタックの `serviceOverride` の使用を推奨します（後述）。これによりプロビジョニングが無効になり、接続の配線のみが行われます。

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

ここにはサービスディスカバリー層（`consul` や `k8s` プロバイダーなど）はありません — ベアメタル設定はインストールとディスク上のレイアウトを記述します。稼働中の外部エンドポイントは `serviceOverrides.external` を通じて配線されます。

### ホストパッケージの追跡 {#tracking-host-packages}

ホストの依存関係は、それらを使用するベアメタルバリアントの下で宣言します。たとえば、システムの Tor プロキシを使用するサービスは、ホストディストリビューションの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは `<VERSION_CODENAME>/main` バイナリチャネルを選択します。ノード上では、スコープ付きの `Signed-By` キーを使用して構成してください。リポジトリを指定しない場合、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` のような systemd 依存関係はサービスの順序を制御するものであり、パッケージバージョンの制約は持ちません。

`omnitron infra inspect <project>/<stack>` はローカルインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージのホールド状態、およびソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** でも同じ証跡を確認できます。スタックのプロビジョニングは、バージョンを解決する前に非特権のプライベート `0700` APT 状態ディレクトリ内でパッケージリストを更新します。プレビューには新しい推移的依存関係がすべて一覧表示されます。プロビジョニングは選択結果を再度チェックし、削除、ダウングレード、他のインストール済みパッケージへの変更、または依存関係セットの変更を拒否します。パッケージメンテナースクリプトがサービスを再起動する場合があるため、稼働中のアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックはインスペクション時およびプロビジョニング時に実行されます。デプロイメント間に更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを構成してください。

ディストリビューションパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`、`sha256`、オプションの `directory` を持つアーキテクチャごとの `archives[arch]`）を宣言します。プロビジョニングはアーカイブのダイジェストを検証し、ホストの Python 3.9+ 検証器を使用して `/opt/omnitron/binaries/<name>/<version>` 配下に実行ファイルを展開します。

Docker の `tor` プリセットには別個のパッケージライフサイクルがあります。Alpine 3.24 エントリポイントは、コンテナにすでにパッケージがインストールされている場合を含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは再起動されるまで現在のバイナリを保持します。システムプロキシとオニオンゲートウェイはそれぞれ独立して検査してください。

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
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` はこれを出力します。

ヘルス状態が現在の Docker プローブとして扱われるのは、コンテナが `running` の間のみです。停止中、一時停止中、または再起動中のコンテナはライフサイクルステータスと `health: none` を報告し、前回の実行時に Docker が保存したプローブは現在の判定として再利用されません。`IStackInfraStatus['services'][name]` の `startedAt` および `healthCheck`（`{ completedAt, exitCode }`）が設定されるのは、コンテナが `running` であり、`exitCode` が安全な整数であり、かつナノ秒精度の比較によって `completedAt >= startedAt` が確認された場合のみです — 同じミリ秒内であっても、以前のコンテナ実体（incarnation）からのプローブは破棄されます。`healthCheck` は最後に完了したネイティブプローブの診断メタデータです（集約された `health` とは別個のものであり、新しいプローブが完了していない間はポーリング間で同じ値が繰り返されることがあります）。保全（preservation）の受け入れ判定および `doctor`（`infra.health-probe`）は、最新のネイティブプローブを必須とします。現在の `(containerId, startedAt)` に対する最後に完了したプローブが欠落している場合、古い場合（デフォルトの 60 秒または `interval + timeout` を超過）、あるいは失敗している場合（`exitCode !== 0` または `failingStreak > 0`）、Docker の集約された `healthy` 文字列だけでは不十分となり、保全プリフライトは `probe-unverified` でブロックします。終了失敗、OOM キル、およびそれらの理由は引き続き `error` で確認できます。同じ読み取り値が CLI、Console（**Not ready**）、およびトポロジに供給されます。

ローカルの Docker デーモンの再起動後、終了コード `255` で終了した保持済みの `always`/`unless-stopped` コンテナは、同じグループのコンテナ（sibling）が 2 分以内に再起動した場合に自動的に復旧され、リロードされたチェックアウトゲートウェイはマウントされたツリーと Lua バイトコードを置換後のワーカーに対して検証します（古いバックエンドを橋渡しするには `omnitron stack revalidate --checkout-restart` または `xec update revalidate` を使用してください）。

## リコンサイルループ {#reconcile-loop}

デーモン内部では定期的なリコンサイラーが実行されています。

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

リコンサイラーは 30 秒ごとに実行されるほか、オンデマンド（`omnitron infra up` / `infra down`）でも実行されます。

### 変更された宣言の適用 {#applying-changed-declarations}

プロジェクトの設定を再読み込みした後、停止中または失敗したスタックを起動すると、現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャーと受信側ノードは、同じプロビジョニングパスを通じてこのプランを適用します。既存のオブザーバーは再利用され、最初の宣言が永続的なキャッシュになることはありません。すでに実行中のスタックを起動する操作は引き続きべき等（idempotent）であり、設定変更のデプロイは行われません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックが変更された場合は、通常の仕様リコンシリエーションが行われます。影響を受けるコンテナのみが再作成され、変更のないサービスはネイティブの識別子を維持します。名前付きボリュームはそのまま保持されます。データベースやバケットのセットアップを変更すると、コンテナ仕様が変更されていなくても以前のレディネス結果が無効になり、必須のセットアップが再度成功する必要があります。コンテナの置き換えによって影響を受けるサービスが中断される可能性があるため、変更された宣言を適用する前に、その中断を計画し、データおよびスキーマの互換性を確認してください。

以前の定義を置き換える前に、完全な候補が解決されます。先行するヘルススイープ、ネイティブリコンシリエーション、およびエンドポイントのクリーンアップが最初にドレイン（完了待ち）されます。同一スタックに対する同時実行のプロビジョニング、停止、所有権の更新、またはバックエンドのハンドオフは、競合する操作を黙って承認することはできません。リトライに失敗した場合、診断および再試行のためにオブザーバーと受け入れ済みの望ましい状態（desired state）が保持されます。解決が無効な場合は、以前の定義がそのまま維持されます。

宣言を削除するとそのオブザーバーは解放されますが、そのコンテナやデータは**削除されません**。明示的な削除を行うには、スタックが所有するリソースに対して通常のレビュー済み停止パスを実行する必要があります。監視のみの所有権の更新も分離されたままであり、保持されているコンテナの仕様を変更することはできません。

ビルド後に `apps/omnitron` から `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` を実行すると、保持されたボリュームセンチネルを用いたネイティブ再構成、べき等なリトライ、およびレビュー済みの停止／起動を検証できます。このフィクスチャはキャッシュされた `alpine:3.24` から 2 つの隔離されたコンテナを使用し、ポートは公開せず、検証後に自身のコンテナと一時ボリュームのみを削除します。

### 停止したコンテナが復活する現象 {#a-container-you-stopped-comes-back}

これは運用者が最初に直面する分岐であり、別の問題と誤解されやすい挙動です。**実行されていない宣言済みサービスは、1 ティック以内に再び起動されます** — 停止してから最大 30 秒以内に、`docker stop` が取り消されたかのように見えます。デーモンは `Service not running — auto-restarting` とログに出力します。

インフラストラクチャに対する障害を再現しようとする前に知っておくべき点として、`docker stop sample-dev-redis` はサービスを停止状態に保つのではなく、次のリコンシリエーションティックまでしか持続しません。コンテナ自体の `RestartCount` は `0` のまま（Docker が再起動したわけではないため）ですが、`StartedAt` は更新されるため、Docker の再起動ポリシーによるものと区別できます。サービスを停止状態に保つには、`omnitron infra down` を通じて停止するか（これはリコンサイラーが修正するドリフトではなく宣言された意図となります）、デーモンが管理しない使い捨てコンテナを実行してください。

### 再試行を停止する条件 {#when-it-stops-trying}

再起動に失敗すると、30 秒から始まり最大 15 分まで倍増する指数バックオフに入ります。実行中の **unhealthy** なコンテナのリカバリにも同じ遅延が使用され、新しいコンテナがまだヘルシーになっていない作成成功も含め、すべての再作成試行がカウントされます。`starting`、不明なヘルス状態、および作成呼び出しの成功はリカバリの成立とはみなされません。実行中のコンテナが `healthy` として観測される（またはネイティブプローブが宣言されていない）かつ必須セットアップの失敗がない場合、遅延はクリアされます。バックオフは引き続きデーモンの診断ログで確認できます。

unhealthy からのリカバリには、以下のすべてが必要です。

- 同一の完全なコンテナ ID および `StartedAt` に対する、異なる完了済みの失敗した Docker プローブ。キャッシュされた結果を 1 回再読み込みしても、別の失敗としてはカウントされません。
- その unhealthy なインカーネーション（起動インスタンス）の最初の有効な観測から少なくとも 60 秒が経過しており、その期限以降に新たな失敗が発生していること。
- 最後のプローブが 60 秒以内であり、未来の日時や現在のコンテナ起動前のものでないこと。ネイティブの証跡が欠落または無効な場合、コンテナはそのまま維持され、リカバリが待機中である理由がログに出力されます。
- リトライ遅延の満了と、削除直前の最新のネイティブインスペクション。回復済み、再起動済み、または置き換え済みのコンテナはその決定をキャンセルします。

Docker 自身の `restarting` 状態は、そのネイティブの再起動ポリシーに委ねられます。自動ヘルスリカバリと通常のプロビジョニングは同じコンテナ単位の変更ロック（mutation lock）を使用し、監視所有権がハンドオフされる前に両方ともドレインされます。一致する Omnitron 割り当てラベルを持つ正確なネイティブ ID のみが削除可能です。プローブコマンドの出力は `healthCheck` から除外され、メタデータには完了時刻と終了コードのみが含まれるため、この診断フィールドを通じてコマンド出力が漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡とリトライ遅延が引き継がれます。古いスナップショットをインポートすると新しい確認ウィンドウが開始されます（過去のポーリング回数では個別の失敗を証明できないためです）。古いバックエンドへロールバックすると、そのバージョンのリカバリポリシーが復元され、新しいバージョンの安全性保証は保持されません。

Docker の実際のプローブタイムスタンプと経過猶予時間を検証するには、ビルド後に `apps/omnitron` から `node test/runtime/native-health-recovery.mjs dist` を実行してください。これはキャッシュされた `alpine:3.24` イメージを 1 つの使い捨てコンテナ（0.25 CPU、32 MiB メモリ、ネットワーク・ポート・ボリュームなし）で使用し、実際の失敗とリカバリを少なくとも 60 秒間観測した後、自身のコンテナのみを削除します。

## ファントムエンドポイントのジャニター {#phantom-endpoint-janitor}

クラッシュまたは削除されたアプリは、状態ストア内に古い環境変数インジェクションを残すことがあります。ファントムジャニター（phantom janitor）はこれらをスイープします。

- 削除されたアプリのみから参照されているエンドポイント → ファントムとしてマークされます。
- 保持ウィンドウを過ぎたファントムエンドポイントは、状態ストアから削除されます。
- 基盤となる Docker コンテナは、明示的に要求されない限り削除されません（運用者がデータを保持したい場合があるため）。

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

`:` の前の文字列がテンプレートで使用される論理名であり、`{ secret: 'X' }` がデーモンの暗号化シークレットストア（`omnitron secret set X ...`）内のキーを参照します。シークレットは**インジェクション時に**解決され、ディスクに書き込まれることはありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックは、ネストされたプローブブロックの集合ではなく、判別された単一の `{ type, target }` ペアです。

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

プローブタイプは `http`、`tcp`、`command`、および `jsonrpc`（JSON-RPC 2.0 デーモンおよび RPC ノード向け）の 4 種類です。インフラストラクチャゲートはこれらを使用して、依存アプリのスタートゲートをいつ解除するかを判断します。

### 境界付き JSON-RPC プローブとプライベートプローブアカウント {#bounded-jsonrpc-probes}

JSON-RPC ヘルスチェックは、`boundedProbe: true` をオプトインしない限り、既存の `CMD-SHELL` コマンドおよび `containerSpecHash` を維持します（明示的な `docker.healthCheck` は常に優先されます）。`boundedProbe` を切り替えると不変の Docker ヘルスチェックが変更されるため、どちらの方向の変更でもレビュー済みのコンテナ置き換えが必要になります（`--infrastructure preserve` は仕様の不一致を拒否します）。

- **予算化されたタイムアウトと安全な `curl` フラグ:** 外側の Docker `timeout >= 2ms`（デフォルトは `'10s'`）が必要です。Omnitron は総転送時間を Docker タイムアウトの 80%、接続タイムアウトをその半分かつ最大 `2s`（最小 `1ms`。例: `10s` → 接続 `2s`、`--max-time` `8s`）として予算化し、`curl -q -sf --globoff --noproxy '*'`（`.curlrc`、プロキシ、URL グロブ展開を無効化）を実行します。`requireResult` がない場合、外側のシェルを `exec curl ... --output /dev/null` で置き換えます。
- **厳格な JSON-RPC 2.0 検証（`requireResult: true`）:** `boundedProbe: true`、およびコンテナ内の `curl` 8.4+ と `jq` が必要です。レスポンスサイズを `--max-filesize 65536`（64 KiB）に制限し、curl の終了コード `0`、HTTP `200`、および単一の JSON-RPC 2.0 オブジェクト（`jsonrpc == "2.0"`、`id == "health"`、`error` フィールドなし、`has("result")`、`.result != null` — `false` や `0` は有効 — かつ有限の数値）であることを検証します。`jq` が存在しない場合プローブは失敗し、プローブ出力が漏洩しないようレスポンスボディとパースエラーは破棄されます。
- **Vault でプロビジョニングされたプローブ認証情報（`probeNetrcFile` / `probeNetrcAuth`）:**
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) を使用して認証情報をプロビジョニングまたはローテーションします。これにより `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内に `0600`）が書き込まれます。`docker.volumes` に**親ディレクトリ**を読み取り専用でマウントし（`readonly: true` とし、アトミックなローテーションをまたいで古い inode を固定してしまう直接ファイルバインドは絶対に使用しないでください）、`probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true` を設定して、インラインの `auth` を省略します。Cookie 認証を使用するデーモンには、カスタムの `command` または `docker.healthCheck` が必要です。

## API ゲートウェイ統合 {#api-gateway-integration}

`gateway` が設定されている場合（プリセットまたはカスタム）、Omnitron は `configDir` と自動生成されたアップストリームマップ（`gateway-render.ts` および `presets/gateway-openresty.ts` によってレンダリングされます）から OpenResty 設定を実体化します。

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

これにより、アプリプロセスのポートが移動しても運用者が記述した nginx 設定を変更する必要がなくなり、生成されたアップストリームマップが常に現在の場所を指すようになります。ローカルの Unix ドメインソケットへルーティングする場合は `GATEWAY_UPSTREAM_TRANSPORT=unix` を設定してください。Omnitron は TCP アップストリームで必要な場合にのみ、条件付きのホスト TCP ファイアウォールルールを開放します。

## ホスト所有のパブリック Ingress {#host-owned-public-ingress}

マルチテナントの本番 Linux ホストでは、`OmnitronInfra` がアプリケーションスタックやデーモン再起動とは独立して 1 つのパブリック OpenResty コンテナを所有します。このコンテナには専用の `omnitron.host-ingress.*` ラベルが付与され、スタックの破棄や通常の `infra down` で選択されないように、`omnitron.managed`、プロジェクト、スタックの各ラベルは意図的に省略されています。状態とプライベートな不変証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（制限の厳しいパーミッションでバックアップしてください）。公開処理では、`@sha256:...` ダイジェストで固定されたイメージに対する `--pull never`、Linux の `flock` ロック、および有界なコンテナ制限（ワーカー `1`、CPU `1`、RAM `256 MiB`、PID `64`、tmpfs `64 MiB`）が使用されます。

ホストを一度設定します（設定後の値は不変であり、制御リスナーは `127.0.0.1` にのみバインドされます）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` では、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` 所有者タプルをキーとするコンペア・アンド・スワップ（CAS）方式の世代番号を通じてルートを公開します（`expectedGeneration: null` は初回公開時のみ指定し、アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB`、範囲は `1–128 MiB` です）：

| コマンド | 効果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 読み取り専用ステータス：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用のアドミッションチェック（所有権、予約ポート、スキーマ、証明書 SAN/鍵の一致を確認。`nativeConfigValidated: false` を報告） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更しない不変ステージングと実際の `nginx -t` 検証（`nativeConfigValidated: true`、`ownerRevision` を返却） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンク公開とループバック世代確認応答（`preparedOwnerRevision` および初期レガシー `takeover` をサポート） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントを維持したまま、1 つの `(project, stack, app)` 所有者を削除 |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護された状態で 1 つの所有者を `fromGeneration` へロールバック |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 番目のテナントが参加する前に、初期のシーケンス 1 のレガシーオリジン引き継ぎをロールバック |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバック |

他のテナントに影響を与えることなくデプロイ中に 1 つのテナントをメンテナンス状態にするには、そのドメイン、TLS、および `reservedPorts` を保持したまま、locations を `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリ所有のホストネットワークオリジンからの初回移行では、最初の `validate`/`apply` 時に `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER の `certificateSha256` プローブ）を指定します。`stack start --infrastructure preserve --dry-run` は、検証済みの先行コンテナを `retainedIngress` の下で追跡します。完全な `stack stop` では、ルートが取り下げられた後に元のプロジェクトの削除を完了できるようになり、後のサービング世代、アクティブなホストプロキシ、および廃止された先行コンテナの ID を検証しつつ、不完全な停止中の自動再作成をブロックします。[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md) を参照してください。

## ストレージルートとバッチ予約 {#storage-roots-and-batch-reservations}

ローカルボリュームや MinIO オブジェクトストレージを拡張する長時間実行ジョブは、空きディスク容量を競合する代わりに、コントローラーが所有する SQLite 予約を通じて容量を調整できます。VM イメージ、バッキングストレージ、およびスクラッチディレクトリに対するインスタンスローカルのファイルシステム ID（`device` + `inode`）は、`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` で保存します（初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` でシードでき、`SavedDaemonConfig.storageRoots` に永続化され、RPC デーモン設定では公開されません）。仮想ストレージルートが設定されたマネージドマスターデーモンでは、これら同じルートによって [コントローラーメトリクスのリザーブ保護](./observability.md#metric-persistence-and-confirmation) も有効になります。

共有のアドミッションおよびバジェットヘルパーは、2 つのパブリックサブパスで公開されています：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、
  `bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`、および型
  `StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageJobKey`、
  `StorageRecovery`）— 共有デバイス、マウントごとの制限、および VM/バッキング/スクラッチルート全体でピーク増加量を予約し（`minio-data` では `2x` の増加を考慮）、最新の観測に対して各バッチを送信し（`OmnitronInfra.observeStorage`、`reserveStorage`、
  `submitStorage`、`settleStorage`）、コントローラーの再起動をまたいで未処理のチケットを保持します。`StorageBatch` に `observedSettlement: true` を渡すと、`submitStorage`/`settleStorage` での厳密なチケット一致と、容量を解放する前に現在の所有者およびトポロジに一致する書き込み後の最新観測（`settleStorage({ ticket, outcome, snapshot })`）が必須になります（レガシーコントローラーが返されたリースで `observedSettlement: true` を省略した場合、`runStorageBatch` は保護されていない書き込みにフォールバックする代わりに、未送信の予約をキャンセルして `{ state: 'reconcile', batch }` を返します）。バージョン付きバッチは `reserveStorage` 時に 64 桁 16 進数の `jobVersion` と `withdrawalDigest` を送信し（`withdrawalDigest` が設定されている場合は `snapshot.readyDecline === true` が必須）、要求・実行または精算の前に、`reserveStorage` と `submitStorage` の両方の後で `storageStatus` を通じて `outstandingVersionDigest`、`withdrawalDigest`、および `outstandingTopology` を検証します。ランタイム再起動の準備、ロールバック保留、またはバックエンドの引き継ぎの前に、`OmnitronDaemon` は `StorageAdmission.assertDrained()` を呼び出し、未精算のストレージホールドが残っている間は引き継ぎを拒否します。応答が失われた場合は、再度精算または送信する前に `OmnitronInfra.storageStatus` で調整してください。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、
  `minioHeadroom`、`storageMargin`）— ファイルシステムごとのリザーブ（容量の 1/64 を 1–8 GiB の範囲にクランプ）と MinIO 書き込みヘッドルーム（1% の下限に加え、サイズ不明なパートの場合は 1 GiB、サイズ既知のパートの場合は `2x`）を計算します。Console の **Containers → Check space** および `omnitron doctor --volumes-only` もこれらと同じマージンを読み取ります。

### 信頼されたストレージジョブと有界ローカルジャーナル {#trusted-storage-jobs}

ワーカーのクラッシュ後も二重実行したり予約済み容量を早期に解放したりせずに処理を継続する必要がある信頼されたスケジューラでは、`openStorageJournal` と `bindStorageJob` を組み合わせて使用します（[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md) を参照）：

- **ポリシーのピン留め（`StorageJobPolicy`）**：`project`、`stack`、`job`、
  `expectedOwner`、最大 `32` 個の一意な `(service, role)` 宛先（`role` は
  `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 桁 16 進数の `containerId`、
  `startedAt`、絶対パスの `mount`、正の `maxBytes`）、およびオプションの
  `maxScratchBytes` をピン留めします。`'postgres-data'` のピンには同じ `service` に対する一致する `'postgres-wal'` のピンが必要です（逆も同様です）。
- **ランタイムおよびファイルシステムの不変条件（`openStorageJournal`）**：`node:sqlite` を遅延ロードし、**POSIX + `enableDefensive` および `StatementSync.prototype.iterate` を備えた `node:sqlite`** が必須です（テスト済みベースライン：**Node.js 24.13.0**）。ジャーナルパスは、`process.getuid()` が所有する `0700` ディレクトリ内のシンボリックリンクを含まない正規パスであり、`0600` の単一リンクファイル（`umask 077` を推奨）および SQLite 外に保存された安定した 32 バイトの `integrityKey`（`close()` 時にゼロクリア）を備えている必要があります。プロビジョニング時に `create: true` を **1 回だけ**渡し、通常の起動時には省略してください。すべてのメタデータとスロットごとのレコードは固定幅にパディングされ、HMAC-SHA256 で封印されるため、終端更新でデータベースが容量上限を超えて肥大化することはなく、平文のビジネス ID、所有者、マウント、またはハッシュがディスク上に現れることはありません。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` のデフォルトは `1024` ライフタイム ID です（精算済みおよびロールバック済みのエントリを含む）。`store.capacity()` は `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` を報告します — `maxEntries = 1024` の場合、`maxDatabaseBytes` は `8.25 MiB`（`(maxEntries + 32) * 8192`）、`settlementReserveBytes` は `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`）、`quotaBytes` は `25.75 MiB` になります。ID バジェットまたはファイルシステムクォータを使い切ると、`StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）がスローされます。
- **実行、取り下げ、およびフェンス付きリカバリ**：以前に見たことのない認可済み操作に対してのみ `store.approve(approval)` を呼び出し、返された `StorageJobKey` を永続化して `jobs.run(key.id)` を実行します。`run(id)` は `observedSettlement: true` を使用し、実行前に現在の所有者、永続化されたジョブバージョン、取り下げ証明、およびストレージトポロジを検証して、不確実な結果になった場合は `{ state: 'reconcile', batch }` を返します。再起動後は `create: true` なしでジャーナルを再度開き、`store.matchesApproval(reconstructed, savedKey)` を検証して `jobs.reconcile(savedKey.id)` を呼び出します — `reconcile` は新しい作業の予約、送信、または実行を行わず、`approve()` を呼び出すこともありません。
  - **`store.declineReady(options: StorageDeclineOptions)`**：未要求の `'ready'` エントリをアトミックに `'withdrawn'`（`StorageJobEntry['state']`）へ遷移させ、`settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` を送信し、コントローラーがアプリケーションレシートなしで `revision + 1` に `declined` を記録したことを確認した後にのみ `true` を返します（`StorageJobJournal.withdrawalDigest?` が証明ダイジェストを提供します）。確認応答が欠落している場合、義務は未完了のまま維持されます。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**：より厳格に新しい `successor` 実行グラント（より高いエポックかつ同一のルートポリシーダイジェスト）の下で予期しない所有者喪失が発生した後に、コミット済み・期限切れ・送信済み・バージョン付きであることが証明されたジョブに対する緊急の単一試行精算を行います。`StorageRecovery`（`outcome: 'committed'`、`successor`、64 桁 16 進数の `fenceDigest`）を返す `readFence(key)`、`successor` の下でのチケット期限切れ後の 2 回の最新観測、および変更されていないストレージトポロジが必須であり、台帳に永続的な `minimumEpoch` 下限を記録します。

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

レガシーなホスト所有インフラストラクチャ（`postgres`、`minio`、`nominatim`）からスタックを移行する際、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は、双方の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとしてローカル Unix ソケット上で実行されます：

| コマンド | 効果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 双方シーリング用のカストディアン公開鍵 ID を出力 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 正確な宣言ダイジェストに対してレビュー済みのレガシーバインディングチケットを承認 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みバインディングカプセルを新しい出力ファイルへ封印または適用 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前に承認されたバインディングチケットを取り消し |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニングします |
| `omnitron infra down` | 所有しているスタンドアロンコンテナを、観測された Docker ID に基づいて停止および削除します。ボリュームは保持されます。レガシーの `--volumes` フラグを指定するとエラーが返されます。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測されたコンテナとセットアップを表示します |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナのログを末尾から追跡します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 登録済みスタックのマイグレーション（`--release --ledger` を使用した準備済みローカルリリースのマイグレーションを含む）をレビュー、実行、または検査するか、スタンドアロンのワークスペースマイグレーションスクリプトを依存関係順に実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 所有しているスタンドアロンコンテナを再作成し、既存のボリュームを再利用します。 |

1 つのホスト上に同じサービスを持つ複数のスタックが存在する場合は、所有元のスタックを明示的に選択してください。CLI はプロジェクトとスタックのラベルを照合し、検査対象のコンテナを ID で開きます。スコープされたアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開いてコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 詳細なリファレンス：[CLI / インフラストラクチャ](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ------- | ----- | --- |
| アプリが "waiting for infrastructure" の状態で停止する | 重要（critical）サービスが異常、またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を増やします |
| `omnitron infra up` がポートの競合を報告する | 2 つのスタックが同じポートを奪い合っている | スタック設定で `portOffsets` を使用します |
| Reconciler がコンテナを再作成し続ける | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行します |
| アプリにファントム環境変数が残っている | 古いサービス宣言がクリーンアップされていない | ファントムジャニター（phantom janitor）が自動的に処理します。保持期間の経過後に再実行してください |
| ヘルスチェックは通過するがアプリが接続できない | ネットワークファイアウォール / Docker ネットワークの不一致 | コンテナが正しいネットワーク上にあることを確認し、`omnitron infra logs <service>` を確認します |

## アンチパターン {#anti-patterns}

- **アプリコードに `DATABASE_URL` をハードコードする。** このサブシステムの目的は環境変数を注入することにあります。`process.env.DATABASE_URL` を読み取るようにしてください。
- **必須サービスで `critical: true` を省略する。** これがないと、データベースの準備が整う前にアプリが起動して即座にクラッシュします。デフォルトは `true` なので、そのままにしておいてください。
- **DB オフセットなしで dev と staging 間で `redis` インスタンスを共有する。** キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースを消去するためにコンテナのリセットを使用する。** リセットを実行しても名前付きボリュームは保持されます。内容を変更する場合は、データベース自体のレビュー済みメンテナンス手順を使用してください。
- **環境変数テンプレートにシークレットをリテラルとして埋め込む。** `${secret:X}` テンプレートを使用してください。デーモンが注入時に復号します。
- **リゾルバーをバイパスして Docker Compose を手書きする。** `omnitron.config.ts` との乖離が発生し、reconciler が再作成を繰り返すスラッシング（thrashing）の原因になります。

## プロビジョニング前の準備状況の確認 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これは観測用の処理であり、アプリケーションフックのドライラン実行ではありません。ポートの予約や新しい所有者の登録を行うことなく、プロビジョニング時と同じリゾルバーを使用してローカルインフラストラクチャ計画を解決します。

自動的に推論されたデータベースおよびバケットの要件は、明示的なポートや認証情報の上書きがあっても保持されます。同じコンテナに対して競合する宣言がある場合は、最初のアプリケーションの仕様を暗黙的に選択するのではなく、計画の実行を拒否します。無効なサービスプリセットが指定された場合は、別のレガシープランにフォールバックするのではなく、解決エラーとして失敗します。カバレッジについては[コンソールの準備状況レポート](./console.md#stacks)を、自動化については[CLI 終了コード](./cli.md#stack-management)を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` が配置される場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` のメソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体の中での位置づけ
