---
sidebar_position: 2
id: "ko/deployment/docker"
slug: "/ko/docs/deployment/docker"
title: "Docker Compose 배포"
description: "단일 docker-compose 파일로 Omnitron이 관리하는 스택을 배포합니다."
locale: "ko"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Docker Compose 배포 {#docker-compose}

`pnpm dev`에서 "서버에서 실행" 단계까지 도달하는 가장 빠른 방법입니다. 스테이징, 단일 호스트 프로덕션, 데모 환경 및 개발 환경과의 일관성 유지에 적합합니다.

## 최소 Compose 파일 {#the-minimal-compose-file}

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

`omnitron up --foreground`는 데몬이 컨테이너의 포그라운드에 연결된 상태를 유지하도록 하여 Docker의 재시작 정책이 정상적으로 작동하게 합니다.

> **Console UI(포트 9800)는 데몬 프로세스 자체가 아니라 데몬이 Docker API를 통해 프로비저닝하는 별도의 `omnitron-nginx` 컨테이너에서 제공됩니다**. 데몬 자체의 포트는 `9700`(TCP 플릿 RPC), `9801`(Netron HTTP RPC), `9802`(Netron WebSocket), `9803`(`/` 기반 `/metrics` + `/healthz` 엔드포인트: `/metrics` + `/healthz`)입니다. Nginx는 `host.docker.internal`을 통해 `9800 → 9801/9802`로 프록시합니다. 이 컨테이너 내부에서 데몬을 실행하면서 형제 인프라/콘솔 컨테이너를 관리하도록 하려면 Docker 소켓(`/var/run/docker.sock`)을 마운트하고 호스트에서 데몬에 접근해야 합니다. 반면 많은 단일 컨테이너 배포에서는 `--no-infra` 옵션으로 데몬을 실행하고 앞단에 자체 nginx(아래의 `nginx` 서비스)를 배치합니다.

## Dockerfile 구성 {#the-dockerfile}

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

주요 설계 선택:

- **멀티 스테이지 빌드**: 빌드 아티팩트는 builder 스테이지에 남기고 런타임 이미지는 작게 유지합니다(~150 MB).
- **`tini` PID 1**: 포크된 워커의 좀비 프로세스를 회수하고 데몬에 시그널을 올바르게 전달합니다.
- **비루트(non-root) 사용자**: 표준 보안 강화 조치입니다.
- **런타임 시 `npm install` 미실행**: 예측 가능한 이미지를 보장합니다.

## `.env` 파일 {#env-file}

셸에서 무작위 시크릿을 생성한 뒤 그 리터럴 값을 `.env`에 기록하세요(Docker Compose는 `.env` 파일 내부에서 `$(...)` 셸 치환을 실행하지 **않으므로**, `.env`에 `$(openssl ...)`을 넣으면 명령 문자열 자체가 비밀번호로 설정됩니다):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose`는 작업 디렉터리에서 `.env`를 자동으로 로드합니다. 실제 배포 환경에서는 시크릿 매니저에서 값을 가져와 컨테이너 시작 시 환경 변수로 주입하세요.

## 볼륨 {#volumes}

세 개의 영구 볼륨을 사용합니다:

| 볼륨 | 마운트 경로 | 용도 |
| ---- | ----------- | ---- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres 데이터 |
| `redis-data` | `/data` | Redis 스냅샷 |
| `omnitron-data` | `/var/lib/omnitron` | 데몬 상태(`OMNITRON_HOME`): `data/daemon-state.db`의 SQLite 상태, 시크릿, 로그 |

**`pg-data`를 정기적으로 백업하세요** — 데이터 손실이 치명적인 유일한 볼륨입니다. 나머지 볼륨은 다시 구축할 수 있습니다.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## 빌드 및 배포 {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## 헬스 체크 {#health-checks}

앱 컨테이너용 Compose `healthcheck` 설정입니다:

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

`omnitron ping`은 데몬에 연결할 수 있을 때 0을 반환합니다.

## 로깅 {#logging}

애플리케이션 로그는 stdout(pino JSON)으로 출력되며, Compose가 이를 로깅 드라이버로 전달합니다:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

프로덕션 환경에서는 Docker 로깅 드라이버를 통해 Loki / Datadog / Cloudwatch로 로그를 전송하세요:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## 리소스 제한 {#resource-limits}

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

`docker compose up`에서는 이 설정이 소프트 제한(soft limit)으로 적용되며, `docker swarm deploy`에서는 강제 제한(hard limit)으로 적용됩니다.

## 스택 업데이트 {#updating-the-stack}

단일 호스트에서의 무중단 롤링 업데이트:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

컨테이너를 재시작하지 않고 워커를 무중단으로 교체하려면 `omnitron reload <app>`으로 특정 bootstrap 모드 앱을 지정하세요:

```bash
docker compose exec app pnpm omnitron reload my-api
```

특정 `<app>`을 전달하면 `reloadApp`이 호출되어 bootstrap 모드 앱에 대해 롤링 워커 리로드(다중 인스턴스 풀 전반에 걸친 무중단 드레이닝 포함)를 수행하며, classic 모드에서는 일반 재시작으로 폴백합니다. `<app>`을 생략하거나 `all`을 전달하면 롤링 리로드 대신 `restartAll()`이 호출되어 모든 앱을 재시작합니다.

## 개발용 Compose {#compose-for-dev}

개발용으로 별도 분리한 `docker-compose.dev.yml` 파일:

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

실행:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## 이 방식이 제공하지 않는 기능 {#what-this-doesnt-give-you}

- **멀티 호스트** — 이를 위해서는 `docker swarm deploy`를 사용하거나 Kubernetes로 이전해야 합니다.
- **CPU/메모리 메트릭 기반 앱별 오토스케일링** — Omnitron의 오토스케일러는 컨테이너 수준이 아니라 데몬 내부에서 동작합니다.
- **관리형 TLS / DNS** — 앞단에 nginx-proxy / Caddy / Traefik을 두거나 관리형 로드 밸런서를 사용해야 합니다.
- **멀티 리전** — 리전별로 배포한 뒤 DNS 또는 Omnitron 클러스터 모드를 통해 조율해야 합니다.

이러한 구성은 [Kubernetes](./kubernetes.md) 또는 [클러스터 및 플릿](./../omnitron/cluster.md)을 참고하세요.

## 참고 문서 {#see-also}

- [배포 개요](./index.md)
- [모범 사례](./../omnitron/best-practices.md)
- [설정](./../omnitron/configuration.md) — `omnitron.config.ts` 레퍼런스
