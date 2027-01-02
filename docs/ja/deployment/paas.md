---
sidebar_position: 4
id: "ja/deployment/paas"
slug: "/ja/docs/deployment/paas"
title: "PaaS（Fly.io / Railway / Render）"
description: "本番環境へ迅速にデプロイするためのオピニオン付き PaaS 構成です。"
locale: "ja"
canonicalId: "deployment/paas"
canonicalSha256: "b039aadc4d42e8af"
---

# PaaS {#paas}

運用の細かな制御よりもリリース速度を重視する場合に適しています。
以下に代表的な 3 つの選択肢を取り上げます。いずれも基本的な流れは同じです。

1. Dockerfile をプッシュします。
2. 環境変数 / シークレットを設定します。
3. 同じプロバイダーからマネージド Postgres + Redis をプロビジョニングします。
4. 完了です。

## Fly.io {#flyio}

`fly.toml`:

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.49.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets (also set OMNITRON_DATABASE_URL to the attached Postgres URL for master boot):
fly secrets set JWT_SECRET=$(openssl rand -hex 48) OMNITRON_DATABASE_URL="<postgres-url>"

# Deploy:
fly deploy
```

Fly はアタッチされたリソースから `DATABASE_URL` と `REDIS_URL` の環境変数を自動注入します。永続ボリュームにより、デプロイをまたいで `~/.omnitron/` が保持されます。

マルチリージョン構成の場合：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

各リージョンのマシンはローカルの Postgres / Redis を参照します（Fly がレプリケーションを行います）。Omnitron クラスターモードを使用する場合は、PostgreSQL を正とするコーディネーション（`cluster.discovery: 'postgres'`、`clusterId`、`recipientId`、および書き込み可能なプライマリを指す `OMNITRON_CLUSTER_DATABASE_URL`）を設定してください。従来の `cluster.peers` による投票方式はサポートされていません（[クラスター](../omnitron/cluster.md) を参照してください）。

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground --master --no-infra",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway は公開ポートに対してプローブを実行するため、`healthcheckPath` はアプリケーションの HTTP トランスポート上のルートを指定する必要があります。これは `/healthz` ではなく **`/health`**（JSON `{"status":"online"}`）です。`/healthz` ルートはデーモンの別個のメトリクス用ポート（`9803`）上にのみ存在します。

ワークフロー：

1. リポジトリを GitHub にプッシュします。
2. `railway up` を実行するか、ダッシュボードから接続します。
3. Railway のテンプレートから Postgres + Redis を追加します（それぞれワンクリックで追加できます）。
4. ダッシュボードから `JWT_SECRET` と `OMNITRON_DATABASE_URL`（リンクされた Postgres の接続文字列を使用）を設定します。
5. Railway が Dockerfile を自動検出し、デプロイを実行します。

環境変数（自動注入）：

- `DATABASE_URL` — リンクされた Postgres から設定されます
- `REDIS_URL` — リンクされた Redis から設定されます
- `PORT` — Railway によって割り当てられます。Omnitron は `PORT` を読み取りません。各プロセスは自身の `transports.http.port`（例：`3001`）で明示的なポートを宣言します。公開ポートをその値に固定するか、ご自身で設定した環境変数からプロセス設定へポート番号をテンプレート展開してください。

永続ボリューム（Omnitron の状態保存用）を利用するには、ダッシュボードで Volume を追加して `/var/lib/omnitron` にマウントし、デーモンが状態をそのボリュームへ直接書き込むように `OMNITRON_HOME` に同じパスを設定してください。

## Render {#render}

`render.yaml`:

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: OMNITRON_DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

残りの処理は Render が自動的に行います。`generateValue: true` により、初回デプロイ時に JWT シークレットが自動生成されます。

## PaaS 共通のパターン {#common-patterns-across-paas}

### 起動コマンド {#boot-command}

常に次のコマンドを使用します：

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` は Node をフォアグラウンドに維持し、PaaS のスーパーバイザーがプロセス稼働中と認識してデーモン自身がシグナルハンドリングを行えるようにします。`--master` は、新しい `OMNITRON_HOME` ボリュームでの非 TTY 環境における初回実行時の終了を防ぎます。`--no-infra` は、（`OMNITRON_DATABASE_URL` 経由で提供される）マネージド Postgres と Redis がアタッチされている場合にローカル Docker のプロビジョニングをスキップします。

### ヘルスチェックパス {#health-check-path}

**公開されたアプリケーションポート**に対するチェックには `/health` を使用してください。Titan HTTP トランスポートはこのルートで `200` `{"status":"online"}` を返します。Prometheus 形式の `/healthz`（プレーンテキスト `200 ok`）は**デーモンのメトリクス用ポート**（`9803`）上にのみ存在し、`v0.4.49` ではループバック（`127.0.0.1`）にハードコードされているため、外部の PaaS ポートチェックからは到達できません。必ずアプリケーションの `/health` ルートを対象にしてください。`/readyz` や HTTP の readiness ルートは標準では用意されていません。`customRoutes` を使って追加する方法については、[k8s に関する注記](./kubernetes.md#per-app-deployment) を参照してください。

### 永続ボリューム {#persistent-volume}

たとえば `/var/lib/omnitron` にボリュームをマウントし、`OMNITRON_HOME` に同じパスを設定することで、ログイン用の `HOME` を流用せずにデーモンの状態（PID、SQLite の状態、シークレットストア）を永続化できます。これを行わない場合、デプロイのたびに新しいデーモンとして起動するため、ステートレスなワークロードには問題ありませんが、再起動時に稼働履歴やシークレットが失われます。

### シークレット {#secrets}

必ず PaaS のシークレットマネージャー経由で設定してください。`omnitron.config.ts` や `config/default.json` には絶対に記載しないでください。

### データベースマイグレーション {#database-migrations}

ほとんどの PaaS は「プリデプロイ（pre-deploy）」または「リリース（release）」コマンドをサポートしています：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

デーモンを使用しないコンテナ化されたリリースコマンドには、スタンドアロンの `omnitron migrate up --config <file>` を使用してください。新しいイメージがトラフィックを受け付ける前に、デプロイごとに 1 回実行されます。

### スケーリング {#scaling}

| PaaS | 方法 |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | ダッシュボードのスライダー（レプリカ数） |
| Render | プランに基づく設定（有料プランではオートスケーリング対応） |

PaaS 側のスケーリングは**水平スケーリング**（Pod 数の増加）です。Omnitron レベルのスケーリング（1 つの Pod 内のワーカープール）は、`defineSystem` 内で**プロセスごと**に設定します。プロセスに `instances` を設定し、`scaling` ブロック（`{ strategy, maxInstances, targetCPU, ... }`）を指定してください。アプリケーションレベルの `scaling` ブロックはありません。

### ログ {#logs}

各 PaaS はコンテナの stdout を集約します。本番環境での運用方法は以下のとおりです。

- **Fly** — `fly logs` でライブテールを確認し、Datadog / Logtail へ転送します。
- **Railway** — ダッシュボードのライブテール、または外部ログ集約サービスへの Webhook 送信を利用します。
- **Render** — ダッシュボードのライブテール、または S3 / SIEM へのログストリームを利用します。

本番環境では `logging.level` を `'info'` に設定し、`'debug'` は期間を限定した調査時のみ使用してください。

## 1 つの PaaS サービス上でのマルチアプリ構成 {#multi-app-on-one-paas-service}

単一の Omnitron デーモンで、1 つのコンテナ内の複数の Titan アプリケーションを監督できます。`omnitron.config.ts` で次のように設定します：

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

その後、PaaS のマルチポート設定（Fly）または複数サービス構成（Railway）を使用して各ポートを公開します。

単一コンテナでのデプロイはコストを抑えられますが、分離性が失われ、すべてのアプリケーションがコンテナのリソースを共有することになります。

## PaaS の制限事項 {#paas-limitations}

- **ファイルシステムの一時性** — 明示的なボリュームを設定しない場合、デプロイのたびに `~/.omnitron/` がリセットされます。本番環境ではボリュームが必須です。
- **PostgreSQL ホスティング** — 各 PaaS のマネージド Postgres は毎秒数百リクエスト程度までであれば十分機能します。TB 規模のデータには AWS RDS / GCP Cloud SQL へ移行してください。
- **コンピュート制限** — PaaS の課金ティアでは CPU / RAM に上限があります。高負荷なワークロードではすぐに上限に達します。
- **クラスターモード** — Omnitron のクラスターおよびフリートパターンは、既知のアドレスを持つ長期稼働デーモンを前提としています。PaaS ではコンテナが異なるホスト上で頻繁に再スケジュールされるため、代わりにリージョンごとにマネージド Postgres / Redis を組み合わせたシングルノードデーモン構成を使用してください。

より細かな制御が必要な場合は、[Kubernetes](./kubernetes.md) または [VM 上の Docker Compose](./docker.md) を参照してください。

## 概算コストの目安 {#cost-rough-order}

小規模な本番構成における月額の概算費用は次のとおりです：

| PaaS | コンピュート + DB + Redis | 合計 |
| ---- | ---------------------- | ----- |
| Fly | 共有 CPU、2 GB + 小規模 DB + 小規模 Redis | $30–60 |
| Railway | スターターティア + DB + Redis | $20–50 |
| Render | スタンダードプラン + DB + Redis | $50–100 |

金額はトラフィック量によって大きく変動します。月額 $0〜$300 の範囲では PaaS が非常に優れていますが、それを超えるとコスト面で Kubernetes が追いつきます。

## 関連項目 {#see-also}

- [Docker Compose](./docker.md) — シングルホスト向けの代替手段
- [Kubernetes](./kubernetes.md) — PaaS の規模を超えた場合の選択肢
- [ベアメタル](./bare-metal.md) — 自社サーバーでの運用オプション
- [設定](./../omnitron/configuration.md)
