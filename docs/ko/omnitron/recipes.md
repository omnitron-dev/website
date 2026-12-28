---
sidebar_position: 13
id: "ko/omnitron/recipes"
slug: "/ko/docs/omnitron/recipes"
title: "레시피"
description: "일반적인 다중 프로세스 패턴을 위한 단계별 솔루션입니다."
locale: "ko"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# 레시피 {#recipes}

프로덕션 환경에서 자주 등장하는 운영 형태에 맞춰 바로 복사해 응용할 수 있는 패턴입니다. 각 레시피는 토폴로지, 이를 구현하는 `defineSystem` 구성, 그리고 알아두어야 할 주의 사항을 다룹니다.

전체 예제에서는 범용적인 이름을 사용했으므로, 실제 도메인에 맞게 이름을 바꾸어 사용하세요.

## 1. 스트림 기반 팬인(수집 → 집계 → 제공) {#1-stream-based-fan-in-ingest--aggregate--serve}

**사용 시기:** 여러 외부 소스(거래소 WebSocket, IoT 센서, 파트너 API 등)에서 실시간 데이터가 유입되며, 저장 및 제공 전에 집계가 필요한 경우입니다.

### 토폴로지 {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

각기 고유한 역할을 맡은 4개의 `IProcessEntry`로 구성됩니다.

- **`collector`** — 하나의 프로세스가 모든 외부 WS 연결을 유지하면서 원시 틱(tick) 데이터를 Redis 스트림에 게시합니다. 단일 인스턴스로 실행합니다(여러 파드가 동일한 거래소 WS 연결을 여는 것은 바람직하지 않습니다).
- **`stream-aggregator`** — 스트림을 소비하여 VWAP 및 심볼별 롤업을 계산하고 Postgres와 캐시에 기록합니다. 컨슈머 그룹과 함께 단일 인스턴스로 시작해 두면 나중에 인스턴스를 추가하여 수평 확장할 수 있습니다.
- **`ohlcv-aggregator`** — CPU 집약적인 캔들 생성(5m / 1h / 1d)을 수행합니다. P2C 부하 분산이 적용된 N개의 워커 풀로 구성됩니다.
- **`http`** — 공개 읽기 API와 `topology.access`를 통해 ohlcv 풀로 작업을 전달하는 `@Cron` 트리거를 제공합니다.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

종료 시에는 의존성의 역순으로 드레인(drain)됩니다. 먼저 http가 요청 수락을 중단하고, 이어서 ohlcv가 처리 중인 캔들 작업을 마친 뒤, aggregator들이 스트림을 드레인하고, 마지막으로 collector가 WS 연결을 닫습니다.

### Pub/Sub 대신 Redis Stream을 사용하는 이유 {#why-redis-streams-not-pubsub}

- **내구성(Durability)** — XADD는 데이터를 영속화하므로, 구독자가 연결을 끊었다가 마지막으로 ACK 처리한 ID부터 재개할 수 있습니다.
- **컨슈머 그룹(Consumer groups)** — 여러 aggregator 파드가 최소 1회(at-least-once) 전달 보장으로 작업을 나누어 처리할 수 있습니다.
- **재생(Replay)** — 이전 스트림 ID부터 aggregator를 다시 실행하여 디버깅할 수 있습니다.

Pub/Sub은 fire-and-forget 방식이므로 캐시 무효화에는 적합하지만, 유실되어서는 안 되는 원시 데이터에는 적합하지 않습니다.

### 주의 사항 {#gotchas}

- **단일 collector 프로세스.** collector를 `instances: 2`로 확장하면 두 인스턴스가 모두 동일한 거래소에 연결하므로, 요청 제한(rate limit)에 걸리거나 중복 틱을 수신하게 됩니다.
- **스트림 적체(backlog).** aggregator 처리가 뒤처지면 결국 XADD가 실패하거나 스트림이 무한정 커집니다. 스트림 길이(`XLEN`)를 모니터링하고 프로듀서에 `MAXLEN ~` 트림 상한을 설정하세요.
- **롤링 재시작 시 컨슈머 그룹 ID 충돌.** 리밸런싱이 깔끔하게 이루어지도록 안정적인 컨슈머 ID를 사용하세요. Omnitron은 관리되는 모든 프로세스에 `OMNITRON_APP_NAME`(스택 모드에서는 `OMNITRON_PROJECT` / `OMNITRON_STACK` 포함)을 주입하므로, 부팅마다 무작위로 생성되는 값 대신 이러한 환경 변수에서 컨슈머 ID를 파생시키세요. (인스턴스별 `OMNITRON_INSTANCE_ID`는 제공되지 않으며 풀 인스턴스는 환경 변수로 개별 주소를 지정할 수 없으므로, 이 경우에도 스트림 컨슈머는 단일 인스턴스로 유지하는 것이 좋습니다.)

## 2. P2C 부하 분산을 적용한 CPU 집약적 워커 풀 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**사용 시기:** 요청 경로에서 비용이 큰 CPU 작업(이미지 변환, 비디오 트랜스코딩, ZK 증명 생성, ML 추론, 캔들 집계 등)이 필요한 경우입니다.

### 토폴로지 {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

오케스트레이터의 로드 밸런서는 **power-of-two-choices(P2C)** 알고리즘을 사용합니다. 무작위로 워커 2개를 고른 뒤 부하가 더 적은 워커로 작업을 전달합니다. 계산 비용이 저렴하면서도 거의 최적에 가까운 분산 성능을 제공하여, 편향된 부하 상황에서 라운드 로빈보다 뛰어납니다.

### 풀 호출하기 {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### 주의 사항 {#gotchas-1}

- **워커는 호출 간에 상태 비저장(stateless)이어야 합니다.** 풀 디스패치는 임의의 워커를 선택하므로, 요청이 다음 요청을 위해 워커 메모리에 상태를 저장하면 일관성이 깨집니다.
- **워커별 높은 부팅 비용.** N개의 포크(fork)는 인프로세스 모듈이 N개 복제됨을 의미하므로 Sharp, Tensorflow 등의 사용 시 RAM 사용량이 비례해서 증가합니다. `instances` 수를 적절히 산정하세요.
- **`topology.access`는 필수입니다.** 이 설정이 없으면 워커 서비스에 대한 `queryInterface`가 아무것도 반환하지 않아, http 프로세스가 조용히 인프로세스 작업으로 폴백하고 풀은 유휴 상태로 남게 됩니다.

## 3. 스케줄러가 트리거하여 풀로 작업을 전달하는 패턴 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**사용 시기:** 주기적인 CPU 작업(야간 캔들 생성, 리포트 롤업, 캐시 프리워밍 등)이 필요한 경우입니다.

### 토폴로지 {#topology-2}

스케줄러는 http 프로세스(또는 상시 실행 중인 임의의 프로세스)에서 실행되며, `topology`를 통해 형제 풀(sibling pool)로 작업을 전달합니다.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron`은 `@omnitron-dev/titan-scheduler`(핵심 `@omnitron-dev/titan` 데코레이터와는 별도의 패키지)에서 임포트합니다. 여기에 표시된 6필드 형식은 맨 앞에 초(seconds) 필드가 포함되어 있으며, 표준 5필드 형식도 동일하게 동작합니다.

핵심 패턴은 **상시 실행 프로세스가 스케줄을 유지하고, 풀이 실제 작업을 실행하는 것**입니다. 이를 통해 http 이벤트 루프의 응답성을 유지하면서(단순히 작업만 전달) 요청 트래픽으로부터 풀을 격리할 수 있습니다.

### 주의 사항 — 스케줄러 호스트의 `instances > 1` 설정 {#gotcha--instances--1-on-the-scheduler-host}

http 프로세스 자체가 풀(`instances: 4`)로 실행되는 경우, `@Cron`이 틱마다 4번 실행됩니다. 다음 중 하나를 선택하세요.

- 전용 단일 인스턴스 프로세스에서 스케줄러를 실행하거나,
- 틱당 하나의 인스턴스만 실행되도록 분산 락과 함께 `titan-scheduler.persistence`를 사용하세요.

## 4. HTTP RPC와 함께 동작하는 WebSocket 실시간 앱 {#4-websocket-realtime-app-alongside-http-rpc}

**사용 시기:** 요청/응답 방식의 RPC와 실시간 푸시(채팅, 알림, 대시보드 등)를 모두 제공하는 모든 앱에 적합합니다.

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

하나의 프로세스가 두 전송 계층을 모두 제공하며, 클라이언트는 세션 패턴에 맞는 방식을 선택해 사용할 수 있습니다. 게이트웨이는 `/api/realtime/`를 `:3005`로, `/ws/`를 `:3006`으로 라우팅합니다.

### 게이트웨이 설정 스니펫 {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` 설정을 통해 장시간 유지되는 연결이 게이트웨이 유휴 시간 초과로 끊어지지 않도록 합니다.

### 주의 사항 {#gotchas-2}

- **WS 인증**은 **업그레이드 요청** 시에만 실행됩니다. 토큰 로테이션 후에는 라이브 소켓에서 재인증을 시도하지 말고 WS를 닫았다가 다시 여는 것이 가장 안전한 패턴입니다.
- 실시간 서비스를 여러 파드로 확장할 때는 **고정 세션(Sticky session)**이 필요합니다. 고정 로드 밸런서를 사용하거나 사용자 ID 해시 기준으로 라우팅하세요.
- **파드 간에 `realtime` 포트와 `http` 포트를 공유하지 마세요.** WS 연결은 사용자의 소켓을 보유한 파드로 정확히 전달되어야 합니다.

## 5. 다단계 입금 / 정산 파이프라인 {#5-multi-step-deposit--settlement-pipeline}

**사용 시기:** 여러 프로세스 또는 외부 시스템에 걸쳐 진행되는 워크플로우(결제 처리, 공급망 단계, 다단계 ML 파이프라인 등)에 적합합니다.

### 토폴로지 {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

워커는 `critical: false`로 설정되어 있어 워커가 없어도 데몬 전체가 중단되지 않습니다. 실패한 입금은 메트릭을 통해 노출되며 다음 폴링 주기에서 재시도됩니다.

### 별도의 워커 프로세스를 사용하는 이유 {#why-a-separate-worker-process}

- **충돌 격리.** 잘못된 멤풀(mempool) 항목이 들어와도 http 서비스가 아니라 워커만 종료됩니다.
- **독립적인 관측성.** 워커 로그를 별도로 필터링할 수 있고, 메트릭에도 워커별 태그가 지정됩니다.
- **자유로운 재시작.** `omnitron restart deposit-worker` 명령으로 API를 중단하지 않고 워커만 재시작할 수 있습니다.

## 6. 이미지 변환 기능을 갖춘 오브젝트 스토리지 {#6-object-storage-with-image-transforms}

**사용 시기:** 사용자가 업로드한 미디어를 제공하고 온디맨드 변환(리사이즈, 포맷 변환, 워터마킹 등)을 적용하는 모든 서비스에 적합합니다.

### 토폴로지 {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### RPC와 함께 사용하는 커스텀 라우트 {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### 주의 사항 {#gotchas-3}

- **커스텀 라우트는 RPC 인증을 우회할 수 있습니다.** 위 예제에서는 명시적으로 `assertAccess('read')`를 호출합니다. 이를 누락하지 마세요. 비공개 데이터를 유출한 "공개 미리보기" 라우트 사고는 매우 흔합니다.
- **`maxRequestSize: '10gb'`**는 Node 기본값이 현실과 맞지 않는 몇 안 되는 부분 중 하나이므로 명시적으로 설정하세요.
- **응답을 스트리밍하세요.** 변환된 이미지를 메모리에 버퍼링하지 말고 `Response.body`로 직접 파이프하세요.

## 7. RLS를 통한 테넌트별 데이터 격리 {#7-per-tenant-data-isolation-via-rls}

**사용 시기:** 하나의 Postgres 인스턴스가 여러 테넌트의 데이터를 보관하고 애플리케이션이 격리를 강제하는 멀티테넌트 SaaS 환경에 적합합니다.

### 패턴 {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

팬아웃 구조의 모든 백엔드가 **동일한** 호출 래퍼(invocation wrapper)를 사용하므로, 호출이 http, websocket, 또는 서비스 간 통신 중 어떤 경로로 들어오든 정책이 일관되게 적용됩니다.

### 관리자 작업을 위한 RLS 우회 {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()`는 코드 리뷰 diff에서 눈에 잘 띄도록 의도적으로 설계되었습니다. 감사 시 이 데코레이터를 검색하여 점검하세요.

## 8. 핫 리로드 가능한 점검 모드 {#8-hot-reloadable-maintenance-mode}

**사용 시기:** 계획된 다운타임, 긴급 대응, 또는 우아한 성능 저하(graceful degradation)가 필요한 경우입니다.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

스택으로 관리되는 점검 시간에는 내장된 스택 점검 명령어를 사용하세요(또는 다른 테넌트에 영향을 주지 않고 특정 테넌트만 차단하려면 [호스트 소유 퍼블릭 인그레스](./infrastructure.md#host-owned-public-ingress)를 통해 `[{ "path": "/", "deny": 503 }]`를 게시하세요).

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

데몬 재시작이나 로드 밸런서 재구성 없이 즉시 전환됩니다.

## 9. Onion 라우팅을 적용한 운영자 콘솔 {#9-onion-routed-operator-console}

**사용 시기:** 공개 DNS나 TLS에 노출되어서는 안 되는 민감한 운영자 인터페이스(관리자 웹앱, 인시던트 대시보드 등)에 적합합니다.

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
},
```

tor 컨테이너가 부트스트랩된 후(보통 30~90초 소요) `omnitron tor`가 `.onion` 주소를 출력합니다. 키는 영구 볼륨에 저장되므로 재시작해도 동일한 주소가 유지됩니다.

심층 방어(Defence in depth) 수단으로 RBAC를 대체하지는 않지만, 운영자 표면을 공개 스캐닝으로부터 완전히 제거해 줍니다.

## 10. 토폴로지를 통한 앱 내부 프로세스 메시 {#10-cross-app-service-mesh-via-topology}

**사용 시기:** 하나의 애플리케이션을 특화된 프로세스들로 분할하고(예: HTTP 게이트웨이 프로세스와 확장된 워커 풀), 수동으로 URL이나 포트를 지정하지 않고 서로의 Netron 서비스를 호출하려는 경우입니다.

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

내부적으로 Omnitron은 이 애플리케이션 실행을 위해 비공개 Netron 네임스페이스와 Unix 소켓(`rpc.sock`)을 생성합니다. `http` 프로세스는 DI를 통해 `createToken('topology:PriceFeed')` 키 아래에 부하 분산 프록시를 주입받습니다.

:::note{title="애플리케이션 경계"}
`topology.expose`와 `topology.access`는 **단일 애플리케이션 실행 내부**에서만 해석됩니다(`ApplicationTopology`가 각 애플리케이션의 버스를 격리합니다 — [애플리케이션 서비스 격리](./topology.md#application-service-isolation) 참조). *다른* 애플리케이션이 호스팅하는 서비스를 호출하려면, 설정된 Netron HTTP/WebSocket 엔드포인트(`netron.connect(...)`)를 통해 명시적으로 연결하거나 인프라를 통해 데이터를 공유하세요.
:::

## 11. 공유 인프라를 활용한 앱별 데이터베이스 {#11-per-app-database-with-shared-infrastructure}

**사용 시기:** 인프라 난립 없이 데이터 격리가 필요한 앱들에 적합합니다.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron은 두 `database: true` 선언을 모두 인식하고 Postgres 컨테이너 하나를 프로비저닝한 뒤, 그 안에 `ledger` 데이터베이스와 `media` 데이터베이스를 생성하며 각 앱에 올바른 데이터베이스 이름이 포함된 `DATABASE_URL`을 주입합니다.

각 앱은 환경 변수에서 자신의 `DATABASE_URL`을 읽을 뿐 상대방의 존재를 전혀 알지 못합니다. 백업 시에도 다른 데이터베이스에 영향을 주지 않고 특정 데이터베이스만 대상으로 지정할 수 있습니다.

## 12. 공유 워크스페이스 의존성을 활용한 개발 환경 핫 리로드 {#12-dev-hot-reload-with-shared-workspace-deps}

**사용 시기:** 애플리케이션과 공유 라이브러리를 소스 코드부터 함께 개발하는 모노레포 환경.

프로젝트 설정 파일 기준의 상대 경로로 소스 진입점을 지정합니다:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

`omnitron.stacks.json`에서:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

부트스트랩 컴파일러와 애플리케이션 번들러는 동일한 패키지 해석 정책을 사용해야 합니다. TypeScript 워크스페이스 진입점은 상대 임포트와 데코레이터를 포함해 컴파일된 임포트 그래프에 속합니다. 컴파일된 패키지와 Node 내장 모듈은 외부(external)로 유지됩니다. 그러면 Esbuild가 임포트된 워크스페이스 소스의 변경 사항을 감지하고 영향을 받는 애플리케이션을 다시 빌드합니다. 소스를 내보내는 패키지의 경우 별도의 두 번째 라이브러리 워처가 필요하지 않습니다.

공유 라이브러리는 자체 의존성에 대한 소유권을 유지합니다. 해당 라이브러리에만 선언된 컴파일된 패키지를 임포트하는 경우, 런타임 빌드는 그 정확한 해석 결과와 버전을 유지해야 합니다. 번들링된 개발 진입점을 로드하기 위한 목적으로만 애플리케이션이 해당 의존성을 중복 선언해서는 안 됩니다. 생성된 로컬 빌드는 워크스페이스 설치와 함께 이동하며, 릴리스 아카이브는 독립적으로 검증된 의존성 클로저를 사용합니다.

부트스트랩 애플리케이션은 이 임포트 그래프를 사용합니다. `watch.directory`, `watch.include` 및 `watch.ignore`는 명령어 기반 애플리케이션의 파일 시스템 워처를 설정하며, 여기에 디렉터리를 추가해도 부트스트랩 애플리케이션의 임포트 그래프는 확장되지 않습니다. `dist`만 내보내는 패키지는 컴파일된 의존성이므로, 임포트되지 않은 `src`를 수정해도 컨슈머가 자동으로 다시 빌드되지 않습니다.

개발 설정을 적용하기 전에 격리된 픽스처에서 공유 라이브러리를 수정하고, 정의를 새로 읽어오는 작업과 애플리케이션 재빌드가 모두 정상 동작하는지 검증하세요. 릴리스 빌드가 성공했다고 해서 이 소스 경로가 검증되는 것은 아닙니다. 백엔드 업그레이드 후에도 기존 상주 오너가 호환되지 않는 정의 컴파일러를 계속 사용하고 있을 수 있습니다. `omnitron backend status`를 확인하여 해당 오너의 소스 경로를 검증하고, 다른 워크로드를 보존하는 검토된 전환 절차를 통해서만 교체하세요.

## 13. 스택별 이중 데이터베이스 배포 {#13-two-database-deploy-per-stack}

**사용 시기:** 충돌 없이 동일한 호스트에서 dev와 staging을 함께 실행할 때.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

두 스택이 나란히 실행됩니다. `omnitron stack start <project> dev`는 dev 스택을 실행하며, staging도 동일합니다. 두 스택은 어떠한 상태도 공유하지 않습니다.

## 14. RPC와 함께 웹훅 수신기 운영 {#14-webhook-receiver-alongside-rpc}

**사용 시기:** 이벤트를 푸시하는 서드파티 서비스(결제 제공업체, Git 플랫폼, SaaS 알림 등)와 연동할 때.

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

패턴: **빠르게 응답 확인하고, 비동기로 처리하세요.** 서드파티 웹훅 발신자는 타임아웃이 매우 짧습니다(보통 5초). 수 밀리초 내에 `200 OK`로 응답해야 재시도 목록에 오르지 않습니다.

## 함께 보기 {#see-also}

- [모범 사례](./best-practices.md) — 모든 레시피에 공통으로 등장하는 패턴
- [구성](./configuration.md) — 여기에서 사용된 모든 옵션
- [인프라](./infrastructure.md) — 선언적 프로비저닝
- [오케스트레이터](./orchestrator.md) — 오케스트레이터가 이 모든 것을 실행하는 방식
