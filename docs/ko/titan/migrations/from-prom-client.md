---
sidebar_position: 4
id: "ko/titan/migrations/from-prom-client"
slug: "/ko/docs/titan/migrations/from-prom-client"
title: "prom-client에서 전환하기"
description: "prom-client를 titan-metrics로 교체하기."
locale: "ko"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# prom-client에서 전환하기 {#from-prom-client}

이 가이드는 이미 `prom-client`를 사용 중이며 Titan의 인프로세스 계측과 시계열 저장소를 도입하려는 애플리케이션을 위한 문서입니다. `titan-metrics`는 자체 레지스트리를 사용하며, `prom-client`의 래퍼나 해당 API의 드롭인 대체 구현이 아닙니다. 텍스트 노출(exposition)은 선택 사항입니다. 기존 대시보드를 변경하기 전에 메트릭 이름, 단위, 버킷 경계, 레이블, 카운터 시맨틱을 먼저 확인하세요.

## 한눈에 보기 {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (DI로 제공되는 싱글톤)       |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (메트릭 세트가 다름) |
| 앱별 커스텀 레지스트리                   | 컬렉터 `appName`; 커스텀 샘플에는 명시적 `app` 레이블 사용           |
| (내장 스토리지 없음)                     | 기본값은 메모리; 영속성을 위해 SQL 어댑터 + 연결 + 스키마 사용 |
| (수동 정리)                          | `retention: { maxAge: '7d' }` (자동)      |
| (수동 노출 라우트)                 | 애플리케이션 HTTP 라우트; Netron RPC는 별도의 프로토콜임 |

## 나란히 비교하는 구체적 예제 {#a-side-by-side-concrete-example}

현재 HTTP 핸들러를 다음과 같이 계측하고 있다고 가정해 보겠습니다:

```typescript
// prom-client
import { Counter, Histogram, register, collectDefaultMetrics }
  from 'prom-client';

collectDefaultMetrics();

const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'HTTP requests',
  labelNames: ['route', 'status'],
});

const httpDuration = new Histogram({
  name: 'http_request_duration_ms',
  help: 'HTTP latency (ms)',
  labelNames: ['route'],
  buckets:    [5, 25, 100, 500, 2500],
});

app.post('/orders', async (req, res) => {
  const end = httpDuration.startTimer({ route: '/orders' });
  try {
    const order = await orders.create(req.body);
    res.json(order);
    httpRequests.inc({ route: '/orders', status: '200' });
  } catch (e) {
    httpRequests.inc({ route: '/orders', status: '500' });
    throw e;
  } finally { end(); }
});

app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});
```

Titan 예제에서는 명시적 카운터를 기록합니다. 메서드 실행 시간을 측정하려면 소요 시간을 파악하려는 작업 전후로 `recordTyped('histogram', ...)`을 사용하세요:

```typescript
// titan-metrics
import { Module, Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule, MetricsService, METRICS_SERVICE_TOKEN }
  from '@omnitron-dev/titan-metrics';

@Service('orders@1.0.0')
class OrdersService {
  constructor(
    @Inject(METRICS_SERVICE_TOKEN) private readonly metrics: MetricsService,
  ) {}

  @Public()
  async create(input: CreateOrder) {
    const order = await this.repo.create(input);
    // Custom metrics use recordTyped — there is no counter/histogram
    // option on @Metrics.
    this.metrics.recordTyped('counter', 'orders_processed_total', { app: 'orders-api', status: 'ok' }, 1);
    return order;
  }
}

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName:    'orders-api',
      collection: { enabled: true, process: true, system: false },
      storage:    { type: 'memory' },
    }),
  ],
  providers: [OrdersService],
})
class AppModule {}
```

:::note
`@Metrics()`는 `attachMetricsService(instance, service)`를 통해 인스턴스가 `MetricsService`에 연결된 후에만 기록합니다. `forRoot()`는 이 연결을 자동으로 처리하지 않습니다. 주입된 서비스를 사용하는 명령형 `recordTyped` 경로는 별도의 연결 작업 없이 바로 동작합니다.
:::

원시 Prometheus 텍스트가 필요한 경우:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## 단계별 마이그레이션 {#step-by-step-migration}

### 1. 모듈 설치 (`prom-client`는 당분간 유지) {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

아직 `prom-client`를 제거하지 마세요. 마지막 단계에서 제거합니다.

### 2. 모듈 부트스트랩 {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true`는 RSS, 힙, CPU, 업타임 등 `collectDefaultMetrics()`를 대체합니다. (이벤트 루프 지연은 내장되어 있지 않으므로 필요하면 직접 게이지를 등록하세요.)

### 3. 한 번에 하나의 메트릭씩 마이그레이션 {#3-migrate-one-metric-at-a-time}

기존의 각 counter / gauge / histogram에 대해 이에 상응하는 Titan 코드를 작성하세요:

```typescript
// Before
const userCreated = new Counter({
  name: 'users_created_total',
  help: 'Users created',
  labelNames: ['source'],
});
userCreated.inc({ source: 'web' });

// After
metrics.recordTyped('counter', 'users_created_total', { app: 'my-service', source: 'web' }, 1);
```

`recordTyped`는 표준 API로, 한 번의 호출로 Prometheus 레지스트리와 히스토리 큐를 함께 갱신합니다. 히스토리는 플러시(flush) 이후에 조회할 수 있으며, 커스텀 `app` 레이블은 명시적으로 지정해야 합니다. 카운터 히스토리에는 레지스트리의 누적값이 아니라 전달된 관측값이 저장됩니다.

### 4. 노출 라우트 마이그레이션 {#4-migrate-the-exposition-route}

```typescript
// Before
app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});

// After (HTTP)
app.get('/metrics', async (_req, res) => {
  res.type('text/plain; version=0.0.4').end(await metrics.getPrometheusText());
});

// After (via Netron RPC — what the Omnitron console reads)
// MetricsRpcService (Netron service name 'OmnitronMetrics') is NOT
// auto-registered by the module — expose it yourself, constructing it
// with the injected MetricsService.
```

### 5. `prom-client` 제거 {#5-drop-prom-client}

모든 `Counter` / `Gauge` / `Histogram`을 제거한 후에는 다음과 같이 패키지를 삭제합니다:

```bash
pnpm remove prom-client
```

## 명명 규칙 {#naming-conventions}

`prom-client`는 `snake_case`를 사용합니다. **`titan-metrics`는 메트릭 이름을 정규화하지 않습니다.** `getPrometheusText()`는 등록한 이름을 그대로 출력합니다. Prometheus 메트릭 이름에는 `[a-zA-Z0-9_:]`만 사용할 수 있으므로, `users.created.total`처럼 점이 포함된 이름은 그대로 출력되어 **유효하지 않은** 노출 결과를 생성합니다.

호출 지점에서 `snake_case`를 사용하세요:

| 기록한 이름              | Prometheus 노출 결과        |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

내장 컬렉터들도 이미 이 규칙을 따르고 있습니다(`rpc_requests_total`, `heap_used_bytes`, …). 커스텀 메트릭이 문제없이 스크래핑되도록 동일한 규칙을 맞춰 주세요.

## 레이블 {#labels}

`prom-client`와 동일한 권장 사항이 적용됩니다: 레이블 카디널리티를 낮게 유지하세요.

- **권장:** `tier`, `region`, `status`, `route`, `version`.
- **비권장:** `userId`, `requestId`, `email` — 값마다 새로운 시계열이 생성됩니다.

`titan-metrics`는 높은 카디널리티의 레이블도 그대로 수용하므로 스토리지 백엔드가 가득 찰 수 있습니다. 호출 지점에서 일관되게 관리해야 합니다.

## 히스토그램 {#histograms}

`prom-client`에서는 히스토그램마다 버킷을 개별 설정할 수 있지만, `titan-metrics`는 **레지스트리 전체**에 하나의 버킷 세트를 적용합니다. `recordTyped('histogram', …)`는 레지스트리에 구성된 버킷(커스텀 `buckets` 배열로 생성하지 않은 경우 기본 세트)을 기준으로 기록하며, 호출별 버킷 인자는 제공되지 않습니다.

보통 5~10개의 버킷이 적절합니다. 각 버킷은 별도의 시계열이 되므로 버킷을 과도하게 나누면 실질적인 비용이 발생합니다.

## 기본 메트릭 {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (레지스트리는 모듈이 관리하므로 전달할 대상 없음) |
| heap / RSS / CPU / uptime      | `collection.process`를 통해 포함되며 `collection.interval`(기본값 5s) 주기로 샘플링됨. 이벤트 루프 지연 / GC / FD는 내장되어 있지 않음. |

## 영속성 — `prom-client`가 지원하지 않는 기능 {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics`는 고정된 5초 주기로 샘플을 스토리지 백엔드에 플러시합니다. 이를 통해 앱 내부에서 메트릭을 직접 조회할 수 있습니다:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

활용 사례:

- Prometheus 없이 구성하는 **운영자 콘솔**
- 자체 메트릭을 읽어 동작하는 **자동 성능 저하(auto-degradation) 로직**
- 애플리케이션이 소유한 Kysely 연결 및 스키마와 함께 `PostgresMetricsStorage`를 제공하여 구현하는 **공유 SQL 히스토리**. `storage.type`은 URL이나 자동 플릿 복제 설정이 아닙니다.

`'memory'` 백엔드는 크기가 제한되어 있으며 휘발성입니다. 여전히 CPU와 메모리를 소비하며, 링(ring) 제한이 독립적인 레지스트리의 레이블 카디널리티까지 제한하지는 않습니다.

## 차이점 {#whats-different}

- **분리된 레지스트리와 히스토리.** DI는 모듈용 서비스를 제공하며, 호출자가 독립적인 `MetricsRegistry` 인스턴스를 직접 생성할 수도 있습니다. `appName`은 레지스트리 네임스페이스를 생성하거나 커스텀 샘플의 레이블을 다시 지정하지 않습니다.
- **타입 지정 빌더 대신 `recordTyped` 사용.** 코드가 간결해지고 사전 선언 객체가 줄어들지만, 레이블 세트가 선언과 일치하는지 컴파일 타임에 보장받지 못합니다.
- **`@Metrics()` 데코레이터**는 Netron 메서드를 고정된 `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total` 세트로 자동 계측합니다. 선택적 메서드 레이블 문자열만 인자로 받으며 `attachMetricsService`가 필요합니다. 이 데코레이터는 레지스트리 메트릭만 기록하며 히스토리는 기록하지 않습니다. `collection.rpc: true`는 이 데코레이터나 미들웨어를 설치하지 않습니다.

## 참고 항목 {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — 전체 레퍼런스
- [모범 사례 / 관측 가능성](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — 오프라인/엣지 배포 환경을 위한 저장 후 전달(store-and-forward) 전송
