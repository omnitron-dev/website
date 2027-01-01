---
sidebar_position: 6
id: "ko/titan/netron/multi-backend"
slug: "/ko/docs/titan/netron/multi-backend"
title: "멀티 백엔드"
description: "하나의 클라이언트, 다수의 서버 — 풀, 페일오버, 메서드 단위 라우팅."
locale: "ko"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# 멀티 백엔드 {#multi-backend}

`MultiBackendClient`는 여러 서버로 요청을 분산(fan-out)하는 Netron 클라이언트입니다. 단일 백엔드 클라이언트와 동일한 인터페이스를 노출하며, 백엔드 선택은 내부적으로 처리됩니다. 이 클라이언트는 `@omnitron-dev/titan/netron/multi-backend`에서 내보내며, 옵션 구조는 `packages/titan/src/netron/multi-backend/types.ts`의 `MultiBackendClientOptions` 인터페이스에 정의되어 있습니다.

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

- **읽기 복제본(Read replicas).** 복제본 간에는 라운드 로빈으로 읽기를 분산하고, 쓰기는 프라이머리로 보냅니다.
- **샤딩된 백엔드(Sharded backends).** 요청 키(사용자 ID, 테넌트 ID)에 따라 라우팅합니다.
- **페일오버 대상(Failover targets).** 정상(healthy) 백엔드가 트래픽을 처리하고, 비정상 백엔드는 제외되었다가 상태 프로브가 성공하면 다시 복귀합니다.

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

`MultiBackendClient`의 라이프사이클 및 토폴로지 메서드에는 `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()`, `getBackendStatuses()`(각 `BackendStatus`는 `draining`과 `inFlight`를 노출함)가 포함됩니다. 클라이언트는 `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, `'failover'` 이벤트를 발생시킵니다.

기본적으로 모든 호출(`client.service<T>()`를 통한 호출 포함)은 `failover`가 `true`인 경우에도 **한 번만 시도**합니다. 페일오버는 `failover: true`이**면서** 개별 호출에서 `hints: { idempotent: true }`로 옵트인(`hints.noFailover: true` 제외)한 경우에만 `maxFailoverAttempts`(기본값 2) 횟수까지 실행됩니다.

## 전략 {#strategies}

로드 밸런싱 전략은 `LoadBalancingStrategy`(`types.ts`의 `LoadBalancingStrategy`)이며, 라우트(`router.routes[].strategy`) 또는 `router.defaultStrategy`(기본값 `round-robin`)로 설정합니다. 라우터는 `ServiceRouter.selectBackend`에서 이를 기반으로 분배합니다.

| 전략                 | 동작                                                   |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | 백엔드를 순차적으로 균등하게 순회합니다(기본값)        |
| `random`             | 백엔드 중 하나를 무작위로 선택합니다                   |
| `least-connections`  | 활성 연결 수가 가장 적은 백엔드로 전송합니다           |
| `weighted`           | `BackendConfig.weight`(`BackendStatus.weight`로 전달됨)를 사용한 가중 무작위 선택입니다. 미설정 시 기본값은 `1`이며, 명시적으로 `<= 0`이면 가중치 `0`으로 트래픽을 드레인하고, 전체 가중치가 `<= 0`인 경우에만 균등 무작위 선택으로 폴백합니다 |

타입과 분배 로직에서 허용하는 값은 이 네 가지뿐입니다. `sticky`, `least-busy`, `primary` 전략은 없으며 `stickyKey`/`sessionAffinity` 훅도 없습니다. "Primary/fallback" 시맨틱은 전략 이름이 아니라 라우트의 `backends` 목록과 `fallback` 목록(`ServiceRouter`에서의 라우트 `backends`/`fallback` 처리)을 통해 표현합니다.

## 서비스 수준 라우팅 규칙 {#service-level-routing-rules}

라우팅은 메서드가 아니라 **서비스 이름**(`*` 와일드카드 지원)을 기준으로 일치 여부를 판단합니다. `router.routes` 아래에 다음과 같이 설정합니다.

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

라우트는 백엔드 **id**를 대상으로 지정합니다. 기본 `backends`를 사용할 수 없을 때 `fallback` id가 시도되며, 명시적 라우트의 기본 목록과 폴백 목록을 모두 소진하면 `defaultBackends`로 폴백하지 않고 `null`을 반환합니다. `router.localityAware: true`와 함께 `router.clientRegion` 및 백엔드별 `BackendConfig.region`을 설정하면 다른 리전으로 폴백하기 전에 로컬 백엔드를 우선 선택합니다. `context.backendId`만 전달하면 라우트 허용 목록 내에서 **선호 대상**을 지정하게 되며, `context.backendId`와 `hints: { noFailover: true }`를 함께 지정하면 해당 백엔드를 엄격하게 요구합니다(사용할 수 없으면 디스패치 전에 실패). 메서드별로 읽기와 쓰기를 분리하려면 별도의 서비스(예: `orders`와 `orders-read`)로 노출하고 서비스별로 라우팅하세요.

## 상태 모니터링 {#health-monitoring}

헬스 체크 옵션은 중첩된 `health` 객체가 아니라 **평탄화된(flat)** 최상위 필드(`types.ts`의 `MultiBackendClientOptions`)입니다.

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

체크별 `timeoutMs` 필드는 없습니다. 라우터는 선택을 수행하기 전에(`ServiceRouter`에서 선택 전 단계) `health`가 `'unhealthy'`인 모든 백엔드를 필터링하므로 비정상 백엔드는 순환 대상에서 제외됩니다. 풀은 해당 백엔드를 계속 폴링하며, 연속 성공 횟수가 `healthyThreshold`에 도달하면 다시 순환에 편입됩니다.

## 페일오버 {#failover}

`failover`는 옵션 객체가 아니라 **불리언**(기본값 `true`)이며, `maxFailoverAttempts`(기본값 2)가 추가 재시도 횟수의 상한을 정합니다.

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**페일오버는 호출별 옵트인 방식이며 오류 유형에 따라 분류됩니다.** 모든 호출(`client.service<T>()`에서 생성된 프록시 포함)은 **기본적으로 한 번만 시도**합니다. 페일오버는 다음 조건을 모두 충족할 때만 발생합니다.

1. 클라이언트에서 `failover: true`이고 `maxFailoverAttempts > 0`인 경우.
2. 호출에서 `hints: { idempotent: true }`를 전달하고 `hints.noFailover: true`를 설정하지 **않은** 경우.
3. 실패가 `retryDelayFloorMs(error) === 0`인 재시도 가능한 `TitanError`(`error.isRetryable()`)인 경우 — HTTP `401`/`403` 인증 거부 및 0이 아닌 `Retry-After` 지연이 포함된 응답은 절대 페일오버되지 않으며, `401`/`403` 또는 호출자 취소(`hints.signal`)는 서킷 브레이커나 백엔드 실패 카운터를 트리거하지 않습니다.

모든 라우팅, 페일오버 리스너 및 시도는 상위 호출 데드라인과 `min(client.timeout, hints.timeout)`으로 제한되는 하나의 종단 간(end-to-end) 데드라인을 공유합니다(호출자 취소를 위해서는 `hints.signal`을 전달하세요). 직접 HTTP `/netron/invoke` POST 요청은 `redirect: 'error'`를 강제합니다.

### 드레이닝 및 실패 검사 {#draining-and-failure-inspection}

`BackendConfig`에 `draining: true`를 설정하거나 `client.setBackendDraining(backendId, true)`를 호출하면 상태 프로브를 활성 상태로 유지하고 진행 중인 호출이 완료되도록 허용(`BackendStatus.draining` 및 `BackendStatus.inFlight`)하면서 해당 백엔드를 신규 라우팅(`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter`, 직접 `BackendClient.invoke`)에서 제외할 수 있습니다. `removeBackend(id)`는 먼저 백엔드를 드레인한 다음 `backendRemoved` 시점에 라우터 및 서킷 브레이커 상태를 동기적으로 정리합니다.

실패한 호출의 로컬 디스패치 근거를 검사하려면 `@omnitron-dev/titan/netron/multi-backend`의 `getBackendCallFailure(error)`에 오류를 전달하세요.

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

실패 *격리(isolation)*를 위해서는 **서킷 브레이커**(`types.ts`의 `circuitBreaker`)를 설정하세요. 이것이 불량 백엔드를 차단하는 실질적인 메커니즘입니다. 서킷 브레이커는 백엔드별 실패를 추적하며 closed → open → half-open 상태로 전이합니다(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

`window` 내의 실패만 `threshold`에 합산되며 오래된 실패는 만료됩니다. half-open 상태에서 성공하면 서킷이 닫히고 이력이 초기화됩니다. 따라서 브레이커는 실패 *빈도(rate)*를 측정합니다. `window`가 60초일 때 1분 간격으로 발생한 세 번의 실패는 겹치지 않으므로 서킷은 닫힌 상태로 유지됩니다.

## 연결 모델 {#connection-model}

크기가 지정된 연결 풀(sized connection pool)은 없습니다. `BackendPool`은 백엔드 id당 하나의 `BackendClient`(`BackendPool`)를 보유하며, 각 `BackendClient`는 백엔드의 `transport` 필드에 따라 선택된 최대 하나의 트랜스포트 — 단일 `HttpTransportClient` *또는* 단일 `WebSocketConnection`(`BackendClient`) — 를 보유합니다. 백엔드별 `pool: { min, max, idleTimeoutMs }`는 실제 존재하는 옵션이 아닙니다.

## 관측성 {#observability}

호출별 지연 시간과 선택된 백엔드를 추적하세요(정확한 메트릭 형태는 메트릭 레이어에 따라 다르며, 아래는 예시입니다):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

불균형한 트래픽, 느린 백엔드 또는 간과된 페일오버 이벤트를 파악하는 데 유용합니다.

## MultiBackend를 사용하지 말아야 할 때 {#when-not-to-use-multibackend}

- **단일 백엔드.** 단일 피어에 연결(`netron.connect(url)` → `queryInterface`)하는 편이 더 간단합니다.
- **교차 리전 라우팅.** 한 리전의 클라이언트가 다른 리전으로 라우팅하면 리전 로드 밸런서가 더 잘 숨겨줄 수 있는 왕복 지연 시간이 추가됩니다. 멀티 백엔드 로직은 LB 단에 두세요.
- **상태 유지(Stateful) 세션.** WebSocket 연결은 세션 상태를 유지합니다. 멀티 백엔드 클라이언트는 세션 도중에 경로를 재지정할 수 있어 상태가 깨질 수 있습니다. 상태 유지 세션의 경우 특정 백엔드에 고정(pin)하세요.

## 안티패턴 {#anti-patterns}

- **트래픽이 많은 서비스 전체를 하나의 백엔드로 라우팅.** 고트래픽 서비스를 단일 백엔드 id에 고정하는 라우트는 부하 분산의 이점을 포기하게 됩니다. 트래픽이 많은 서비스에는 `round-robin` / `least-connections`와 함께 여러 백엔드를 할당하세요.
- **과도하게 공격적인 `unhealthyThreshold`.** 한 번의 실패만으로 백엔드를 비정상으로 표시하면 일시적 노이즈에 취약해집니다. 3(기본값)이 적절한 기준선이며, 매우 불안정한 네트워크에서는 더 높게 설정하세요.
- **부수 효과(side-effect)가 있는 쓰기 작업에 `hints.idempotent: true` 설정.** 페일오버는 `idempotent: true`로 표시된 호출만 재시도하며 `401`/`403` 및 `Retry-After` 응답은 건너뜁니다. `idempotent: true`는 엄격히 읽기 작업이나 멱등성 키(idempotency key)가 있는 쓰기 작업에만 사용하고, 변경(mutation) 작업을 재시도하기 전에는 `outcome === 'unknown'`일 때 `getBackendCallFailure(error)`를 확인하세요.
