---
sidebar_position: 8
id: "ja/omnitron/infrastructure"
slug: "/ja/docs/omnitron/infrastructure"
title: "インフラストラクチャ"
description: "Postgres / Redis / S3 / カスタムコンテナの宣言的プロビジョニング。"
locale: "ja"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# インフラストラクチャ {#infrastructure}

Omnitron はインフラストラクチャを**アプリケーションの宣言的な依存関係**として扱います。アプリケーションは必要なもの（Postgres データベース、Redis インスタンス、カスタムブロックチェーンデーモンなど、あらゆるもの）を宣言します。所有スタックは不足しているサービスをプロビジョニングし、接続パラメーターを解決して、アプリケーションの起動時にそれらを注入します。ノード割り当てや外部管理スタックでは、それらのサービスを別途プロビジョニングすることなく、明示的な接続設定を使用します。

配置とバインディングを確認するには、[トポロジーワークスペース](./topology.md)を使用してください。ノード間の修復、リソースを考慮した配置、およびデータ復旧は[コントロールプレーン設計](./resilient-control-plane.md)に従います。コンテナをプロビジョニングするだけでは、それらの保証は実装されません。

`apps/omnitron/src/infrastructure/` に基づき検証済み:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — オーケストレーターサービス
- `service-resolver.ts` — スタックごとに適切なプロバイダーを選択
- `container-runtime.ts` — Docker プロバイダー
- `stack-infra-manager.ts` — スタックごとのライフサイクル
- `server-registry.ts` — ベアメタル接続レジストリ
- `config-normalizer.ts` — スキーマ検証
- `host-ingress.service.ts` — 共有ホスト Ingress ライフサイクル
- `host-ingress-config.ts` — ホストゲートウェイ設定
- `infrastructure-gate.ts` — 準備完了バリア（依存関係が正常になるまでアプリ起動をブロック）
- `phantom-endpoint-janitor.ts` — 無効な解決結果のクリーンアップ
- `presets/` — 組み込みプリセット（postgres、redis、minio、openresty、tor）
- `runtime/` — プロバイダーランタイムコントラクト
- `types.ts` — 公開型定義
:::

## 2層の宣言 {#two-layers-of-declaration}

| レイヤー | 宣言内容 | 場所 |
| ----- | ---------------- | ----- |
| **エコシステム** | プロジェクト全体に存在するサービス | `omnitron.config.ts` → `infrastructure: { ... }` |
| **アプリ** | この特定のアプリが必要とするもの | `config/default.json` → `omnitron: { ... }` |

エコシステム層では「ポート 5432 でこれらのデータベースを持つ Postgres を実行する」と宣言し、アプリ層では「これらの環境変数を使用して `main` データベースにアクセスする必要がある」と宣言します。リゾルバーがこの2つを結び付けます。

## インフラストラクチャの所有権 {#infrastructure-ownership}

依存関係の検出は、アプリケーションが何を必要としているかを明らかにします。しかし、すべてのノードにその依存関係をプロビジョニングしたり、マイグレーションを実行したりする権限を与えるわけではありません。スタックの `infrastructureOwnership` がその責任を宣言します。

| モード | 責任範囲 |
| --- | --- |
| `stack`（デフォルト） | スタックが検出された要件とインフラストラクチャ宣言をマージし、サービスをプロビジョニングしてマイグレーションを所有します |
| `controller` | 生成されたローカルノード割り当てが、コントローラーから提供された接続設定を使用してアプリケーションを起動します。`managedOrigin` がソースのプロジェクト/スタックを識別します |
| `external` | スタックが明示的に設定された既存のサービスに対してアプリケーションを起動します。外部の運用者がプロビジョニングとマイグレーションを所有します |

生成される割り当てには、両方のフィールドが一緒に含まれます。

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

コントローラーは引き続きソーススタックのインフラストラクチャに対して責任を負います。ノード割り当てを再起動しても、アプリケーション要件を新しい `sample/deployed` コンテナとして再解釈したり、デフォルトのデータベース/Redis エンドポイントに置き換えたり、マイグレーションを再実行したりしてはなりません。生成された割り当ては、解決済みのアプリケーション設定と明示的なソースバインディングを保持します。これは Omnitron のプロビジョニングおよびマイグレーション段階を制御するものであり、アプリケーションが所有する起動フックは引き続きアプリケーション自身の設定に従い、同じ所有権ポリシーを尊重する必要があります。

非所有モードはローカルのアプリケーション割り当てにのみ適用され、コントローラーのリモート/クラスタースタックには適用されません。非所有モードではスタックレベルのインフラストラクチャ宣言や `serviceOverrides` は拒否され、他のスタックに属するエコシステムのデフォルトは無視されます。アプリケーションの接続は明示的に指定してください。所有スタックでは、一部の依存関係のみが外部である場合にサービスごとの外部オーバーライドを引き続き使用できます。所有権診断は、これらのケースを Docker デーモンが利用できない場合と区別して判定します。適切なチェックによってエンドポイントへの到達可能性、認証情報、およびスキーマが検証されるまで、外部サービスの準備状態は **unknown** のままです。プロビジョニングをスキップすることは、データベースの準備が整っている証明にはなりません。

スタックが非所有になると、所有権の更新によって不要になったインプロセスモニターを解放できます。この処理はコンテナの停止や削除、ボリュームの変更、マイグレーションの実行を行いません。`managedOrigin` を持つものの明示的な所有権モードがないレガシー割り当ては、移行されるまでフェイルクローズ（安全側で失敗）となります。バインディングされていない古い生成済み設定はその名前から識別できないため、監査済みのソースバインディングと互換性のあるランタイムが必要です。新しいジェネレーターは実行中のノードを遡及的に修正しません。

`--keep-infrastructure` を指定したメンテナンス停止では、永続的な保持ポリシーも維持されます。レビュー済みの保持起動では、プロビジョニングやセットアップ・マイグレーションの再実行を行わずに既存のネイティブリソースを再確認します。通常の起動や自動起動ではそのポリシーをバイパスできません。保持されたリリースを再開する際は、[保持起動のレビュー](./cli.md#restart-with-preserved-infrastructure)に従ってください。変更が意図されたものである場合にのみ、別途レビューされた調整（reconciliation）を選択してください。

## 準備完了状態には必須のサービスセットアップが含まれます {#readiness-includes-required-service-setup}

実行中のコンテナ、ネイティブヘルスプローブの成功、およびサービスセットアップの完了はそれぞれ別個の事実です。Omnitron はこれら3つすべてを保持します。`postProvision` を持つプリセットは、インフラストラクチャが準備完了になる前に正常に完了する必要があります。PostgreSQL のデータベース作成および必須拡張機能、ならびに匿名アクセスを無効にした MinIO バケット作成は必須セットアップです。部分的な成功ではスタックを準備完了として報告することはできず、診断によって失敗した宣言が特定されます。

セットアップの状態と理由を確認するには、`omnitron infra status --stack <project>/<stack>` または `omnitron stack status <project> <stack>` を使用してください。Console でも Containers およびスタックインフラストラクチャに同じエビデンスが表示されます。Docker のヘルス列は引き続きネイティブプローブの結果を表示するため、失敗したセットアップの横に `healthy` と表示されることがあります。`pending` はセットアップが完了していないことを意味し、`ready` は観測されたコンテナ世代での完了を確認し、`failed` にはその理由が含まれます。セットアップの観測結果が存在しない場合は**未検証**となります。古いデーモンやネイティブのみの一覧表示では、セットアップが成功したことを証明できません。ローカルデーモンが利用できない場合、スコープ指定なしの `infra status` はネイティブのみのデータとしてラベル付けします。

`--stack` を指定しない場合、インベントリはこのマシンを対象とします。`--stack example/dev` を指定すると、コントローラーは公開プロジェクトとスタックを解決し、登録された所有権ラベルによってローカルコンテナを選択します。リモートまたはクラスタースタックの場合、応答はそのノードから取得されます。サービス数をゼロと報告したノードは、インベントリを報告しなかったノードとは別に識別されます。ノードごとのカバレッジが不完全な場合はゼロ以外の終了コードを返し、応答したノードの行を保持します。コントローラーが要求されたスタックを解決できない場合、コマンドは失敗を報告します。

失敗したセットアップは、ネイティブの健全性が許す限り、上限付きバックオフで再試行されます。これにより、それ以外は正常なコンテナが再起動されることはありません。新しいコンテナ ID、再起動時刻、または変更されたセットアップ宣言により、以前の確定状態は無効化されます。バックエンドの引き継ぎでは観測結果が保持され、ネイティブポーリングによって失敗したセットアップが消去されることはありません。ロールバック後の古いバックエンドでは、これらの新しいセットアップ診断は強制されません。

カスタムプリセットフックは冪等であり、必須ステップの失敗時には例外をスローする必要があります。PostgreSQL の拡張機能は、選択したイメージ内に存在している必要があります。MinIO のセットアップ再試行では、古い設定で作成されたバケットであっても `anonymous=none` を復元します。セットアップエラーは Titan 診断を使用し、テキスト長を制限する前に既知のサービス認証情報をマスクします。インフラストラクチャの準備完了結果は、アプリケーションのスキーママイグレーション、外部サービス、またはエンドツーエンドのアプリケーションの健全性を保証するものではありません。これらには個別のチェックが用意されています。

ネイティブ回帰チェック `node test/runtime/preset-readiness.mjs dist`（ビルド後に `apps/omnitron` から実行）には、キャッシュ済みの PostgreSQL および MinIO プリセットイメージが必要です。ネットワークや公開ポートを持たず、CPU/メモリが制限され、メモリバックアップデータを使用するプライベートコンテナのみを作成し、その後それらのコンテナを確実に削除します。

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

各エントリでは2つの形式がサポートされています。

- **プリセット短縮形** — `{ preset: 'postgres', config?: {...} }`。プリセットレジストリが完全な `IServiceRequirement` に展開します。
- **完全要件** — カスタムサービス向けの直接的な `IServiceRequirement` オブジェクト。

### 組み込みプリセット {#built-in-presets}

| プリセット | 種類 | デフォルトポート | 備考 |
| ------ | ---- | ------------- | ----- |
| `postgres` | データベース | `5432` | 拡張機能、データベース、バージョンを設定可能 |
| `redis` | キャッシュ | `6379` | maxmemory ポリシーを設定可能 |
| `minio` | ストレージ | `9000` (API)、`9001` (コンソール) | バケット、クォータ、公開/非公開設定 |
| `openresty` | ゲートウェイ | `8080` | `configDir` をマウント、ホットリロード可能な Lua |
| `tor` | デーモン | 設定可能 | Hidden Service サポート |

プリセットはバージョン管理されています。omnitron のバージョンを上げるとプリセットのデフォルトが変更される場合がありますが、各プロジェクトは独自のエコシステム設定を固定します。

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

### 短縮ブーリアン指定 {#shorthand-booleans}

| 宣言 | 効果 |
| ----------- | ------ |
| `"database": true` | 共有 Postgres 内にこのアプリ用のデータベースを1つ自動作成し、`DATABASE_URL` を注入します |
| `"database": { "dialect": "mysql" }` | ダイアレクトのヒント（プリセットアーキテクチャは代替手段をサポートしていますが、現在組み込みで提供されているのは `postgres` のみです） |
| `"redis": true` | 共有 Redis コンテナ内の Redis DB インデックスを自動割り当てし、`REDIS_URL` を注入します |
| `"s3": true` | 共有 MinIO 上のデフォルトバケット（`image` / `docker.image` で固定されていない限り、同梱の MinIO Dockerfile からビルドされます） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | クォータ付きの名前付きバケット |

`database.dedicated` と `redis.dedicated` は将来の互換性のために TypeScript インターフェース上に存在しますが、リゾルバーでは**読み取られません**。スタック内のすべてのアプリは1つの PostgreSQL コンテナ（データベースは分離）と1つの Redis コンテナ（DB インデックスは分離）を共有します。アプリが独立したサーバーを必要とする場合は、別のスタックを使用するか、明示的な `serviceOverrides.external` ホストを指定してください。

### カスタムインフラストラクチャ {#custom-infrastructure}

プリセット以外のインフラストラクチャを必要とするアプリの場合は、`infrastructure: { <name>: {...} }` の下に完全な `IServiceRequirement` を宣言してください。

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

アプリは起動時にリテラルの `SEARCH_URL=http://localhost:9200` と `SEARCH_API_KEY=<decrypted value>` を受け取ります。

### ネットワークモード {#network-modes}

`networkMode` を使用すると、1つの宣言で環境ごとに異なるプロビジョニングを行えます。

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

`networkMode` をスタックレベルまたは環境変数で設定すると、リゾルバーが一致するバリアントを選択します。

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

`IServiceOverride` の形式:

- `external: { host, ports }` — プロビジョニングを無効化し、既存のサーバーを参照します。
- `docker: { ... }` — Docker 設定をオーバーライドします。
- `bareMetal: { ... }` — ベアメタル設定をオーバーライドします。
- `disabled: true` — このスタックではこのサービスを完全にスキップします。

`<appName>/<serviceName>` キーを使用して、アプリ単位のオーバーライドを指定することもできます。

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker プロバイダー {#docker-provider}

`dev` / `test` スタックでは Docker がデフォルトです。このプロバイダーは次の処理を行います：

1. イメージをプルします（ローカルに存在しない場合）。
2. コンテナネットワークが存在しない場合は作成します。
3. 宣言されたポート / ボリューム / 環境変数でコンテナを起動します。
4. 正常になるまで（または `startupTimeout` まで）Docker のヘルスチェックをポーリングします。
5. `ContainerState` をリゾルバーに報告します。

コンテナのライフサイクルはリコンサイル（調整）されます。プロバイダーは宣言されたサービスが実行中のコンテナと一致しているかを定期的に検証します。ドリフトしたコンテナは再起動され、孤立したコンテナは削除されます。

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

`volumes` は配列ではなく**マップ**（`name → path | spec`）であり、コンテナの環境変数は `environment`（`env` ではない）である点にご注意ください。`privileged` / `capabilities` フィールドはありません。

### コンテナリソース制限 {#container-resource-limits}

`docker.resources` は、同じアロケーターを通じてサービスコンテナおよび Docker アプリケーションに適用されます：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

メモリサイズには Docker の 2 進単位を使用します。正の RAM 上限または予約は少なくとも 6 MiB である必要があり、予約はゼロ以外のハード上限を超えることはできません。予約はハードキャップではなくソフトターゲットです。メモリまたは CPU をゼロにするとその制限が解除されますが、スワップは設定されません。CPU 値は有限かつ非負であり、ナノ CPU 単位で正確に表現できる必要があります。共有メモリサイズをゼロにすると Docker のデフォルトが選択されます。トップレベルの `docker.shmSize` が存在する場合は、`docker.resources.shmSize` を上書きします。

検証はネットワーク、ボリューム、コンテナを作成する前に実行されます。作成後、Omnitron は CPU クォータの上書きを含め、実際の Docker `HostConfig` を確認します。desired-spec ラベルだけでは制限が適用されている証明にはなりません。この同じ観測結果は、インフラストラクチャのリコンサイルおよびハンドオフの引き継ぎにも使用されます。

**既存のデプロイメント：** 以前のバージョンでは、リソース宣言を Docker に渡さずに保持する場合がありました。現在、リコンサイルはステートフルなサービスを含め、それらのコンテナを再作成が必要として報告します。メンテナンスウィンドウの前に、プラン、名前付きボリューム、イメージピン、および実際の上限を確認してください。バックエンドのハンドオフは、不一致のあるインフラストラクチャを暗黙的に受け入れるのではなく拒否する必要があります。再作成が必要な場合は、置き換え後のコンテナ ID が期待されます。既存の名前付きボリュームは再利用されますが、コンテナの置き換えによりサービスは中断されます。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

名前付きボリュームはオンデマンドで作成され、コンテナの再起動後も保持されます。バインドマウントはホストパスからそのまま読み取ります。

## ベアメタルプロバイダー {#bare-metal-provider}

`prod` スタック（または Docker を使用したくない場所）では、ベアメタルプロビジョニングのヒントを宣言します。これにより、ターゲットホスト上でサービスをインストール・検出・検証する方法を Omnitron に指示します：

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

管理対象外の外部ホストの場合は、`external: { host, ports }` を指定したスタックの `serviceOverride`（後述）を使用してください。これによりプロビジョニングが無効になり、接続の配線のみが行われます。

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

ここにはサービスディスカバリー層（`consul` / `k8s` プロバイダーなど）はなく、ベアメタル設定ではインストールとディスク上のレイアウトを記述します。ライブの外部エンドポイントは `serviceOverrides.external` を介して配線されます。

### ホストパッケージの追跡 {#tracking-host-packages}

ホスト依存関係は、それを利用するベアメタルバリアントの下で宣言します。たとえば、システムの Tor プロキシを使用するサービスは、ホストディストリビューションの安定版リリースを追跡できます。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

オプションの HTTPS リポジトリは、その `<VERSION_CODENAME>/main` バイナリチャンネルを選択します。スコープされた `Signed-By` 鍵を使用してノード上に設定してください。リポジトリを指定しない場合、ホストの APT ポリシーによって候補が選択されます。`Requires=tor@default.service` などの systemd 依存関係はサービスの順序を制御するものであり、パッケージバージョンの制約は含みません。

`omnitron infra inspect <project>/<stack>` はローカルインデックスを読み取り、インストール済みバージョンと候補バージョン、パッケージの保留（hold）、およびソースの不一致を報告します。管理者は Console の **Stacks → Diagnose → Inspect hosts** でも同じ証跡を確認できます。スタックのプロビジョニングでは、バージョンを解決する前に非特権のプライベート `0700` APT 状態ディレクトリでパッケージリストを更新します。プレビューには新しい推移的依存関係が一覧表示されます。プロビジョニングは選択内容を再確認し、削除、ダウングレード、他のインストール済みパッケージへの変更、または依存関係セットの変更を拒否します。パッケージメンテナーのスクリプトがサービスを再起動する可能性があるため、ライブアップグレードはメンテナンスウィンドウ内で確認してください。パッケージチェックは検査時およびプロビジョニング時に実行されます。デプロイメント間で更新が必要な場合は、ホスト上で定期的なパッチメンテナンスを設定してください。

ディストリビューションパッケージではなく検証済みアーカイブとして配布されるベアメタルサービスの場合は、`binaryRelease`（`name`、`version`、`executables`、および `url`、`sha256`、オプションの `directory` を持つアーキテクチャごとの `archives[arch]`）を宣言します。プロビジョニングでは、ホストの Python 3.9+ 検証ツールを使用してアーカイブのダイジェストを検証し、`/opt/omnitron/binaries/<name>/<version>` 配下に実行可能ファイルを展開します。

Docker の `tor` プリセットには別個のパッケージライフサイクルがあります。Alpine 3.24 のエントリポイントは、コンテナにすでにパッケージがインストールされている場合を含め、起動時に stable ブランチから Tor を解決します。実行中のプロセスは、再起動されるまで現在のバイナリを保持します。システムプロキシとオニオンゲートウェイはそれぞれ独立して検査してください。

## コンテナの状態 {#container-state}

`OmnitronInfra` RPC サービスは次を公開します：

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

`omnitron infra status` / `omnitron infra ps` はこれを出力します。

ヘルス状態は、コンテナが `running` である間のみ現在の Docker プローブ結果となります。停止中（stopped）、一時停止中（paused）、または再起動中（restarting）のコンテナは、そのライフサイクルステータスと `health: none` を報告します。前回の実行で保存された Docker のプローブ結果は、現在の判定として再利用されません。`startedAt` と `healthCheck`（`{ completedAt, exitCode }`）は、コンテナが `running` であり、`exitCode` が安全な整数であり、かつナノ秒精度の比較によって `completedAt >= startedAt` が確認された場合にのみ `IStackInfraStatus['services'][name]` に設定されます。同じミリ秒内であっても、以前のコンテナインスタンスからのプローブは破棄されます。`healthCheck` は最後に完了したネイティブプローブの診断メタデータです（集約された `health` とは異なり、新しいプローブが完了しない間はポーリング間で同じ値が繰り返されることがあります）。終了エラー、OOM kill、およびそれらの理由は `error` で引き続き確認できます。この同じ読み取り値が CLI、Console、およびトポロジに供給されます。

## リコンサイルループ {#reconcile-loop}

デーモン内では定期的なリコンサイラーが実行されます：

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

プロジェクトの設定を再読み込みした後、停止中または失敗したスタックを起動すると、現在のインフラストラクチャ宣言が再度解決されます。ローカルマネージャーと受信ノードは、同じプロビジョニングパスを通じてこのプランを適用します。既存のオブザーバーは再利用され、最初の宣言が永続的なキャッシュになることはありません。すでに実行中のスタックを起動する操作は引き続きべき等であり、設定変更はデプロイされません。

イメージ、環境変数、マウント、コマンド、またはネイティブヘルスチェックの変更は、通常の仕様リコンサイルを経由します。影響を受けるコンテナのみが再作成され、変更のないサービスはネイティブの識別子を保持します。名前付きボリュームはそのまま残ります。データベースやバケットのセットアップを変更すると、コンテナ仕様に変更がなくても以前の準備完了結果が無効になり、必須のセットアップが再度成功する必要があります。コンテナの置き換えは影響を受けるサービスを中断させる可能性があるため、変更された宣言を適用する前にその中断を計画し、データとスキーマの互換性を確認してください。

以前の定義を置き換える前に、完全な候補が解決されます。先行するヘルススイープ、ネイティブリコンサイル、およびエンドポイントのクリーンアップが最初にドレインされます。並行するプロビジョニング、停止、所有権のリフレッシュ、またはバックエンドのハンドオフは、同じスタックに対する競合操作を暗黙的に承認することはできません。再試行が失敗した場合は、診断と再試行のためにオブザーバーと受け入れられた望ましい状態（desired state）が保持されます。解決が無効な場合は、以前の定義がそのまま維持されます。

宣言を削除するとそのオブザーバーは解放されますが、そのコンテナやデータは削除**されません**。明示的な削除には、スタックが所有するリソースに対する通常のレビュー済み停止パスが引き続き必要です。監視専用の所有権リフレッシュも分離されたままであり、保持されているコンテナの仕様を変更することはできません。

ビルド後に `apps/omnitron` から `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` を実行すると、保持されたボリュームセンチネルを使用したネイティブ再設定、べき等な再試行、およびレビュー済みの停止・起動を検証できます。このフィクスチャはキャッシュされた `alpine:3.24` から 2 つの分離されたコンテナを使用し、ポートは公開せず、検証後に自身のコンテナと一時ボリュームのみを削除します。

### 停止したコンテナが復活する {#a-container-you-stopped-comes-back}

これは運用担当者が最初に遭遇する挙動であり、別の事象と見誤りやすいものです。**実行中でない宣言済みサービスは 1 ティック以内に再起動されます** — つまり、停止してから最大 30 秒後には `docker stop` が元に戻されたように見えます。デーモンは `Service not running — auto-restarting` とログに出力します。

インフラストラクチャに対して障害を再現しようとする前に知っておくべき点として、`docker stop sample-dev-redis` はサービスを停止状態に維持するのではなく、次のリコンサイルティックまでしか持続しません。コンテナ自身の `RestartCount` は `0` のまま（Docker が行ったわけではないため）ですが、`StartedAt` は更新されます。これが Docker の再起動ポリシーと見分ける方法です。サービスを停止状態に保つには、`omnitron infra down` を通じて停止するか（これは宣言された意図であり、リコンサイラーが修正するドリフトではありません）、デーモンが管理しない使い捨てのコンテナを実行してください。

### 再試行を停止するタイミング {#when-it-stops-trying}

再起動に失敗すると指数バックオフに入り、30 秒から始まって上限の 15 分まで倍増します。実行中の **unhealthy** なコンテナの復旧でも同じ遅延が使用され、新しいコンテナがまだ正常になっていない作成成功を含め、すべての再作成の試行がカウントされます。`starting`、不明なヘルス状態、および作成呼び出しの成功だけでは復旧とは見なされません。実行中のコンテナが `healthy` として観測され（またはネイティブプローブが宣言されておらず）、必須のセットアップに失敗がない場合、遅延はクリアされます。バックオフはデーモンの診断ログに引き続き表示されます。

異常（unhealthy）状態の復旧には、次のすべてが必要です：

- 同じ完全なコンテナ ID と `StartedAt` に対する、異なる完了済みの失敗した Docker プローブがあること。キャッシュされた 1 つの結果を再読み込みしても、別の失敗としてはカウントされません。
- その異常なコンテナインスタンスが最初に有効に観測されてから少なくとも 60 秒が経過しており、その期限以降に新しい失敗が発生していること。
- 最後のプローブが 60 秒以内であり、未来の日時や現在のコンテナ起動前の日時でないこと。ネイティブの証跡が欠落または無効な場合は、コンテナをそのまま維持し、復旧を待機している理由をログに記録します。
- 再試行の遅延が満了しており、削除の直前に最新のネイティブ検査が行われていること。復旧、再起動、または置き換えられたコンテナは、その削除決定をキャンセルします。

Docker 自身の `restarting` 状態は、ネイティブの再起動ポリシーに委ねられます。自動ヘルス復旧と通常のプロビジョニングは同じコンテナごとのミューテーションロックを使用し、監視の所有権がハンドオフされる前に両方がドレインされます。一致する Omnitron 割り当てラベルを持つ正確なネイティブ ID のみが削除できます。プローブコマンドの出力は `healthCheck` から除外されており、メタデータには完了時刻と終了コードのみが含まれるため、コマンド出力がこの診断フィールドを通じて漏洩することはありません。

バックエンドのハンドオフでは、ネイティブの失敗証跡と再試行遅延が引き継がれます。古いスナップショットをインポートすると、新しい確認ウィンドウが開始されます。過去のポーリング回数では個別の失敗を証明できないためです。古いバックエンドへのロールバックでは、そのバージョンの復旧ポリシーが復元され、新しい安全性保証は保持されません。

Docker の実際のプローブタイムスタンプと経過猶予時間を検証するには、ビルド後に `apps/omnitron` から `node test/runtime/native-health-recovery.mjs dist` を実行してください。キャッシュされた `alpine:3.24` イメージを使用し、0.25 CPU、32 MiB メモリ、ネットワーク・ポート・ボリュームなしの使い捨てコンテナ 1 つで実行されます。少なくとも 60 秒間、実際の失敗と復旧を観測した後、自身のコンテナのみを削除します。

## ファントムエンドポイントジャニター {#phantom-endpoint-janitor}

クラッシュしたアプリや削除されたアプリは、ステートストアに古い環境変数の注入を残すことがあります。ファントムジャニター（phantom janitor）はこれらをスイープします。

- 削除されたアプリからのみ参照されているエンドポイント → ファントム（phantom）としてマークされます。
- 保持期間（retention window）を過ぎたファントムエンドポイントは、ステートストアから削除されます。
- 基盤となる Docker コンテナは、明示的に要求されない限り削除されません（オペレーターがデータを保持しておきたい場合があるためです）。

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

`:` の前の文字列はテンプレートで使用される論理名であり、`{ secret: 'X' }` はデーモンの暗号化シークレットストア（`omnitron secret set X ...`）内のキーを参照します。シークレットは**注入時に**解決され、ディスクに書き込まれることはありません。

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

4 種類のプローブタイプ（`http`、`tcp`、`command`、および JSON-RPC 2.0 デーモンや RPC ノード向けの `jsonrpc`）があります。インフラストラクチャゲートはこれらを使用して、依存アプリの起動ゲートをいつ解放するかを決定します。

### 制限付き JSON-RPC プローブとプライベートプローブアカウント {#bounded-jsonrpc-probes}

JSON-RPC ヘルスチェックは、`boundedProbe: true` をオプトインしない限り、既存の `CMD-SHELL` コマンドおよび `containerSpecHash` を維持します（明示的な `docker.healthCheck` が指定されている場合は常にそちらが優先されます）。`boundedProbe` を切り替えると、イミュータブルな Docker ヘルスチェックが変更されるため、どちらの方向への変更でもレビュー済みのコンテナ置き換えが必要になります（`--infrastructure preserve` は仕様の不一致を拒否します）。

- **予算化されたタイムアウトと安全な `curl` フラグ:** 外側の Docker `timeout >= 2ms`（デフォルトは `'10s'`）が必要です。Omnitron は総転送時間を Docker タイムアウトの 80% に、接続タイムアウトをその半分（最大 `2s`、最小 `1ms`、例: `10s` → 接続 `2s`、`--max-time` `8s`）に設定し、`curl -q -sf --globoff --noproxy '*'`（`.curlrc`、プロキシ、および URL グロビングを無効化）を実行します。`requireResult` がない場合は、外側のシェルを `exec curl ... --output /dev/null` で置き換えます。
- **厳格な JSON-RPC 2.0 検証（`requireResult: true`）:** `boundedProbe: true`、コンテナ内の `curl` 8.4 以降および `jq` が必要です。レスポンスサイズの上限を `--max-filesize 65536`（64 KiB）に制限し、curl の終了コード `0`、HTTP `200`、および単一の JSON-RPC 2.0 オブジェクト（`jsonrpc == "2.0"`、`id == "health"`、`error` フィールドなし、`has("result")`、`.result != null` — `false` および `0` は有効 — かつ有限数値）であることを検証します。`jq` がない場合プローブは失敗し、レスポンスボディとパースエラーはプローブ出力が漏洩しないよう破棄されます。
- **ボールトからプロビジョニングされるプローブ認証情報（`probeNetrcFile` / `probeNetrcAuth`）:** [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) を使用して認証情報をプロビジョニングまたはローテーションします。これにより `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内に `0600`）が書き込まれます。`docker.volumes` に**親ディレクトリ**を読み取り専用（`readonly: true`。アトミックなローテーションをまたいで古い inode を固定してしまう直接的なファイルバインドは絶対に使用しないでください）でマウントし、`probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true` を設定して、インラインの `auth` を省略します。Cookie 認証を使用するデーモンには、カスタムの `command` または `docker.healthCheck` が必要です。

## API ゲートウェイ統合 {#api-gateway-integration}

`gateway` が構成されている場合（プリセットまたはカスタム）、Omnitron は `configDir` と自動生成されたアップストリームマップから OpenResty 設定を実体化します。`gateway-generator.ts` がこれを実行します。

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

これにより、アプリプロセスのポートが移動しても、オペレーターが記述した nginx 設定を変更する必要はありません。生成されたアップストリームマップが常に現在の場所を指し示します。ローカルの Unix ドメインソケットへルーティングする場合は `GATEWAY_UPSTREAM_TRANSPORT=unix` を設定してください。Omnitron は、TCP アップストリームで必要な場合にのみ、条件付きでホストの TCP ファイアウォールルールを開放します。

## ホスト所有のパブリックイングレス {#host-owned-public-ingress}

マルチテナントの本番 Linux ホストでは、`OmnitronInfra` がアプリケーションスタックやデーモンの再起動から独立した 1 つのパブリック OpenResty コンテナを所有します。これには専用の `omnitron.host-ingress.*` ラベルが付与され、スタックのティアダウンや通常の `infra down` で選択されないように `omnitron.managed`、プロジェクト、およびスタックラベルは意図的に省略されています。状態とプライベートなイミュータブル証明書スナップショットは `~/.omnitron/host-ingress` に保存されます（制限的なパーミッションでバックアップしてください）。パブリケーションでは、`@sha256:...` ダイジェストで固定されたイメージに対して `--pull never` を使用し、Linux の `flock` ロック、および制限されたコンテナリソース上限（`1` ワーカー、`1` CPU、`256 MiB` RAM、`64` PID、`64 MiB` tmpfs）を使用します。

ホストを一度構成します（設定は構成後にイミュータブルとなり、制御リスナーは `127.0.0.1` にのみバインドします）。

```bash
omnitron --json infra ingress configure host.json
```

`host.json` では、`image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot`、および `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` または `{ "mode": "direct", "trustedCidrs": [] }`）を指定します。未知の HTTP ホストおよび未知の TLS SNI は拒否されます。

アプリケーションは、完全な `(project, stack, app)` 所有者タプルをキーとするコンペア・アンド・スワップ世代（compare-and-swap generations）を通じてルートを公開します（`expectedGeneration: null` は初回公開時のみ、アップストリームはリテラルの `127.0.0.1` または `::1` に制限され、`maxBodyBytes` のデフォルトは `16 MiB`、範囲は `1–128 MiB` です）。

| コマンド | 効果 |
| ------- | ---- |
| `omnitron --json infra ingress status` | 読み取り専用ステータス: `generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 読み取り専用アドミッションチェック（所有権、予約済みポート、スキーマ、証明書の SAN/鍵一致。`nativeConfigValidated: false` を報告） |
| `omnitron --json infra ingress validate <manifest>` | `current` を変更せずにイミュータブルなステージングと実際の `nginx -t` を実行（`nativeConfigValidated: true`、`ownerRevision` を返却） |
| `omnitron --json infra ingress apply <manifest>` | アトミックなシンボリックリンク公開とループバック世代確認（`preparedOwnerRevision` および初期のレガシー `takeover` をサポート） |
| `omnitron --json infra ingress remove <manifest>` | 他のテナントを維持したまま 1 つの `(project, stack, app)` 所有者を削除 |
| `omnitron --json infra ingress restore <manifest>` | 他のテナントに影響を与えずに、`expectedGeneration` + `expectedOwnerRevision` で保護された `fromGeneration` へ 1 つの所有者をロールバック |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 2 番目のテナントが参加する前に、初期シーケンス 1 のレガシーオリジン引き継ぎをロールバック |
| `omnitron --json infra ingress recover` | クラッシュ後に中断された公開または引き継ぎジャーナルを完了またはロールバック |

他のテナントを妨げることなくデプロイ中に 1 つのテナントをメンテナンス状態にするには、そのドメイン、TLS、および `reservedPorts` を保持したまま、ロケーションを `[{ "path": "/", "deny": 503 }]` に置き換えます（`503`、`Retry-After: 60`、`Cache-Control: no-store` を返します）。アプリ所有のホストネットワークオリジンから初回移行する場合は、最初の `validate`/`apply` で `takeover` 記述子（`containerId`、`containerName`、`expectedLabels`、および固定されたリーフ DER `certificateSha256` プローブ）を指定します。`stack start --infrastructure preserve --dry-run` は検証済みの前任コンテナを `retainedIngress` の下で追跡します。[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md) を参照してください。

## 保持されたインフラストラクチャバインディング {#retained-infrastructure-bindings}

レガシーのホスト所有インフラストラクチャ（`postgres`、`minio`、`nominatim`）からスタックを移行する際、`OmnitronRetainedBindings`（`omnitron retained-bindings`）は、双方向の Ed25519 + X25519 ECDH-ES/A256GCM シーリングを用いた明示的なカストディアンプロトコルとしてローカル Unix ソケット上で動作します。

| コマンド | 効果 |
| ------- | ---- |
| `omnitron retained-bindings identity` | 双方向シーリング用のカストディアン公開鍵 ID を出力 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 正確な宣言ダイジェストに対してレビュー済みのレガシーバインディングチケットを承認 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 承認済みのバインディングカプセルを新しい出力ファイルにシールまたは適用 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 以前に承認されたバインディングチケットを取り消し |

## CLI サーフェス {#cli-surface}

| コマンド | 効果 |
| ------- | ---- |
| `omnitron infra up` | すべてのインフラストラクチャをプロビジョニング |
| `omnitron infra down` | 観測された Docker ID によって、所有されているスタンドアロンコンテナを停止および削除。ボリュームは保持されます。レガシーの `--volumes` フラグはエラーを返します。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | ローカルホストのインベントリ、または選択したスタックの観測済みコンテナとセットアップ |
| `omnitron infra logs [service] [-f] [-n N]` | コンテナログを末尾から表示（tail） |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行。 |
| `omnitron infra migrate [app] [--dry-run]` | 依存関係順にワークスペースパッケージのマイグレーションスクリプトを解決して実行。パッケージを確認するには `--dry-run` を使用します。 |
| `omnitron infra reset --yes` | 所有されているスタンドアロンコンテナを再作成し、既存のボリュームを再利用。 |

1 つのホスト上で複数のスタックが同じサービスを持っている場合は、所有するスタックを明示的に選択してください。CLI はプロジェクトとスタックのラベルを照合し、ID によってインスペクトされたコンテナを開きます。スコープされたアプリケーションデータベースが見つからない場合、コマンドはエラーで終了します。リモートスタックの場合は、そのノード上でターミナルを開き、そこでコマンドを実行してください。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完全なリファレンス: [CLI / インフラストラクチャ](./cli.md#infrastructure)。

## 障害モード {#failure-modes}

| 症状 | 原因 | 対処法 |
| ---- | ---- | ------ |
| アプリが "waiting for infrastructure" で停止する | 重要なサービスが異常またはタイムアウトしている | `omnitron infra status` で確認し、`startupTimeout` を増やす |
| `omnitron infra up` がポート競合を報告する | 2 つのスタックが同じポートを取り合っている | スタック設定で `portOffsets` を使用する |
| リコンサイラーがコンテナを再作成し続ける | イメージが変更されたがキャッシュが古い | `docker pull` または `omnitron infra reset` を実行する |
| アプリ内にファントム環境変数が残る | 古いサービス宣言がクリーンアップされていない | ファントムジャニターが自動的に処理するため、保持期間経過後に再実行する |
| ヘルスチェックは通るがアプリが接続できない | ネットワークファイアウォールまたは Docker ネットワークの不一致 | コンテナが正しいネットワーク上にあるか確認し、`omnitron infra logs <service>` を確認する |

## アンチパターン {#anti-patterns}

- **アプリコードに `DATABASE_URL` をハードコードすること。** このサブシステム全体の目的はそれを注入することです。`process.env.DATABASE_URL` を読み取ってください。
- **不可欠なサービスで `critical: true` を省略すること。** これがないと、データベースの準備が整う前にアプリが起動し、激しくクラッシュします。デフォルトは `true` なので、そのままにしておいてください。
- **DB オフセットなしで dev と staging 間で `redis` インスタンスを共有すること。** キースペースが衝突します。`portOffsets` と `redisDbOffset` を使用してください。
- **データベースをクリアするためにコンテナリセットを使用すること。** リセットは名前付きボリュームを保持します。内容を変更するには、データベース自体のレビュー済みメンテナンス手順を使用してください。
- **環境変数テンプレートにシークレットをリテラルとして埋め込むこと。** `${secret:X}` テンプレートを使用してください。デーモンが注入時に復号します。
- **リゾルバーをバイパスして Docker compose を手書きすること。** `omnitron.config.ts` からのドリフトにより、リコンサイラーのスラッシング（thrashing）が発生します。

## プロビジョニング前の準備状況確認 {#readiness-before-provisioning}

環境を起動する前に、`omnitron stack diagnose <project> <stack>` または **Stacks → Diagnose** を使用してください。これは状況の観測であり、アプリケーションフックのドライラン実行ではありません。ポートを予約したり新しい所有者を登録したりすることなく、プロビジョニングと同じリゾルバーを使用してローカルインフラストラクチャのプランを解決します。

自動的に推論されたデータベースおよびバケットの要件は、明示的なポートや認証情報の上書きが行われても保持されます。同じコンテナに対する宣言が競合している場合、最初のアプリケーションの仕様を暗黙的に選択するのではなく、プランが拒否されます。無効なサービスプリセットは、別のレガシープランにフォールバックするのではなく、解決に失敗します。カバレッジについては[コンソールの準備状況レポート](./console.md#stacks)を、自動化については[CLI 終了コード](./cli.md#stack-management)を参照してください。

## 関連項目 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` の定義場所
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronInfra` のメソッド
- [アーキテクチャ](./architecture.md#infrastructure-subsystem) — 全体構成における位置づけ
