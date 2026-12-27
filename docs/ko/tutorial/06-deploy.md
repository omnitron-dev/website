---
sidebar_position: 7
id: "ko/tutorial/deploy"
slug: "/ko/docs/tutorial/deploy"
title: "6. 배포"
description: "튜토리얼 API와 포털을 패키징하고 데이터베이스 마이그레이션을 적용한 뒤 단일 HTTPS 오리진으로 제공합니다."
locale: "ko"
canonicalId: "tutorial/deploy"
canonicalSha256: "8b539b34c03cfc73"
---

# 6단계 — 배포 {#step-6-deploy}

단일 호스트에서 API와 포털을 실행합니다. Caddy는 TLS를 종료하고 `/api` 하위 요청을 Netron으로 라우팅합니다. Nginx는 정적 React 애플리케이션을 제공합니다. PostgreSQL은 명명된 볼륨(named volume)에 애플리케이션 데이터와 마이그레이션 이력을 보관합니다.

## API 빌드 {#build-the-api}

[1단계](./01-scaffold.md#create-the-monorepo)에서 사용한 패키지 매니저를 그대로 유지합니다. `pnpm-workspace.yaml`에서 `injectWorkspacePackages: true`를 설정합니다. 마이그레이션 CLI가 배포 디렉터리에 포함되도록 API의 런타임 의존성으로 설치합니다.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.39
pnpm install
```

업데이트된 락파일(lockfile)을 커밋합니다. `.dockerignore`에서 `.git`, `**/node_modules`, `**/dist`, `.env` 및 `**/.env*`를 제외합니다.

`apps/api/Dockerfile`은 프로덕션 의존성과 함께 애플리케이션을 패키징합니다.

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

`migrations/` 옆에 `apps/api/omnitron.migrations.js`를 생성합니다. `pnpm deploy`에 컴파일된 서버, SQL 및 러너 설정이 포함되도록 `apps/api/package.json`에 `"files": ["dist", "migrations", "omnitron.migrations.js"]`를 설정합니다. 각 SQL 파일은 고정된 이름과 체크섬을 가집니다. 러너는 완료 내역을 애플리케이션 데이터베이스에 기록합니다.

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

이 배포에는 새 애플리케이션 볼륨을 사용하세요. 기존 데이터베이스를 사용하는 경우, 러너를 적용하기 전에 기록된 마이그레이션 이력을 일치시켜야 합니다. [기존 데이터베이스 마이그레이션 도입](../omnitron/migrations.md#adopt-an-existing-application)

## 웹 앱 빌드 {#build-the-webapp}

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

## Caddyfile (TLS 자동 프로비저닝) {#caddyfile-tls-auto-provisioned}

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

## .env (gitignored) {#env-gitignored}

배포 호스트에 `APP_DOMAIN`, `DB_PASS` 및 `JWT_SECRET`을 설정합니다. 각 시크릿은 `openssl rand -hex 32`로 개별적으로 생성합니다. Compose `.env` 파일에는 리터럴 값을 저장합니다. 권한 모드 `0600`으로 파일을 보호하고 스택을 재시작할 때도 동일한 값을 유지하세요.

## 배포 {#deploy-script}

대상 호스트의 체크아웃된 애플리케이션 리비전에서 Compose 파일의 유효성을 검사하고 서비스를 빌드한 뒤 시작합니다. 마이그레이션 작업이 성공해야 API가 시작됩니다.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

등록된 노드의 중앙 관리 릴리스의 경우, Omnitron이 고정(pinned)된 애플리케이션을 빌드하고 검증된 아티팩트를 전송하며 시작 영수증(startup receipt)을 기록할 수 있습니다. [검증된 릴리스 배포](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

`APP_DOMAIN`의 도메인이 이 호스트를 가리키도록 지정하고 80번 및 443번 포트의 인바운드 연결을 허용합니다. Caddy는 유지되는 데이터 볼륨을 사용하여 인증서를 발급받고 갱신합니다.

## 검증 {#verify}

예시 호스트 이름을 설정한 도메인으로 바꿉니다. HTTP 준비 상태를 확인하고, 포털을 통해 로그인한 뒤, 사용자 목록을 조회하고 로그아웃합니다. 이 실습에는 전용 테스트 계정을 사용하세요.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

[3단계](./03-auth.md#verify)의 세션 확인은 공개 `/api` 경로 아래의 동일한 Netron 엔드포인트를 테스트합니다.

## 업데이트 {#updates}

새 마이그레이션 체크섬을 검토하고 일회성 복사본에서 후보 버전을 테스트합니다. 현재 배포된 애플리케이션 리비전은 유지합니다. 동일한 Compose 프로젝트 이름, 시크릿 및 명명된 볼륨으로 후보 버전을 적용한 다음, 상태 확인 및 세션 확인을 반복합니다. 단일 API 컨테이너는 Compose가 이를 교체하는 동안 요청을 잠시 중단시킵니다. 새 쓰기 작업이 이전 애플리케이션과 호환되지 않는 경우, 순방향 수정(forward correction) 또는 호환되는 복구 빌드를 사용하세요.

## 백업 {#backups}

스키마를 변경하기 전에 PostgreSQL 사용자 지정 형식(custom-format) 덤프를 생성합니다. 애플리케이션 볼륨과 독립된 스토리지의 비공개 대상 위치를 사용하세요. 별도의 데이터베이스로 복원하고 그곳에서 애플리케이션 검사를 실행합니다.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## 모니터링 {#monitoring}

- **준비 상태(Readiness).** 공개 `/api/health` 엔드포인트와 API 컨테이너의 헬스 체크를 모니터링합니다.
- **로그(Logs).** `docker compose logs --tail 100 api migrate`로 최근 시작 및 애플리케이션 이벤트를 확인합니다.
- **메트릭(Metrics).** Titan Metrics가 애플리케이션 측정값을 기록합니다. 스크래퍼(scraper)에 텍스트 형식을 노출하려면 `getPrometheusText()`를 호출하는 HTTP 라우트를 등록하고 권한을 부여하세요. [Titan Metrics](../titan/modules/metrics.mdx)

## 배포된 구성 요소 {#what-youve-shipped}

포털은 단일 HTTPS 오리진을 통해 Netron을 호출합니다. API는 PostgreSQL을 읽고 세션을 검증하며 역할 요구 사항을 적용합니다. 데이터베이스 마이그레이션과 그 이력은 애플리케이션 컨테이너를 교체하더라도 유지됩니다.

## 다음 단계 {#where-to-go-from-here}

- [감시 프로세스 아래에서 애플리케이션 프로세스 실행하기](../omnitron/overview.md)
- [Console에서 프로젝트 검사하기](../omnitron/console.md)
- [노드 플릿 운영하기](../omnitron/cluster.md)
- [프로덕션 준비 상태 점검하기](../deployment/production-readiness.md)

## 커밋 {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## 축하합니다 {#congratulations}

서비스, 브라우저, 그리고 배포된 포털에서 동일한 API를 모두 실행해 보았습니다. [레퍼런스](../intro.md)에서 각 단계의 기반이 되는 계약(contract)을 확인할 수 있습니다.
