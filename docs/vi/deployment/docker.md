---
sidebar_position: 2
id: "vi/deployment/docker"
slug: "/vi/docs/deployment/docker"
title: "Triển khai với Docker Compose"
description: "Triển khai một stack do Omnitron giám sát chỉ với một tệp docker-compose duy nhất."
locale: "vi"
canonicalId: "deployment/docker"
canonicalSha256: "ee450e1374445fe0"
---

# Triển khai với Docker Compose {#docker-compose}

Con đường nhanh nhất từ `pnpm dev` đến "chạy trên máy chủ".
Phù hợp cho môi trường staging, production một máy chủ (single-host),
môi trường demo và đồng bộ với môi trường phát triển.

## Tệp compose tối giản {#the-minimal-compose-file}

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

`omnitron up --foreground` giữ cho daemon gắn với foreground
của container để chính sách khởi động lại (restart policy) của Docker hoạt động.

> **Giao diện Console UI (cổng 9800) được phục vụ bởi một container
> `omnitron-nginx` riêng biệt do daemon cấp phát thông qua
> Docker API**, chứ không phải bởi chính tiến trình daemon. Các cổng
> riêng của daemon gồm: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx proxy `9800 → 9801/9802` qua `host.docker.internal`. Nếu
> bạn chạy daemon bên trong container này và muốn nó quản lý các
> container hạ tầng/console ngang hàng (sibling containers), hãy mount Docker socket
> (`/var/run/docker.sock`) và kết nối tới daemon trên host. Thay vào đó, nhiều
> bản triển khai một container chạy daemon với
> `--no-infra` và đặt nginx riêng của họ ở phía trước (service `nginx`
> bên dưới).

## Tệp Dockerfile {#the-dockerfile}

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

Các lựa chọn chính:

- **Multi-stage**: các build artefact được giữ lại trong stage
  builder; runtime image giữ được kích thước nhỏ gọn (~150 MB).
- **`tini` PID 1**: thu dọn các tiến trình zombie từ những worker được fork;
  chuyển tiếp tín hiệu (signal) chính xác tới daemon.
- **Non-root user**: tăng cường bảo mật tiêu chuẩn.
- **Không chạy `npm install` lúc runtime**: đảm bảo image nhất quán và dễ dự đoán.

## Tệp `.env` {#env-file}

```bash
# .env (gitignored)
DB_PASS=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
```

`docker compose` tự động nạp `.env` từ thư mục làm việc.
Đối với các bản triển khai thực tế, hãy lấy giá trị từ một trình quản lý bí mật (secret manager) và truyền vào
dưới dạng biến môi trường khi khởi động container.

## Volumes {#volumes}

Ba volume bền vững (persistent volumes):

| Volume | Mount | Mục đích |
| ------ | ----- | -------- |
| `pg-data` | `/var/lib/postgresql/data` | Dữ liệu Postgres |
| `redis-data` | `/data` | Snapshot của Redis |
| `omnitron-data` | `/var/lib/omnitron` | Trạng thái daemon (`$HOME/.omnitron`): trạng thái SQLite tại `data/daemon-state.db`, secrets, logs |

**Sao lưu `pg-data` thường xuyên** — đó là volume duy nhất mà
việc mất dữ liệu sẽ gây ra thảm họa. Các thành phần còn lại đều có thể khôi phục lại được.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Build + đóng gói triển khai {#build--ship}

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

## Ghi log {#logging}

Log của ứng dụng đi ra stdout (pino JSON); compose chuyển tiếp tới
logging driver của nó:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Đối với môi trường production, hãy đẩy log tới Loki / Datadog / Cloudwatch thông qua
docker logging driver:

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

`docker compose up` tôn trọng các giá trị này như giới hạn mềm (soft limits); `docker swarm
deploy` thực thi bắt buộc chúng.

## Cập nhật stack {#updating-the-stack}

Cập nhật cuốn chiếu không gián đoạn (zero-downtime rolling update) trên một máy chủ:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Để đạt zero-downtime thực sự, hãy chạy daemon trong container với
`omnitron reload` thay vì khởi động lại:

```bash
docker compose exec app omnitron reload
```

Cách này hoạt động vì thao tác reload sẽ luân chuyển các worker ngay bên trong daemon đang
chạy — không cần khởi động lại container.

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

## Những gì phương pháp này chưa cung cấp {#what-this-doesnt-give-you}

- **Đa máy chủ (Multi-host)** — cho nhu cầu đó, hãy dùng `docker swarm deploy` hoặc chuyển sang
  Kubernetes.
- **Tự động mở rộng theo từng ứng dụng (Per-app autoscaling)** dựa trên chỉ số CPU/bộ nhớ —
  bộ autoscaler của Omnitron hoạt động bên trong daemon, không phải ở
  cấp độ container.
- **TLS / DNS được quản lý** — hãy đặt nginx-proxy / Caddy / Traefik
  ở phía trước, hoặc dùng một bộ cân bằng tải (LB) được quản lý.
- **Đa vùng (Multi-region)** — triển khai theo từng vùng; điều phối thông qua DNS hoặc
  chế độ cluster của Omnitron.

Đối với các nhu cầu đó, xem [Kubernetes](./kubernetes.md) hoặc
[Cluster + Fleet](./../omnitron/cluster.md).

## Xem thêm {#see-also}

- [Tổng quan về triển khai](./index.md)
- [Thực hành tốt nhất](./../omnitron/best-practices.md)
- [Cấu hình](./../omnitron/configuration.md) — tài liệu tham chiếu `omnitron.config.ts`
