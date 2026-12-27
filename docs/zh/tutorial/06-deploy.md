---
sidebar_position: 7
id: "zh/tutorial/deploy"
slug: "/zh/docs/tutorial/deploy"
title: "6. 部署"
description: "打包教程 API 与门户应用，执行数据库迁移，并通过单一 HTTPS 源站对外提供服务。"
locale: "zh"
canonicalId: "tutorial/deploy"
canonicalSha256: "bc8f66debbbfd85c"
---

# 第 6 步 — 部署 {#step-6-deploy}

在一台主机上运行 API 和门户应用。Caddy 负责终止 TLS 连接，并将 `/api` 路径下的请求路由至 Netron。Nginx 用于托管静态 React 应用。PostgreSQL 将应用数据和迁移历史保存在具名卷中。

## 构建 API {#build-the-api}

沿用[第 1 步](./01-scaffold.md#create-the-monorepo)中的包管理器。在 `pnpm-workspace.yaml` 中设置 `injectWorkspacePackages: true`。将迁移 CLI 安装为 API 的运行时依赖，使其能够进入部署目录。

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.41
pnpm install
```

提交更新后的锁文件。在 `.dockerignore` 中排除 `.git`、`**/node_modules`、`**/dist`、`.env` 和 `**/.env*`。

`apps/api/Dockerfile` 将应用及其生产环境依赖打包在一起。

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

在 `migrations/` 同级目录创建 `apps/api/omnitron.migrations.js`。在 `apps/api/package.json` 中设置 `"files": ["dist", "migrations", "omnitron.migrations.js"]`，以便 `pnpm deploy` 包含编译后的服务端代码、SQL 文件及运行器配置。每个 SQL 文件都有稳定的名称和校验和。运行器会将其完成状态记录在应用数据库中。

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

此次部署请使用全新的应用卷。对于已有数据库，在采用该运行器之前，请先核对并协调其记录的迁移历史。[接入已有数据库](../omnitron/migrations.md#adopt-an-existing-application)

## 构建 Web 应用 {#build-the-webapp}

`apps/web/Dockerfile`：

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

`apps/web/nginx.conf`：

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

## Caddyfile（自动配置 TLS） {#caddyfile-tls-auto-provisioned}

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

## .env（已列入 gitignore） {#env-gitignored}

在部署主机上设置 `APP_DOMAIN`、`DB_PASS` 和 `JWT_SECRET`。使用 `openssl rand -hex 32` 分别生成每个密钥。Compose 的 `.env` 文件保存字面量值。请将其权限设置为 `0600` 进行保护，并在重启服务栈时保留相同的值。

## 部署 {#deploy-script}

在目标主机上检出应用版本后，校验 Compose 文件，然后构建并启动服务。迁移任务必须在 API 启动前成功完成。

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

对于已纳管节点上的集中式发布管理，Omnitron 可以构建锁定版本的应用、传输经过校验的构建产物，并记录启动回执。[部署合格的发布版本](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

将 `APP_DOMAIN` 中的域名指向此主机，并放行 80 和 443 端口的入站连接。Caddy 会利用其持久化的数据卷来获取和续期证书。

## 验证 {#verify}

将示例主机名替换为您配置的域名。检查 HTTP 就绪状态，通过门户登录，获取用户列表并退出登录。请为本演练使用专用的测试账号。

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

[第 3 步](./03-auth.md#verify)中的会话检查会测试位于公共 `/api` 路径下的相同 Netron 端点。

## 更新 {#updates}

审查新增迁移的校验和，并在一次性副本上测试候选版本。保留当前已部署的应用版本。使用相同的 Compose 项目名称、密钥和具名卷应用候选版本，然后重复执行健康检查和会话检查。Compose 替换单个 API 容器时，请求会出现短暂中断。当新写入的数据与前序应用不兼容时，请使用前向修正或兼容的恢复构建版本。

## 备份 {#backups}

在更改数据库模式之前，执行一次 PostgreSQL 自定义格式（custom-format）的转储。使用独立于应用卷之外的私有存储目标。将其恢复到单独的数据库中，并在其中运行应用检查。

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## 监控 {#monitoring}

- **就绪状态：** 监控公共 `/api/health` 端点以及 API 容器的健康检查。
- **日志：** 使用 `docker compose logs --tail 100 api migrate` 查看近期的启动及应用事件。
- **指标：** Titan Metrics 会记录应用指标数据。若要将其文本格式暴露给采集器，请注册并授权一个调用 `getPrometheusText()` 的 HTTP 路由。[Titan Metrics](../titan/modules/metrics.mdx)

## 您已部署的成果 {#what-youve-shipped}

门户应用通过单一 HTTPS 源站调用 Netron。API 读取 PostgreSQL、验证会话并应用角色权限要求。替换应用容器后，数据库迁移及其历史记录仍会保留。

## 后续指引 {#where-to-go-from-here}

- [在进程监控下运行应用进程](../omnitron/overview.md)
- [在 Console 中检查项目](../omnitron/console.md)
- [运维节点集群](../omnitron/cluster.md)
- [检查生产环境就绪情况](../deployment/production-readiness.md)

## 提交 {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## 恭喜完成 {#congratulations}

您已经通过服务、浏览器和已部署的门户验证了同一个 API。[参考文档](../intro.md)提供了每一步背后的契约链接。
