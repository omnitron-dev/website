---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# インフラストラクチャ {#infrastructure}

Omnitron は、インフラストラクチャを**アプリケーションの宣言的依存関係**として扱います。アプリケーションは必要なもの（Postgres データベース、Redis インスタンス、カスタムのブロックチェーンデーモンなど、あらゆるもの）を宣言します。所有側のスタックが不足しているサービスをプロビジョニングし、接続パラメータを解決して、アプリケーション起動時に注入します。ノード割り当てや外部管理スタックでは、それらのサービスを別途コピーしてプロビジョニングすることなく、明示的な接続設定を使用します。

配置やバインディングを確認するには、[トポロジーワークスペース](./topology.md)をご使用ください。ノード間の修復、リソースを考慮した配置、データ復旧は[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナを単独でプロビジョニングするだけでは、これらの保証は実装されません。

`apps/omnitron/src/infrastructure/` に対して検証済みです：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — オーケストレーターサービス
- `service-resolver.ts` — スタックごとに適切なプロバイダを選択
- `container-runtime.ts` — Docker プロバイダ
- `stack-infra-manager.ts` — スタック単位のライフサイクル
- `server-registry.ts` — ベアメタル接続レジストリ
- `config-normalizer.ts` — スキーマ検証
- `host-ingress.service.ts` — 共有ホスト Ingress ライフサイクル
- `host-ingress-config.ts` — ホストゲートウェイ設定
- `infrastructure-gate.ts` — レディネスバリア（依存関係が健全になるまでアプリ起動をブロック）
- `phantom-endpoint-janitor.ts` — 無効な解決結果のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダランタイムコントラクト
- `types.ts` — 公開型定義
:::

## 2つの宣言レイヤー {#two-layers-of-declaration}

| レイヤー | 宣言内容 | 場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体で存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステムレイヤーは「ポート 5432 でこれらのデータベースを持つ Postgres を実行する」と宣言し、アプリレイヤーは「これらの環境変数を使って `main` データベースへアクセスする必要がある」と宣言します。リゾルバがこの2つを接続します。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の検出は、アプリケーションが何を必要としているかに答えるものであり、すべてのノードにその依存関係をプロビジョニングしたりマイグレーションを実行したりする権限を与えるものではありません。スタックの `infrastructureOwnership` がその責任を宣言します：

| モード | 責任 |
| --- | --- |
| `stack`（デフォルト） | スタックは検出された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングして、そのマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当てが、コントローラから供給された接続設定を使用してアプリケーションを起動します。その `managedOrigin` はソースプロジェクト/スタックを識別します |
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

コントローラは引き続きソーススタックのインフラストラクチャに対して責任を負います。そのノード割り当てを再起動しても、アプリケーション要件を新しい `sample/deployed` コンテナとして再解釈したり、デフォルトのデータベース/Redis エンドポイントに置き換えたり、マイグレーションを再実行したりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定とその明示的なソースバインディングを保持します。これは Omnitron のプロビジョニングおよびマイグレーションステージを制御するものであり、アプリケーション所有の起動フックは引き続きアプリケーション独自の設定に従い、同じ所有権ポリシーを尊重する必要があります。

非所有モードはローカルアプリケーション割り当てにのみ適用され、コントローラのリモート/クラスタースタックには適用されません。非所有モードではスタックレベルのインフラストラクチャ宣言および `serviceOverrides` が拒否され、他のスタックに属するエコシステムのデフォルトは無視されます。アプリケーション接続は明示的に指定してください。一部の依存関係のみが外部にある場合、所有スタックでもサービス単位の外部オーバーライドを使用できます。所有権診断では、これらのケースと利用不可の Docker デーモンを区別します。外部サービスのレディネスは、適切なチェックによってエンドポイントの到達可能性、認証情報、スキーマが検証されるまで **unknown** のままとなります。プロビジョニングをスキップすることは、データベースの準備が整っていることの証明にはなりません。

所有権の更新により、スタックが非所有になった際に不要になったインプロセスモニターが解放される場合があります。ただし、コンテナの停止や削除、ボリュームの変更、マイグレーションの実行は行われません。`managedOrigin` を持つものの明示的な所有権モードがないレガシー割り当ては、移行されるまでフェイルクローズとなります。古い未バインドの生成済み設定はその名前から識別することはできず、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレータは実行中のノードを遡及的に修正しません。

`--keep-infrastructure` を指定したメンテナンス停止でも、永続的な保持ポリシーが保持されます。レビュー済みの保持起動では、プロビジョニングやセットアップ・マイグレーションの再実行を行わずに、既存のネイティブリソースを再チェックします。通常の起動や自動起動では、そのポリシーをバイパスできません。保持されたリリースを再開する際は、[保持起動レビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。これらの変更を意図する場合にのみ、別途レビューされた調整を選択してください。

## レディネスには必須サービスのセットアップが含まれます {#readiness-includes-required-service-setup}

実行中のコンテナ、ネイティブヘルスプローブの成功、および完了したサービスセットアップはそれぞれ別個の事実であり、Omnitron はこれら3つすべてを保持します。`postProvision` を持つプリセットは、インフラストラクチャがレディ状態になる前に正常に完了する必要があります。PostgreSQL のデータベース作成と必須拡張機能、および匿名アクセスを無効にした MinIO バケット作成は必須のセットアップです。部分的な成功ではスタックをレディとして報告することはできず、診断によって失敗した宣言が特定されます。

セットアップ状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用してください。Console の Containers およびスタックインフラストラクチャにも同じ根拠が表示されます。Docker ヘルス列はネイティブプローブの結果のままとなるため、セットアップ失敗の横に `healthy` と表示されることがあります。`pending` はセットアップがまだ完了していないことを意味し、`ready` は観測されたコンテナ世代で完了したことを確定し、`failed` にはその理由が含まれます。セットアップの観測が欠落している場合は**未検証**となります。古いデーモンやネイティブ情報のみの一覧では、セットアップの成功を証明できません。ローカルデーモンが利用できない場合、スコープなしの `infra status` はネイティブのみのデータをラベル付けします。

`--stack` を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev` を指定すると、コントローラは公開プロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、応答は各ノードから取得されます。0 件のサービスを報告したノードは、インベントリを報告しなかったノードとは別に識別されます。ノード単位のカバレッジが不完全な場合は非ゼロの終了コードを返し、応答したノードの行を保持します。コントローラが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブヘルスが許容する限り制限付きバックオフで再試行されます。これにより、それ以外の点で健全なコンテナが再起動されることはありません。新しいコンテナ ID、再起動時刻、または変更されたセットアップ宣言があると、前回の確定は無効になります。バックエンドの引き継ぎでは観測結果が保持され、ネイティブポーリングによって失敗したセットアップが消去されることはありません。古いバックエンドでは、ロールバック後にこれらの新しいセットアップ診断は適用されません。

カスタムプリセットフックはべき等でなければならず、必須ステップの失敗時には例外をスローする必要があります。PostgreSQL 拡張機能は、選択されたイメージ内に存在している必要があります。MinIO のセットアップ再試行では、古い設定で作成されたバケットであっても `anonymous=none` が復元されます。セットアップエラーは Titan 診断を使用し、テキストを制限する前に既知のサービス認証情報をマスクします。インフラストラクチャのレディネス結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションヘルスを保証するものではありません。これらには個別のチェックがあります。

ネイティブリグレッションチェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュされた PostgreSQL および MinIO プリセットイメージが必要です。これはネットワークや公開ポートを持たず、CPU/メモリが制限され、メモリバックエンドのデータを使用するプライベートコンテナのみを作成し、その後それらのコンテナを正確に削除します。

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

- **プリセット短縮形** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリによって完全な `IServiceRequirement` に展開されます。
- **完全な要件** — カスタムサービス向けの直接的な `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | 種別 | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | cache | `6379` | maxmemory ポリシーを設定可能 |
| `minio` | storage | `9000` (API)、`9001` (コンソール) | バケット、クォータ、public/private |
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

リゾルバはこれをエコシステムレベルの宣言とマージし、アプリごとの環境変数注入を生成します。

### 短縮形ブール値 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有 Postgres 内にこのアプリ用のデータベースを1つ自動作成し、`DATABASE_URL` を注入します |
| `"database": { "dialect": "mysql" }` | ダイアレクトヒント（プリセットアーキテクチャは代替をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | 共有 Redis コンテナ内で Redis DB インデックスを自動割り当てし、`REDIS_URL` を注入します |
| `"s3": true` | 共有 MinIO 上のデフォルトバケット（`image` / `docker.image` で固定しない限り、同梱の MinIO Dockerfile からビルドされます） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated` および `redis.dedicated` は将来の互換性のために TypeScript インターフェース上に存在しますが、リゾルバによって**読み取られません** — スタック内のすべてのアプリは1つの PostgreSQL コンテナ（個別のデータベース）と1つの Redis コンテナ（個別の DB インデックス）を共有します。アプリに独立したサーバーが必要な場合は、別のスタックまたは明示的な `serviceOverrides.external` ホストを使用してください。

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

### 環境変数のテンプレート化 {#env-variable-templating}

`env` の値では3つのテンプレートプレースホルダーがサポートされています：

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

アプリは起動時に、リテラルの `SEARCH_URL=http://localhost:9200` と `SEARCH_API_KEY=<decrypted value>` を受け取ります。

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

スタックレベルまたは環境変数で `networkMode` を設定すると、リゾルバが一致するバリアントを選択します。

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

**インフラストラクチャゲート**（`infrastructure-gate.ts`）は、`critical: true` のすべてのサービスが健全になるまでアプリの起動をブロックします。非クリティカルなサービスはベストエフォートで処理されます。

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — プロビジョニングを無効にし、既存サーバーを指すようにします。
- `docker: { ... }` — Docker 設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `startupTimeout?: number` — 起動レディネス期限（ms）をオーバーライドします。
- `disabled: true` — このスタックに対してこのサービスを完全にスキップします。

オーバーライドは `<appName>/<serviceName>` キーを使用してアプリスコープにすることもできます：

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
3. 宣言されたポート / ボリューム / 環境変数でコンテナを起動します。
4. ヘルシーになる（または `startupTimeout` に達する）まで Docker のヘルスチェックをポーリングします。
5. `ContainerState` をリゾルバーに報告します。

コンテナのライフサイクルはリコンサイル（調整）されます。プロバイダーは宣言されたサービスが実行中のコンテナと一致しているかを定期的に検証し、ドリフトしたコンテナは再起動し、孤立したコンテナは削除します。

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

なお、`volumes` は配列ではなく**マップ**（`name → path | spec`）であり、コンテナの環境変数は `environment`（`env` ではない）である点に注意してください。`privileged` や `capabilities` フィールドはありません。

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

メモリサイズには Docker の2進接頭辞単位を使用します。正の RAM 上限または予約値は 6 MiB 以上である必要があり、予約値はゼロ以外のハードリミットを超えることはできません。予約値はソフトターゲットであり、ハードキャップではありません。メモリまたは CPU にゼロを指定するとその上限が解除されますが、スワップの設定は行われません。CPU の値は有限かつ非負であり、ナノ CPU 単位で正確に表現できる必要があります。共有メモリサイズにゼロを指定すると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が存在する場合、`docker.resources.shmSize` を上書きします。

検証はネットワーク、ボリューム、またはコンテナの作成前に実行されます。作成後、Omnitron は CPU クォータの上書きを含め、実際の Docker `HostConfig` を確認します。desired-spec ラベルだけでは上限が適用されている証拠にはなりません。この同じ観測結果は、インフラストラクチャのリコンシリエーションやハンドオフの引き継ぎ（adoption）にも利用されます。

**既存のデプロイメント:** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持することができました。現在、リコンシリエーションではステートフルサービスを含め、それらのコンテナを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージピン留め、および実際の上限を確認してください。バックエンドのハンドオフでは、不一致のあるインフラストラクチャを暗黙的に受け入れるのではなく拒否する必要があります。再作成が必要な場合は、コンテナ ID が置き換わることが想定されます。既存の名前付きボリュームは再利用されますが、コンテナの置き換えによりサービスは中断されます。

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

`prod` スタック（または Docker を使用したくない環境）では、ベアメタルプロビジョニングのヒントを宣言します。これにより、ターゲットホスト上でサービスをインストール / 特定 / 検証する方法を Omnitron に指示します。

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

管理対象外の外部ホストの場合は、`external: { host, ports }`（後述）を指定したスタックの `serviceOverride` を使用してください。これによりプロビジョニングが無効になり、接続の配線のみが行われます。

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

ここにはサービスディスカバリー層（`consul` / `k8s` プロバイダーなど）はありません。ベアメタル設定ではインストールとディスク上のレイアウトを記述します。稼働中の外部エンドポイントは `serviceOverrides.external` 経由で接続します。

### ホストパッケージの追跡 {#tracking-host-packages}

ホストの依存関係は、それを利用するベアメタルバリアントの下で宣言します。たとえば、システムの Tor プロキシを使用するサービスは、ホストディストリビューションの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは、その `<VERSION_CODENAME>/main` バイナリチャネルを選択します。ノード上でスコープ付きの `Signed-By` 鍵とともに構成してください。リポジトリを指定しない場合、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` のような systemd の依存関係はサービスの起動順序を制御するものであり、パッケージバージョンの制約は持ちません。

`omnitron infra inspect <project>/<stack>` はローカルインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージのホールド、ソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** でも同じ証跡を確認できます。スタックのプロビジョニングでは、バージョンを解決する前に、非特権のプライベートな `0700` APT ステートディレクトリ内でパッケージ一覧を更新します。プレビューには新しい推移的依存関係がすべて表示されます。プロビジョニングは選択結果を再確認し、削除、ダウングレード、他のインストール済みパッケージへの変更、または依存関係セットの変更を拒否します。パッケージメンテナースクリプトによってサービスが再起動される場合があるため、稼働中のアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックはインスペクション時とプロビジョニング時に実行されます。デプロイメント間で更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを構成してください。

ディストリビューションパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`、`sha256`、オプションの `directory` を含むアーキテクチャ別の `archives[arch]`）を宣言します。プロビジョニングでは、ホストの Python 3.9 以降の検証スクリプトを使用してアーカイブのダイジェストを検証し、実行ファイルを `/opt/omnitron/binaries/<name>/<version>` 配下に展開します。

Docker の `tor` プリセットには独立したパッケージライフサイクルがあります。その Alpine 3.24 エントリポイントは、コンテナにすでにパッケージがインストールされている場合を含め、起動時に安定版ブランチから Tor を解決します。実行中のプロセスは再起動されるまで現在のバイナリを保持します。システムプロキシと onion ゲートウェイはそれぞれ個別にインスペクトしてください。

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

ヘルスは、コンテナが `running` 状態の間のみ現在の Docker プローブとして扱われます。停止中、一時停止中、または再起動中のコンテナはライフサイクルステータスと `health: none` を報告し、前回の実行時に保存された Docker のプローブ結果は現在の判定として再利用されません。`startedAt` と `healthCheck`（`{ completedAt, exitCode }`）が `IStackInfraStatus['services'][name]` に設定されるのは、コンテナが `running` であり、`exitCode` が安全な整数であり、かつナノ秒精度の比較によって `completedAt >= startedAt` が確認された場合のみです。同じミリ秒内であっても、以前のコンテナ実体からのプローブは破棄されます。`healthCheck` は最後に完了したネイティブプローブの診断メタデータです（集約された `health` とは異なり、新しいプローブが完了しない間はポーリング間で同じ値が繰り返されることがあります）。保全アドミッション（preservation admission）および `doctor`（`infra.health-probe`）では新しいネイティブプローブが必須とされます。現在の `(containerId, startedAt)` に対する最新の完了済みプローブが欠落している場合、古い場合（デフォルトでは 60 秒超、または `interval + timeout` 超）、または失敗している場合（`exitCode !== 0` または `failingStreak > 0`）は、Docker の集約 `healthy` 文字列だけでは不十分となり、保全プリフライトは `probe-unverified` でブロックします。終了失敗、OOM キル、およびその理由は引き続き `error` で確認できます。この同じ読み取り値が CLI、Console（**Not ready**）、およびトポロジーに供給されます。

ローカルの Docker デーモンが再起動した後、終了コード `255` で終了した保持対象の `always`/`unless-stopped` コンテナは、兄弟コンテナが 2 分以内に再起動した場合に自動的に復旧されます。また、リロードされたチェックアウトゲートウェイは、マウントされたツリーおよび Lua バイト列を置換ワーカーと照合して検証します（古いバックエンドを橋渡しするには `omnitron stack revalidate --checkout-restart` または `xec update revalidate` を使用してください）。

## リコンサイルループ {#reconcile-loop}

デーモン内部では定期的なリコンサイラが動作しています。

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

プロジェクトの設定を再読み込みした後、停止中または失敗状態のスタックを起動すると、
現在のインフラ宣言が再度解決されます。ローカルマネージャと受信ノードは、同じ
プロビジョニングパスを通じてこのプランを適用します。既存のオブザーバーは再利用され、
最初の宣言が永続的なキャッシュになることはありません。すでに実行中のスタックを
起動する操作は引き続きべき等であり、設定変更のデプロイは行われません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックの変更は、
通常の仕様リコンサイルを経て処理されます。影響を受けるコンテナのみが再作成され、
変更のないサービスはネイティブの識別子を保持します。名前付きボリュームはそのまま
維持されます。データベースまたはバケットのセットアップを変更すると、コンテナ仕様に
変更がなくても以前のレディネス結果が無効になり、必須のセットアップが再度成功する
必要があります。コンテナの置換は対象サービスを中断させる可能性があるため、変更された
宣言を適用する前にその中断を計画し、データやスキーマの互換性を確認してください。

前の定義を置き換える前に、完全な候補が解決されます。先行するヘルススイープ、
ネイティブリコンサイル、およびエンドポイントのクリーンアップが先にドレインされます。
同一スタックに対する並行したプロビジョニング、停止、所有権の更新、または
バックエンドのハンドオフは、競合する操作を暗黙のうちに承認することはできません。
リトライが失敗した場合、診断と再試行のためにオブザーバーと受理済みの望ましい状態
（desired state）が保持されます。解決が無効な場合は、前の定義がそのまま維持されます。

宣言を削除するとそのオブザーバーは解放されますが、そのコンテナやデータは削除
**されません**。明示的な削除には、スタックが所有するリソースに対する通常のレビュー済み
停止パスが引き続き必要です。監視専用の所有権更新も別個に扱われ、保持されている
コンテナの仕様を変更することはできません。

ネイティブな再構成、べき等なリトライ、および保持されたボリュームセンチネルを伴う
レビュー済み停止/起動を検証するには、ビルド後に `apps/omnitron` から
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
を実行してください。このフィクスチャはキャッシュ済みの `alpine:3.24` から
2 つの隔離されたコンテナを使用し、ポートは公開せず、検証後に自身のコンテナと
一時ボリュームのみを削除します。

### 停止したコンテナが再び起動する場合 {#a-container-you-stopped-comes-back}

これは運用者が最初に直面する挙動であり、別の事象と見誤りやすい点です。
**宣言されているサービスが実行中でない場合、1 ティック以内に再起動されます**
— 停止してから最大 30 秒後には `docker stop` が取り消されたかのように見えます。
デーモンは `Service not running — auto-restarting` とログに出力します。

インフラに対して障害を再現しようとする前に知っておくとよい点として、
`docker stop sample-dev-redis` はサービスを停止状態に保ち続けるのではなく、
次のリコンサイルティックまでの間しか有効ではありません。コンテナ自身の
`RestartCount` は `0` のまま（Docker が再起動したわけではないため）ですが、
`StartedAt` は更新されるため、Docker の再起動ポリシーと区別できます。サービスを
停止状態に保つには、`omnitron infra down` を使って停止するか（これは
リコンサイラが修正すべきドリフトではなく、宣言された意図として扱われます）、
デーモンが管理しない使い捨てコンテナを実行してください。

### 再試行が停止されるタイミング {#when-it-stops-trying}

再起動に失敗すると指数バックオフに入ります。30 秒から始まり、上限の 15 分まで
倍増していきます。実行中の **unhealthy** なコンテナのリカバリにも同じ遅延が
使用され、新しいコンテナがまだ healthy になっていない場合を含め、作成が成功した
再作成の試行もすべてカウントされます。`starting`、不明なヘルス状態、および作成呼び出しの
成功だけではリカバリ完了とはみなされません。実行中のコンテナが `healthy` と観測され
（またはネイティブプローブが宣言されておらず）、失敗した必須セットアップがない場合に
遅延がクリアされます。バックオフの状態はデーモンの診断ログで確認できます。

unhealthy な状態からのリカバリには、以下のすべてが必要です。

- 同一の完全なコンテナ ID および `StartedAt` に対する、完了して失敗したそれぞれ異なる
  Docker プローブ結果であること。1 つのキャッシュ済み結果を再読み取りしても、別の
  失敗としてはカウントされません。
- その unhealthy なコンテナインスタンスの最初の有効な観測から少なくとも 60 秒が
  経過しており、その期限以降に新たな失敗が発生していること。
- 最後のプローブが 60 秒以内のものであり、未来の日時や現在のコンテナ起動前の日時では
  ないこと。ネイティブの証跡が欠落または無効な場合、コンテナはそのまま残され、
  リカバリが待機している理由がログに記録されます。
- リトライ遅延が満了しており、削除の直前に最新のネイティブ検査が行われていること。
  コンテナが回復、再起動、または置換された場合、その削除判断はキャンセルされます。

Docker 自身の `restarting` 状態は、そのネイティブの再起動ポリシーに委ねられます。
自動ヘルスリカバリと通常のプロビジョニングは同じコンテナ単位のミューテーションロックを
使用し、どちらも監視の所有権がハンドオフされる前にドレインされます。一致する
Omnitron 割り当てラベルを持つ正確なネイティブ ID のみが削除可能です。プローブ
コマンドの出力は `healthCheck` から除外されており、メタデータには完了時刻と終了コード
のみが含まれるため、この診断フィールドを通じてコマンド出力が漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡とリトライ遅延が引き継がれます。
古いスナップショットをインポートすると新しい確認ウィンドウが開始されます。過去の
ポーリング回数だけでは異なる失敗を証明できないためです。古いバックエンドへロールバック
すると、そのバージョンのリカバリポリシーが復元され、より新しい安全保証は保持されません。

Docker の実際のプローブタイムスタンプと経過猶予時間を検証するには、ビルド後に
`apps/omnitron` から `node test/runtime/native-health-recovery.mjs dist`
を実行してください。これは、0.25 CPU、32 MiB メモリ、ネットワーク・ポート・ボリュームなしの
使い捨てコンテナ 1 つでキャッシュ済みの `alpine:3.24` イメージを使用します。少なくとも
60 秒間にわたり実際の失敗とリカバリを観測した後、自身のコンテナのみを削除します。

## ファントムエンドポイントのジャニター {#phantom-endpoint-janitor}

クラッシュまたは削除されたアプリは、ステートストアに古い環境変数インジェクションを
残すことがあります。ファントムジャニターはこれらをスイープします。

- 削除されたアプリからのみ参照されているエンドポイント → ファントムとしてマークされます。
- 保持ウィンドウを過ぎたファントムエンドポイントはステートストアから破棄されます。
- 基盤となる Docker コンテナは、明示的に要求されない限り削除されません
  （運用者がデータを残しておきたい場合があるため）。

## インフラにおけるシークレット {#secrets-in-infrastructure}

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
デーモンの暗号化シークレットストア内のキー（`omnitron secret set X ...`）を参照します。
シークレットは**インジェクション時に**解決され、ディスクに書き込まれることはありません。

## サービスごとのヘルスチェック {#health-checks-per-service}

ヘルスチェックは、ネストされたプローブブロックの集合ではなく、単一の判別可能な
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

プローブタイプは `http`、`tcp`、`command`、および `jsonrpc`（JSON-RPC 2.0
デーモンおよび RPC ノード向け）の 4 種類です。インフラゲートはこれらを使用して、
依存アプリの起動ゲートをいつ解放するかを決定します。

### バウンド付き JSON-RPC プローブとプライベートプローブアカウント {#bounded-jsonrpc-probes}

JSON-RPC ヘルスチェックは、`boundedProbe: true` をオプトインしない限り、既存の
`CMD-SHELL` コマンドおよび `containerSpecHash` を維持します（明示的な
`docker.healthCheck` は常に優先されます）。`boundedProbe` を切り替えると
イミュータブルな Docker ヘルスチェックが変更されるため、有効化・無効化のどちらの
方向でもレビュー済みのコンテナ置換が必要になります（`--infrastructure preserve`
は仕様の不一致を拒否します）。

- **バジェット化されたタイムアウトと安全な `curl` フラグ:** 外側の Docker の
  `timeout >= 2ms`（デフォルト `'10s'`）が必要です。Omnitron は総転送時間を Docker
  タイムアウトの 80%、接続タイムアウトをその半分（最大 `2s`、最小 `1ms`。例: `10s`
  → 接続 `2s`、`--max-time` `8s`）として割り当て、`curl -q -sf --globoff --noproxy '*'`
  を実行します（`.curlrc`、プロキシ、URL グロビングを無効化）。`requireResult` が
  ない場合は、外側のシェルを `exec curl ... --output /dev/null` で置き換えます。
- **厳格な JSON-RPC 2.0 検証（`requireResult: true`）:** コンテナ内に
  `boundedProbe: true`、`curl` 8.4 以降、および `jq` が必要です。レスポンスサイズの
  上限を `--max-filesize 65536`（64 KiB）に制限し、curl の終了コード `0`、HTTP `200`、
  および単一の JSON-RPC 2.0 オブジェクト（`jsonrpc == "2.0"`、`id == "health"`、
  `error` フィールドなし、`has("result")`、`.result != null` — `false` および `0` は
  有効 — かつ有限の数値）であることを検証します。`jq` がない場合プローブは失敗し、
  レスポンスボディやパースエラーはプローブ出力が漏洩しないよう破棄されます。
- **Vault からプロビジョニングされるプローブ認証情報（`probeNetrcFile` / `probeNetrcAuth`）:**
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  を使用して認証情報をプロビジョニングまたはローテーションします。これにより、
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600`
  ファイル）が書き出されます。`docker.volumes` で**親ディレクトリ**を読み取り専用で
  マウントし（`readonly: true`。ファイルの直接バインドはアトミックローテーション時に古い
  inode を固定してしまうため使用しないでください）、`probeNetrcFile: "<mountTarget>/health.netrc"`、
  `probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true` を設定して、インラインの
  `auth` は省略します。Cookie 認証を行うデーモンでは、カスタムの `command` または
  `docker.healthCheck` が必要です。

## API ゲートウェイ統合 {#api-gateway-integration}

（プリセットまたはカスタムで）`gateway` が設定されている場合、Omnitron は
`configDir` と自動生成されたアップストリームマップ（`gateway-render.ts` および
`presets/gateway-openresty.ts` によってレンダリング）から OpenResty 設定を
実体化します。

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

これにより、アプリプロセスのポートが移動しても運用者が記述した nginx 設定は変更されず、
生成されたアップストリームマップが常に現在の場所を指すようになります。ローカルの
Unix ドメインソケットへルーティングする場合は `GATEWAY_UPSTREAM_TRANSPORT=unix`
を設定してください。Omnitron は TCP アップストリームで必要な場合にのみ、条件付きで
ホストの TCP ファイアウォールルールを開放します。

## ホスト所有のパブリック Ingress {#host-owned-public-ingress}

マルチテナントの本番 Linux ホストでは、`OmnitronInfra` がアプリケーションスタックやデーモンの再起動とは独立して 1 つのパブリック OpenResty コンテナを所有します。このコンテナには専用の `omnitron.host-ingress.*` ラベルが付与され、スタックのティアダウンや通常の `infra down` で選択されないように、`omnitron.managed`、プロジェクト、スタックの各ラベルは意図的に省略されます。状態および非公開の不変証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（制限されたパーミッションでバックアップしてください）。公開（パブリケーション）には `@sha256:...` ダイジェストで固定されたイメージに対する `--pull never`、Linux の `flock` ロック、および制限付きのコンテナ上限（`1` ワーカー、`1` CPU、`256 MiB` RAM、`64` PID、`64 MiB` tmpfs）が使用されます。

ホストを一度設定します（設定後の値は不変であり、制御リスナーは `127.0.0.1` のみにバインドされます）。

```bash
omnitron --json infra ingress configure host.json
```

`host.json` では、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` 所有者タプルをキーとする Compare-and-Swap 世代を通じてルートを公開します（`expectedGeneration: null` は初回公開時のみ指定し、アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB` で、範囲は `1–128 MiB` です）。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 読み取り専用ステータス: `generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用のアドミッションチェック（所有権、予約済みポート、スキーマ、証明書の SAN と鍵の一致を確認。`nativeConfigValidated: false` を報告） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更しない不変ステージングと実際の `nginx -t` 検証（`nativeConfigValidated: true` となり、`ownerRevision` を返す） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンク公開とループバック世代確認応答（`preparedOwnerRevision` および初回のレガシー `takeover` をサポート） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントを維持したまま 1 つの `(project, stack, app)` 所有者を削除 |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護された状態で 1 つの所有者を `fromGeneration` へロールバック |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 番目のテナントが参加する前に、初回のシーケンス 1 のレガシーオリジン引き継ぎをロールバック |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバック |

デプロイ中に他のテナントへ影響を与えずに 1 つのテナントをメンテナンス状態にするには、そのドメイン、TLS、および `reservedPorts` を維持したまま、ロケーションを `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリケーション所有のホストネットワークオリジンからの初回移行では、最初の `validate`/`apply` 時に `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER の `certificateSha256` プローブ）を指定します。`stack start --infrastructure preserve --dry-run` は検証済みの前任コンテナを `retainedIngress` の下で追跡します。完全な `stack stop` では、ルートが取り下げられた後に元のプロジェクトの削除を完了できるようになり、不完全な停止中の自動再作成をブロックしつつ、後続のサービング世代、アクティブなホストプロキシ、および廃止された前任コンテナの ID を検証します。詳細は [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md) を参照してください。

## ストレージルートとバッチ予約 {#storage-roots-and-batch-reservations}

ローカルボリュームや MinIO オブジェクトストレージを拡張する長時間実行ジョブは、空きディスク容量を競合する代わりに、コントローラーが所有する SQLite 予約を通じて容量を調整できます。VM イメージ、バッキングストレージ、およびスクラッチディレクトリのインスタンスローカルなファイルシステム ID（`device` + `inode`）は、`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` で保存します（初期値は `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` でシードでき、`SavedDaemonConfig.storageRoots` に永続化され、RPC デーモン設定には公開されません）。仮想ストレージルートが設定されたマネージドマスターデーモンでは、これらと同じルートによって[コントローラーメトリクスの予約保護](./observability.md#metric-persistence-and-confirmation)も有効になります。

共有のアドミッションおよびバジェットヘルパーは、次の 2 つのパブリックサブパスで公開されています。

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — 共有デバイス、マウントごとの上限、および VM/バッキング/スクラッチの各ルート全体でピーク増分を予約し（`minio-data` の `2x` 増加を考慮）、最新の観測結果に対して各バッチを送信し（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`）、コントローラーの再起動を跨いで未決済のチケットを保持します。`StorageBatch` に `observedSettlement: true` を渡すと、容量を解放する前に `submitStorage`/`settleStorage` での厳密なチケット一致と、現在の所有者およびトポロジに一致する書き込み後の最新観測（`settleStorage({ ticket, outcome, snapshot })`）が必須となります（レガシーコントローラーが返却されるリースで `observedSettlement: true` を省略した場合、`runStorageBatch` は保護されていない書き込みにフォールバックせず、未送信の予約をキャンセルして `{ state: 'reconcile', batch }` を返します）。応答が失われた場合は、再度決済または送信を行う前に `OmnitronInfra.storageStatus` を通じてリコンサイルしてください。
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — ファイルシステムごとの予約量（容量の 1/64 を 1–8 GiB にクランプ）と MinIO の書き込みヘッドルーム（下限 1% に加え、サイズ不明のパートは 1 GiB、サイズ既知のパートは `2x`）を計算します。Console の **Containers → Check space** および `omnitron doctor --volumes-only` もこれらと同じマージンを参照します。

### 信頼済みストレージジョブと有界ローカルジャーナル {#trusted-storage-jobs}

ワーカーのクラッシュ時に二重実行や予約容量の早期解放を防ぎながら継続実行する必要がある信頼済みスケジューラーでは、`openStorageJournal` と `bindStorageJob` を組み合わせて使用します（[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md) を参照してください）。

- **ポリシー固定（`StorageJobPolicy`）**: `project`、`stack`、`job`、`expectedOwner`、最大 `32` 個の一意な `(service, role)` 宛先（`role` は `'postgres-data' | 'postgres-wal' | 'minio-data'` のいずれか、64 文字の 16 進 `containerId`、`startedAt`、絶対パスの `mount`、正の値の `maxBytes`）、および任意の `maxScratchBytes` を固定します。`'postgres-data'` を固定する場合は、同じ `service` に対して対応する `'postgres-wal'` の固定も必須です（逆も同様です）。
- **ランタイムおよびファイルシステムの不変条件（`openStorageJournal`）**: `node:sqlite` を遅延ロードし、**POSIX + `enableDefensive` および `StatementSync.prototype.iterate` を備えた `node:sqlite`**（テスト済みベースライン: **Node.js 24.13.0**）を要求します。ジャーナルパスは、`process.getuid()` が所有する `0700` ディレクトリ内のシンボリックリンクを含まない正規パスであり、`0600` の単一リンクファイル（`umask 077` 推奨）と、SQLite 外に保存された安定した 32 バイトの `integrityKey`（`close()` 時にゼロクリア）を備えている必要があります。プロビジョニング時に**一度だけ** `create: true` を渡し、通常の起動時には省略してください。すべてのメタデータおよびスロットごとのレコードは固定幅でパディングされ HMAC-SHA256 でシールされているため、終端の更新によって容量上限時にデータベースが肥大化することはなく、平文のビジネス ID、所有者、マウント、ハッシュがディスク上に現れることもありません。
- **有界容量（`StorageJournalFullError`）**: `maxEntries` のデフォルトは生涯で `1024` ID です（決済済みおよびロールバック済みのエントリを含みます）。`store.capacity()` は `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` を報告し、`maxEntries = 1024` の場合、`maxDatabaseBytes` は `8.25 MiB`（`(maxEntries + 32) * 8192`）、`settlementReserveBytes` は `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`）、`quotaBytes` は `25.75 MiB` となります。ID バジェットまたはファイルシステムクォータを使い切ると、`StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）がスローされます。
- **実行とリカバリの対比**: 以前に確認されていない認可済み操作に対してのみ `store.approve(approval)` を呼び出し、返された `StorageJobKey` を永続化して、`jobs.run(key.id)` を実行します。`run(id)` は `observedSettlement: true` を使用し、単一の永続的な決済クレームを消費する前に現在の所有者とレシートを検証し（最終レシート読み取り中にアクセス期限が切れた場合でも決済適格性を保持します）、結果が不確定な場合は `{ state: 'reconcile', batch }` を返します。再起動後は、`create: true` を指定せずにジャーナルを再度開き、`store.matchesApproval(reconstructed, savedKey)` を検証したうえで `jobs.reconcile(savedKey.id)` を呼び出します。`reconcile` は新しい作業の予約、送信、実行を一切行わず、`approve()` も呼び出しません。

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

レガシーなホスト所有インフラストラクチャ（`postgres`、`minio`、`nominatim`）からスタックを移行する際、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は、双方向の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとしてローカル Unix ソケット上で実行されます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 双方向シーリング用のカストディアン公開鍵 ID を出力 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 厳密な宣言ダイジェストに対して、レビュー済みのレガシーバインディングチケットを承認 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みのバインディングカプセルをシールし、新しい出力ファイルへ適用 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前に承認されたバインディングチケットを失効 |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニング |
| `omnitron infra down` | 観測された Docker ID に基づき、所有するスタンドアロンコンテナを停止および削除。ボリュームは保持されます。レガシーの `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測済みコンテナとセットアップ状況 |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログをテール表示 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 登録済みスタックのマイグレーションをレビュー、実行、または検査（`--release --ledger` による準備済みローカルリリースマイグレーションを含む）、あるいはスタンドアロンのワークスペースマイグレーションスクリプトを依存関係順に実行。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 所有するスタンドアロンコンテナを再作成し、既存のボリュームを再利用。 |

1 つのホスト上で複数のスタックが同じサービスを持っている場合は、所有スタックを明示的に選択してください。CLI はプロジェクトとスタックのラベルを照合し、検査対象のコンテナを ID で開きます。スコープ指定されたアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開いてコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完全なリファレンス: [CLI / インフラストラクチャ](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ---- | ---- | ------ |
| アプリが "waiting for infrastructure" で停止する | 必須（critical）サービスが異常またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を増やします |
| `omnitron infra up` でポート競合が報告される | 2 つのスタックが同じポートを奪い合っている | スタック設定で `portOffsets` を使用します |
| リコンサイラーがコンテナを再作成し続ける | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行します |
| アプリに古い（Phantom）環境変数が残る | 古いサービス宣言がクリーンアップされていない | Phantom janitor が自動的に処理します。保持期間の経過後に再実行してください |
| ヘルスチェックは通るがアプリが接続できない | ネットワークファイアウォールまたは Docker ネットワークの不一致 | コンテナが正しいネットワークに接続されているか確認し、`omnitron infra logs <service>` を確認します |

## アンチパターン {#anti-patterns}

- **アプリコードに `DATABASE_URL` をハードコーディングすること。** このサブシステムの目的は、まさにそれを注入することにあります。`process.env.DATABASE_URL` を読み取ってください。
- **必須サービスで `critical: true` を省略すること。** これがないと、データベースの準備が整う前にアプリが起動して即座にクラッシュします。デフォルトは `true` ですので、そのままにしてください。
- **DB オフセットなしで開発環境とステージング環境の間で `redis` インスタンスを共有すること。** キー空間が衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースを空にするためにコンテナのリセットを使用すること。** リセットでは名前付きボリュームが保持されます。内容を変更する場合は、データベース自体に用意されたレビュー済みのメンテナンス手順を使用してください。
- **環境変数テンプレートにシークレットをリテラルとして埋め込むこと。** `${secret:X}` テンプレートを使用してください。デーモンが注入時に復号します。
- **リゾルバーをバイパスして Docker Compose を手書きすること。** `omnitron.config.ts` との乖離により、リコンサイラーがスラッシング（再作成の繰り返し）を起こします。

## プロビジョニング前の準備状態チェック {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これは観測用の処理であり、アプリケーションフックのドライラン実行ではありません。ポートを予約したり新しい所有者を登録したりすることなく、プロビジョニング時と同じリゾルバーを使用してローカルのインフラストラクチャ計画を解決します。

自動推論されたデータベースおよびバケットの要件は、明示的なポートや認証情報の上書きを行っても維持されます。同じコンテナに対して競合する宣言がある場合は、最初のアプリケーションの仕様を暗黙的に選択するのではなく、計画の解決を拒否します。無効なサービスプリセットが指定された場合、別のレガシープランへフォールバックするのではなく解決に失敗します。対応範囲については [Console 準備状態レポート](./console.md#stacks) を、自動化については [CLI 終了コード](./cli.md#stack-management) を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` を記述する場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` のメソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体のアーキテクチャにおける位置づけ
