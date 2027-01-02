---
sidebar_position: 2
id: "ja/deployment/docker"
slug: "/ja/docs/deployment/docker"
title: "Docker Compose でのデプロイ"
description: "Omnitron が監視するスタックを単一の docker-compose ファイルとしてデプロイします。"
locale: "ja"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Docker Compose でのデプロイ {#docker-compose}

`pnpm dev` から「サーバー上での稼働」への最短ルートです。
ステージング環境、単一ホストの本番環境、デモ環境、および開発環境とのパリティ維持に適しています。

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
      DATABASE_URL:          postgres://platform:${DB_PASS}@postgres:5432/platform
      OMNITRON_DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      REDIS_URL:             redis://redis:6379
      JWT_SECRET:            ${JWT_SECRET}
      OMNITRON_HOME:         /var/lib/omnitron   # persistent controller state directory
    volumes:
      - omnitron-data:/var/lib/omnitron
    ports:
      - '3001:3001'      # api HTTP (per-app Netron transport)
      # Daemon RPC (9801) binds 127.0.0.1 by default; only publish '9801:9801'
      # after rotating the seeded admin password and setting "host": "0.0.0.0"
      # in /var/lib/omnitron/config.json.
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    command: ['pnpm', 'omnitron', 'up', '--foreground', '--master', '--no-infra']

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

`omnitron up --foreground` はデーモンをコンテナのフォアグラウンドにアタッチしたままにするため、Docker の再起動ポリシーが正しく機能します。

> **Console UI（ポート 9800）は、デーモンプロセス自体ではなく、デーモンが Docker API 経由でプロビジョニングする別の `omnitron-nginx` コンテナによって提供されます。** デーモン自身のポートは、`9700`（TCP フリート RPC）、`9801`（Netron HTTP RPC）、`9802`（Netron WebSocket）、`9803`（`/metrics` + `/healthz`）です。
> Nginx は `host.docker.internal` を介して `9800 → 9801/9802` をプロキシします。このコンテナ内でデーモンを実行し、兄弟関係にあるインフラ／コンソールコンテナを管理させたい場合は、Docker ソケット（`/var/run/docker.sock`）をマウントし、ホスト上のデーモンにアクセスしてください。多くの単一コンテナデプロイでは、代わりに `--no-infra` を付けてデーモンを実行し、独自の nginx（下記の `nginx` サービス）を前面に配置します。

## Dockerfile {#the-dockerfile}

```dockerfile
# Dockerfile
# `@omnitron-dev/omnitron` requires Node.js >=22.14.0 (on 22.x) or >=23.6.0.
FROM node:22-alpine AS builder
WORKDIR /app

# Install the pinned workspace pnpm version (or rely on package.json "packageManager")
RUN corepack enable && corepack prepare pnpm@12.31.0 --activate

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

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@12.31.0 --activate

# Copy built artefacts and workspace manifests (required by `pnpm omnitron`)
COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-workspace.yaml ./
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
CMD ["pnpm", "omnitron", "up", "--foreground", "--master", "--no-infra"]
```

設計上のポイント：

- **マルチステージビルド**：ビルド成果物はビルダーのステージに残され、ランタイムイメージは小さく（約 150 MB）保たれます。
- **`tini` PID 1**：フォークされたワーカーのゾンビプロセスを回収し、シグナルをデーモンへ適切に転送します。
- **非 root ユーザー**：標準的なセキュリティ強化（ハードニング）です。
- **実行時の `npm install` 不要**：予測可能で再現性の高いイメージになります。

## `.env` ファイル {#env-file}

シェルでランダムなシークレットを生成し、リテラル値を `.env` に書き込んでください（Docker Compose は `.env` ファイル内の `$(...)` シェル置換を実行**しません** — `.env` に `$(openssl ...)` を記述すると、コマンド文字列そのものがパスワードとして設定されてしまいます）：

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` は作業ディレクトリから `.env` を自動的に読み込みます。
実際の本番デプロイでは、シークレットマネージャーから取得し、コンテナ起動時に環境変数として注入してください。

## ボリューム {#volumes}

3 つの永続ボリュームがあります：

| ボリューム | マウント先 | 用途 |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres データ |
| `redis-data` | `/data` | Redis スナップショット |
| `omnitron-data` | `/var/lib/omnitron` | デーモン状態（`OMNITRON_HOME`）：`data/daemon-state.db` の SQLite 状態、シークレット、ログ |

**`pg-data` は定期的にバックアップしてください** — 失われた場合に致命的となるのはこのボリュームだけです。残りは再構築できます。

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## ビルドとデプロイ {#build--ship}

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

アプリコンテナ用の compose `healthcheck`：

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

アプリログは stdout（pino JSON）に出力され、compose がロギングドライバーへ転送します：

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

本番環境では、docker ロギングドライバー経由で Loki / Datadog / Cloudwatch へ送信してください：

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

`docker compose up` はこれらをソフトリミットとして扱い、`docker swarm deploy` はこれらを強制します。

## スタックの更新 {#updating-the-stack}

単一ホストでのゼロダウンタイムローリングアップデート：

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

コンテナを再起動せずにゼロダウンタイムでワーカーを置き換えるには、`omnitron reload <app>` で特定の bootstrap モードアプリを対象にします：

```bash
docker compose exec app pnpm omnitron reload my-api
```

特定の `<app>` を渡すと `reloadApp` が呼び出され、bootstrap モードのアプリに対してローリングワーカーリロードを実行し（マルチインスタンスプール全体でゼロダウンタイムのドレインを行います）、classic モードでは標準の再起動にフォールバックします。`<app>` を省略する（または `all` を渡す）と `restartAll()` が呼び出され、ローリングリロードではなくすべてのアプリが再起動されます。

## 開発用 Compose {#compose-for-dev}

別途用意する `docker-compose.dev.yml`：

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

起動：

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## この構成でカバーされないこと {#what-this-doesnt-give-you}

- **マルチホスト** — マルチホスト構成には、`docker swarm deploy` を使用するか Kubernetes へ移行してください。
- **CPU/メモリメトリクスに基づくアプリごとのオートスケーリング** — Omnitron のオートスケーラーはコンテナレベルではなく、デーモン内部で動作します。
- **マネージド TLS / DNS** — 前面に nginx-proxy / Caddy / Traefik を配置するか、マネージドロードバランサーを使用してください。
- **マルチリージョン** — リージョンごとにデプロイし、DNS または Omnitron クラスターモードで連携させてください。

これらについては、[Kubernetes](./kubernetes.md) または [クラスターとフリート](./../omnitron/cluster.md) を参照してください。

## 関連項目 {#see-also}

- [デプロイの概要](./index.md)
- [ベストプラクティス](./../omnitron/best-practices.md)
- [設定](./../omnitron/configuration.md) — `omnitron.config.ts` リファレンス
