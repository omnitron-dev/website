---
sidebar_position: 7
id: "ja/tutorial/deploy"
slug: "/ja/docs/tutorial/deploy"
title: "6. デプロイ"
description: "チュートリアルの API とポータルをパッケージ化し、データベースマイグレーションを適用して、両方を単一の HTTPS オリジンで配信します。"
locale: "ja"
canonicalId: "tutorial/deploy"
canonicalSha256: "e593f012636d343d"
---

# ステップ 6 — デプロイ {#step-6-deploy}

1 台のホスト上で API とポータルを実行します。Caddy が TLS を終端し、`/api` 配下のリクエストを Netron にルーティングします。Nginx は静的な React アプリケーションを配信します。PostgreSQL は名前付きボリュームにアプリケーションデータとマイグレーション履歴を保持します。

## API のビルド {#build-the-api}

[ステップ 1](./01-scaffold.md#create-the-monorepo) で使用したパッケージマネージャーを引き続き使用します。`pnpm-workspace.yaml` で `injectWorkspacePackages: true` を設定してください。デプロイディレクトリに含まれるように、マイグレーション CLI を API のランタイム依存関係としてインストールします。

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.43
pnpm install
```

更新されたロックファイルをコミットします。`.dockerignore` では、`.git`、`**/node_modules`、`**/dist`、`.env`、および `**/.env*` を除外します。

`apps/api/Dockerfile` は、本番用の依存関係を含めてアプリケーションをパッケージ化します。

```dockerfile
FROM node:22-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps apps
COPY packages packages
RUN pnpm install --frozen-lockfile
RUN pnpm --filter api build && pnpm --filter api deploy --prod /out

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache tini
COPY --from=build --chown=node:node /out/ ./
USER node
ENV NODE_ENV=production
EXPOSE 3001
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
```

`migrations/` と同じ階層に `apps/api/omnitron.migrations.js` を作成します。`pnpm deploy` にコンパイル済みサーバー、SQL、およびランナー設定が含まれるように、`apps/api/package.json` で `"files": ["dist", "migrations", "omnitron.migrations.js"]` を設定してください。各 SQL ファイルは固定の名前とチェックサムを持ちます。ランナーは適用完了をアプリケーションデータベースに記録します。

```javascript
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createPostgresMigrationDatabase, defineMigrationConfig, defineSqlMigration } from '@omnitron-dev/omnitron/migration';

const migrations = await Promise.all(['001_users', '002_auth'].map(async name =>
  defineSqlMigration(name, await readFile(new URL(`./migrations/${name}.sql`, import.meta.url), 'utf8'))));

export default defineMigrationConfig({
  name: 'platform',
  migrations,
  async connect() {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

このデプロイでは新しいアプリケーションボリュームを使用してください。既存のデータベースに対してランナーを導入する場合は、事前に記録されたマイグレーション履歴を整合させる必要があります。[既存のデータベースを取り込む](../omnitron/migrations.md#adopt-an-existing-application)

## Web アプリのビルド {#build-the-webapp}

`apps/web/Dockerfile`:

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.json ./
COPY apps     apps
COPY packages packages
RUN pnpm install --frozen-lockfile

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm -F web build

FROM nginx:alpine
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

`apps/web/nginx.conf`:

```nginx
server {
  listen 80 default_server;
  root /usr/share/nginx/html;
  index index.html;

  # SPA fallback
  location / {
    try_files $uri $uri/ /index.html;
  }

  # Static-asset caching
  location /assets/ {
    try_files $uri =404;
    expires 1y;
    add_header Cache-Control "public, immutable";
  }
}
```

## docker-compose.yml {#docker-composeyml}

```yaml
services:
  api:
    build:
      context:    .
      dockerfile: apps/api/Dockerfile
    restart: unless-stopped
    environment:
      NODE_ENV:     production
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      API_HOST:     0.0.0.0
      JWT_SECRET:   ${JWT_SECRET}
      API_LOG_LEVEL: info
    depends_on:
      postgres: { condition: service_healthy }
      migrate:  { condition: service_completed_successfully }
    healthcheck:
      test:     ['CMD', 'wget', '-qO-', 'http://localhost:3001/health']
      interval: 30s
      timeout:  10s
      retries:  3

  migrate:
    build:
      context:    .
      dockerfile: apps/api/Dockerfile
    command: ['node_modules/.bin/omnitron', 'migrate', 'up', '--config', 'omnitron.migrations.js']
    environment:
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
    depends_on:
      postgres: { condition: service_healthy }
    restart: 'no'

  web:
    build:
      context:    .
      dockerfile: apps/web/Dockerfile
      args:
        VITE_API_URL: https://${APP_DOMAIN}/api
    restart: unless-stopped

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

  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    environment:
      APP_DOMAIN: ${APP_DOMAIN:?set APP_DOMAIN}
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    depends_on:
      - api
      - web

volumes:
  pg-data:
  caddy-data:
  caddy-config:
```

## Caddyfile（TLS 自動プロビジョニング） {#caddyfile-tls-auto-provisioned}

```caddyfile
{$APP_DOMAIN} {
  encode gzip
  handle_path /api/* {
    reverse_proxy api:3001
  }
  handle {
    reverse_proxy web:80
  }
}
```

## .env（gitignore 対象） {#env-gitignored}

デプロイ先ホストで `APP_DOMAIN`、`DB_PASS`、および `JWT_SECRET` を設定します。各シークレットは `openssl rand -hex 32` で個別に生成してください。Compose の `.env` ファイルにはリテラル値を記述します。パーミッションを `0600` に設定して保護し、スタックを再起動する際も同じ値を保持してください。

## デプロイ {#deploy-script}

ターゲットホスト上でチェックアウトしたアプリケーションのリビジョンから Compose ファイルを検証し、サービスをビルドして起動します。API が起動する前にマイグレーションジョブが成功する必要があります。

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

登録済みノードで一元管理されたリリースを行う場合、Omnitron はピン留めされたアプリケーションをビルドし、検証済みアーティファクトを転送して、起動レシートを記録できます。[検証済みリリースをデプロイする](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

`APP_DOMAIN` に指定したドメインをこのホストに向け、ポート 80 および 443 へのインバウンド接続を許可します。Caddy は保持しているデータボリュームを使用して証明書を取得・更新します。

## 動作確認 {#verify}

例のホスト名を設定したドメインに置き換えてください。HTTP のレディネスを確認し、ポータル経由でサインインして、ユーザー一覧を取得し、サインアウトします。この手順では専用のテストアカウントを使用してください。

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

[ステップ 3](./03-auth.md#verify) のセッション確認でも、公開 `/api` パス配下の同じ Netron エンドポイントを実行しています。

## アップデート {#updates}

新しいマイグレーションのチェックサムを確認し、使い捨てのコピー環境で候補をテストします。現在デプロイされているアプリケーションのリビジョンは保持しておいてください。同じ Compose プロジェクト名、シークレット、および名前付きボリュームを使用して候補を適用し、ヘルスチェックとセッション確認を再度実行します。単一の API コンテナ構成では、Compose がコンテナを置き換える間にリクエストが一時的に中断されます。新しい書き込みが前のアプリケーションと互換性がない場合は、前方修正または互換性のあるリカバリビルドを使用してください。

## バックアップ {#backups}

スキーマ変更の前に、PostgreSQL のカスタムフォーマットダンプを取得します。保存先には、アプリケーションボリュームから独立したプライベートなストレージを使用してください。別のデータベースにリストアし、そこでアプリケーションのチェックを実行して確認します。

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## モニタリング {#monitoring}

- **レディネス:** 公開エンドポイント `/api/health` と API コンテナのヘルスチェックを監視します。
- **ログ:** `docker compose logs --tail 100 api migrate` を使用して、最近の起動イベントやアプリケーションイベントを確認します。
- **メトリクス:** Titan Metrics はアプリケーションの計測値を記録します。スクレイパー向けにテキスト形式で公開するには、`getPrometheusText()` を呼び出す HTTP ルートを登録して認可します。[Titan Metrics](../titan/modules/metrics.mdx)

## デプロイした内容 {#what-youve-shipped}

ポータルは単一の HTTPS オリジン経由で Netron を呼び出します。API は PostgreSQL を読み取り、セッションを検証し、ロール要件を適用します。データベースマイグレーションとその履歴は、アプリケーションコンテナを置き換えても保持されます。

## 次のステップ {#where-to-go-from-here}

- [監視下でアプリケーションプロセスを実行する](../omnitron/overview.md)
- [Console でプロジェクトを検査する](../omnitron/console.md)
- [ノードフリートを運用する](../omnitron/cluster.md)
- [本番環境へのレディネスを確認する](../deployment/production-readiness.md)

## コミット {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## おめでとうございます {#congratulations}

同じ API をサービス、ブラウザー、およびデプロイされたポータルから実際に動かしました。各ステップの背景にあるコントラクトについては、[リファレンス](../intro.md) を参照してください。
