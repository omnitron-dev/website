---
sidebar_position: 13
id: "ko/omnitron/recipes"
slug: "/ko/docs/omnitron/recipes"
title: "레시피"
description: "자주 쓰이는 멀티 프로세스 패턴을 위한 단계별 해결 방법을 안내합니다."
locale: "ko"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# 레시피 {#recipes}

프로덕션 환경에서 반복적으로 등장하는 운영 형태에 맞게 그대로 복사해 응용할 수 있는 패턴들입니다. 각 레시피에서는 토폴로지, 이를 구현하는 `defineSystem` 구성 형태, 그리고 알아두면 유용한 주의사항을 다룹니다.

전체 예제에서는 범용적인 이름을 사용하므로, 도메인에 맞게 이름을 바꾸어 적용하세요.

## 1. 스트림 기반 팬인(수집 → 집계 → 서빙) {#1-stream-based-fan-in-ingest--aggregate--serve}

**적용 시점:** 다수의 외부 소스(거래소 WebSocket, IoT 센서, 파트너 API 등)에서 실시간 데이터가 유입되며, 저장 및 서빙 전에 집계가 필요한 경우.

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

각기 명확한 역할을 담당하는 네 개의 `IProcessEntry`로 구성됩니다:

- **`collector`** — 하나의 프로세스가 모든 외부 WS 연결을 유지하며 원시 틱 데이터를 Redis 스트림에 게시합니다. 단일 인스턴스로 실행합니다(여러 파드가 동일한 거래소 WS를 중복 연결하는 상황은 피해야 합니다).
- **`stream-aggregator`** — 스트림을 소비하고 VWAP / 심볼별 롤업을 계산해 Postgres와 캐시에 기록합니다. 컨슈머 그룹과 함께 단일 인스턴스로 시작하면 이후 인스턴스를 추가해 손쉽게 수평 확장할 수 있습니다.
- **`ohlcv-aggregator`** — CPU 집약적인 캔들 생성(5m / 1h / 1d)을 처리합니다. P2C 부하 분산이 적용된 N개의 워커 풀로 구성합니다.
- **`http`** — 공개 읽기 API와 `topology.access`를 통해 ohlcv 풀에 작업을 디스패치하는 `@Cron` 트리거를 담당합니다.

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
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

앱은 `dependsOn`의 역순으로 중지되며(`defineSystem().shutdown.priority`는 현재 `stopAll()`에서 사용되지 않음), 이 앱 내부의 프로세스들은 종료 전에 활성 연결과 풀을 드레인합니다.

### pub/sub 대신 Redis 스트림을 사용하는 이유 {#why-redis-streams-not-pubsub}

- **영속성(Durability)** — `XADD`는 데이터를 영속화하므로, 구독자가 연결이 끊기더라도 마지막으로 확인 응답(ack)을 보낸 ID부터 이어서 처리할 수 있습니다.
- **컨슈머 그룹** — 여러 aggregator 파드가 최소 한 번(at-least-once) 전달 보장으로 작업을 나누어 처리할 수 있습니다.
- **재처리(Replay)** — 이전 스트림 ID부터 aggregator를 다시 실행해 디버깅할 수 있습니다.

pub/sub은 fire-and-forget 방식이므로 캐시 무효화에는 적합하지만, 유실되어서는 안 되는 원시 데이터에는 적합하지 않습니다.

### 주의사항 {#gotchas}

- **단일 collector 프로세스 유지.** collector를 `instances: 2`로 확장하면 두 프로세스 모두 동일한 거래소에 연결하게 되어 속도 제한(rate limit)에 걸리거나 중복 틱을 수신하게 됩니다.
- **스트림 적체(Backlog).** aggregator의 처리가 뒤처지면 결국 `XADD`가 실패하거나 스트림이 무한정 커질 수 있습니다. 스트림 길이(`XLEN`)를 모니터링하고 프로듀서 측에 `MAXLEN ~` 트리밍 상한을 설정하세요.
- **롤링 재시작 시 컨슈머 그룹 ID 충돌.** 리밸런싱이 깔끔하게 이루어지도록 고정된 컨슈머 ID를 사용하세요. Omnitron은 관리 대상 모든 프로세스에 `OMNITRON_APP_NAME`(스택 모드에서는 `OMNITRON_PROJECT` / `OMNITRON_STACK` 추가)을 주입하므로, 부팅마다 생성되는 무작위 값 대신 이 환경 변수들로부터 컨슈머 ID를 파생하세요. (인스턴스별 `OMNITRON_INSTANCE_ID`는 제공되지 않으며 풀 인스턴스는 환경 변수로 개별 식별할 수 없으므로, 이 역시 스트림 컨슈머를 단일 인스턴스로 유지해야 하는 또 다른 이유입니다.)

## 2. P2C 부하 분산을 적용한 CPU 집약적 워커 풀 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**적용 시점:** 요청 경로에서 비용이 큰 CPU 작업(이미지 변환, 비디오 트랜스코딩, ZK 증명 생성, ML 추론, 캔들 집계 등)을 처리해야 하는 경우.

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

오케스트레이터의 로드 밸런서는 **power-of-two-choices(P2C)** 알고리즘을 사용합니다. 무작위로 워커 2개를 고른 뒤 부하가 더 적은 쪽으로 요청을 디스패치합니다. 계산 비용이 적으면서도 거의 최적에 가까운 분산을 달성하며, 편향된 부하 상황에서도 라운드 로빈보다 우수한 성능을 보입니다.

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

### 주의사항 {#gotchas-1}

- **워커는 호출 간 무상태(stateless)여야 합니다.** 풀 디스패치는 임의의 워커를 선택하므로, 한 요청이 다음 요청을 위해 워커 메모리에 상태를 저장하면 일관성이 깨집니다.
- **워커당 높은 부팅 비용.** N개의 포크(fork)는 Sharp / Tensorflow 등 인프로세스 모듈의 사본도 N개 생성됨을 의미하며, RAM 사용량이 그에 비례해 증가합니다. `instances` 수를 적절히 산정하세요.
- **`topology.access`는 필수입니다.** 이 설정이 없으면 워커 서비스에 대한 `queryInterface`가 아무것도 반환하지 않아, http 프로세스가 조용히 인프로세스 작업으로 폴백하게 되고 워커 풀은 계속 유휴 상태로 남게 됩니다.

## 3. 스케줄러가 트리거한 작업을 풀로 디스패치하기 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**적용 시점:** 주기적인 CPU 작업(야간 캔들 생성, 리포트 롤업, 캐시 사전 워밍 등)을 수행해야 하는 경우.

### 토폴로지 {#topology-2}

스케줄러는 http 프로세스(또는 상시 실행되는 다른 프로세스)에서 동작하며, `topology`를 통해 형제 풀로 작업을 디스패치합니다.

```typescript
// In the http process (which holds the scheduler):
import { Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron(CronExpression.EVERY_5_MINUTES)              // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron(CronExpression.EVERY_HOUR)                   // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron`과 `CronExpression`은 `@omnitron-dev/titan-scheduler`에서 임포트합니다(핵심 `@omnitron-dev/titan` 데코레이터와 별도 패키지입니다). `CronExpression`은 표준 5필드 및 6필드 사전 정의 스케줄(예: `CronExpression.EVERY_5_MINUTES`, `CronExpression.EVERY_HOUR`)로 구성된 타입드 유니온입니다.

핵심 패턴은 **상시 실행 프로세스가 스케줄을 보유하고, 풀은 실제 작업을 실행하는 것**입니다. 이를 통해 http 이벤트 루프는 디스패치만 담당해 응답성을 유지하고, 풀은 요청 트래픽과 격리된 상태로 작업을 처리할 수 있습니다.

### 주의사항 — 스케줄러 호스트의 `instances > 1` 설정 {#gotcha--instances--1-on-the-scheduler-host}

http 프로세스 자체가 풀로 실행되는 경우(`instances: 4`), `@Cron`이 틱마다 4번 실행됩니다. 이를 방지하려면 다음 중 하나를 선택하세요:

- 스케줄러를 전용 단일 인스턴스 프로세스에서 실행하거나,
- 분산 락이 적용된 `titan-scheduler.persistence`를 사용해 틱당 하나의 인스턴스만 실행되도록 구성합니다.

## 4. HTTP RPC와 함께 동작하는 WebSocket 실시간 앱 {#4-websocket-realtime-app-alongside-http-rpc}

**적용 시점:** 요청/응답 방식의 RPC와 실시간 푸시(채팅, 알림, 대시보드 등)를 모두 제공해야 하는 모든 앱.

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

하나의 프로세스가 두 전송 계층을 모두 제공하므로, 클라이언트는 세션 패턴에 맞는 방식을 선택해 사용할 수 있습니다. 게이트웨이는 `/api/realtime/`을 `:3005`로, `/ws/`를 `:3006`으로 라우팅합니다.

### 게이트웨이 설정 예시 {#gateway-snippet}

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

`proxy_read_timeout 7d` 설정을 통해 장시간 유지되는 연결이 게이트웨이 유휴 타임아웃으로 끊어지지 않도록 보호할 수 있습니다.

### 주의사항 {#gotchas-2}

- **WS 인증**은 **업그레이드 요청** 시점에만 실행됩니다. 토큰이 갱신된 후에는 기존 소켓에서 재인증을 시도하지 말고, WS 연결을 닫고 다시 여는 것이 가장 안전한 패턴입니다.
- **스티키 세션(Sticky session)**은 실시간 서비스를 여러 파드로 확장할 때 필요합니다. 스티키 로드 밸런서를 사용하거나 사용자 ID 해시 기준으로 라우팅하세요.
- **`realtime` 포트와 `http` 포트를 파드 간에 공유하지 마세요.** WS 연결은 반드시 해당 사용자의 소켓을 보유한 파드로 전달되어야 합니다.

## 5. 다단계 입금 / 정산 파이프라인 {#5-multi-step-deposit--settlement-pipeline}

**적용 시점:** 여러 프로세스 또는 외부 시스템에 걸쳐 진행되는 워크플로(결제 처리, 공급망 단계 처리, 다단계 ML 파이프라인 등).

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
shutdown: { timeout: 10_000, drainConnections: true },
```

워커는 `critical: false`로 설정되어 있어 워커가 없더라도 앱이 크래시/비정상 상태로 표시되거나 슈퍼바이저가 에스컬레이션하지 않습니다. 실패한 입금 건은 메트릭을 통해 드러나며 다음 폴링 주기에 재시도됩니다.

### 별도의 워커 프로세스로 분리하는 이유 {#why-a-separate-worker-process}

- **크래시 격리.** 잘못된 멤풀 항목이 워커를 종료시키더라도 http 인터페이스에는 영향을 주지 않으며, 크래시 재시작 시 `http`를 재시작하지 않고 `deposit-worker`만 개별적으로 복구합니다.
- **독립적인 관측성.** 워커 로그를 별도로 필터링할 수 있고, 메트릭에도 워커별 태그가 부여됩니다.
- **롤링 앱 리로드.** `omnitron reload ledger`는 `ProcessSupervisor`를 통해 각 자식 프로세스를 순차적으로 재시작합니다(`omnitron restart <app>`은 개별 하위 프로세스 이름이 아니라 `ledger`와 같은 최상위 등록 앱을 대상으로 동작한다는 점에 유의하세요).

## 6. 이미지 변환을 지원하는 오브젝트 스토리지 {#6-object-storage-with-image-transforms}

**적용 시점:** 사용자가 업로드한 미디어를 서빙하고 온디맨드 변환(리사이즈, 포맷 변환, 워터마킹 등)을 적용하는 모든 서비스.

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

### 주의사항 {#gotchas-3}

- **커스텀 라우트는 RPC 인증을 우회할 수 있습니다.** 위 예제에서는 명시적으로 `assertAccess('read')`를 호출합니다. 이를 빠뜨리지 마세요. 비공개 데이터가 유출된 "공개 미리보기" 라우트 사고는 역사적으로 매우 흔합니다.
- **`maxRequestSize: '10gb'`**는 Node 기본값이 현실적이지 않은 대표적인 설정 중 하나입니다. 필요한 경우 명시적으로 지정하세요.
- **응답은 스트리밍으로 처리하세요.** 변환된 이미지를 메모리에 버퍼링하지 말고 `Response.body`로 직접 파이핑하세요.

## 7. RLS를 통한 테넌트별 데이터 격리 {#7-per-tenant-data-isolation-via-rls}

**적용 시점:** 하나의 Postgres 인스턴스에 여러 테넌트의 데이터를 함께 저장하면서 애플리케이션 수준에서 격리를 강제하는 멀티 테넌트 SaaS.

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

팬아웃 내의 모든 백엔드가 **동일한** 호출 래퍼를 사용하므로, 호출이 http, websocket, 또는 서비스 간 통신 중 어떤 경로로 들어오든 정책이 일관되게 적용됩니다.

### 관리자 작업을 위한 RLS 우회 {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()`는 의도적으로 눈에 잘 띄도록 설계되어 코드 리뷰 diff에 그대로 드러납니다. 감사 시 이 데코레이터를 검색해 점검하세요.

## 8. 핫 리로드 가능한 점검 모드 {#8-hot-reloadable-maintenance-mode}

**적용 시점:** 예정된 점검 시간, 긴급 대응, 또는 우아한 성능 저하(graceful degradation)가 필요한 경우.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

스택이 관리하는 점검 시간대에는 내장 스택 점검 명령을 사용하세요(또는 다른 테넌트에 영향을 주지 않고 특정 테넌트만 차단하려면 [호스트 소유 공개 인그레스](./infrastructure.md#host-owned-public-ingress)를 통해 `[{ "path": "/", "deny": 503 }]`를 게시하세요):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

데몬 재시작이나 로드 밸런서 재구성 없이 즉시 전환됩니다.

## 9. Onion 라우팅 기반 운영자 콘솔 {#9-onion-routed-operator-console}

**적용 시점:** 공개 DNS / TLS에 노출되어서는 안 되는 민감한 운영자 인터페이스(관리자 웹앱, 인시던트 대시보드 등).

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

`omnitron tor`는 tor 컨테이너가 부트스트랩된 후(보통 30–90초 소요) `.onion` 주소를 출력합니다. 키는 영구 볼륨에 저장되므로 재시작 후에도 동일한 주소가 유지됩니다.

이는 심층 방어(defence in depth) 수단으로 RBAC을 대체하지는 않지만, 운영자 인터페이스를 공개 스캐닝 대상에서 완전히 제거해 줍니다.

## 10. 토폴로지를 통한 앱 내부 프로세스 메시 {#10-cross-app-service-mesh-via-topology}

**적용 시점:** 하나의 애플리케이션을 특화된 프로세스들(예: HTTP 게이트웨이 프로세스와 스케일링된 워커 풀)로 분할하고, 수동 URL이나 포트 지정 없이 서로의 Netron 서비스를 호출해야 하는 경우.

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

내부적으로 Omnitron은 이 애플리케이션 실행을 위한 전용 Netron 네임스페이스와 Unix 소켓(`rpc.sock`)을 생성합니다. `http` 프로세스는 `createToken('topology:PriceFeed')` 아래 DI를 통해 로드 밸런싱된 프록시를 주입받습니다.

:::note{title="애플리케이션 경계"}
`topology.expose`와 `topology.access`는 **단일 애플리케이션 실행 내부에서만** 해석됩니다(`ApplicationTopology`가 각 애플리케이션의 버스를 격리합니다 — [애플리케이션 서비스 격리](./topology.md#application-service-isolation)를 참고하세요). *다른* 애플리케이션이 호스팅하는 서비스를 호출하려면, 설정된 Netron HTTP/WebSocket 엔드포인트(`netron.connect(...)`)로 명시적으로 연결하거나 인프라를 통해 데이터를 공유해야 합니다.
:::

## 11. 공유 인프라 기반 앱별 데이터베이스 구성 {#11-per-app-database-with-shared-infrastructure}

**적용 시점:** 인프라가 무분별하게 늘어나는 것을 막으면서 앱별 데이터 격리가 필요한 경우.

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

Omnitron은 두 `database: true` 선언을 모두 인식해 Postgres 컨테이너 하나를 프로비저닝하고, 그 안에 `ledger` 데이터베이스와 `media` 데이터베이스를 생성한 뒤, 각 앱에 올바른 데이터베이스 이름이 포함된 `DATABASE_URL`을 주입합니다.

각 앱은 환경 변수에서 자신의 `DATABASE_URL`을 읽을 뿐 다른 앱의 존재를 전혀 알지 못합니다. 백업 시에도 다른 데이터베이스에 영향을 주지 않고 특정 데이터베이스만 대상으로 지정할 수 있습니다.

## 12. 공유 워크스페이스 종속성을 사용한 개발 핫 리로드 {#12-dev-hot-reload-with-shared-workspace-deps}

**사용 시기:** 애플리케이션과 공유 라이브러리를 소스 코드에서 함께 개발하는 모노레포 환경일 때 사용합니다.

프로젝트 설정을 기준으로 상대 경로를 사용하여 소스 진입점을 지정합니다:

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

부트스트랩 컴파일러와 애플리케이션 번들러는 동일한 패키지 해석 정책을 사용해야 합니다. TypeScript 워크스페이스 진입점은 상대 임포트와 데코레이터를 포함하여 컴파일된 임포트 그래프에 포함됩니다. 컴파일된 패키지와 Node 내장 모듈은 외부(external)로 유지됩니다. 그러면 Esbuild가 임포트된 워크스페이스 소스의 변경 사항을 감지하고 영향을 받는 애플리케이션을 다시 빌드하므로, 소스를 내보내는 패키지에 대해 별도의 두 번째 라이브러리 감시자(watcher)가 필요하지 않습니다.

공유 라이브러리는 자체 종속성에 대한 소유권을 유지합니다. 공유 라이브러리가 해당 라이브러리에서만 선언된 컴파일된 패키지를 임포트하는 경우, 런타임 빌드는 해당 정확한 해석 결과와 버전을 유지해야 합니다. 애플리케이션은 번들된 개발 진입점을 로드하기 위한 목적만으로 해당 종속성을 중복 선언해서는 안 됩니다. 생성된 로컬 빌드는 워크스페이스 설치와 함께 이동하며, 릴리스 아카이브는 독립적으로 검증된 종속성 클로저를 사용합니다.

부트스트랩 애플리케이션은 이 임포트 그래프를 사용합니다. `watch.directory`, `watch.include` 및 `watch.ignore`는 명령 기반 애플리케이션의 파일 시스템 감시자를 구성하므로, 여기에 디렉터리를 추가해도 부트스트랩 애플리케이션의 임포트 그래프가 확장되지는 않습니다. `dist`만 내보내는 패키지는 컴파일된 종속성이며, 임포트되지 않은 `src`를 편집하더라도 소비 애플리케이션이 자동으로 다시 빌드되지 않습니다.

개발 구성을 승인하기 전에 격리된 픽스처에서 공유 라이브러리를 변경하고 새로운 정의 읽기와 애플리케이션 리빌드가 모두 정상 작동하는지 확인하십시오. 성공적인 릴리스 빌드만으로는 이 소스 경로를 검증할 수 없습니다. 백엔드 업그레이드 이후에도 이전에 상주하던 오너(resident owner)가 여전히 호환되지 않는 정의 컴파일러를 사용하고 있을 수 있습니다. `omnitron backend status`를 점검하여 해당 오너의 소스 경로를 검증하고, 다른 워크로드를 보존하는 검토된 전환 절차를 통해서만 교체하십시오.

## 13. 스택별 이중 데이터베이스 배포 {#13-two-database-deploy-per-stack}

**사용 시기:** 충돌 없이 동일한 호스트에서 dev와 staging을 함께 실행할 때 사용합니다.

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

두 스택은 나란히 함께 실행됩니다. `omnitron stack start <project> dev`는 dev 스택을 실행하며, staging도 동일하게 실행됩니다. 두 스택은 어떠한 상태도 공유하지 않습니다.

## 14. RPC와 함께 실행하는 웹훅 수신기 {#14-webhook-receiver-alongside-rpc}

**사용 시기:** 이벤트를 푸시하는 서드파티 서비스(결제 제공업체, git 플랫폼, SaaS 알림 등)와 연동할 때 사용합니다.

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

패턴: **빠르게 수신 확인하고 비동기로 처리합니다.** 서드파티 웹훅 발신자는 타임아웃 기준이 엄격하므로(대개 5초) 밀리초 단위로 `200 OK`를 응답하면 재시도 목록에 오르는 것을 방지할 수 있습니다.

## 참고 항목 {#see-also}

- [모범 사례](./best-practices.md) — 모든 레시피에 공통으로 나타나는 패턴
- [구성](./configuration.md) — 여기서 사용된 모든 옵션
- [인프라](./infrastructure.md) — 선언적 프로비저닝
- [오케스트레이터](./orchestrator.md) — 오케스트레이터가 이 모든 것을 실행하는 방식
