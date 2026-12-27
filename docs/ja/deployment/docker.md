---
sidebar_position: 2
id: "ja/deployment/docker"
slug: "/ja/docs/deployment/docker"
title: "Docker Compose 構成"
description: "単一の docker-compose ファイルとして、Omnitron が監視・管理するスタックをデプロイします。"
locale: "ja"
canonicalId: "deployment/docker"
canonicalSha256: "ee450e1374445fe0"
---

# Docker Compose 構成 {#docker-compose}

`pnpm dev` から「サーバー上での稼働」までを最短で実現する構成です。ステージング環境、シングルホストの本番環境、デモ環境、および開発環境とのパリティ確保に適しています。

## 最小限の Compose ファイル {#the-minimal-compose-file}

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
      JWT_SECRET:   ${JWT_SECRET}
      HOME:         /var/lib/omnitron   # daemon state → $HOME/.omnitron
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

`omnitron up --foreground` を実行すると、デーモンがコンテナのフォアグラウンドにアタッチされた状態を維持するため、Docker の再起動ポリシーが正しく機能します。

> **Console UI（ポート 9800）は、デーモンプロセス自体ではなく、デーモンが Docker API 経由でプロビジョニングする別の `omnitron-nginx` コンテナによって提供されます。** デーモン自身のポートは、`9700`（TCP フリート RPC）、`9801`（Netron HTTP RPC）、`9802`（Netron WebSocket）、`9803`（`/metrics` + `/healthz`）です。Nginx は `host.docker.internal` 経由で `9800 → 9801/9802` をプロキシします。このコンテナ内でデーモンを実行し、兄弟のインフラや Console コンテナを管理させたい場合は、Docker ソケット（`/var/run/docker.sock`）をマウントし、ホスト上でデーモンにアクセスできるようにしてください。多くのシングルコンテナデプロイでは、代わりに `--no-infra` を付けてデーモンを実行し、独自の nginx（下記の `nginx` サービス）を前面に配置します。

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

# Daemon state lives under $HOME/.omnitron — point HOME at the volume.
ENV NODE_ENV=production HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ['/sbin/tini', '--']
CMD ['pnpm', 'omnitron', 'up', '--foreground']
```

主な設計上の選択は以下のとおりです。

- **マルチステージビルド**: ビルド成果物をビルダー（builder）ステージに残すことで、ランタイムイメージを小さく（約 150 MB）保ちます。
- **`tini` による PID 1**: フォークされたワーカーのゾンビプロセスを回収し、シグナルをデーモンへ適切に転送します。
- **非 root ユーザー**: 標準的なセキュリティ強化（ハードニング）です。
- **実行時の `npm install` なし**: 予測可能で再現性の高いイメージになります。

## `.env` ファイル {#env-file}

```bash
# .env (gitignored)
DB_PASS=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
```

`docker compose` は作業ディレクトリから `.env` を自動的に読み込みます。実際のデプロイでは、シークレットマネージャーから取得し、コンテナ起動時に環境変数として注入してください。

## ボリューム {#volumes}

永続ボリュームは次の 3 つです。

| ボリューム | マウント先 | 用途 |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres データ |
| `redis-data` | `/data` | Redis スナップショット |
| `omnitron-data` | `/var/lib/omnitron` | デーモン状態（`$HOME/.omnitron`）：`data/daemon-state.db` の SQLite 状態、シークレット、ログ |

**`pg-data` は定期的にバックアップしてください** — 損失が致命的となるのはこのボリュームのみです。それ以外は再構築可能です。

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## ビルドと配布 {#build--ship}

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

アプリコンテナ用の Compose `healthcheck` 設定は以下のとおりです。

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

`omnitron ping` は、デーモンに到達可能な場合に 0 を返します。

## ロギング {#logging}

アプリケーションのログは標準出力（pino JSON 形式）に出力され、Compose が設定されたロギングドライバーへ転送します。

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

本番環境では、Docker のロギングドライバー経由で Loki / Datadog / CloudWatch へ転送します。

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

`docker compose up` はこれらをソフトリミットとして扱います。`docker swarm deploy` ではこれらが強制適用されます。

## スタックの更新 {#updating-the-stack}

シングルホストでのゼロダウンタイム・ローリングアップデートは以下のとおりです。

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

真のゼロダウンタイムを実現するには、コンテナ内で再起動ではなく `omnitron reload` を使用してデーモンを更新します。

```bash
docker compose exec app omnitron reload
```

`reload` は稼働中のデーモン内でワーカーを順次入れ替えるため、コンテナの再起動なしでこの更新が可能になります。

## 開発用 Compose {#compose-for-dev}

別の `docker-compose.dev.yml` ファイルを用意します。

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

起動コマンドは次のとおりです。

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## この構成で提供されないもの {#what-this-doesnt-give-you}

- **マルチホスト**: マルチホスト構成には、`docker swarm deploy` を使用するか、Kubernetes へ移行してください。
- **CPU / メモリメトリクスに基づくアプリ単位のオートスケーリング**: Omnitron のオートスケーラーはコンテナレベルではなくデーモン内部で動作します。
- **マネージド TLS / DNS**: 前面に nginx-proxy / Caddy / Traefik を配置するか、マネージドロードバランサーを利用してください。
- **マルチリージョン**: リージョンごとにデプロイし、DNS または Omnitron のクラスターモード経由で連携させてください。

これらについては、[Kubernetes](./kubernetes.md) または [クラスターとフリート](./../omnitron/cluster.md) を参照してください。

## 関連項目 {#see-also}

- [デプロイの概要](./index.md)
- [ベストプラクティス](./../omnitron/best-practices.md)
- [設定](./../omnitron/configuration.md) — `omnitron.config.ts` リファレンス
