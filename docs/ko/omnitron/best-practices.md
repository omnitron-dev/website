---
sidebar_position: 12
id: "ko/omnitron/best-practices"
slug: "/ko/docs/omnitron/best-practices"
title: "프로덕션 모범 사례"
description: "실제 멀티 앱 Omnitron 배포 환경에서 검증된 패턴입니다."
locale: "ko"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# 프로덕션 모범 사례 {#production-best-practices}

실제로 동작하는 멀티 앱 Omnitron 생태계는 "hello-world" 수준의 `defineSystem`과는 사뭇 다른 모습을 띱니다. 이 페이지에서는 여러 앱을 함께 운영할 때 나타나는 주요 패턴 — 공유 인증, 순서 기반 시작, 커스텀 인프라, 우아한 종료 순서 제어, 게이트웨이 통합, 그리고 단순히 "부팅되는 것"과 "안정적으로 계속 동작하는 것"의 차이를 만드는 여러 실무적인 결정 사항들을 정리합니다.

모든 예제에서는 일반적인 플레이스홀더 이름(`auth`, `ledger`, `media`, `realtime`, `analytics`)을 사용합니다. 실제 도메인에 맞는 이름으로 대체하여 사용하십시오.

## 5개 앱 팬아웃 구조 {#the-five-app-fan-out}

일반적인 프로덕션 형태는 **하나의 앱이 신원(identity)을 소유**하고, **N개의 전문 앱이 공유 JWT를 통해 중앙 인증 앱에 인증을 위임**하는 구조입니다. 각 전문 앱은 자체 데이터 플레인(데이터베이스, 큐, 블록체인 데몬, 오브젝트 스토어, 웹소켓)을 소유하지만, 중앙 인증을 신뢰합니다.

```mermaid
flowchart LR
  Client[Browser / mobile]
  Gateway[OpenResty<br/>gateway]
  Auth[App: auth<br/>identity, sessions, RBAC]
  Ledger[App: ledger<br/>payments + bookkeeping]
  Media[App: media<br/>object storage + transforms]
  Realtime[App: realtime<br/>websockets + presence]
  Analytics[App: analytics<br/>market data + aggregates]
  Redis[(Redis<br/>session registry)]
  PG[(Postgres<br/>per-app schemas)]

  Client --> Gateway
  Gateway --> Auth
  Gateway --> Ledger
  Gateway --> Media
  Gateway --> Realtime
  Gateway --> Analytics

  Auth -- writes sessions --> Redis
  Ledger -- reads sessions --> Redis
  Media -- reads sessions --> Redis
  Realtime -- reads sessions --> Redis
  Analytics -- reads sessions --> Redis

  Auth --> PG
  Ledger --> PG
  Media --> PG
  Realtime --> PG
  Analytics --> PG
```

이 구조의 특징은 다음과 같습니다.

- **단일 서명 키**, 단일 JWT 형식 — auth가 발급하고, 나머지 모든 앱이 검증합니다.
- 모든 백엔드가 매 호출마다 Redis 세션 레지스트리를 확인하므로 **세션 폐기(revocation)가 즉각적으로 반영**됩니다.
- **각 전문 앱이 독립적으로 확장**됩니다 — 업로드 트래픽이 급증할 때는 `media`에만 CPU를 더 할당하면 됩니다.
- **auth 앱은 `critical: true`로 설정**하며, 나머지 앱은 보통 그렇지 않습니다.

이 구조를 위한 최소한의 `omnitron.config.ts` 구성은 다음과 같습니다.

```typescript
export default defineEcosystem({
  project: 'platform',
  infrastructure: {
    services: {
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
    // postgres / redis / minio are auto-provisioned from app requirements
  },
  apps: [
    { name: 'auth',      bootstrap: './apps/auth/dist/bootstrap.js',      critical: true,
      watch: { directory: './apps/auth' } },
    { name: 'media',     bootstrap: './apps/media/dist/bootstrap.js',     dependsOn: ['auth'],
      startupTimeout: 90_000,  watch: { directory: './apps/media' } },
    { name: 'analytics', bootstrap: './apps/analytics/dist/bootstrap.js',
      watch: { directory: './apps/analytics' } },
    { name: 'ledger',    bootstrap: './apps/ledger/dist/bootstrap.js',    dependsOn: ['auth'],
      startupTimeout: 120_000, watch: { directory: './apps/ledger' } },
    { name: 'realtime',  bootstrap: './apps/realtime/dist/bootstrap.js',  dependsOn: ['auth'],
      watch: { directory: './apps/realtime' } },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
  monitoring: { healthCheck: { interval: 15_000, timeout: 5_000 },
                metrics: { interval: 5_000, retention: 3_600 } },
  logging:    { level: 'info', maxSize: '50mb', maxFiles: 10, compress: true },
});
```

## 앱 간 공유 인증 {#shared-authentication-across-apps}

각 부트스트랩마다 토큰, 세션, 역할 검증을 직접 구현하는 대신 [shared-session 프리셋](../titan/modules/shared-session.md)을 사용하십시오. 공유 워크스페이스 어댑터는 애플리케이션의 발급자(issuer), 역할 계층 구조 및 정본 세션 권한(canonical session authority)을 연결합니다. 이 권한 주체는 계정 스키마를 소유하며 일관된 단일 데이터베이스 스냅샷에서 현재 권한(grants)을 읽습니다. 다른 백엔드들은 `sessions.resolve`로 제한된 서비스 자격 증명을 사용하여 Netron을 통해 이를 호출합니다.

```ts
import { createSharedSessionAuthManager }
  from '@omnitron-dev/titan-auth/preset/shared-session';
import { withAuthRLSContext, type AuthContext }
  from '@omnitron-dev/titan/netron/auth';

app.netron.configureAuth(createSharedSessionAuthManager({
  logger, jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookupCurrentSessionAndGrants,
  roleExpander: applicationRoles.expandRoleSet,
}));

// Pass to the application's invocationWrapper option.
const invocationWrapper = (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
  const auth = metadata.get('authContext') as AuthContext | undefined;
  // Anonymous calls receive an empty frame instead of inheriting outer authority.
  return withAuthRLSContext(auth ?? { userId: '', roles: [], permissions: [] }, fn);
};
```

권한 클라이언트(authority client)에 대해 타임아웃(deadlines)과 수명 주기 정리를 구성하십시오. 컨슈머보다 먼저 해당 엔드포인트를 배포하고 고가용성을 위해 중복 소유자(redundant owners)를 제공하십시오. 권한 조회에 실패하면 보호된 트래픽을 503으로 거부해야 하며, 캐시된 권한이 장애 상황에서 권한 우회로 이어져서는 안 됩니다. 서명 캐시는 실시간 세션 확인과 독립적으로 유지됩니다.

### 토큰 바인딩 (`cnf.fp`) {#token-binding-cnffp}

`cnfHmacSecret`을 사용하면 액세스 토큰을 활성 리프레시 토큰 ID에 바인딩할 수 있습니다. 정본 어댑터(canonical adapter)는 세션과 동일한 스냅샷에서 해당 ID를 반환합니다. 이 값이 사라지거나 변경되면 이전 확인(confirmation)은 거부됩니다. 레지스트리 호환성 모드는 리프레시 토큰 ID가 없는 레거시 항목에 대해 이러한 보장을 제공할 수 없으며, 프리셋 자체는 레지스트리 항목을 절대 다시 쓰지 않습니다.

## `dependsOn`을 사용한 순서 기반 시작 {#ordered-startup-with-dependson}

전문 앱들은 시작하기 전에 auth 앱이 준비 상태(warm)가 되어 있어야 합니다.

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

오케스트레이터는 앱을 시작하기 전에 `dependsOn[]`에 지정된 모든 앱이 정상 상태(healthy)를 보고할 때까지 대기합니다. 종료 시에는 이 순서가 자동으로 역순으로 진행됩니다.

## 앱별 `startupTimeout` 튜닝 {#tuning-startuptimeout-per-app}

부트스트랩 모드 자식 프로세스의 기본 시작 타임아웃은 60초(`60_000`ms)입니다(기존 `script` 앱의 기본값은 30초 / `30_000`ms). 무거운 리소스를 초기화하는 앱에는 더 긴 시간이 필요합니다.

| 앱 프로필 | 일반적인 `startupTimeout` |
| ----------- | ----------------------- |
| 일반 HTTP 서비스 | 60 000 (부트스트랩 기본값; 기존 방식 30 000) |
| 이미지 프로세서 웜업 + S3 연결 | 90 000 |
| 블록체인 지갑 RPC 연결 확인 + 부트스트래핑 | 120 000 |
| 하드웨어 암호화 프로바이더 웜업 | 300 000 |

`IEcosystemAppEntry.startupTimeout`에서 앱별로 설정할 수 있습니다. 앱이 준비 상태를 보고하지 못한 채 타임아웃에 도달하면, 슈퍼바이저는 이를 시작 실패로 간주하고 재시작 정책을 적용합니다.

## 앱 내부의 워커 프로세스 {#worker-processes-within-an-app}

`defineSystem`을 사용하면 동일한 앱 내부에서 워커들을 별도 프로세스로 팬아웃할 수 있습니다.

```typescript
export default defineSystem({
  name: 'media',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      critical: true,
      transports: { http: { port: 3002 } },
      topology: { access: ['ImageTransformWorker'] },   // ← consumes sibling
    },
    {
      name: 'image-transform',
      module: './workers/image-transform.module.js',
      critical: false,            // worker pool — don't kill the app if it dies
      startupTimeout: 30_000,
      health: { enabled: true, interval: 30_000 },
      topology: { expose: true }, // ← exposes ImageTransformWorker @Service
    },
    {
      name: 'thumbnail-generator',
      module: './workers/thumbnail.module.js',
      critical: false,
      health: { enabled: false }, // burst worker — no need for health probe
    },
  ],
});
```

패턴 구성은 다음과 같습니다.
- **http** 프로세스는 공개 API를 노출하며, CPU 바운드 작업으로 이벤트 루프를 절대 차단하지 않습니다.
- **image-transform** 프로세스는 `@Service`를 통해 `ImageTransformWorker`를 노출하고, http는 `topology.access`를 통해 이를 사용합니다.
- **thumbnail-generator**는 fire-and-forget 방식의 워커로 실행됩니다 — 중요도가 낮고 헬스 프로브 오버헤드가 없습니다.

그 결과 CPU 바운드 작업이 요청 이벤트 루프 밖에서 처리되므로, 워커 풀을 재시작하더라도 HTTP 서비스 영역이 중단되지 않습니다.

## 종료 우선순위 {#shutdown-priority}

데몬이 애플리케이션을 종료할 때(`stopAll()`), 종료 순서는 오직 역방향 `dependsOn` 그래프(`resolveShutdownOrder`)에 의해서만 결정됩니다 — 즉, 다른 앱에 *의존하는* 앱이 **먼저** 중지됩니다. (`IAppDefinition.shutdown.priority`는 `defineSystem()`에서 허용되고 기본값이 설정되지만, `stopAll()`에서는 읽지 않습니다.) 드레인(drain) 순서를 제어하려면 `omnitron.config.ts`에 `dependsOn`을 선언하고, 앱별 우아한 드레인을 위해 `defineSystem`에 `shutdown.timeout` / `shutdown.drainConnections`를 유지하십시오.

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

경험 법칙: 다른 앱에 *의존하는* 앱은 `dependsOn`에 해당 앱을 선언하여 의존 대상보다 **나중에** 시작되고 **먼저** 종료되도록 합니다.

## `networkMode` 변형을 활용한 커스텀 인프라 {#custom-infrastructure-with-networkmode-variants}

프리셋에서 다루지 않는 서비스(검색 엔진, 블록체인 데몬, 커스텀 큐 브로커 등)가 앱에 필요한 경우, 앱의 `config/default.json` 내 `omnitron.infrastructure` 아래에 선언하십시오.

```jsonc
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "infrastructure": {
      "search": {
        "description": "Search engine for full-text indexing",
        "type": "daemon",
        "version": ">=8.10.0",
        "networkMode": "single-node",
        "ports": { "http": 9200, "transport": 9300 },
        "env": {
          "SEARCH_URL":      "http://${host}:${port:http}",
          "SEARCH_API_KEY":  "${secret:search_api_key}"
        },
        "secrets": {
          "search_api_key": { "secret": "search_api_key" }
        },
        "healthCheck": {
          "type": "command",
          "target": "curl -sf http://localhost:9200/_cluster/health",
          "interval": "30s", "timeout": "10s", "retries": 5, "startPeriod": "60s"
        },
        "startupTimeout": 120000,
        "docker": {
          "image": "elasticsearch:8.11.0",
          "environment": { "discovery.type": "single-node" },
          "resources": { "memory": "1G" },
          "variants": {
            "cluster": {
              "environment": { "cluster.name": "platform-search" },
              "resources":   { "memory": "4G", "memoryReservation": "2G" }
            }
          }
        },
        "bareMetal": {
          "systemdUnit": "elasticsearch",
          "dataDir": "/var/lib/elasticsearch",
          "user": "elasticsearch",
          "validateCommand": "elasticsearch --version"
        }
      }
    }
  }
}
```

이 설정이 제공하는 이점은 다음과 같습니다.
- 개발 / 테스트 스택에서는 Docker 컨테이너가 자동으로 구성됩니다.
- 프로덕션 스택에서는 `bareMetal` 블록과 스택별 재정의(override)를 통해 베어메탈 서비스를 가리킵니다.
- 앱은 시작 시 리터럴 `SEARCH_URL=http://localhost:9200`과 `SEARCH_API_KEY=<decrypted>`를 전달받습니다.
- 스택이 `networkMode: 'cluster'`를 선언하면 Docker 설정이 해당 모드에 맞게 전환됩니다.

## Redis: 단일 클라이언트, 다수의 논리 데이터베이스 {#redis-one-client-many-logical-databases}

여러 개의 Redis 컨테이너를 실행하지 마십시오. 단일 인스턴스에 관심사별로 이름이 지정된 클라이언트를 사용하십시오.

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

앱 설정에서 클라이언트별 DB를 구성합니다.

```jsonc
{
  "redis": {
    "clients": {
      "sessions":  { "db": 0 },
      "cache":     { "db": 1 },
      "queue":     { "db": 2 },
      "ratelimit": { "db": 3 },
      "locks":     { "db": 4 }
    }
  }
}
```

`sessions`는 팬아웃 아키텍처의 모든 백엔드에서 의도적으로 공유됩니다 — 모든 앱이 세션을 검증하기 위해 DB 0을 읽습니다.

→ 권장되는 DB 분할 방식은 [titan-redis 모듈 맵](../titan/modules/module-map.mdx#where-redis-sits)에도 문서화되어 있습니다.

## 앱별 HTTP 전송 튜닝 {#per-app-http-transport-tuning}

사용 사례에 따라 프로세스별로 HTTP 전송 계층을 튜닝합니다.

```typescript
// Auth — short connections, fast turnaround
transports: { http: {
  port: 3001, host: '0.0.0.0', cors: true,
  requestTimeout: 30_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
}}

// Media — big uploads, long sessions
transports: { http: {
  port: 3002, host: '0.0.0.0', cors: true,
  requestTimeout: 300_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
  maxRequestSize: '10gb',
}}

// Realtime — HTTP for RPC + WebSocket for live
transports: {
  http:      { port: 3005, host: '0.0.0.0', cors: true,
               requestTimeout: 120_000, keepAliveTimeout: 65_000, headersTimeout: 70_000 },
  websocket: { port: 3006, host: '0.0.0.0', path: '/ws',
               keepAlive: { interval: 30_000, timeout: 10_000 } },
}
```

일반적인 순서는 headers-timeout > keep-alive-timeout > request-timeout입니다. Node 기본값에 의존하기보다 모든 값을 명시적으로 설정하는 것이 훨씬 안정적입니다.

## RPC와 함께 사용하는 커스텀 HTTP 라우트 {#custom-http-routes-alongside-rpc}

비 RPC 엔드포인트(오브젝트 서빙, 파일 스트리밍, 이미지 변환, 웹훅)를 RPC 서비스 영역과 함께 배치합니다.

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: { http: { port: 3002, host: '0.0.0.0' } },
  customRoutes: [
    {
      method: 'GET',
      pattern: '/render/image/*',
      handler: async (req: Request): Promise<Response | null> => {
        const url = new URL(req.url);
        if (!url.pathname.startsWith('/render/image/')) return null;
        // Resolve bucket from path; verify auth; transform; serve.
        // Use the SAME services available via Netron (objectService, transformService)
        // so policy is identical across the RPC + REST surfaces.
        // ...
      },
    },
    {
      method: 'POST',
      pattern: '/webhooks/payment-provider',
      handler: async (req) => verifyAndRoute(req),
    },
  ],
}]
```

**보안 함정**: 커스텀 라우트가 RPC 계층에서 적용하는 검사를 우회한다면, 접근 등급이 두 가지로 나뉘게 됩니다. 위 라우트는 RPC 경로가 사용하는 것과 동일한 `assertAccess('read')` 게이트를 호출해야 합니다. RPC 계층이 "보통 처리해 준다"는 이유로 커스텀 라우트에서 인증을 건너뛰지 마십시오.

## 핫 리로드 가능한 런타임 설정 {#hot-reloadable-runtime-settings}

재시작 없이 변경되어야 하는 설정(수수료율, 피처 플래그, 비즈니스 규칙)은 데이터베이스에 저장하고 부팅 시 로드하십시오.

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring above ...

    // Apply persisted runtime settings
    const settingsService = await app.container.resolveAsync(RUNTIME_SETTINGS_SERVICE_TOKEN);
    if (settingsService && typeof settingsService.loadAndApply === 'function') {
      await settingsService.loadAndApply();
    }
  },
}
```

별도의 관리자 RPC 메서드가 `setAndReload(key, value)`를 호출하여 런타임에 값을 업데이트하면, 프로세스 내 구독자들이 `titan-events`를 통해 알림을 받습니다.

이 패턴은 **비즈니스 로직 설정**을 위한 것이며, 연결 문자열(connection strings)에는 적합하지 않습니다 — 연결 문자열은 여전히 정적 설정에 두어야 합니다.

## 무거운 서비스의 즉시 로딩(Eager-loading) {#eager-loading-heavy-services}

일부 서비스(블록체인 RPC 클라이언트, 암호화 프로바이더, 머신러닝 모델 로더 등)는 초기화에 몇 초가 걸립니다. 지연 해석(lazy resolution)을 사용하면 시작 후 첫 번째 요청이 해당 서비스를 기다리느라 멈추게 됩니다. `afterCreate`에서 이를 즉시 로드(eager-load)하십시오.

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring ...

    // Eagerly resolve to fire @PostConstruct initializers
    try {
      logger.info('eagerly resolving wallet providers');
      await app.container.resolveAsync(WALLET_PROVIDER_A_TOKEN);
      await app.container.resolveAsync(WALLET_PROVIDER_B_TOKEN);
      logger.info('wallet providers warm');
    } catch (err) {
      logger.warn({ err }, 'could not eagerly resolve wallet providers');
    }
  },
}
```

이를 적용하지 않으면 슈퍼바이저는 앱을 "준비 완료(ready)"로 보고하지만, 첫 번째 사용자 요청은 여전히 중요 경로(critical path)에서 콜드 스타트 비용을 치르게 됩니다.

## Redis 유지보수 모드 플래그를 활용한 리버스 프록시 {#reverse-proxy-with-maintenance-mode-flag-in-redis}

재시작 없이 유지보수 모드로 전환할 수 있는 게이트웨이를 모든 앱 앞단에 배치합니다.

```nginx
# infra/nginx/nginx.conf
worker_processes auto;

env REDIS_HOST;
env REDIS_PORT;
env REDIS_PASSWORD;

http {
  lua_package_path "/etc/nginx/lua/?.lua;;";
  lua_shared_dict maintenance_cache 1m;

  upstream auth_backend     { server ${UPSTREAM_AUTH_HOST}:${UPSTREAM_AUTH_PORT}; }
  upstream media_backend    { server ${UPSTREAM_MEDIA_HOST}:${UPSTREAM_MEDIA_PORT}; }
  upstream ledger_backend   { server ${UPSTREAM_LEDGER_HOST}:${UPSTREAM_LEDGER_PORT}; }
  upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
  upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

  server {
    listen 80;
    access_by_lua_file /etc/nginx/lua/maintenance_check.lua;

    location /api/auth/     { proxy_pass http://auth_backend; }
    location /api/media/    { proxy_pass http://media_backend; }
    location /api/ledger/   { proxy_pass http://ledger_backend; }
    location /api/realtime/ { proxy_pass http://realtime_backend; }
    location /ws/           {
      proxy_pass http://realtime_ws;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
  }
}
```

`maintenance_check.lua`는 Redis에서 플래그를 읽어 설정되어 있으면 `maintenance.html`을 제공합니다. 운영자는 단 하나의 Redis 명령어로 플래그를 전환할 수 있습니다 — 데몬 재시작도, DNS 변경도, 로드 밸런서 재구성도 필요하지 않습니다.

```lua
-- infra/nginx/lua/maintenance_check.lua
local cache = ngx.shared.maintenance_cache
local cached = cache:get("flag")
if cached == nil then
  local redis = require("resty.redis")
  local r = redis:new()
  r:set_timeout(50)
  if r:connect(os.getenv("REDIS_HOST"), os.getenv("REDIS_PORT")) == 1 then
    if os.getenv("REDIS_PASSWORD") then r:auth(os.getenv("REDIS_PASSWORD")) end
    local v = r:get("platform:maintenance")
    cached = (v == "1") and "1" or "0"
    cache:set("flag", cached, 1)   -- 1s TTL; minimal Redis chatter
  else
    cached = "0"   -- fail-open
  end
end
if cached == "1" then
  ngx.status = 503
  ngx.header.content_type = "text/html"
  ngx.say(io.open("/etc/nginx/maintenance.html"):read("*all"))
  ngx.exit(503)
end
```

`infrastructure.services` 아래에 OpenResty 게이트웨이를 프리셋으로 구성합니다.

```typescript
infrastructure: {
  services: {
    gateway: {
      preset: 'openresty',
      config: { configDir: './infra/nginx' },
      ports:  { http: 8080 },
    },
  },
}
```

## 운영자 콘솔용 Tor 히든 서비스 {#tor-hidden-service-for-operator-console}

민감한 운영자 인터페이스(웹앱, 관리자 포털 등)는 `.onion` 주소를 통해 노출하십시오 — DNS나 SNI, 관리해야 할 공개 TLS 종단(termination)이 필요 없습니다.

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
}
```

`.onion` 주소는 영구 볼륨에 저장된 키로부터 파생됩니다. 부트스트랩 이후 `omnitron tor` 명령으로 해당 주소를 출력할 수 있습니다.

이는 분산된 팀을 위한 컨트롤 플레인 편의 기능일 뿐, 적절한 RBAC를 대체하지는 않습니다. 심층 방어(Defense in depth)를 적용하십시오.

## RLS 컨텍스트 전파 {#rls-context-propagation}

팬아웃 구조의 모든 앱은 동일한 인증 래퍼(auth wrapper)를 가집니다.

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

이 래퍼는 각 호출 전에 Netron `authContext`를 kysera RLS 스코프에 매핑합니다. 데이터베이스의 행 수준 정책(row-level policies)은 올바른 `app.user_id` / `app.is_system` / `app.tenant_id` 세션 변수를 확인하게 됩니다.

auth 앱조차도 이 래퍼를 사용합니다 — `user_sessions` / `refresh_tokens`에 대한 자체 쿼리 역시 RLS의 이점을 동일하게 누릴 수 있습니다.

## 환경 변수 재정의가 포함된 앱별 설정 {#per-app-config-with-env-override}

대부분의 앱에는 두 가지 소스를 조합하는 패턴이 잘 맞습니다.

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

`config/default.json`에는 기본값, 비즈니스 규칙, 선언적 인프라 정의를 둡니다. 환경 변수는 이를 재정의하며 — 시크릿, 환경별 토글 및 커밋된 파일에 포함되어서는 안 되는 모든 값에 사용됩니다.

접두사가 중요합니다: media에는 `MEDIA_`, ledger에는 `LEDGER_` 등을 사용하여 앱 간 환경 변수 충돌을 방지합니다.

## 재시작 정책 — `critical`은 신중하게 사용합니다 {#restart-policies--be-sparing-with-critical}

`critical: true`는 "이 앱이 `maxRestarts`를 초과하여 충돌하면 전체 데몬을 종료한다"는 의미입니다. 이 설정은 해당 앱이 없으면 나머지 앱들도 무용지물이 되는 **단 하나의** 앱에만 아껴서 사용하십시오.

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

모든 앱을 critical로 표시하면 단 하나의 버그만으로도 정상 동작하던 다른 앱들까지 포함하여 전체 데몬이 내려가게 됩니다.

## 워커: `critical: false` + 헬스 체크 튜닝 {#workers-critical-false--health-check-tuning}

워커 하위 프로세스(`captcha-generator`, `notification-worker`, `deposit-worker`)는 저마다 다른 헬스 체크 요구 사항을 가집니다.

| 워커 유형 | `critical` | `health.enabled` | 이유 |
| ----------- | :--------: | :--------------: | ------ |
| 버스트 / Fire-and-forget | `false` | `false` | 프로브할 외부 인터페이스가 없음; 슈퍼바이저 재시작으로 충분함 |
| 상시 컨슈머 (큐 워커) | `false` | `true` (60초) | 조용한 멈춤(silent stalls) 감지; 실패 시 재시작 |
| 핵심 파이프라인 (입금, 정산) | `false` | `true` (30초) | 더 촘촘한 프로브; 더 빠른 복구 |

워커별 헬스 프로브는 워커 프로세스 내부에서 실행됩니다 — 신뢰할 수 있는 헬스 신호가 없는 워커에는 `health.enabled: false`를 설정하여 프로브 오버헤드를 절약하십시오.

## 모니터링 + 슈퍼비전 기준선 {#monitoring--supervision-baseline}

동일한 슈퍼비전 블록이 약 90%의 배포 환경에 적합합니다.

```typescript
supervision: {
  strategy:    'one_for_one',
  maxRestarts: 5,
  window:      60_000,
  backoff:     { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
},
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000,  retention: 3_600 },
},
logging: {
  level:    'info',
  maxSize:  '50mb',
  maxFiles: 10,
  compress: true,
},
```

여기에서 필요에 따라 조정하십시오.
- **`maxRestarts: 5 / 60s`**는 대부분의 환경에서 적절합니다. 일시적 오류가 잦은 워크로드에서는 높이고, 충돌이 빈번한 개발 환경에서는 낮추십시오.
- **`backoff.max: 30_000`**은 재시작 지연 시간을 최대 30초로 제한합니다 — 그 이상 기다리는 것은 더 이상 도움이 되지 않습니다(근본 원인이 일시적인 문제가 아니기 때문입니다).
- **`healthCheck.interval: 15_000`** — 15초마다 실행합니다. 더 빠른 장애 조치가 필요하면 낮추되, 주로 RPC 오버헤드 비용이 증가합니다.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 앱당 500MB의 로그 보존 용량입니다. 디스크 예산에 맞게 조정하십시오.

## 예상치 못한 동작 없는 개발 모드 {#dev-mode-without-surprises}

로컬 개발 중 상세한 로깅이 필요하다면 `omnitron.config.ts`에서 `stacks.dev.settings.logLevel`을 설정합니다(또는 앱의 `defineSystem` 내부에 `observability: { logging: { level: 'debug' } }`를 설정할 수 있습니다. `IAppDefinition`이나 `IEcosystemAppEntry`에는 `dev: { logLevel, sourceMaps }` 블록이 없습니다):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

이는 앱 수준에서 적용되며 `omnitron up`이 이를 읽어 들입니다(`omnitron up`은 기본적으로 개발 스택의 파일을 감시하며, 비활성화하려면 `--no-watch`를 전달합니다). 또한 HMR을 위해 에코시스템 수준에서 앱별로 `watch: { directory: './apps/X' }`를 지정합니다.

`node_modules`, `dist` 또는 테스트 출력 디렉터리는 감시하지 마십시오. 파일 워처의 기본 무시 목록이 일반적인 경로를 포함하고 있지만, 필요한 경우 `watch.ignore`를 확장할 수 있습니다.

## 규모 확장 시의 실제 모습 {#what-this-looks-like-at-scale}

5개의 앱 + 게이트웨이 1개 + Postgres + Redis + S3 호환 스토리지 + 커스텀 블록체인 데몬 1개를 합치면 단일 노드에서 대략 12개의 관리 대상(supervised) 프로세스가 실행됩니다. 데몬의 메모리 점유율은 ~50 MB 이하로 유지되며, 각 앱은 로드하는 모듈에 따라 약 ~50–150 MB를 사용합니다. 운영 환경별 메모리 요구량은 다음과 같습니다.

| 메모리 예산 | 실행 구성 |
| ----------- | --------- |
| 1 GB | 데몬 + 경량 앱 3–4개(개발용 VM) |
| 4 GB | 데몬 + 앱 5개 + Postgres + Redis(단일 노드 개발 머신) |
| 8 GB | 위 구성 전체 + S3 호환 스토리지 + 블록체인 데몬 |
| 16 GB+ | 프로덕션 수준에 준하는 단일 노드 테스트베드 |

CPU: 각 앱은 유휴 상태에서 거의 0에 가까운 CPU를 사용하며, 부하에 비례해 사용량이 증가합니다. 트래픽이 몰릴 때 가장 많은 CPU를 소비하는 요소는 보통 게이트웨이(Lua + nginx)입니다.

## 이러한 팬아웃 구조가 적합하지 않은 경우 {#when-this-fan-out-shape-is-wrong}

- **단일 테넌트, 단일 관심사.** 분리를 위한 분리는 피하십시오. 여러 `IProcessEntry` 프로세스를 가진 하나의 앱으로 구성하는 편이 더 깔끔한 경우가 많습니다.
- **공유 ID 도메인이 없는 경우.** 서비스 간 인증 도메인이 본질적으로 다르다면, 완전히 분리(별도의 데몬 / 데이터베이스 / Redis 인스턴스)해야 합니다.
- **엄격한 격리 요구사항.** "테넌트 A의 데이터가 테넌트 B의 데이터와 절대 같은 위치에 저장될 수 없다"는 컴플라이언스 요구사항이 있다면, 공유 배포 하나보다 테넌트별 독립 배포가 더 적합할 수 있습니다.
- **100ms 미만의 콜드 배포가 필요한 경우.** 멀티 앱 부팅에는 시간이 더 오래 걸립니다. 단일 바이너리가 더 유리할 수 있습니다.

## 참고 문서 {#see-also}

- [구성(Configuration)](./configuration.md) — 위에서 사용된 모든 필드 설명
- [인프라(Infrastructure)](./infrastructure.md) — `OmnitronAppConfig` 및 `IServiceRequirement` 심층 분석
- [클러스터 + 플릿(Cluster + Fleet)](./cluster.md) — 단일 노드의 한계를 넘어설 때
- [관측 가능성(Observability)](./observability.md) — 프로세스 감시(supervision) 기준선
- [아키텍처(Architecture)](./architecture.md) — 각 구성 요소의 배치 구조
