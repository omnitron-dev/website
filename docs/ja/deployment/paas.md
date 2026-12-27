---
sidebar_position: 4
id: "ja/deployment/paas"
slug: "/ja/docs/deployment/paas"
title: "PaaS デプロイ (Fly.io / Railway / Render)"
description: "本番環境への迅速な立ち上げを実現する、標準化された PaaS デプロイ手順です。"
locale: "ja"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# PaaS {#paas}

運用上の細かい制御よりも、リリース速度を優先したい場合に適しています。
以下では主要な 3 つの選択肢を取り上げます。いずれも基本的な流れは同じです。

1. Dockerfile をプッシュします。
2. 環境変数とシークレットを設定します。
3. 同じプロバイダーからマネージド Postgres と Redis をプロビジョニングします。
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

Fly はアタッチされたリソースから `DATABASE_URL` および `REDIS_URL` 環境変数を自動的に注入します。
永続ボリュームにより、デプロイをまたいでも `~/.omnitron/` が保持されます。

マルチリージョン構成の場合：

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

各リージョンのマシンはローカルの Postgres / Redis を参照します（Fly によってレプリケーションされます）。
Omnitron クラスターモードを使用する場合は、`cluster.peers` に Fly の内部 DNS 名を設定してください。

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

Railway は公開ポートに対してプローブを行うため、`healthcheckPath` はアプリの HTTP トランスポート上のルートを指定する必要があります。
すなわち `/healthz` ではなく **`/health`**（JSON `{"status":"online"}`）です。
`/healthz` ルートはデーモン側の独立したメトリクスポート（`9803`）上にのみ存在します。

手順：

1. リポジトリを GitHub にプッシュします。
2. `railway up` を実行するか、ダッシュボード経由で接続します。
3. Railway テンプレートから Postgres と Redis を追加します（それぞれワンクリックで追加できます）。
4. ダッシュボードから `JWT_SECRET` を設定します。
5. Railway が Dockerfile を自動検出し、デプロイを実行します。

環境変数（自動注入）：

- `DATABASE_URL` — リンクされた Postgres から注入されます
- `REDIS_URL` — リンクされた Redis から注入されます
- `PORT` — Railway によって割り当てられます。Omnitron は `PORT` を読み取りません。各プロセスは `transports.http.port` で明示的なポート（例: `3001`）を宣言します。公開ポートをそのポートに固定するか、ご自身で設定した環境変数からプロセス設定にポートをテンプレート展開してください。

永続ボリューム（Omnitron の状態保存用）を利用するには、ダッシュボードで Volume を追加して `/var/lib/omnitron` にマウントし、`HOME` にも同じパスを設定してデーモンが `~/.omnitron` の状態をそこに書き込むようにします。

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
      - { key: HOME, value: /var/lib/omnitron }   # daemon state → $HOME/.omnitron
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

残りの処理は Render が自動で行います。`generateValue: true` により、初回デプロイ時に JWT シークレットが生成されます。

## PaaS 共通のパターン {#common-patterns-across-paas}

### 起動コマンド {#boot-command}

常に以下を使用します：

```bash
pnpm omnitron up --foreground
```

`--foreground` は Node プロセスをフォアグラウンドに維持し、PaaS のスーパーバイザーが実行中のプロセスとして認識できるようにします。シグナルハンドリングはデーモンが引き継ぎます。

### ヘルスチェックパス {#health-check-path}

**公開アプリポート**に対するチェックには `/health` を使用してください。Titan HTTP トランスポートはここで `200` `{"status":"online"}` を返します。
Prometheus 形式の `/healthz`（プレーンテキスト `200 ok`）は**デーモンのメトリクスポート**（`9803`）上にのみ存在します。ご利用の PaaS がポート指定可能なチェック（Fly の `[checks]` など）に対応している場合は、そちらをターゲットにしてください。
`/readyz` や HTTP レディネスルートは標準では用意されていません。`customRoutes` を使って追加する方法については [Kubernetes に関するノート](./kubernetes.md#per-app-deployment) を参照してください。

### 永続ボリューム {#persistent-volume}

たとえば `/var/lib/omnitron` にボリュームをマウントし、`HOME` に同じパスを設定することで、デーモンの `~/.omnitron`（PID、SQLite 状態、シークレットストア）を永続化します。
これがない場合、デプロイのたびに新しいデーモンとして起動します。ステートレスなワークロードであれば問題ありませんが、再起動時に稼働時間履歴とシークレットが失われます。

### シークレット {#secrets}

常に PaaS のシークレットマネージャー経由で設定してください。`omnitron.config.ts` や `config/default.json` には決して記述しないでください。

### データベースマイグレーション {#database-migrations}

ほとんどの PaaS は「pre-deploy」または「release」コマンドをサポートしています：

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

新しいイメージがトラフィックを受け付ける前に、デプロイごとに 1 回実行されます。

### スケーリング {#scaling}

| PaaS | 方法 |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | ダッシュボードのスライダー（レプリカ数） |
| Render | プランベース（有料プランではオートスケーリング対応） |

PaaS のスケーリングは**水平スケーリング**（Pod 数の増加）です。Omnitron レベルのスケーリング（Pod 内のワーカープール）は、`defineSystem` 内で**プロセスごと**に設定します。プロセスに `instances` を設定し、`scaling` ブロック（`{ strategy, maxInstances, targetCPU, ... }`）を指定してください。アプリレベルの `scaling` ブロックはありません。

### ログ {#logs}

各 PaaS はコンテナの標準出力（stdout）を集約します。本番環境向けの推奨構成は次のとおりです：

- **Fly** — `fly logs` でリアルタイム表示し、Datadog / Logtail へ転送します。
- **Railway** — ダッシュボードでリアルタイム表示し、Webhook で外部ログ集約サービスへ送信します。
- **Render** — ダッシュボードでリアルタイム表示し、S3 / SIEM へログストリームを送信します。

本番環境では `logging.level` を `'info'` に設定し、`'debug'` は期間限定の調査時にのみ使用してください。

## 単一の PaaS サービスでのマルチアプリ構成 {#multi-app-on-one-paas-service}

単一の Omnitron デーモンで、1 つのコンテナ内の複数の Titan アプリを監視・管理できます。`omnitron.config.ts` で次のように設定します：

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

その後、PaaS のマルチポート設定（Fly）または複数サービス構成（Railway）を使用して、各アプリのポートを公開します。

単一コンテナへのデプロイはコストを抑えられますが、分離性は失われます。すべてのアプリがコンテナのリソースを共有することになります。

## PaaS の制約事項 {#paas-limitations}

- **ファイルシステムの一時性** — 明示的にボリュームを設定しない限り、デプロイのたびに `~/.omnitron/` はリセットされます。本番環境ではボリュームが必須です。
- **PostgreSQL のホスティング** — 各 PaaS のマネージド Postgres は、毎秒数百リクエスト程度であれば十分に対応できます。TB 規模のデータを扱う場合は、AWS RDS や GCP Cloud SQL へ移行してください。
- **コンピュートリソースの上限** — PaaS の料金プランでは CPU / RAM に上限が設けられています。負荷の高いワークロードでは上限を超える場合があります。
- **クラスターモード** — Omnitron のクラスターおよびフリートパターンは、既知のアドレスを持つ長寿命なデーモンを前提としています。PaaS ではコンテナが別のホストに再スケジュールされることが頻繁にあるため、代わりにリージョンごとのシングルノードデーモンとマネージド Postgres / Redis の組み合わせを使用してください。

より高度な制御が必要な場合は、[Kubernetes](./kubernetes.md) または [VM 上の Docker Compose](./docker.md) を参照してください。

## コストの概算 {#cost-rough-order}

小規模な本番構成における月額コストの目安は次のとおりです：

| PaaS | コンピュート + DB + Redis | 合計 |
| ---- | ---------------------- | ----- |
| Fly | 共有 CPU、2 GB + 小規模 DB + 小規模 Redis | $30–60 |
| Railway | スタータープラン + DB + Redis | $20–50 |
| Render | スタンダードプラン + DB + Redis | $50–100 |

金額はトラフィック量によって大きく変動します。月額 $0〜$300 の範囲では PaaS が非常に優れていますが、それ以上の規模になるとコスト面で Kubernetes が追いつきます。

## 関連項目 {#see-also}

- [Docker Compose](./docker.md) — 単一ホスト向けの代替構成
- [Kubernetes](./kubernetes.md) — PaaS の規模を超えた場合の構成
- [ベアメタル](./bare-metal.md) — 自社サーバー向けの選択肢
- [設定](./../omnitron/configuration.md)
