---
sidebar_position: 2
id: "vi/deployment/docker"
slug: "/vi/docs/deployment/docker"
title: "Triển khai với Docker Compose"
description: "Triển khai một stack do Omnitron giám sát dưới dạng một tệp docker-compose duy nhất."
locale: "vi"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Triển khai với Docker Compose {#docker-compose}

Con đường nhanh nhất từ `pnpm dev` đến "chạy trên máy chủ".
Phù hợp cho môi trường staging, production trên một máy chủ đơn (single-host), môi trường demo và môi trường dev đồng nhất.

## Tệp compose tối thiểu {#the-minimal-compose-file}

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

`omnitron up --foreground` giữ daemon gắn với foreground của container để chính sách khởi động lại (restart policy) của Docker hoạt động.

> **Giao diện Console UI (cổng 9800) được phục vụ bởi một container `omnitron-nginx` riêng biệt do daemon khởi tạo thông qua Docker API**, chứ không phải bởi chính tiến trình daemon. Các cổng riêng của daemon gồm: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC), `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`). Nginx proxy `9800 → 9801/9802` thông qua `host.docker.internal`. Nếu bạn chạy daemon bên trong container này và muốn nó quản lý các container hạ tầng/console cùng cấp (sibling), hãy mount Docker socket (`/var/run/docker.sock`) và kết nối tới daemon trên máy chủ host. Thay vào đó, nhiều bản triển khai trên một container chạy daemon với `--no-infra` và đặt dịch vụ nginx riêng của mình ở phía trước (dịch vụ `nginx` bên dưới).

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

Các lựa chọn chính:

- **Multi-stage**: loại bỏ các artefact build ở giai đoạn builder; giữ cho runtime image nhỏ gọn (~150 MB).
- **`tini` PID 1**: thu dọn các tiến trình zombie từ các worker được fork; chuyển tiếp tín hiệu chính xác tới daemon.
- **Người dùng không phải root (Non-root user)**: tăng cường bảo mật tiêu chuẩn.
- **Không chạy `npm install` lúc runtime**: đảm bảo image có tính nhất quán và dự đoán được.

## Tệp `.env` {#env-file}

Tạo các secret ngẫu nhiên trong shell của bạn và ghi giá trị nguyên văn vào `.env` (Docker Compose **không** thực thi các biểu thức thay thế shell `$(...)` bên trong tệp `.env` — việc đặt `$(openssl ...)` vào `.env` sẽ khiến chuỗi lệnh nguyên văn đó trở thành mật khẩu của bạn):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` tự động nạp tệp `.env` từ thư mục làm việc hiện tại. Đối với các bản triển khai thực tế, hãy lấy secret từ trình quản lý secret và truyền vào dưới dạng biến môi trường khi khởi động container.

## Các Volume {#volumes}

Ba volume lưu trữ bền vững (persistent volumes):

| Volume | Điểm mount (Mount) | Mục đích |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Dữ liệu Postgres |
| `redis-data` | `/data` | Các bản snapshot của Redis |
| `omnitron-data` | `/var/lib/omnitron` | Trạng thái daemon (`OMNITRON_HOME`): trạng thái SQLite tại `data/daemon-state.db`, các secret, nhật ký (logs) |

**Sao lưu `pg-data` thường xuyên** — đó là volume duy nhất mà việc mất dữ liệu sẽ gây hậu quả nghiêm trọng. Các phần còn lại đều có thể tái tạo được.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Build và phát hành {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Kiểm tra sức khỏe (Health checks) {#health-checks}

Cấu hình `healthcheck` trong compose cho container ứng dụng:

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

`omnitron ping` trả về 0 khi có thể kết nối tới daemon.

## Ghi nhật ký (Logging) {#logging}

Nhật ký ứng dụng được ghi ra stdout (định dạng JSON của pino); compose chuyển tiếp tới logging driver của nó:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Đối với môi trường production, hãy gửi nhật ký tới Loki / Datadog / Cloudwatch thông qua docker logging driver:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Giới hạn tài nguyên {#resource-limits}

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

`docker compose up` xem đây là các giới hạn mềm; `docker swarm deploy` sẽ thực thi bắt buộc các giới hạn này.

## Cập nhật stack {#updating-the-stack}

Cập nhật cuốn chiếu không gián đoạn (zero-downtime rolling update) trên một máy chủ đơn:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Để thay thế worker không gián đoạn mà không cần khởi động lại container, hãy nhắm tới một ứng dụng ở chế độ bootstrap cụ thể bằng lệnh `omnitron reload <app>`:

```bash
docker compose exec app pnpm omnitron reload my-api
```

Việc truyền một `<app>` cụ thể sẽ gọi `reloadApp`, thực hiện nạp lại worker cuốn chiếu (rolling worker reload) cho các ứng dụng ở chế độ bootstrap (với cơ chế rút tải không gián đoạn trên các pool đa thực thể) và quay về khởi động lại tiêu chuẩn trong chế độ classic. Bỏ qua `<app>` (hoặc truyền `all`) sẽ gọi `restartAll()`, khởi động lại toàn bộ các ứng dụng thay vì thực hiện nạp lại cuốn chiếu.

## Compose cho môi trường dev {#compose-for-dev}

Một tệp `docker-compose.dev.yml` riêng biệt:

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

Khởi chạy:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Những gì cách này không cung cấp {#what-this-doesnt-give-you}

- **Đa máy chủ (Multi-host)** — để làm điều đó, hãy dùng `docker swarm deploy` hoặc chuyển sang Kubernetes.
- **Tự động mở rộng theo từng ứng dụng (Per-app autoscaling)** dựa trên chỉ số CPU/bộ nhớ — bộ tự động mở rộng của Omnitron hoạt động bên trong daemon, không phải ở cấp độ container.
- **TLS / DNS được quản lý** — hãy đặt nginx-proxy / Caddy / Traefik ở phía trước, hoặc sử dụng bộ cân bằng tải (LB) được quản lý.
- **Đa vùng (Multi-region)** — triển khai theo từng vùng; điều phối thông qua DNS hoặc chế độ cluster của Omnitron.

Với các nhu cầu đó, hãy xem [Kubernetes](./kubernetes.md) hoặc [Cụm máy chủ + Fleet](./../omnitron/cluster.md).

## Xem thêm {#see-also}

- [Tổng quan triển khai](./index.md)
- [Thực hành tốt nhất](./../omnitron/best-practices.md)
- [Cấu hình](./../omnitron/configuration.md) — tài liệu tham chiếu `omnitron.config.ts`
