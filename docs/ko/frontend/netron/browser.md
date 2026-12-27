---
sidebar_position: 3
id: "ko/frontend/netron/browser"
slug: "/ko/docs/frontend/netron/browser"
title: "netron-browser (브라우저 클라이언트)"
description: "브라우저에 최적화된 Netron RPC 클라이언트 — HTTP / WebSocket / 멀티 백엔드 지원."
locale: "ko"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser`는 Titan 서비스를 위한 **프레임워크에 독립적인 브라우저 RPC 클라이언트**입니다. 듀얼 트랜스포트(HTTP + WebSocket), 타입 안전 서비스 프록시, 미들웨어 파이프라인(인증 / 로깅 / 타이밍 / 오류 변환 / CSRF), 캐싱·재시도·서킷 브레이킹을 위한 선택적 플루언트 HTTP 인터페이스, 탭 간 동기화를 지원하는 `AuthenticationClient`, 그리고 둘 이상의 Netron 서버와 통신할 때 사용하는 멀티 백엔드 풀을 제공합니다.

> **어떤 프론트엔드에서도 동작합니다.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron 렌더러 등
> ES 모듈을 `import`할 수 있는 곳이라면 어디서나 사용할 수 있습니다. React에 종속되지 않습니다.
> React 전용 훅 / 프로바이더 / 캐시 통합은 이 패키지 위에 구축된
> **선택적** 레이어인 [netron-react](./react.md)를 참고하세요.
>
> **서버 측**은 Titan의 `@omnitron-dev/titan/netron`에
> 있습니다(네 가지 트랜스포트 모두 지원). 이 클라이언트를
> 해당 서버와 함께 사용하세요.

`packages/netron-browser/src/` 기준으로 검증되었습니다.

```bash
pnpm add @omnitron-dev/netron-browser
```

## 아키텍처 {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> 캐싱, 고급 재시도, 서킷 브레이킹은 호출 파이프라인에
> **포함되지 않으며**, `peer.queryFluentInterface(...)`를 통해 접근하는
> 선택적 [플루언트 HTTP 인터페이스](#fluent-http-interface--caching-retry-circuit-breaking)에
> 구현되어 있습니다.

## 빠른 시작 {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## 클라이언트 옵션 {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## 트랜스포트 {#transports}

`createClient`는 기본적으로 HTTP를 선택합니다. 바이너리 Netron 리스너를
사용하려면 `'websocket'`을 지정하세요. 두 경우 모두 절대 기본 URL을 제공해야 합니다.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

직접 HTTP 클라이언트는 클라이언트에서 재시도가 활성화되어 있고
해당 호출에 `idempotent: true`가 선언된 경우에만 네트워크 실패를 재시도합니다.
취소 또는 데드라인 만료 시 호출이 종료됩니다. WebSocket 재연결은 새 연결을 열며,
닫힌 소켓에서 대기 중이던 호출은 거부(reject)됩니다.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

와이어 포맷, 핸드셰이크, 재연결 이벤트 및 재시도 정책은 [트랜스포트](./transports.md)를
참고하세요. 읽기 단위 캐싱 및 중복 제거는
[플루언트 HTTP 인터페이스](#fluent-http-interface--caching-retry-circuit-breaking)를 확인하세요.

## 서비스 프록시 — 타입 안전 RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

이 프록시는 모든 속성 접근을 지정된 서비스에 대한 RPC 호출로 변환하는
`Proxy` 객체입니다. 별도의 코드 생성이 필요 없으며,
공유된 `.d.ts` 파일만으로 충분합니다.

### 서비스 디스크립터 {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

런타임에 서비스를 검사하는 범용 UI를 구축할 때 유용합니다.

## 미들웨어 파이프라인 {#middleware-pipeline}

미들웨어는 모든 호출 전후로 실행되며, 세 단계로 구성됩니다.

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

각 미들웨어에는 `priority`가 있으며, 같은 단계 내에서는
값이 낮을수록 먼저 실행됩니다.

### 내장 미들웨어 {#built-in-middleware}

모든 내장 미들웨어는 **팩토리 함수**(`create*`) 형태입니다.

| 미들웨어 | 단계 | 용도 |
| -------- | ---- | ---- |
| `createAuthMiddleware` | pre | 토큰 공급자로부터 `Authorization: Bearer ...` 헤더 첨부 |
| `createLoggingMiddleware` | pre + post + error | 구조화된 요청/응답 로깅 |
| `createTimingMiddleware` | pre + post | 호출별 소요 시간 메트릭 수집 |
| `createErrorTransformMiddleware` | error | 트랜스포트 오류를 일관된 형태로 정규화 |
| `createCsrfMiddleware` | pre | CSRF 이중 제출(double-submit) 헤더 첨부(쿠키 모드) |

> 재시도, 캐시, 서킷 브레이커 미들웨어는 **없습니다**.
> 재시도는 `HttpClient` 옵션이며, 캐싱과 서킷 브레이킹은
> [플루언트 HTTP 인터페이스](#fluent-http-interface--caching-retry-circuit-breaking)에
> 있습니다. [미들웨어 → 미들웨어가 아닌 항목](./middleware.md#not-middleware)을 참고하세요.

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### 커스텀 미들웨어 {#custom-middleware}

미들웨어는 일반 `(ctx, next) => Promise<void>` 함수이며,
`client.use(fn, config?, stage?)`로 등록합니다.

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

전체 컨텍스트 구조, 단계, 등록 규칙은
[미들웨어](./middleware.md)를 참고하세요.

## 플루언트 HTTP 인터페이스 — 캐싱, 재시도, 서킷 브레이킹 {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP 트랜스포트 호출의 경우, 미들웨어 파이프라인을 건드리지 않고도
호출별 캐싱, 재시도, 중복 제거, 타임아웃 등을 추가할 수 있는
**플루언트 인터페이스(fluent interface)**를 선택적으로 사용할 수 있습니다.
이는 HTTP 피어의 `queryFluentInterface<T>(...)`를 통해 접근합니다(HTTP
트랜스포트 전용이며 WebSocket에서는 사용할 수 없음).

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

각 체이닝 메서드(`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)는
설정 가능한 프록시를 반환하며, `.api`를 통해 메서드에 접근하거나
프록시에서 직접 호출하여 실행할 수 있습니다.
설정은 해당 단일 호출에만 적용됩니다.

> 플루언트 기본 요소(`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`)는 패키지 루트에서
> 다시 내보내지며(re-export), `@omnitron-dev/netron-http-core`와 공유됩니다.

### 캐싱 {#caching}

캐싱은 미들웨어가 아니라 플루언트 인터페이스의 `HttpCacheManager`가 제공합니다.
`.cache(...)`를 사용하여 호출별로 설정하세요.

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

공유 `HttpCacheManager`를 피어에 연결하면 해당 피어가 생성하는
모든 플루언트 인터페이스가 동일한 캐시와 통계를 사용하며,
**태그** 단위로 무효화할 수도 있습니다(`invalidate()`의 배열 형태는
키가 아니라 태그를 기준으로 일치시킵니다).

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **참고:** `createClient`의 `http.caching` / `http.cacheTTL`
> 옵션은 현재 동작하지 않으며, 기본 `HttpClient`는
> 캐싱을 수행하지 않습니다. 응답 캐싱을 사용하려면 플루언트 인터페이스(또는
> netron-react의 쿼리 캐시 — [캐싱](./caching.md) 참고)를 사용하세요.

`LRUCache`(`@omnitron-dev/netron-browser/utils`에서 제공)는
범용 유한 캐시 유틸리티이며, 요청 캐시 미들웨어가 아닙니다.

### 재시도 및 서킷 브레이킹 {#retry--circuit-breaking}

플루언트 `.retry(...)`는 `RetryOptions`를 인수로 받습니다.

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .api.findById('u_42');
```

서킷 브레이킹은 `CircuitBreakerOptions`를 통해
`RetryManager`에 설정하고 피어에 연결합니다.

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

서킷 브레이커가 열린(open) 상태에서는 쿨다운 시간이 지날 때까지 호출이
`TitanError`(`code: ErrorCode.SERVICE_UNAVAILABLE`, 메시지
`"Circuit breaker is open"`)와 함께 즉시 실패(fail fast)합니다.
쿨다운이 지나면 단일 프로브 요청이 실행되며, 성공 시 브레이커가 닫힙니다.
별도의 `CircuitOpenError` 클래스는 없으므로 `e.code === ErrorCode.SERVICE_UNAVAILABLE`로 확인하세요.

## 인증 {#authentication}

실제 클래스는 **`AuthenticationClient`**(`@omnitron-dev/netron-browser`에서 제공)이며,
`AuthManager`는 존재하지 않습니다.
인스턴스를 생성하여 트랜스포트 클라이언트에 연결한 뒤,
`setAuth()` / `clearAuth()` / `logout()`으로 제어하세요.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

`AuthenticationClient` 주요 기능:

- **토큰 저장소** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage`(기본값) / `NoopTokenStorage`(쿠키 모드)
- **자동 갱신** — `refreshConfig`를 통해 만료 전 갱신을 예약하며,
  `refreshToken()`은 동시 호출을 하나로 병합(coalesce)합니다.
- **탭 간 동기화** — 한 탭에서 로그인/로그아웃하면 열린 모든 탭에
  전파됩니다(`storage` 이벤트 활용).
- **비활성 타임아웃** — 지정된 시간(ms) 동안 활동이 없으면
  자동으로 `clearAuth()`를 호출합니다(`inactivityConfig`).
- **이벤트** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`

현재 토큰은 `auth.getToken()`(동기 호출, `string | undefined`)으로 읽고,
인증 상태는 `auth.isAuthenticated()`로 확인합니다.
저장소 백엔드, 토큰 트랜스포트, 쿠키 모드에 대한 전체 레퍼런스는
[인증](./auth.md)을 참고하세요.

## 멀티 백엔드 클라이언트 {#multi-backend-client}

애플리케이션이 인증용, 미디어용, 분석용 등 여러 Netron 서버와 통신할 때는
각 서버를 `BackendClient`로 감싼 뒤 풀(pool)로 묶어 사용합니다.

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

문자열 패턴은 글롭(glob)이 아닌 접두사(prefix)로 일치 여부를 검사하며,
더 복잡한 조건에는 `RegExp`를 사용할 수 있습니다. 어떤 규칙에도 일치하지 않는 호출은
예외를 던지지 않고 `defaultBackend`로 전달됩니다.

### 헬스 체크 {#health-checks}

`enableHealthChecks`(기본값 꺼짐)와 `healthCheckInterval`(30초)을 설정하면
풀이 백엔드 상태를 주기적으로 폴링합니다. 다만 비정상 백엔드에서
다른 백엔드로 자동 재라우팅되지는 않습니다. 장애 조치(failover) 맵이나
`onUnhealthy` 정책은 없으며, 중단된 백엔드로의 호출은
일반 호출과 동일하게 실패합니다.

라우팅, 백엔드별 인증, React 프로바이더에 대해서는 → [멀티 백엔드](./multi-backend.md)를 참고하세요.

## 오류 {#errors}

서버 측 `TitanError` 하위 클래스는 클라이언트에서도 동일한 클래스로 수신됩니다.
와이어 포맷이 생성자 이름과 `code`를 그대로 보존합니다.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

전체 오류 코드 레퍼런스는 → [Titan / 오류 카탈로그](../../titan/modules/errors-catalog.mdx)를
참고하세요.

## 서브패스 {#subpaths}

| 서브패스 | 포함 내용 |
| -------- | --------- |
| `@omnitron-dev/netron-browser` | `AuthenticationClient`와 토큰 저장소 및 트랜스포트 헬퍼를 포함한 전체 기능 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` 단독 |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` 단독 |
| `@omnitron-dev/netron-browser/middleware` | 모든 내장 미들웨어 |
| `@omnitron-dev/netron-browser/packet` | 와이어 포맷 헬퍼 (직접 사용하는 경우 드뭄) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 계층 미러 |
| `@omnitron-dev/netron-browser/utils` | URL 파싱, 헤더 정규화, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | 모든 공개 타입 |

`/core`, `/core-tasks`, `/transport`, `/routing` 서브패스는 존재하지 않습니다.
해당 항목들은 이 패키지에 없는 구조를 설명하던 것이며, 이를 따라 import하면
모듈 해석에 실패합니다. 해당 기능들은 루트 또는 `/client` 아래에 있습니다.
`AuthenticationClient` 역시 `/auth` 서브패스가 아닌 루트에서 제공됩니다.

## 성능 특성 {#performance-characteristics}

| 작업 | 비용 |
| ---- | ---- |
| LAN 환경 HTTP RPC | 0.5–2 ms |
| 연결 이후 WebSocket RPC | 0.1–0.5 ms |
| 콜드 상태에서 WS 재연결 | 100 ms – 1 s (백오프에 따라 다름) |
| 캐시된 호출 (LRU 히트) | ~0.01 ms (네트워크 요청 없음) |
| 호출당 미들웨어 오버헤드 | 등록된 미들웨어당 ~0.05 ms |
| 프록시 접근 | 속성 읽기당 ~0.01 ms |

번들 크기: 루트 import 기준 gzip 압축 시 약 20–30 kB입니다.
서브패스 import를 사용하면 실제로 쓰는 트랜스포트만 번들에 포함할 수 있습니다(HTTP 전용: 약 12 kB).

## 예제 {#examples}

이 패키지에는 다음 주제를 다루는 실행 가능한 예제가
`packages/netron-browser/examples/`에 포함되어 있습니다.

- 기본 HTTP 사용법
- WebSocket 구독
- 인증 흐름
- 멀티 백엔드 라우팅
- 커스텀 미들웨어

## 모범 사례 {#best-practices}

- **원시 `invoke` 대신 서비스 프록시를 사용하세요.** 타입이 그대로 유지되며
  리팩터링 시 안전성이 보장됩니다.
- **백엔드당 하나의 클라이언트만 유지하세요.** 매 렌더링마다 새로 생성하지 말고,
  수명이 긴 싱글톤으로 취급하세요.
- **`AuthenticationClient`는 한 번만 연결하세요.** 탭 간 동기화는
  `storage` 이벤트를 통해 상태를 공유하므로 단일 인스턴스가 필요합니다.
- **쓰기가 아닌 멱등성(idempotent) 읽기를 캐시하세요.** 변경 작업(mutation)은
  캐시하지 말고 태그 기반으로 캐시를 무효화해야 합니다.
- **재시도 앞에 서킷 브레이커를 배치하세요.** `circuitBreaker`가 설정된 `RetryManager`는
  매 시도 전에 브레이커 상태를 확인하므로, 브레이커가 트립된 상태에서
  재시도 루프가 죽은 백엔드에 부하를 가하는 것을 방지합니다.
- **`timeout`을 명시적으로 설정하세요.** 브라우저 `fetch` 기본값은
  사실상 타임아웃이 없으므로, 깔끔한 클라이언트 UX를 위해 `TimeoutError`로
  드러나도록 설정하세요.
- **재연결 횟수를 제한하세요.** `maxReconnectAttempts`를 설정하면
  영구적인 장애 이후에도 탭이 무한정 연결을 시도하는 것을 방지할 수 있습니다.

## 안티패턴 {#anti-patterns}

- **쿠키와 localStorage에 토큰을 중복 저장하지 마세요.** 둘 중 하나만 선택하세요.
  크로스 사이트 환경에는 HttpOnly 쿠키가, 동일 사이트 앱에는
  localStorage + `AuthenticationClient` 조합이 더 적합합니다.
- **호출마다 새 클라이언트를 생성하지 마세요.** 캐싱이 무력화되고
  WS 재연결이 깨지며 연결 리소스가 낭비됩니다.
- **`Error`를 포괄적으로만 잡지 마세요.** 타입이 지정된 `code` 정보를 잃게 되므로
  항상 `instanceof TitanError`로 확인하세요.
- **`HttpClient`의 `retry` 옵션과 플루언트 `.retry(...)`를 중복 적용하지 마세요.**
  이중 재시도는 실패 시 부하를 증폭시키므로 한 레이어만 선택하세요.
- **`maxReconnectAttempts: Infinity`를 사용하지 마세요.** 서버가 실제로 다운된 경우
  모든 탭에서 연결 시도가 영원히 계속됩니다.

## 참고 문서 {#see-also}

- [netron-react](./react.md) — 이 클라이언트 기반의 React 훅
- [Titan / Netron](../../titan/netron.md) — 서버 측 구현
- [Titan / 오류 카탈로그](../../titan/modules/errors-catalog.mdx) — 타입화된 오류 목록
- [Prism](../prism/index.md) — 이 클라이언트와 함께 사용하는 UI 컴포넌트
