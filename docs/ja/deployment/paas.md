---
sidebar_position: 4
id: "ja/deployment/paas"
slug: "/ja/docs/deployment/paas"
title: "PaaS デプロイ（Fly.io / Railway / Render）"
description: "素早く本番環境へ移行するための推奨 PaaS デプロイ構成です。"
locale: "ja"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS {#paas}

細かな運用制御よりもリリース速度を優先したい場合に適しています。以下では、よく利用される 3 つの選択肢を取り上げます。いずれも基本的な流れは共通しています。

1. Dockerfile をプッシュします。
2. 環境変数とシークレットを設定します。
3. 同じプロバイダーからマネージドの Postgres と Redis をプロビジョニングします。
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
  # lives on port 9803, bound to loopback by default.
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

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

Fly はアタッチされたリソースから環境変数 `DATABASE_URL` および `REDIS_URL` を自動的に注入します。永続ボリュームにより、デプロイをまたいで `~/.omnitron/` が保持されます。

マルチリージョン構成にする場合は、次のようにします。

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

各リージョンのマシンはローカルの Postgres / Redis を参照します（Fly がこれらをレプリケーションします）。Omnitron のクラスターモードを使用する場合は、`cluster.peers` に Fly の内部 DNS 名を設定してください。

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway は公開ポートに対してプローブを実行するため、`healthcheckPath` はアプリケーションの HTTP トランスポート上のルートを指定する必要があります。これは `/healthz` ではなく、**`/health`**（JSON `{"status":"online"}`）になります。`/healthz` ルートはデーモン側の独立したメトリクス用ポート（`9803`）にのみ存在します。

手順は次のとおりです。

1. リポジトリを GitHub にプッシュします。
2. `railway up` を実行するか、ダッシュボードから連携します。
3. Railway のテンプレートから Postgres と Redis を追加します（それぞれワンクリックで追加できます）。
4. ダッシュボードから `JWT_SECRET` を設定します。
5. Railway が Dockerfile を自動的に検出し、デプロイを実行します。

環境変数（自動注入）:

- `DATABASE_URL` — 連携された Postgres から注入されます
- `REDIS_URL` — 連携された Redis から注入されます
- `PORT` — Railway によって割り当てられます。Omnitron は `PORT` を読み取らず、各プロセスは `transports.http.port` で明示的なポート（例: `3001`）を宣言します。公開ポートをそのポートに固定するか、ご自身で設定した環境変数からプロセス設定にポート番号をテンプレート展開してください。

永続ボリューム（Omnitron の状態保存用）を利用するには、ダッシュボードで Volume を追加して `/var/lib/omnitron` にマウントし、`OMNITRON_HOME` に同じパスを設定します。これにより、デーモンが状態をそのボリュームへ直接書き込むようになります。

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

残りの処理は Render が自動的に行います。`generateValue: true` を指定すると、初回デプロイ時に JWT シークレットが自動生成されます。

## PaaS 共通のパターン {#common-patterns-across-paas}

### 起動コマンド {#boot-command}

常に以下のコマンドを使用します。

```bash
pnpm omnitron up --foreground
```

`--foreground` を指定することで Node プロセスがフォアグラウンドに留まり、PaaS のスーパーバイザーがプロセスを実行中として認識できるようになります。シグナル処理はデーモン側が引き継ぎます。

### ヘルスチェックパス {#health-check-path}

**公開されているアプリケーションポート**に対するチェックには `/health` を使用してください。Titan の HTTP トランスポートはそこで `200` `{"status":"online"}` を返します。Prometheus 形式の `/healthz`（プレーンな `200 ok`）は**デーモンのメトリクスポート**（`9803`）にのみ存在するため、利用している PaaS がポート指定のチェック（Fly の `[checks]` など）に対応している場合はそちらを対象にしてください。`/readyz` や HTTP レディネスルートは標準では用意されていないため、`customRoutes` を使って追加する方法については [Kubernetes 向けの注記](./kubernetes.md#per-app-deployment)を参照してください。

### 永続ボリューム {#persistent-volume}

ボリュームを `/var/lib/omnitron` などにマウントし、`OMNITRON_HOME` に同じパスを設定してください。これにより、ログインユーザーの `HOME` を流用せずにデーモンの状態（PID、SQLite の状態、シークレットストア）を永続化できます。設定しない場合、デプロイのたびに新しいデーモンとして起動します。ステートレスなワークロードであれば問題ありませんが、再起動時に稼働時間履歴やシークレットが失われます。

### シークレット {#secrets}

必ず PaaS のシークレットマネージャー経由で設定してください。`omnitron.config.ts` や `config/default.json` には決して記述しないでください。

### データベースマイグレーション {#database-migrations}

ほとんどの PaaS は「プリデプロイ（pre-deploy）」または「リリース（release）」コマンドをサポートしています。

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

デーモンを起動しないコンテナ化されたリリースコマンドには、スタンドアロンの `omnitron migrate up --config <file>` を使用してください。新しいイメージがトラフィックを受け付ける前に、デプロイごとに 1 回実行されます。

### スケーリング {#scaling}

| PaaS | 方法 |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | ダッシュボードのスライダー（レプリカ数） |
| Render | プランに応じた設定（有料プランではオートスケーリング対応） |

PaaS 側のスケーリングは**水平スケーリング**（Pod 数の増加）です。Omnitron レベルのスケーリング（Pod 内のワーカープール）は、`defineSystem` 内で**プロセスごと**に設定します。プロセスに `instances` を設定し、`scaling` ブロック（`{ strategy, maxInstances, targetCPU, ... }`）を指定してください。アプリケーションレベルの `scaling` ブロックは存在しません。

### ログ {#logs}

各 PaaS はコンテナの標準出力（stdout）を集約します。本番環境では次のように運用してください。

- **Fly** — `fly logs` でリアルタイム確認が可能です。Datadog や Logtail へ転送してください。
- **Railway** — ダッシュボードでリアルタイム確認が可能です。Webhook で外部のログ集約基盤へ連携できます。
- **Render** — ダッシュボードでリアルタイム確認が可能です。S3 や SIEM へログストリームを送信できます。

本番環境では `logging.level` を `'info'` に設定し、`'debug'` は期間限定の調査時のみ使用してください。

## 1 つの PaaS サービスでのマルチアプリ構成 {#multi-app-on-one-paas-service}

単一の Omnitron デーモンで、1 つのコンテナ内の複数の Titan アプリケーションを監視・管理できます。`omnitron.config.ts` で次のように設定します。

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

その後、PaaS のマルチポート設定（Fly）または複数サービス構成（Railway）を使用して、それぞれのポートを公開してください。

シングルコンテナデプロイはコストを抑えられますが、分離性が失われ、すべてのアプリケーションがコンテナのリソースを共有することになります。

## PaaS の制約事項 {#paas-limitations}

- **ファイルシステムの一時性** — 明示的にボリュームを設定しない限り、デプロイのたびに `~/.omnitron/` がリセットされます。本番環境ではボリュームが必須です。
- **PostgreSQL のホスティング** — 各 PaaS のマネージド Postgres は、毎秒数百リクエスト規模までは十分に対応できます。TB 規模のデータになると、AWS RDS や GCP Cloud SQL への移行が必要になります。
- **コンピュートリソースの上限** — PaaS の料金プランによって CPU / RAM に上限があります。高負荷なワークロードでは容量が不足する場合があります。
- **クラスターモード** — Omnitron のクラスターおよびフリート構成は、固定のアドレスを持つ長寿命のデーモンを前提としています。PaaS ではコンテナが別のホストに再配置されることが多いため、代わりにリージョンごとにシングルノードのデーモンを配置し、マネージド Postgres / Redis と組み合わせて使用してください。

より高度な制御が必要な場合は、[Kubernetes](./kubernetes.md) または [VM 上の Docker Compose](./docker.md) を参照してください。

## コストの目安 {#cost-rough-order}

小規模な本番構成における月額費用の概算は以下のとおりです。

| PaaS | コンピュート + DB + Redis | 合計 |
| ---- | ---------------------- | ----- |
| Fly | 共有 CPU、2 GB + 小規模 DB + 小規模 Redis | $30–60 |
| Railway | スタータープラン + DB + Redis | $20–50 |
| Render | スタンダードプラン + DB + Redis | $50–100 |

実際の金額はトラフィック量によって大きく変動します。月額 $0〜$300 の範囲では PaaS の優位性が高いですが、それを超える規模になるとコスト面で Kubernetes が追いついてきます。

## 関連項目 {#see-also}

- [Docker Compose](./docker.md) — シングルホスト構成の選択肢
- [Kubernetes](./kubernetes.md) — PaaS の規模を超えた場合の選択肢
- [ベアメタル](./bare-metal.md) — 自社サーバーでの運用
- [設定](./../omnitron/configuration.md)
