---
sidebar_position: 7
id: "zh-tw/tutorial/deploy"
slug: "/zh-tw/docs/tutorial/deploy"
title: "6. 部署"
description: "封裝教學用的 API 與入口網站、套用資料庫遷移，並透過單一 HTTPS 來源同時提供服務。"
locale: "zh-tw"
canonicalId: "tutorial/deploy"
canonicalSha256: "401698645b2b3ef3"
---

# 步驟 6 — 部署 {#step-6-deploy}

在同一台主機上執行 API 與入口網站。Caddy 負責終止 TLS 並將 `/api` 底下的請求路由至 Netron。Nginx 負責提供靜態 React 應用程式的服務。PostgreSQL 則將應用程式資料與遷移歷史紀錄保存在具名磁碟區（named volume）中。

## 建置 API {#build-the-api}

沿用[步驟 1](./01-scaffold.md#create-the-monorepo) 所設定的套件管理器。在 `pnpm-workspace.yaml` 中設定 `injectWorkspacePackages: true`。將遷移 CLI 安裝為 API 的執行時期相依套件，使其能夠被納入部署目錄中。

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.47
pnpm install
```

提交更新後的 lockfile。在 `.dockerignore` 中排除 `.git`、`**/node_modules`、`**/dist`、`.env` 與 `**/.env*`。

`apps/api/Dockerfile` 會將應用程式連同其正式環境相依套件一併封裝。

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

在 `migrations/` 旁建立 `apps/api/omnitron.migrations.js`。在 `apps/api/package.json` 中設定 `"files": ["dist", "migrations", "omnitron.migrations.js"]`，讓 `pnpm deploy` 包含已編譯的伺服器程式、SQL 檔案與執行器組態。每個 SQL 檔案都具有穩定的名稱與總和檢查碼（checksum）。執行器會將執行完成狀態記錄於應用程式資料庫中。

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

本次部署請使用全新的應用程式磁碟區。若為既有的資料庫，請先調和其已記錄的遷移歷史紀錄，再採用此執行器。[納管現有資料庫](../omnitron/migrations.md#adopt-an-existing-application)

## 建置網頁應用程式 {#build-the-webapp}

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

## Caddyfile（自動佈建 TLS） {#caddyfile-tls-auto-provisioned}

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

## .env（已加入 gitignore） {#env-gitignored}

在部署主機上設定 `APP_DOMAIN`、`DB_PASS` 與 `JWT_SECRET`。請使用 `openssl rand -hex 32` 分別產生每一組密鑰。Compose 的 `.env` 檔案儲存的是字面值，請以 `0600` 權限保護該檔案，並在重新啟動堆疊時保留相同的值。

## 部署 {#deploy-script}

在目標主機上已簽出的應用程式修訂版本目錄中，驗證 Compose 檔案、建置並啟動服務。其中的遷移工作必須先成功執行，API 才會啟動。

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

針對已納管節點上的集中管理發佈作業，Omnitron 可以建置鎖定版本的應用程式、傳輸經過驗證的產物，並記錄啟動回條。[部署合格發佈版本](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

將 `APP_DOMAIN` 中的網域指向此主機，並允許連接埠 80 與 443 的連入連線。Caddy 會使用其保留的資料磁碟區取得並續約憑證。

## 驗證 {#verify}

將範例主機名稱替換為您設定的網域。檢查 HTTP 就緒狀態、透過入口網站登入、擷取使用者清單並登出。此演練請使用專用的測試帳號。

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

[步驟 3](./03-auth.md#verify) 中的工作階段檢查會測試位於公開 `/api` 路徑下的相同 Netron 端點。

## 更新 {#updates}

檢閱新的遷移總和檢查碼，並使用可拋棄式的複本測試候選版本。保留目前部署的應用程式修訂版本。以相同的 Compose 專案名稱、密鑰與具名磁碟區套用候選版本，然後重複執行健康狀態與工作階段檢查。在 Compose 替換單一 API 容器期間，請求會短暫中斷。當新的寫入資料與先前的應用程式不相容時，請採用向前修正（forward correction）或相容的復原建置版本。

## 備份 {#backups}

在進行結構描述（schema）變更前，先執行 PostgreSQL 自訂格式（custom-format）的傾印備份。請將備份存放於獨立於應用程式磁碟區之外的私有儲存空間。將其還原至另一個獨立的資料庫，並在該處執行應用程式檢查。

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## 監控 {#monitoring}

- **就緒狀態。** 監控公開的 `/api/health` 端點與 API 容器的健康檢查。
- **日誌。** 使用 `docker compose logs --tail 100 api migrate` 檢視近期的啟動與應用程式事件。
- **指標。** Titan Metrics 會記錄應用程式的量測數據。若要將其文字格式暴露給資料擷取器（scraper），請註冊並授權一個會呼叫 `getPrometheusText()` 的 HTTP 路由。[Titan Metrics](../titan/modules/metrics.mdx)

## 已部署的內容 {#what-youve-shipped}

入口網站透過單一 HTTPS 來源呼叫 Netron。API 會讀取 PostgreSQL、驗證工作階段並套用角色權限要求。即使替換應用程式容器，資料庫遷移及其歷史紀錄仍會完整保留。

## 後續步驟 {#where-to-go-from-here}

- [在監管機制下執行應用程式程序](../omnitron/overview.md)
- [在 Console 中檢視專案](../omnitron/console.md)
- [維運節點叢集](../omnitron/cluster.md)
- [檢查正式環境就緒狀態](../deployment/production-readiness.md)

## 提交變更 {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## 恭喜完成 {#congratulations}

您已從服務、瀏覽器以及已部署的入口網站完整操作過同一套 API。[參考文件](../intro.md)連結了每個步驟背後的各項合約規格。
