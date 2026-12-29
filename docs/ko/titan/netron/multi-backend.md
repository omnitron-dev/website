---
sidebar_position: 6
id: "ko/titan/netron/multi-backend"
slug: "/ko/docs/titan/netron/multi-backend"
title: "다중 백엔드"
description: "하나의 클라이언트, 여러 서버 — 풀, 장애 조치, 메서드 수준 라우팅."
locale: "ko"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# 다중 백엔드 {#multi-backend}

`MultiBackendClient`는 여러 서버로 요청을 분산(fan-out)하는 Netron 클라이언트입니다. 단일 백엔드 클라이언트와 동일한 인터페이스를 제공하며, 백엔드 선택은 내부에서 처리됩니다. `@omnitron-dev/titan/netron/multi-backend`에서 내보내지며, 옵션 형태는 `packages/titan/src/netron/multi-backend/types.ts`의 `MultiBackendClientOptions` 인터페이스입니다.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

다음과 같은 경우에 사용합니다.

- **읽기 복제본.** 읽기는 복제본 간에 라운드 로빈으로 분산하고, 쓰기는 기본(primary) 서버로 보냅니다.
- **샤딩된 백엔드.** 요청 키(사용자 ID, 테넌트 ID)에 따라 라우팅합니다.
- **장애 조치 대상.** 정상 백엔드가 트래픽을 처리하고, 비정상 백엔드는 제외되었다가 프로브가 성공하면 다시 복귀합니다.

## 최소 예제 {#the-minimal-example}

모든 백엔드에는 고유한 `id`와 `url`이 필요합니다.

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

`MultiBackendClient`의 라이프사이클 및 토폴로지 메서드에는 `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()`, `getBackendStatuses()`가 포함됩니다. 클라이언트는 `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, `'failover'` 이벤트를 발생시킵니다.

호출이 실패하고 `failover`가 켜져 있으면(기본값) 클라이언트는 다른 백엔드에서 재시도합니다(최대 `maxFailoverAttempts`, 기본값 2).

## 전략 {#strategies}

로드 밸런싱 전략은 `LoadBalancingStrategy`(`types.ts`의 `LoadBalancingStrategy`)이며, 라우트(`router.routes[].strategy`) 또는 `router.defaultStrategy`(기본값 `round-robin`)로 설정합니다. 라우터는 `ServiceRouter.selectBackend`에서 이를 기준으로 분기합니다.

| 전략                 | 동작                                                   |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | 백엔드를 순서대로 고르게 순회합니다(기본값)            |
| `random`             | 무작위로 백엔드를 선택합니다                           |
| `least-connections`  | 활성 연결 수가 가장 적은 백엔드로 전송합니다           |
| `weighted`           | `BackendConfig.weight`(`BackendStatus.weight`에 전달됨)를 사용한 가중 무작위 선택입니다. 설정하지 않으면 기본값 `1`이며, `<= 0`으로 명시하면 가중치 `0`으로 트래픽을 드레인하고 총 가중치가 `<= 0`인 경우에만 균등 무작위 선택으로 폴백합니다 |

유형과 분기 로직에서 허용되는 값은 이 네 가지뿐입니다. `sticky`, `least-busy`, `primary` 전략은 없으며 `stickyKey`/`sessionAffinity` 훅도 없습니다. "Primary/fallback" 의미는 전략 이름이 아니라 라우트의 `backends`와 `fallback` 목록(`ServiceRouter`의 라우트 `backends`/`fallback` 처리)을 통해 표현합니다.

## 서비스 수준 라우팅 규칙 {#service-level-routing-rules}

라우팅은 메서드가 아니라 **서비스 이름**(`*` 와일드카드 지원)을 기준으로 매칭됩니다. `router.routes` 아래에서 설정합니다.

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

라우트는 백엔드 **id**를 대상으로 합니다. 기본 `backends`를 사용할 수 없을 때 `fallback` id를 시도합니다. 로컬 백엔드를 우선 선택한 뒤 다른 리전으로 폴백하려면 `router.localityAware: true`와 함께 `router.clientRegion` 및 백엔드별 `BackendConfig.region`을 설정합니다. 특정 백엔드로 라우팅을 강제하려면 호출별 `context.backendId`를 전달합니다. 메서드별로 읽기와 쓰기를 분리하려면 별도의 서비스(예: `orders`와 `orders-read`)로 노출하고 서비스별로 라우팅합니다.

## 상태 모니터링 {#health-monitoring}

상태 확인 옵션은 중첩된 `health` 객체가 아니라 **평탄한(flat)** 최상위 필드(`types.ts`의 `MultiBackendClientOptions`)입니다.

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

확인별 `timeoutMs` 필드는 없습니다. 라우터는 선택하기 전에(`ServiceRouter`에서 선택 전) `health`가 `'unhealthy'`인 모든 백엔드를 필터링하므로, 비정상 백엔드는 순환 대상에서 제외됩니다. 풀은 해당 백엔드를 계속 폴링하며, 연속 성공 횟수가 `healthyThreshold`에 도달하면 다시 순환 대상에 포함됩니다.

## 장애 조치 {#failover}

`failover`는 옵션 객체가 아니라 **불리언**(기본값 `true`)이며, `maxFailoverAttempts`(기본값 2)가 재시도 횟수를 제한합니다.

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

장애 조치 루프(`MultiBackendClient` 장애 조치 루프의 catch 블록)는 발생한 **모든** 오류에 대해 재시도합니다. `retriableErrors` 분류 훅이 없으므로 catch 블록은 재시도 전에 오류를 검사하지 않습니다. 다만 서킷 브레이커가 열린(`isCircuitClosed`) 후보는 건너뜁니다. 단일 호출에서 장애 조치를 완전히 비활성화하려면 요청별 `hints.noFailover`(`hints.noFailover`)를 사용할 수 있습니다.

장애 *격리*를 위해서는 **서킷 브레이커**(`types.ts`의 `circuitBreaker`)를 설정합니다. 이것이 문제가 있는 백엔드를 차단하는 실질적인 메커니즘입니다. 서킷 브레이커는 백엔드별 실패를 추적하고 closed → open → half-open 상태로 전환합니다(`recordFailure` / `isCircuitClosed`).

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

`window` 내의 실패만 `threshold`에 합산되며, 오래된 실패는 만료됩니다. half-open 상태에서 한 번 성공하면 서킷이 닫히고 이력이 초기화됩니다. 즉, 서킷 브레이커는 실패 *빈도*를 측정하므로 60초 윈도우에서 1분 간격으로 3번 실패하면 동시에 겹치지 않아 서킷은 닫힌 상태를 유지합니다.

## 연결 모델 {#connection-model}

크기가 지정된 연결 풀은 없습니다. `BackendPool`은 백엔드 id당 하나의 `BackendClient`(`BackendPool`)를 유지하며, 각 `BackendClient`는 백엔드의 `transport` 필드에 따라 단일 `HttpTransportClient` *또는* 단일 `WebSocketConnection`(`BackendClient`) 중 최대 하나의 트랜스포트만 보유합니다. 백엔드별 `pool: { min, max, idleTimeoutMs }`는 실제 옵션이 아닙니다.

## 관측성 {#observability}

호출별 지연 시간과 선택된 백엔드를 추적합니다(정확한 메트릭 형태는 사용 중인 메트릭 계층에 따라 다르며, 아래는 예시입니다).

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

불균형한 트래픽, 느린 백엔드 또는 놓친 장애 조치 이벤트를 포착하는 데 유용합니다.

## MultiBackend를 사용하지 말아야 할 때 {#when-not-to-use-multibackend}

- **백엔드가 하나뿐인 경우.** 단일 피어에 연결(`netron.connect(url)` → `queryInterface`)하는 것이 더 간단합니다.
- **리전 간 라우팅.** 한 리전의 클라이언트가 다른 리전으로 직접 라우팅하면 왕복 지연 시간이 추가되며, 이는 리전 로드 밸런서가 더 잘 숨겨줍니다. 다중 백엔드 로직은 LB에 두세요.
- **상태 유지 세션.** WebSocket 연결은 세션 상태를 유지합니다. 다중 백엔드 클라이언트는 세션 도중에 다시 라우팅할 수 있어 상태가 깨질 수 있습니다. 상태 유지 세션의 경우 단일 백엔드에 고정하세요.

## 안티패턴 {#anti-patterns}

- **트래픽이 많은 전체 서비스를 하나의 백엔드로 라우팅.** 트래픽이 높은 서비스를 단일 백엔드 id에 고정하는 라우트는 부하 분산의 이점을 포기하게 됩니다. 사용량이 많은 서비스에는 `round-robin` / `least-connections`와 함께 여러 백엔드를 할당하세요.
- **지나치게 민감한 `unhealthyThreshold`.** 단 한 번의 실패만으로 백엔드를 비정상으로 표시하면 일시적인 노이즈에 취약합니다. 기본값인 3이 적절한 기준이며, 네트워크가 매우 불안정한 경우 값을 높이세요.
- **애플리케이션 오류를 가리기 위해 장애 조치에 의존.** 현재 장애 조치는 모든 오류에 대해 재시도하므로, 결정론적 애플리케이션 오류는 모든 백엔드에 대해 재시도한 후에도 결국 실패합니다. 인프라 장애에는 서킷 브레이커를 사용하고, 4xx 계열 오류를 덮기 위해 장애 조치에 의존하지 마세요.
