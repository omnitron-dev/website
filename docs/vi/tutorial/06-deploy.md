---
sidebar_position: 7
id: "vi/tutorial/deploy"
slug: "/vi/docs/tutorial/deploy"
title: "6. Triển khai"
description: "Đóng gói API và portal hướng dẫn, áp dụng các migration cơ sở dữ liệu và phục vụ cả hai qua một HTTPS origin duy nhất."
locale: "vi"
canonicalId: "tutorial/deploy"
canonicalSha256: "7aeae3294305b529"
---

# Bước 6 — Triển khai {#step-6-deploy}

Chạy API và portal trên cùng một host. Caddy kết thúc TLS (TLS termination) và định tuyến các yêu cầu dưới `/api` tới Netron. Nginx phục vụ ứng dụng React tĩnh. PostgreSQL lưu trữ dữ liệu ứng dụng và lịch sử migration trong một named volume.

## Build API {#build-the-api}

Giữ nguyên trình quản lý gói từ [bước 1](./01-scaffold.md#create-the-monorepo).
Thiết lập `injectWorkspacePackages: true` trong `pnpm-workspace.yaml`. Cài đặt
migration CLI làm runtime dependency của API để nó được đưa vào
thư mục triển khai.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.42
pnpm install
```

Commit lockfile đã cập nhật. Trong `.dockerignore`, loại trừ `.git`,
`**/node_modules`, `**/dist`, `.env` và `**/.env*`.

`apps/api/Dockerfile` đóng gói ứng dụng cùng với các production dependency của nó.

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

Tạo `apps/api/omnitron.migrations.js` cạnh `migrations/`. Thiết lập `"files": ["dist", "migrations", "omnitron.migrations.js"]` trong `apps/api/package.json` để `pnpm deploy` bao gồm server đã biên dịch, các tệp SQL và cấu hình runner. Mỗi tệp SQL có một tên và checksum cố định. Runner sẽ ghi lại trạng thái hoàn thành của nó vào cơ sở dữ liệu ứng dụng.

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

Sử dụng một application volume mới cho lần triển khai này. Đối với cơ sở dữ liệu hiện có, hãy đối chiếu (reconcile) lịch sử migration đã ghi nhận của nó trước khi áp dụng runner. [Tiếp nhận cơ sở dữ liệu hiện có](../omnitron/migrations.md#adopt-an-existing-application)

## Build ứng dụng web {#build-the-webapp}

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

## Caddyfile (tự động cấp phát TLS) {#caddyfile-tls-auto-provisioned}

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

## .env (được gitignore) {#env-gitignored}

Thiết lập `APP_DOMAIN`, `DB_PASS` và `JWT_SECRET` trên host triển khai. Tạo riêng từng secret bằng `openssl rand -hex 32`. Tệp `.env` của Compose chứa các giá trị nguyên văn. Bảo vệ tệp với quyền `0600` và giữ nguyên các giá trị này khi khởi động lại stack.

## Triển khai {#deploy-script}

Từ bản sửa đổi (revision) ứng dụng đã được check out trên host đích, hãy kiểm tra tính hợp lệ của tệp Compose, build và khởi động các service. Job migration của nó phải thành công trước khi API khởi động.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Đối với các bản phát hành được quản lý tập trung trên các node đã đăng ký, Omnitron có thể build một ứng dụng đã ghim phiên bản, truyền các artifact đã xác minh và ghi lại biên nhận khởi động. [Triển khai bản phát hành đạt chuẩn](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Trỏ tên miền trong `APP_DOMAIN` về host này và cho phép các kết nối đến trên cổng 80 và 443. Caddy sẽ tự động lấy và gia hạn chứng chỉ bằng data volume được giữ lại của nó.

## Xác minh {#verify}

Thay thế tên host ví dụ bằng tên miền đã cấu hình của bạn. Kiểm tra trạng thái sẵn sàng HTTP, đăng nhập qua portal, lấy danh sách người dùng và đăng xuất. Hãy sử dụng một tài khoản thử nghiệm riêng cho bài hướng dẫn này.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

Các bước kiểm tra phiên từ [bước 3](./03-auth.md#verify) thực thi cùng các endpoint Netron đó dưới đường dẫn công khai `/api`.

## Cập nhật {#updates}

Kiểm tra các checksum migration mới và thử nghiệm bản ứng viên trên một bản sao dùng một lần. Giữ lại bản sửa đổi ứng dụng đang được triển khai hiện tại. Áp dụng bản ứng viên với cùng tên project Compose, các secret và named volume, sau đó lặp lại các bước kiểm tra health và phiên. Một container API đơn lẻ sẽ làm gián đoạn ngắn các yêu cầu trong khi Compose thay thế nó. Khi các thao tác ghi mới không tương thích với ứng dụng trước đó, hãy sử dụng bản sửa lỗi tiến tới (forward correction) hoặc một bản build khôi phục tương thích.

## Sao lưu {#backups}

Tạo một bản dump định dạng tùy chỉnh (custom-format) của PostgreSQL trước khi thay đổi schema. Sử dụng một đích lưu trữ riêng biệt trên bộ lưu trữ độc lập với application volume. Khôi phục nó vào một cơ sở dữ liệu riêng biệt và chạy các kiểm tra ứng dụng tại đó.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Giám sát {#monitoring}

- **Mức độ sẵn sàng.** Giám sát endpoint công khai `/api/health` và health check của container API.
- **Nhật ký (Logs).** Kiểm tra các sự kiện khởi động và ứng dụng gần đây bằng `docker compose logs --tail 100 api migrate`.
- **Số liệu (Metrics).** Titan Metrics ghi lại các phép đo của ứng dụng. Để xuất định dạng văn bản của nó cho scraper, hãy đăng ký và cấp quyền cho một HTTP route gọi `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## Những gì bạn đã triển khai {#what-youve-shipped}

Portal gọi Netron thông qua một HTTPS origin duy nhất. API đọc PostgreSQL, xác thực phiên và áp dụng các yêu cầu về vai trò. Các migration cơ sở dữ liệu và lịch sử của chúng vẫn được bảo toàn khi thay thế các container ứng dụng.

## Các bước tiếp theo {#where-to-go-from-here}

- [Chạy các tiến trình ứng dụng dưới sự giám sát](../omnitron/overview.md)
- [Kiểm tra dự án trong Console](../omnitron/console.md)
- [Vận hành một cụm node](../omnitron/cluster.md)
- [Kiểm tra mức độ sẵn sàng cho production](../deployment/production-readiness.md)

## Commit {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Chúc mừng {#congratulations}

Bạn đã thực thi cùng một API từ một service, một trình duyệt và một portal đã triển khai. Phần [tài liệu tham chiếu](../intro.md) liên kết đến các hợp đồng (contract) đằng sau mỗi bước.
