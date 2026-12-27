---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# インフラストラクチャ {#infrastructure}

Omnitron は、インフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。アプリケーションは必要なもの（Postgres データベース、Redis インスタンス、カスタムのブロックチェーンデーモンなど、あらゆるもの）を宣言します。所有スタックが不足しているサービスをプロビジョニングし、接続パラメータを解決して、アプリケーションの起動時にそれらを注入します。ノード割り当てや外部管理スタックでは、それらのサービスの別コピーをプロビジョニングすることなく、明示的な接続設定を使用します。

配置とバインディングを確認するには、[トポロジーワークスペース](./topology.md)を使用してください。クロスノード修復、リソース認識配置、およびデータリカバリは[コントロールプレーンの設計](./resilient-control-plane.md)に従います。コンテナをプロビジョニングするだけでは、それらの保証は実装されません。

`apps/omnitron/src/infrastructure/` に対して検証済み：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — オーケストレーターサービス
- `service-resolver.ts` — スタックごとに適切なプロバイダーを選択
- `container-runtime.ts` — Docker プロバイダー
- `stack-infra-manager.ts` — スタック単位のライフサイクル
- `server-registry.ts` — ベアメタル接続レジストリ
- `config-normalizer.ts` — スキーマ検証
- `host-ingress.service.ts` — 共有ホスト Ingress ライフサイクル
- `host-ingress-config.ts` — ホストゲートウェイ設定
- `infrastructure-gate.ts` — レディネスバリア（依存関係が正常になるまでアプリ起動をブロック）
- `phantom-endpoint-janitor.ts` — 無効な解決結果のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイムコントラクト
- `types.ts` — パブリック型定義
:::

## 2つの宣言レイヤー {#two-layers-of-declaration}

| レイヤー | 宣言内容 | 記述場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステムレイヤーでは「ポート 5432 でこれらのデータベースを持つ Postgres を実行する」と宣言し、アプリレイヤーでは「これらの環境変数を使って `main` データベースへのアクセスが必要」と宣言します。リゾルバーがこの2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の検出は、アプリケーションが何を必要としているかを明らかにするものであり、すべてのノードにその依存関係をプロビジョニングしたりマイグレーションを実行したりする権限を付与するものではありません。スタックの `infrastructureOwnership` がその責任を宣言します：

| モード | 責任 |
| --- | --- |
| `stack`（デフォルト） | スタックは検出された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングして、それらのマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当ては、コントローラーから供給された接続設定を使用してアプリケーションを起動します。その `managedOrigin` がソースプロジェクト／スタックを識別します |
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

コントローラーは引き続きソーススタックのインフラストラクチャに責任を持ちます。ノード割り当てを再起動しても、アプリケーション要件を新しい `sample/deployed` コンテナとして再解釈したり、デフォルトのデータベース／Redis エンドポイントに置き換えたり、マイグレーションを再実行したりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定と明示的なソースバインディングを保持します。これは Omnitron のプロビジョニングおよびマイグレーション段階を制御します。アプリケーション所有の起動フックは引き続きアプリケーション独自の設定に従い、同じ所有権ポリシーを尊重する必要があります。

非所有モードはローカルのアプリケーション割り当てにのみ適用され、コントローラーのリモート／クラスタースタックには適用されません。これらはスタックレベルのインフラストラクチャ宣言および `serviceOverrides` を拒否し、他のスタックに属するエコシステムのデフォルト値を無視します。アプリケーションの接続情報は明示的に指定してください。所有スタックであっても、一部の依存関係のみが外部にある場合はサービスごとの外部オーバーライドを使用できます。所有権の診断は、これらのケースを Docker デーモンが利用不可の状態と区別します。適切なチェックによってエンドポイントの到達可能性、認証情報、およびスキーマが検証されるまで、外部サービスのレディネスは **unknown** のままです。プロビジョニングをスキップすることは、データベースの準備が完了している証拠にはなりません。

所有権のリフレッシュにより、スタックが非所有になった際に不要となったインプロセスモニターを解放できます。これによりコンテナが停止・削除されたり、ボリュームが変更されたり、マイグレーションが実行されたりすることはありません。`managedOrigin` を持つものの明示的な所有権モードがないレガシー割り当ては、マイグレーションされるまでフェイルクローズ（失敗側で停止）します。古い未バインドの生成設定はその名前から識別できないため、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは、実行中のノードを遡及的に修正することはありません。

`--keep-infrastructure` を指定したメンテナンス停止でも、永続的な保持ポリシーが維持されます。レビュー済みの保持起動では、プロビジョニングやセットアップ・マイグレーションの再実行を行わずに、既存のネイティブリソースを再チェックします。通常の起動や自動起動でこのポリシーを回避することはできません。保持されたリリースを再開する際は[保持起動のレビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。変更が意図されたものである場合にのみ、別途レビュー済みのリコンシリエーションを選択してください。

## レディネスには必須のサービスセットアップが含まれる {#readiness-includes-required-service-setup}

実行中のコンテナ、成功したネイティブヘルスプローブ、および完了したサービスセットアップは、それぞれ別の事実です。Omnitron はこれら3つすべてを保持します。`postProvision` を持つプリセットは、インフラストラクチャがレディ状態になる前に正常に完了している必要があります。PostgreSQL のデータベース作成と必須拡張機能、および匿名アクセスを無効にした MinIO バケット作成は必須のセットアップです。部分的な成功だけではスタックはレディと報告できず、診断情報によって失敗した宣言が特定されます。

セットアップ状態とその理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用してください。コンソールの「Containers」およびスタックインフラストラクチャにも同じ証跡が表示されます。Docker のヘルス列には引き続きネイティブプローブの結果が表示されるため、セットアップが失敗していてもその横に `healthy` と表示される場合があります。`pending` はセットアップが完了していないことを意味し、`ready` は観測されたコンテナ世代に対する完了を確認した状態、そして `failed` にはその理由が含まれます。セットアップ観測記録が存在しない場合は**未検証**となります。古いデーモンやネイティブ情報のみの一覧では、セットアップの成功を証明できません。ローカルデーモンが利用できない場合、スコープ未指定の `infra status` はネイティブのみのデータとしてラベル付けされます。

`--stack` を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev` を指定すると、コントローラーがパブリックなプロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、応答は各ノードから取得されます。サービス数ゼロを報告したノードは、インベントリを報告しなかったノードとは別に識別されます。ノードごとのカバレッジが不完全な場合、コマンドはゼロ以外の終了コードを返し、応答したノードの行を保持します。コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブのヘルス状態が許容する限り、上限付きバックオフで再試行されます。これにより、他の点では正常なコンテナが再起動されることはありません。新しいコンテナ ID、再起動時刻、またはセットアップ宣言の変更により、以前の確認は無効になります。バックエンドの引き継ぎでは観測記録が保持され、ネイティブポーリングが失敗したセットアップを上書き消去することはありません。ロールバック後の古いバックエンドでは、これらの新しいセットアップ診断は強制されません。

カスタムプリセットフックは冪等であり、必須ステップが失敗した場合は例外をスローする必要があります。PostgreSQL 拡張機能は選択したイメージ内に存在していなければなりません。MinIO のセットアップ再試行は、古い設定で作成されたバケットであっても `anonymous=none` を復元します。セットアップエラーは Titan の診断機能を使用し、テキストを長さ制限する前に既知のサービス認証情報をマスク（リダクション）します。インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーション健全性を証明するものではありません。それらには個別のチェックが用意されています。

ネイティブのリグレッションチェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュ済みの PostgreSQL および MinIO プリセットイメージが必要です。このチェックでは、ネットワークや公開ポートを持たず、CPU／メモリが制限され、メモリバックドデータを使用するプライベートコンテナのみを作成し、終了後にそれらのコンテナを正確に削除します。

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

- **プリセットの短縮記法** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリによって完全な `IServiceRequirement` に展開されます。
- **完全な要件定義** — カスタムサービス向けの直接的な `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | 種別 | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | cache | `6379` | maxmemory ポリシーを設定可能 |
| `minio` | storage | `9000` (API), `9001` (console) | バケット、クォータ、public/private 設定 |
| `openresty` | gateway | `8080` | `configDir` をマウント、ホットリロード可能な Lua |
| `tor` | daemon | 設定可能 | Hidden service サポート |

プリセットはバージョン管理されています。omnitron のバージョンを上げるとプリセットのデフォルト値が変更される場合がありますが、各プロジェクトは独自のエコシステム設定を固定します。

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

各アプリの `config/default.json` 内で：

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

### 短縮ブール値表記 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有 Postgres 内にこのアプリ用のデータベースを1つ自動作成し、`DATABASE_URL` を注入 |
| `"database": { "dedicated": true }` | 専用の Postgres コンテナをプロビジョニング |
| `"database": { "dialect": "mysql" }` | ダイアレクトのヒント（プリセットアーキテクチャは代替をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | Redis DB インデックスを自動割り当てし、`REDIS_URL` を注入 |
| `"redis": { "dedicated": true }` | 専用の Redis コンテナ |
| `"s3": true` | 共有 MinIO 上のデフォルトバケット |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの指定名バケット |

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセット以外のインフラストラクチャを必要とするアプリでは、`infrastructure: { <name>: {...} }` の配下に完全な `IServiceRequirement` を宣言します。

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

### 環境変数テンプレート {#env-variable-templating}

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

アプリは起動時に、リテラルな `SEARCH_URL=http://localhost:9200` と `SEARCH_API_KEY=<decrypted value>` を受け取ります。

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

- `external: { host, ports }` — プロビジョニングを無効化し、既存のサーバーを参照させます。
- `docker: { ... }` — Docker 設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `disabled: true` — このスタックに対してこのサービスを完全にスキップします。

オーバーライドは `<appName>/<serviceName>` キーを使用してアプリ単位のスコープを指定することもできます：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker プロバイダー {#docker-provider}

Docker は `dev` / `test` スタックのデフォルトです。このプロバイダーは次の処理を行います。

1. イメージをプルします（ローカルに存在しない場合）。
2. コンテナーネットワークが存在しない場合は作成します。
3. 宣言されたポート / ボリューム / 環境変数を使用してコンテナーを起動します。
4. ヘルシーになるまで（または `startupTimeout` まで）Docker のヘルスチェックをポーリングします。
5. `ContainerState` をリゾルバーに報告します。

コンテナーのライフサイクルは調整（reconcile）されます。プロバイダーは宣言されたサービスが実行中のコンテナーと一致しているかを定期的に検証します。ドリフトしたコンテナーは再起動され、孤立したコンテナーは削除されます。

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

`docker.resources` は、同じアロケーターを通じてサービスコンテナーと Docker アプリケーションに適用されます。

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

メモリサイズには Docker の 2 進単位を使用します。正の RAM 上限または予約（reservation）は 6 MiB 以上である必要があり、予約はゼロ以外のハードリミットを超えることはできません。予約はソフトターゲットであり、ハードキャップではありません。メモリまたは CPU を 0 にするとその制限は解除されますが、スワップは構成されません。CPU 値は有限の非負数であり、ナノ CPU 単位で正確に表現可能である必要があります。共有メモリサイズを 0 にすると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が存在する場合、`docker.resources.shmSize` を上書きします。

検証はネットワーク、ボリューム、またはコンテナーを作成する前に実行されます。作成後、Omnitron は CPU クォータの上書きを含む実際の Docker `HostConfig` を確認します。望ましい仕様（desired-spec）のラベルだけでは、制限が適用されている証明にはなりません。同じ観測結果がインフラストラクチャの調整とハンドオフの引き継ぎ（adoption）にも関与します。

**既存のデプロイメント：** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持することがありました。調整処理では現在、ステートフルサービスを含め、それらのコンテナーを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージのピン留め、および実際の上限を確認してください。バックエンドのハンドオフでは、不一致のあるインフラストラクチャを暗黙的に受け入れるのではなく拒否する必要があります。再作成が必要な場合、置き換え後のコンテナー ID が想定されます。既存の名前付きボリュームは再利用されますが、コンテナーの置き換えによってサービスは中断されます。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

名前付きボリュームはオンデマンドで作成され、コンテナーの再起動後も維持されます。バインドマウントはホストのパスをそのまま読み取ります。

## ベアメタルプロバイダー {#bare-metal-provider}

`prod` スタック（または Docker を使用したくない場所）では、ベアメタルのプロビジョニングヒントを宣言します。これらはターゲットホスト上でサービスをインストール / 特定 / 検証する方法を Omnitron に伝えます。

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

自身が管理していない外部ホストの場合は、`external: { host, ports }` を含むスタックの `serviceOverride` を使用することをお勧めします（後述）。これによりプロビジョニングが無効化され、接続の配線のみが行われます。

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

ここにはサービスディスカバリレイヤー（`consul` / `k8s` プロバイダーなど）はありません。ベアメタル設定はインストールとディスク上のレイアウトを記述します。稼働中の外部エンドポイントは `serviceOverrides.external` 経由で接続されます。

### ホストパッケージの追跡 {#tracking-host-packages}

それらを利用するベアメタルバリアントの下でホストの依存関係を宣言します。たとえば、システムの Tor プロキシを使用するサービスは、ホストディストリビューションの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは `<VERSION_CODENAME>/main` バイナリチャネルを選択します。スコープ付きの `Signed-By` 鍵を使用してノード上に設定してください。リポジトリを指定しない場合、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` のような systemd 依存関係はサービスの起動順序を制御しますが、パッケージのバージョン制約は持ちません。

`omnitron infra inspect <project>/<stack>` はローカルのインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージのホールド状態、およびソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** から同じ証跡を確認できます。スタックのプロビジョニングでは、バージョンを解決する前にインデックスが更新されます。プレビューには新しい推移的依存関係がすべて一覧表示されます。プロビジョニングは選択内容を再度確認し、削除、ダウングレード、他のインストール済みパッケージへの変更、または依存関係セットの変更を拒否します。パッケージメンテナースクリプトがサービスを再起動する場合があるため、稼働中のアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックはインスペクションおよびプロビジョニング時に実行されます。デプロイメント間に更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを構成してください。

Docker の `tor` プリセットは別のパッケージライフサイクルを持ちます。その Alpine 3.24 エントリーポイントは、コンテナーにすでにパッケージがインストールされている場合を含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは再起動されるまで現在のバイナリを維持します。システムプロキシとオニオンゲートウェイはそれぞれ独立して確認してください。

## コンテナーの状態 {#container-state}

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

`omnitron infra status` / `omnitron infra ps` がこれを出力します。

ヘルスチェックは、コンテナーが `running` 状態の間のみ現在の Docker プローブの結果となります。停止（stopped）、一時停止（paused）、または再起動中（restarting）のコンテナーは、自身のライフサイクルステータスと `health: none` を報告します。前回の実行時に保存された Docker のプローブ結果は現在の判定として再利用されません。終了エラー、OOM キル、およびそれらの理由は引き続き `error` で確認できます。同じ読み取り結果が CLI、Console、およびトポロジーに供給されます。

## 調整ループ {#reconcile-loop}

デーモン内部では定期的な調整処理（reconciler）が実行されています。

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

調整処理は 30 秒ごと、およびオンデマンド（`omnitron infra up` / `infra down`）で実行されます。

### 変更された宣言の適用 {#applying-changed-declarations}

プロジェクトの設定を再読み込みした後、停止または失敗したスタックを起動すると、現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャーと受信側ノードは、同じプロビジョニングパスを通じてこのプランを適用します。既存のオブザーバーは再利用され、最初の宣言が永続的なキャッシュになることはありません。すでに実行中のスタックを起動する操作は引き続きべき等であり、設定変更はデプロイされません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックの変更は、通常の仕様調整（reconciliation）を通過します。影響を受けるコンテナーのみが再作成され、変更のないサービスはネイティブ ID を維持します。名前付きボリュームはそのまま残ります。データベースまたはバケットのセットアップを変更すると、コンテナー仕様が変更されていなくても以前のレディネス結果が無効化され、必須のセットアップが再度成功する必要があります。コンテナーの置き換えは影響を受けるサービスを中断させる可能性があるため、変更された宣言を適用する前にその中断を計画し、データおよびスキーマの互換性を検証してください。

以前の定義を置き換える前に、候補全体の解決が行われます。先に実行されていたヘルススイープ、ネイティブ調整、およびエンドポイントのクリーンアップがまず完了（ドレイン）します。同時実行されるプロビジョニング、停止、所有権の更新、またはバックエンドのハンドオフが、同じスタックに対する競合する操作を暗黙的に承認することはできません。リトライに失敗した場合は、診断と再試行のためにオブザーバーと受け入れ済みの望ましい状態（desired state）が保持されます。解決が無効な場合は、以前の定義がそのまま維持されます。

宣言を削除するとそのオブザーバーは解放されますが、そのコンテナーやデータは**削除されません**。明示的な削除を行うには、スタックが所有するリソースに対する通常のレビュー済み停止パスを引き続き使用する必要があります。監視のみの所有権更新も別個に維持されており、保持されているコンテナーの仕様を変更することはできません。

ビルド後に `apps/omnitron` から `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` を実行すると、ネイティブの再構成、べき等なリトライ、およびボリュームのセンチネルを保持した状態でのレビュー済み停止/起動を検証できます。このフィクスチャはキャッシュされた `alpine:3.24` から 2 つの隔離されたコンテナーを使用し、ポートは公開せず、検証後に自身のコンテナーと一時ボリュームのみを削除します。

### 停止したコンテナーが元に戻る {#a-container-you-stopped-comes-back}

これは運用者が最初に遭遇する挙動であり、別の問題と誤認しやすい点です。**実行されていない宣言済みサービスは 1 ティック以内に再起動されます**。つまり、停止してから最大 30 秒後に `docker stop` が取り消されたように見えます。デーモンは `Service not running — auto-restarting` とログに出力します。

インフラストラクチャに対して障害を再現しようとする前に知っておくと役立ちます。`docker stop sample-dev-redis` はサービスを停止し続けるのではなく、次の調整ティックまでしか持続しません。コンテナー自体の `RestartCount` は `0` のままですが（Docker が再起動したわけではないため）、`StartedAt` は更新されます。これにより Docker の再起動ポリシーと区別できます。サービスを停止したままにするには、`omnitron infra down` を通じて停止するか（これは調整処理が修正すべきドリフトではなく宣言された意図となるため）、デーモンが管理しない使い捨てのコンテナーを実行してください。

### 再試行を停止する条件 {#when-it-stops-trying}

失敗した再起動は指数バックオフに入ります。30 秒から始まり、上限 15 分まで倍増していきます。実行中の**アンヘルシー（unhealthy）**なコンテナーの復旧にも同じ遅延が適用され、新しいコンテナーがヘルシーになっていない作成成功を含め、すべての再作成試行がカウントされます。`starting`、不明なヘルス状態、および作成呼び出しの成功だけでは復旧は成立しません。実行中のコンテナーが `healthy` と観測された場合（またはネイティブプローブが宣言されていない場合）、かつ失敗した必須セットアップがない場合に、この遅延はクリアされます。バックオフはデーモンの診断ログで確認できます。

アンヘルシー状態の復旧には、以下のすべてが必要です。

- 同一の完全なコンテナー ID および `StartedAt` に対する、完了して失敗した異なる Docker プローブ結果。キャッシュされた 1 つの結果を再読み取りしても別の失敗としてはカウントされません。
- そのアンヘルシーな実体（incarnation）の最初の有効な観測から少なくとも 60 秒が経過しており、期限以降に新たな失敗が発生していること。
- 最後のプローブが 60 秒以内であり、未来の日時や現在のコンテナー起動より前の日時になっていないこと。ネイティブの証跡が欠落または無効な場合、コンテナーはそのまま維持され、復旧を待機している理由がログに記録されます。
- リトライ遅延が経過しており、削除直前に最新のネイティブインスペクションが行われること。復旧、再起動、または置き換えられたコンテナーはその判断をキャンセルします。

Docker 自身の `restarting` 状態は、Docker ネイティブの再起動ポリシーに委ねられます。自動ヘルス復旧と通常のプロビジョニングは同じコンテナー単位のミューテーションロックを使用し、どちらも監視の所有権がハンドオフされる前に完了します。一致する Omnitron 割り当てラベルを持つ正確なネイティブ ID のみを削除できます。プローブコマンドの出力は `healthCheck` から除外されます。メタデータには完了時刻と終了コードのみが含まれるため、この診断フィールドを通じてコマンド出力が漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡とリトライ遅延が引き継がれます。古いスナップショットをインポートすると新しい確認ウィンドウが開始されます。過去のポーリング回数では個別の失敗を証明できないためです。古いバックエンドへロールバックするとそのバージョンの復旧ポリシーが復元され、新しいバージョンの安全性保証は維持されません。

Docker の実際のプローブタイムスタンプと経過猶予期間を検証するには、ビルド後に `apps/omnitron` から `node test/runtime/native-health-recovery.mjs dist` を実行してください。このテストは、0.25 CPU、32 MiB メモリ、ネットワーク・ポート・ボリュームなしの 1 つの使い捨てコンテナーでキャッシュされた `alpine:3.24` イメージを使用します。実際の失敗と復旧を少なくとも 60 秒間観測し、その後自身のコンテナーのみを削除します。

## ファントムエンドポイントのクリーンアップ {#phantom-endpoint-janitor}

クラッシュまたは削除されたアプリは、状態ストアに古い環境変数インジェクションを残すことがあります。ファントムジャニター（phantom janitor）はこれらを次のように掃除します。

- 削除されたアプリのみから参照されているエンドポイント → ファントムとしてマークされます。
- 保持ウィンドウを過ぎたファントムエンドポイントは状態ストアから削除されます。
- 明示的に要求されない限り、基盤となる Docker コンテナーは削除されません（運用者がデータを残しておきたい場合があるため）。

## インフラストラクチャ内のシークレット {#secrets-in-infrastructure}

サービスごとに `secrets` 経由で宣言します。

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

`:` の前の文字列はテンプレート内で使用される論理名であり、`{ secret: 'X' }` はデーモンの暗号化シークレットストア内のキー（`omnitron secret set X ...`）を参照します。シークレットは**インジェクション時に**解決され、ディスクに書き込まれることはありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックは、ネストされたプローブブロックの集合ではなく、単一の判別可能な `{ type, target }` ペアです。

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

プローブの種類は `http`、`tcp`、`command`、および `jsonrpc`（最後はブロックチェーンデーモン用）の 4 つです。インフラストラクチャゲートはこれらを使用して、依存アプリの起動ゲートをいつ解除するかを決定します。

## API ゲートウェイ統合 {#api-gateway-integration}

`gateway`（プリセットまたはカスタム）が設定されている場合、Omnitron は `configDir` と自動生成されたアップストリームマップから OpenResty 設定を生成します。これは `gateway-generator.ts` によって行われます。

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

これにより、アプリケーションプロセスのポートが変更されても、オペレーターが記述した nginx 設定を変更する必要はありません。生成されたアップストリームマップが常に現在の場所を指し示します。

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニングします |
| `omnitron infra down` | 観測された Docker ID に基づき、所有されているスタンドアロンコンテナを停止して削除します。ボリュームは保持されます。レガシーの `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測されたコンテナとセットアップ |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログを末尾から追跡表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--dry-run]` | ワークスペースパッケージのマイグレーションスクリプトを依存関係順に解決して実行します。パッケージを確認するには `--dry-run` を使用します。 |
| `omnitron infra reset --yes` | 所有されているスタンドアロンコンテナを再作成し、既存のボリュームを再利用します。 |

1 つのホスト上で複数のスタックが同じサービスを持っている場合は、所有スタックを明示的に選択してください。CLI はプロジェクトとスタックのラベルを照合し、調査対象のコンテナを ID で開きます。スコープ指定されたアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開いてコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 詳細リファレンス：[CLI / インフラストラクチャ](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ------- | ----- | --- |
| アプリが「waiting for infrastructure」のまま停止する | 重要なサービスが異常（unhealthy）またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を引き上げる |
| `omnitron infra up` でポート競合が報告される | 2 つのスタックが同じポートを取り合っている | スタック設定で `portOffsets` を使用する |
| リコンサイラーがコンテナを再作成し続ける | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行する |
| アプリにファントム環境変数が残る | 古いサービス宣言がクリーンアップされていない | ファントムジャニターが自動的に処理します。保持期間後に再実行してください |
| ヘルスチェックは通るがアプリが接続できない | ネットワークファイアウォールまたは Docker ネットワークの不一致 | コンテナが正しいネットワーク上にあるか確認し、`omnitron infra logs <service>` をチェックする |

## アンチパターン {#anti-patterns}

- **アプリコードに `DATABASE_URL` をハードコーディングする。** このサブシステムの目的自体がそれを注入することにあります。`process.env.DATABASE_URL` を読み取ってください。
- **必須サービスで `critical: true` を省略する。** これがないと、データベースの準備が整う前にアプリが起動して即座にクラッシュします。デフォルトは `true` なので、そのままにしてください。
- **DB オフセットなしで dev と staging 間で `redis` インスタンスを共有する。** キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースを消去するためにコンテナのリセットを使用する。** リセットでは名前付きボリュームが保持されます。内容を変更するには、データベース自体のレビュー済みメンテナンス手順を使用してください。
- **環境変数テンプレートにシークレットをリテラルとして埋め込む。** `${secret:X}` テンプレートを使用してください。デーモンが注入時に復号します。
- **リゾルバーをバイパスして Docker Compose を手書きする。** `omnitron.config.ts` との乖離により、リコンサイラーのスラッシングが発生します。

## プロビジョニング前の準備状況確認 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これは観測（observation）であり、アプリケーションフックのドライラン実行ではありません。ポートを予約したり新しい所有者を登録したりすることなく、プロビジョニングと同じリゾルバーを使用してローカルインフラストラクチャプランを解決します。

自動的に推論されたデータベースおよびバケットの要件は、明示的なポートや認証情報の上書きがあっても維持されます。同じコンテナに対する競合する宣言がある場合は、最初のアプリケーションの仕様を暗黙的に選択するのではなく、プランが拒否されます。無効なサービスプリセットは、別のレガシープランにフォールバックするのではなく、解決に失敗します。対応範囲については [Console の準備状況レポート](./console.md#stacks) を、自動化については [CLI の終了コード](./cli.md#stack-management) を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` の記述場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` のメソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体における位置づけ
