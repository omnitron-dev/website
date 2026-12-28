---
sidebar_position: 2
id: "ja/deployment/docker"
slug: "/ja/docs/deployment/docker"
title: "Docker Compose によるデプロイ"
description: "Omnitron が監視するスタックを単一の docker-compose ファイルとしてデプロイします。"
locale: "ja"
canonicalId: "deployment/docker"
canonicalSha256: "7fc589029f0a7928"
---

# Docker Compose によるデプロイ {#docker-compose}

`pnpm dev` から「サーバー上での稼働」までを最短で実現する構成です。ステージング環境、単一ホストの本番環境、デモ環境、および開発環境とのパリティ維持に適しています。

## 最小構成の compose ファイル {#the-minimal-compose-file}

```yaml
# docker-compose.yml
version: '3.9'

services:
  app:
    image: my-platform:latest
    restart: unless-stopped
    environment:
      NODE_ENV: production
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      REDIS_URL:    redis://redis:6379
      JWT_SECRET:    ${JWT_SECRET}
      OMNITRON_HOME: /var/lib/omnitron   # persistent controller state directory
    volumes:
      - omnitron-data:/var/lib/omnitron
    ports:
      - '3001:3001'      # api HTTP (per-app Netron transport)
      - '9801:9801'      # daemon Netron HTTP RPC
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    command: ['omnitron', 'up', '--foreground']

  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER:     platform
      POSTGRES_PASSWORD: ${DB_PASS}
      POSTGRES_DB:       platform
    volumes:
      - pg-data:/var/lib/postgresql/data
    healthcheck:
      test:     ['CMD', 'pg_isready', '-U', 'platform']
      interval: 10s
      timeout:  5s
      retries:  5

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis-data:/data
    healthcheck:
      test:     ['CMD', 'redis-cli', 'ping']
      interval: 10s
      timeout:  5s
      retries:  5

  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./infra/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./infra/nginx/certs:/etc/nginx/certs:ro
    depends_on:
      - app

volumes:
  pg-data:
  redis-data:
  omnitron-data:
```

`omnitron up --foreground` はデーモンをコンテナーのフォアグラウンドにアタッチしたまま維持するため、Docker の再起動ポリシーが機能します。

> **コンソール UI（ポート 9800）はデーモンプロセス自身ではなく、デーモンが Docker API 経由でプロビジョニングする別個の `omnitron-nginx` コンテナーによって提供されます。** デーモン自身のポートは、`9700`（TCP フリート RPC）、`9801`（Netron HTTP RPC）、`9802`（Netron WebSocket）、`9803`（`/metrics` + `/healthz`）です。Nginx は `host.docker.internal` を介して `9800 → 9801/9802` をプロキシします。このコンテナー内でデーモンを実行し、兄弟関係のインフラ／コンソールコンテナーを管理させたい場合は、Docker ソケット（`/var/run/docker.sock`）をマウントし、ホスト上のデーモンに接続してください。多くの単一コンテナーデプロイメントでは、代わりに `--no-infra` を付けてデーモンを実行し、独自の nginx（下記の `nginx` サービス）を前段に配置します。

## Dockerfile {#the-dockerfile}

```dockerfile
# Dockerfile
FROM node:22-alpine AS builder
WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy manifests for cache efficiency
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages packages
COPY apps     apps
COPY omnitron.config.ts ./

# Install + build
RUN pnpm install --frozen-lockfile
RUN pnpm build

# ---- Runtime stage ----
FROM node:22-alpine
WORKDIR /app

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@latest --activate

# Copy built artefacts only
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages      ./packages
COPY --from=builder /app/apps          ./apps
COPY --from=builder /app/omnitron.config.ts ./

# Non-root user
RUN addgroup -S omni && adduser -S omni -G omni && \
    mkdir -p /var/lib/omnitron && chown -R omni:omni /var/lib/omnitron
USER omni

# Point OMNITRON_HOME at the persistent volume (never repurpose login HOME).
ENV NODE_ENV=production OMNITRON_HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

主な設計上の選択：

- **マルチステージビルド**：ビルド成果物をビルダー段階に残し、ランタイムイメージを軽量（約 150 MB）に保ちます。
- **`tini` PID 1**：フォークされたワーカーのゾンビプロセスを回収し、シグナルをデーモンへ適切に転送します。
- **非 root ユーザー**：標準的なハードニング対策です。
- **実行時の `npm install` なし**：予測可能で再現性の高いイメージになります。

## `.env` ファイル {#env-file}

シェルでランダムなシークレットを生成し、リテラル値を `.env` に書き込みます（Docker Compose は `.env` ファイル内の `$(...)` シェル置換を実行**しない**ため、`.env` に `$(openssl ...)` を記述するとコマンド文字列そのものがパスワードとして設定されてしまいます）。

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` は作業ディレクトリから `.env` を自動的に読み込みます。実際のデプロイでは、シークレットマネージャーから取得し、コンテナー起動時に環境変数として注入してください。

## ボリューム {#volumes}

3 つの永続ボリュームを使用します：

| ボリューム | マウント先 | 用途 |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres のデータ |
| `redis-data` | `/data` | Redis のスナップショット |
| `omnitron-data` | `/var/lib/omnitron` | デーモン状態（`OMNITRON_HOME`）：`data/daemon-state.db` の SQLite 状態、シークレット、ログ |

**`pg-data` は定期的にバックアップしてください。** 損失した場合に致命的となるボリュームはこれだけです。残りは再構築できます。

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## ビルドと出荷 {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## ヘルスチェック {#health-checks}

アプリケーションコンテナー用の compose `healthcheck` 設定：

```yaml
services:
  app:
    healthcheck:
      test:         ['CMD', 'pnpm', 'omnitron', 'ping']
      interval:     30s
      timeout:      10s
      retries:      3
      start_period: 30s     # grace for cold start
```

`omnitron ping` はデーモンに到達可能な場合に 0 を返します。

## ロギング {#logging}

アプリケーションログは stdout（pino JSON）に出力され、compose がロギングドライバーへ転送します：

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

本番環境では、Docker ロギングドライバー経由で Loki / Datadog / Cloudwatch へ送信します：

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## リソース制限 {#resource-limits}

```yaml
services:
  app:
    deploy:
      resources:
        limits:
          cpus:   '2.0'
          memory: 2G
        reservations:
          cpus:   '0.5'
          memory: 512M
```

`docker compose up` はこれらをソフトリミットとして扱い、`docker swarm deploy` は強制適用します。

## スタックの更新 {#updating-the-stack}

単一ホストでのゼロダウンタイム・ローリングアップデート：

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

真のゼロダウンタイムを実現するには、再起動の代わりにコンテナー内のデーモンで `omnitron reload` を実行します：

```bash
docker compose exec app omnitron reload
```

これが機能するのは、reload がコンテナーを再起動せずに実行中のデーモン内でワーカーを入れ替えるためです。

## 開発用 Compose {#compose-for-dev}

開発用に別ファイル `docker-compose.dev.yml` を用意します：

```yaml
version: '3.9'

services:
  postgres:
    extends:
      file: docker-compose.yml
      service: postgres
    ports:
      - '5432:5432'      # expose to host for psql

  redis:
    extends:
      file: docker-compose.yml
      service: redis
    ports:
      - '6379:6379'

# No 'app' service — run the app locally via `pnpm dev`
```

起動コマンド：

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## この構成では実現できないこと {#what-this-doesnt-give-you}

- **マルチホスト構成** — これが必要な場合は、`docker swarm deploy` を使用するか Kubernetes へ移行してください。
- **CPU／メモリメトリクスに基づくアプリ単位のオートスケーリング** — Omnitron のオートスケーラーはコンテナーレベルではなくデーモン内部で動作します。
- **マネージド TLS / DNS** — 前段に nginx-proxy / Caddy / Traefik、またはマネージドロードバランサーを配置してください。
- **マルチリージョン構成** — リージョンごとにデプロイし、DNS または Omnitron クラスターモードで連携させてください。

これらについては、[Kubernetes](./kubernetes.md) または [クラスターとフリート](./../omnitron/cluster.md) を参照してください。

## 関連項目 {#see-also}

- [デプロイの概要](./index.md)
- [ベストプラクティス](./../omnitron/best-practices.md)
- [設定](./../omnitron/configuration.md) — `omnitron.config.ts` リファレンス
