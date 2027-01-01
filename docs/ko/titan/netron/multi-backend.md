---
sidebar_position: 6
id: "ko/titan/netron/multi-backend"
slug: "/ko/docs/titan/netron/multi-backend"
title: "멀티 백엔드"
description: "하나의 클라이언트로 여러 서버 연결 — 풀, 페일오버, 메서드 수준 라우팅."
locale: "ko"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# 멀티 백엔드 {#multi-backend}

`MultiBackendClient`는 여러 서버로 요청을 분산(fan-out)하는 Netron 클라이언트입니다. 단일 백엔드 클라이언트와 동일한 인터페이스를 제공하며, 백엔드 선택은 내부적으로 처리됩니다. `@omnitron-dev/titan/netron/multi-backend`에서 내보내며, 옵션 형태는 `packages/titan/src/netron/multi-backend/types.ts`의 `MultiBackendClientOptions` 인터페이스입니다.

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
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

다음과 같은 경우에 사용합니다:

- **읽기 복제본(Read replicas).** 복제본 간에 읽기를 라운드 로빈으로 분산하고, 쓰기는 프라이머리로 보냅니다.
- **샤딩된 백엔드(Sharded backends).** 요청 키(사용자 ID, 테넌트 ID)를 기준으로 라우팅합니다.
- **페일오버 대상(Failover targets).** 정상 상태의 백엔드가 트래픽을 처리하고, 비정상 백엔드는 제외되었다가 프로브(probe)가 성공하면 다시 복귀합니다.

## 최소 예제 {#the-minimal-example}

모든 백엔드에는 고유한 `id`와 `url`이 필요합니다:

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

`MultiBackendClient`의 생명주기 및 토폴로지 메서드에는 `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()`, `getBackendStatuses()`(각 `BackendStatus`는 `draining`과 `inFlight`를 노출합니다)가 있습니다. 클라이언트는 `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, `'failover'` 이벤트를 발생시킵니다.

기본적으로 모든 호출(`client.service<T>()`를 통한 호출 포함)은 `failover`가 `true`인 경우에도 **한 번만 시도**합니다. 페일오버는 `failover: true`이면서 **동시에** 개별 호출이 `hints: { idempotent: true }`로 옵트인하고(`hints.noFailover: true`가 설정되지 않음) 있는 경우에만 실행되며, 최대 `maxFailoverAttempts`(기본값 2)회까지 시도합니다.

## 전략 {#strategies}

로드 밸런싱 전략은 `LoadBalancingStrategy`(`types.ts`의 `LoadBalancingStrategy`)이며, 라우트(`router.routes[].strategy`) 또는 `router.defaultStrategy`(기본값 `round-robin`)로 설정합니다. 라우터는 `ServiceRouter.selectBackend`에서 이 전략에 따라 요청을 분배합니다:

| 전략 | 동작 |
| --- | --- |
| `round-robin` | 백엔드를 순차적으로 균등하게 순환합니다(기본값) |
| `random` | 백엔드를 무작위로 선택합니다 |
| `least-connections` | 활성 연결 수가 가장 적은 백엔드로 전송합니다 |
| `weighted` | `BackendConfig.weight`(`BackendStatus.weight`에 전달됨)를 사용한 가중 무작위 선택(미설정 시 기본값 `1`, 명시적으로 `<= 0`이면 가중치 `0`으로 트래픽을 드레이닝하며, 전체 가중치 합이 `<= 0`인 경우에만 균등 무작위 선택으로 폴백) |

타입과 디스패치에서 허용되는 값은 위 네 가지뿐입니다. `sticky`, `least-busy`, `primary` 전략은 없으며, `stickyKey`/`sessionAffinity` 훅도 없습니다. "프라이머리/폴백(Primary/fallback)" 의미론은 전략 이름이 아니라 라우트의 `backends` 목록과 `fallback` 목록(`ServiceRouter`의 라우트 `backends`/`fallback` 처리)을 통해 표현합니다.

## 서비스 수준 라우팅 규칙 {#service-level-routing-rules}

라우팅은 메서드가 아니라 **서비스 이름**(`*` 와일드카드 지원)을 기준으로 매칭됩니다. `router.routes` 아래에 구성합니다:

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

라우트는 백엔드 **ID**를 대상으로 지정합니다. 기본 `backends`를 사용할 수 없을 때 `fallback` ID를 시도하며, 명시적 라우트의 기본 목록과 폴백 목록을 모두 소진하면 `defaultBackends`로 폴백하지 않고 `null`을 반환합니다. `router.localityAware: true`를 `router.clientRegion` 및 백엔드별 `BackendConfig.region`과 함께 설정하면 리전 간 폴백 전에 로컬 백엔드를 우선 선택합니다. `context.backendId`만 전달하면 라우트 허용 목록 내에서 **선호 대상**을 지정하는 것이 되며, `context.backendId`를 `hints: { noFailover: true }`와 함께 사용하면 해당 백엔드를 엄격하게 요구합니다(사용할 수 없는 경우 디스패치 전에 실패합니다). 메서드별로 읽기와 쓰기를 분리하려면 각각 별도의 서비스(예: `orders`와 `orders-read`)로 노출하고 서비스별로 라우팅하십시오.

## 상태 모니터링 {#health-monitoring}

상태 확인(health-check) 옵션은 중첩된 `health` 객체가 아니라 **평탄화된(flat)** 최상위 필드(`types.ts`의 `MultiBackendClientOptions`)입니다:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

개별 확인용 `timeoutMs` 필드는 없습니다. 라우터는 선택하기 전에(`ServiceRouter`에서 선택 전 단계) `health`가 `'unhealthy'`인 백엔드를 필터링하여 제외하므로, 비정상 백엔드는 순환 대상에서 빠집니다. 풀은 해당 백엔드를 계속 폴링하며, 연속 성공 횟수가 `healthyThreshold`에 도달하면 다시 순환에 합류합니다.

## 페일오버 {#failover}

`failover`는 옵션 객체가 아닌 **불리언**(기본값 `true`)이며, `maxFailoverAttempts`(기본값 2)가 추가 재시도 횟수의 상한을 정합니다:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**페일오버는 호출별 옵트인 방식이며 오류 분류를 따릅니다.** 모든 호출(`client.service<T>()`의 프록시 포함)은 **기본적으로 한 번만 시도**합니다. 페일오버는 다음 조건을 모두 충족할 때만 발생합니다:

1. 클라이언트에서 `failover: true`이고 `maxFailoverAttempts > 0`인 경우.
2. 호출 시 `hints: { idempotent: true }`를 전달하고 `hints.noFailover: true`를 설정하지 **않은** 경우.
3. 실패가 `retryDelayFloorMs(error) === 0`인 재시도 가능한 `TitanError`(`error.isRetryable()`)인 경우 — HTTP `401`/`403` 인증 거부와 0이 아닌 `Retry-After` 지연을 포함한 응답은 절대 페일오버되지 않으며, `401`/`403`이나 호출자 취소(`hints.signal`)는 서킷 브레이커나 백엔드 실패 카운터를 작동시키지 않습니다.

모든 라우팅, 페일오버 리스너 및 시도는 상위 호출 데드라인과 `min(client.timeout, hints.timeout)`으로 제한되는 단일 종단 간(end-to-end) 데드라인을 공유합니다(호출자 취소를 위해서는 `hints.signal`을 전달하십시오). 직접적인 HTTP `/netron/invoke` POST 요청은 `redirect: 'error'`를 강제합니다.

### 드레이닝 및 실패 검사 {#draining-and-failure-inspection}

`BackendConfig`에 `draining: true`를 설정하거나 `client.setBackendDraining(backendId, true)`를 호출하면 상태 프로브를 활성 상태로 유지하고 진행 중인 호출(`BackendStatus.draining` 및 `BackendStatus.inFlight`)이 완료되도록 허용하면서 해당 백엔드를 신규 라우팅(`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` 및 직접적인 `BackendClient.invoke`)에서 제외합니다. `removeBackend(id)`는 먼저 백엔드를 드레이닝한 뒤 `backendRemoved` 시 라우터 및 서킷 브레이커 상태를 동기적으로 정리합니다.

실패한 호출에서 로컬 디스패치 증거를 검사하려면 오류를 `@omnitron-dev/titan/netron/multi-backend`의 `getBackendCallFailure(error)`에 전달하십시오:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

장애 *격리*를 위해서는 **서킷 브레이커**(`types.ts`의 `circuitBreaker`)를 구성하십시오. 이것이 비정상 백엔드를 차단(shedding)하는 실제 메커니즘입니다. 백엔드별 실패를 추적하며 closed → open → half-open 상태로 전이합니다(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

`window` 내의 실패만 `threshold`에 합산되며, 오래된 실패는 만료되어 제외됩니다. half-open 상태에서 한 번 성공하면 서킷이 닫히고(closed) 기록이 초기화됩니다. 따라서 서킷 브레이커는 실패 *비율(rate)*을 측정합니다. 60초 윈도우에서 1분 간격으로 세 번 실패하는 경우에는 윈도우 내에 겹치지 않으므로 서킷은 닫힌 상태를 유지합니다.

## 연결 모델 {#connection-model}

크기가 지정되는 커넥션 풀은 없습니다. `BackendPool`은 백엔드 ID당 하나의 `BackendClient`(`BackendPool`)를 보유하며, 각 `BackendClient`는 백엔드의 `transport` 필드에 따라 선택된 최대 하나의 트랜스포트 — 단일 `HttpTransportClient` *또는* 단일 `WebSocketConnection`(`BackendClient`) — 만 보유합니다. 백엔드별 `pool: { min, max, idleTimeoutMs }`는 실제 존재하는 옵션이 아닙니다.

## 관측 가능성 {#observability}

호출별 지연 시간과 선택된 백엔드를 추적합니다(정확한 메트릭 형태는 사용하는 메트릭 계층에 따라 다르며, 아래는 예시입니다):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

불균형한 트래픽, 느린 백엔드 또는 놓치기 쉬운 페일오버 이벤트를 포착하는 데 유용합니다.

## MultiBackend를 사용하지 말아야 할 때 {#when-not-to-use-multibackend}

- **단일 백엔드인 경우.** 단일 피어에 연결(`netron.connect(url)` → `queryInterface`)하는 편이 더 간단합니다.
- **리전 간 라우팅인 경우.** 한 리전의 클라이언트가 다른 리전으로 라우팅하면 왕복 지연 시간이 추가되며, 이는 리전 로드 밸런서가 더 잘 숨겨줄 수 있습니다. 멀티 백엔드 로직은 LB에 두십시오.
- **상태 유지(Stateful) 세션인 경우.** WebSocket 연결은 세션 상태를 유지합니다. 멀티 백엔드 클라이언트는 세션 도중에 경로를 재지정할 수 있어 상태가 깨질 수 있습니다. 상태 유지 세션의 경우 특정 백엔드에 고정(pin)하십시오.

## 안티패턴 {#anti-patterns}

- **트래픽이 많은 서비스 전체를 하나의 백엔드로 라우팅하는 경우.** 트래픽이 높은 서비스를 단일 백엔드 ID에 고정하는 라우트는 분산 효과를 포기하는 것입니다. 부하가 큰 서비스에는 `round-robin` / `least-connections`와 함께 여러 백엔드를 할당하십시오.
- **지나치게 공격적인 `unhealthyThreshold`.** 한 번의 실패만으로 백엔드를 비정상으로 표시하면 일시적인 노이즈에 취약해집니다. 3(기본값)이 적절한 기준이며, 네트워크가 매우 불안정한 경우에는 값을 높이십시오.
- **부수 효과가 있는 쓰기에 `hints.idempotent: true`를 설정하는 경우.** 페일오버는 `idempotent: true`로 표시된 호출만 재시도하며 `401`/`403` 및 `Retry-After` 응답은 건너뜁니다. `idempotent: true`는 엄격하게 읽기 작업이나 멱등성 키(idempotency-key)가 적용된 쓰기 작업에만 사용하고, 변경(mutation) 작업을 재시도하기 전에는 `outcome === 'unknown'`일 때 `getBackendCallFailure(error)`를 검사하십시오.
