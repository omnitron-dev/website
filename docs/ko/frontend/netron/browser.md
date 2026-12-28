---
sidebar_position: 3
id: "ko/frontend/netron/browser"
slug: "/ko/docs/frontend/netron/browser"
title: "netron-browser 클라이언트"
description: "브라우저에 최적화된 Netron RPC 클라이언트 — HTTP / WebSocket / 멀티 백엔드."
locale: "ko"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# netron-browser 클라이언트 {#netron-browser}

`@omnitron-dev/netron-browser`는 Titan 서비스를 위한 **프레임워크에 독립적인 브라우저 RPC 클라이언트**입니다. 듀얼 트랜스포트(HTTP + WebSocket), 타입 안전 서비스 프록시, 미들웨어 파이프라인(인증 / 로깅 / 타이밍 / 오류 변환 / CSRF), 캐싱 / 재시도 / 서킷 브레이킹을 지원하는 선택적 플루언트(fluent) HTTP 인터페이스, 탭 간 동기화를 지원하는 `AuthenticationClient`, 그리고 여러 Netron 서버와 통신할 때 사용하는 멀티 백엔드 풀을 제공합니다.

> **모든 프론트엔드에서 동작합니다.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron 렌더러 등 ES 모듈을 `import`할 수 있는 곳이라면 어디서나 사용할 수 있습니다. React에 종속되지 않습니다.
> React 전용 훅 / 프로바이더 / 캐시 통합은 이 패키지 위에 올라가는 **선택적** 레이어인 [netron-react](./react.md)를 참고하세요.
>
> **서버 측**은 Titan 내부의 `@omnitron-dev/titan/netron`에 있으며 (네 가지 트랜스포트를 모두 포함) 이 클라이언트와 함께 사용합니다.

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

> 캐싱, 고급 재시도, 서킷 브레이킹은 호출 파이프라인에 포함되지 **않으며**, `peer.queryFluentInterface(...)`를 통해 접근하는 선택적 [플루언트 HTTP 인터페이스](#fluent-http-interface--caching-retry-circuit-breaking)에 위치합니다.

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

`createClient`는 기본적으로 HTTP를 선택합니다. 바이너리 Netron 리스너를 사용하려면 `'websocket'`을 선택하세요. 두 경우 모두 절대 기본 URL을 지정해야 합니다.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

직접 사용하는 HTTP 클라이언트는 클라이언트에서 재시도가 활성화되어 있고 해당 호출에 `idempotent: true`가 선언된 경우에만 네트워크 실패를 재시도합니다. 취소 또는 데드라인 만료 시 호출이 종료됩니다. 서버가 HTTP `429` 또는 `503`으로 응답하면 `HttpClient`는 숫자 형식 또는 RFC UTC 날짜 형식의 `Retry-After` 헤더를 파싱하여 던져지는 `RefusalError`에 `retryAfterMs?: number`를 첨부합니다. `HttpClient`와 `WebSocketClient` 모두 `PRE_REQUEST` 이전에 현재 `AuthenticationClient` 세션 리비전을 캡처하며, 전송 전에 세션이 변경되면 `DOMException('Session changed', 'AbortError')`로 중단합니다. WebSocket 재연결은 새 연결을 열며, 닫힌 소켓에서 대기 중이던 호출은 거부(reject)됩니다.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

와이어 포맷, 핸드셰이크, 재연결 이벤트 및 재시도 정책은 [트랜스포트](./transports.md)를 참고하세요. 요청별 캐싱과 중복 제거는 [플루언트 HTTP 인터페이스](#fluent-http-interface--caching-retry-circuit-breaking)를 참고하세요.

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

이 프록시는 모든 속성 접근을 지정된 서비스에 대한 RPC 호출로 해석하는 `Proxy`입니다. 코드 생성은 필요하지 않으며, 공유된 `.d.ts`만으로 충분합니다.

서버와 클라이언트 간에 문자열 서비스 이름과 제네릭을 반복하지 않으려면 `@omnitron-dev/netron-protocol`의 공유 `ServiceDescriptor.of<T>(name, version?)`를 `client.service(desc)` 또는 `client.invoke(desc, method, args)`에 직접 전달하세요:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### 서비스 디스크립터 {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

런타임에 서비스를 검사하는 범용 UI를 구축할 때 유용합니다.

## 미들웨어 파이프라인 {#middleware-pipeline}

미들웨어는 모든 호출을 감싸며 실행됩니다. 세 가지 단계가 있습니다:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

각 미들웨어는 `priority`를 가지며, 같은 단계 내에서 값이 낮을수록 먼저 실행됩니다.

### 내장 미들웨어 {#built-in-middleware}

모든 내장 미들웨어는 **팩토리 함수**(`create*`)입니다:

| 미들웨어 | 단계 | 목적 |
| -------- | ---- | ---- |
| `createAuthMiddleware` | pre | 토큰 프로바이더로부터 `Authorization: Bearer ...` 첨부 |
| `createLoggingMiddleware` | pre + post + error | 구조화된 요청/응답 로깅 |
| `createTimingMiddleware` | pre + post | 호출별 소요 시간 메트릭 |
| `createErrorTransformMiddleware` | error | 트랜스포트 오류를 일관된 형태로 정규화 |
| `createCsrfMiddleware` | pre | CSRF 이중 제출(double-submit) 헤더 첨부(쿠키 모드) |

> 재시도, 캐시 또는 서킷 브레이커 미들웨어는 **존재하지 않습니다**.
> 재시도는 `HttpClient` 옵션이며, 캐싱과 서킷 브레이킹은 [플루언트 HTTP 인터페이스](#fluent-http-interface--caching-retry-circuit-breaking)에 위치합니다.
> [미들웨어 → 미들웨어가 아닌 기능](./middleware.md#not-middleware)을 참고하세요.

> `createClient(...)`가 반환하는 `NetronClient`는 `.use()`를 노출하지 **않습니다**.
> 미들웨어는 `HttpClient` 또는 `WebSocketClient`에 직접 등록하세요.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### 커스텀 미들웨어 {#custom-middleware}

미들웨어는 일반 `(ctx, next) => Promise<void>` 함수이며, `http.use(fn, config?, stage?)`(또는 `ws.use(...)`)로 등록합니다:

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

전체 컨텍스트 구조, 단계 및 등록 규칙은 [미들웨어](./middleware.md)를 참고하세요.

## 플루언트 HTTP 인터페이스 — 캐싱, 재시도, 서킷 브레이킹 {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP 트랜스포트 호출의 경우 미들웨어 파이프라인을 건드리지 않고도 호출별 캐싱, 재시도, 중복 제거, 타임아웃 등을 추가하는 **플루언트 인터페이스**를 선택적으로 사용할 수 있습니다. HTTP 피어의 `queryFluentInterface<T>(...)`를 통해 접근합니다(HTTP 트랜스포트 전용이며 WebSocket에서는 사용할 수 없습니다):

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

체이닝 가능한 각 메서드(`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)는 설정 가능한 프록시를 반환합니다. `.api`를 통해 메서드에 접근하거나(또는 프록시에서 직접 호출) 실행하세요. 설정은 해당 단일 호출에만 적용됩니다.

> 플루언트 프리미티브(`FluentInterface`, `HttpCacheManager`, `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`)는 패키지 루트에서 다시 내보내지며 `@omnitron-dev/netron-http-core`와 공유됩니다.

### 캐싱 {#caching}

캐싱은 미들웨어가 아니라 플루언트 인터페이스의 `HttpCacheManager`가 제공합니다. `.cache(...)`를 통해 호출별로 설정하세요:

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

공유 `HttpCacheManager`를 피어에 연결하면 생성되는 모든 플루언트 인터페이스가 동일한 캐시와 통계를 사용하며, **태그** 단위로 무효화할 수도 있습니다(`invalidate()`의 배열 형태는 키가 아니라 태그를 일치시킵니다):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **참고:** `createClient`의 `http.caching` / `http.cacheTTL` 옵션은 현재 동작하지 않습니다 — 기본 `HttpClient`는 캐싱을 수행하지 않습니다. 응답 캐싱에는 플루언트 인터페이스(또는 netron-react의 쿼리 캐시 — [캐싱](./caching.md) 참고)를 사용하세요.

`LRUCache`(`@omnitron-dev/netron-browser/utils` 제공)는 범용 유한 캐시 유틸리티이며, 요청 캐시 미들웨어가 아닙니다.

### 재시도 및 서킷 브레이킹 {#retry--circuit-breaking}

플루언트 `.retry(...)`는 `RetryOptions`를 인자로 받습니다:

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

서킷 브레이킹은 `CircuitBreakerOptions`를 통해 `RetryManager`에 설정하고 피어에 연결합니다:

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

브레이커가 열려(open) 있는 동안 쿨다운이 경과할 때까지 호출은 `TitanError`(`code: ErrorCode.SERVICE_UNAVAILABLE`, 메시지 `"Circuit breaker is open"`)와 함께 즉시 실패합니다. 쿨다운이 지난 후 하나의 프로브 요청이 실행되며, 성공하면 브레이커가 닫힙니다(close). 별도의 `CircuitOpenError` 클래스는 없으므로 `e.code === ErrorCode.SERVICE_UNAVAILABLE`로 확인하세요.

## 인증 {#authentication}

실제 클래스는 **`AuthenticationClient`**(`@omnitron-dev/netron-browser` 제공)이며, `AuthManager`는 존재하지 않습니다. 인스턴스를 생성해 트랜스포트 클라이언트에 연결한 뒤 `setAuth()` / `clearAuth()` / `logout()`으로 제어하세요:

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

`AuthenticationClient` 기능:

- **토큰 스토리지** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`(기본값) / `NoopTokenStorage`(쿠키 모드).
- **자동 갱신 및 세션 격리** — `refreshConfig`를 통해 만료 전 갱신을 예약합니다. `refreshToken()`은 리프레시 토큰별로 호출을 병합(coalesce)하며, 세션이 변경되면(`getSessionRevision()`) 대체된 이전 갱신을 중단합니다.
- **스코프 감시** — `watchAuthScope(auth, onChange)`는 일반적인 동일 스코프 갱신은 무시하면서 유효 신원이나 권한(grant)이 변경될 때 캐시 소유자에게 알립니다.
- **탭 간 동기화** — 한 탭에서의 로그인 / 로그아웃이 열려 있는 모든 탭으로 전파됩니다(`storage` 이벤트 사용).
- **비활성 타임아웃** — N ms 동안 활동이 없으면 자동으로 `clearAuth()`를 호출합니다(`inactivityConfig`).
- **이벤트** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

`auth.getToken()`으로 현재 토큰을 동기적으로 읽고(`string | undefined`), `auth.isAuthenticated()`로 상태를 확인할 수 있습니다. 스토리지 백엔드, 토큰 트랜스포트, 쿠키 모드에 대한 전체 레퍼런스는 [인증](./auth.md)을 참고하세요.

## 멀티 백엔드 클라이언트 {#multi-backend-client}

앱이 여러 Netron 서버(예: 인증용, 미디어용, 분석용 서버)와 통신할 때는 각 서버를 `BackendClient`로 감싼 뒤 풀로 묶으세요:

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

문자열 패턴은 glob이 아니라 접두사(prefix)로 일치하며, 그 외의 매칭에는 `RegExp`를 사용합니다. 어떤 규칙에도 일치하지 않는 호출은 오류를 던지지 않고 `defaultBackend`로 전달됩니다. `MultiBackendClient`와 `BackendPool`은 `getQueryScopeRevision()` 및 `onQueryScopeChange(listener)`도 노출하며, 이는 `watchAuthScope`를 통해 구성된 `AuthenticationClient` 인스턴스를 자동으로 감시하고 백엔드가 업데이트되거나 제거될 때 리비전을 증가시킵니다.

### 헬스 체크 {#health-checks}

`enableHealthChecks`(기본값 비활성화)와 `healthCheckInterval`(30초)을 설정하면 풀이 백엔드를 폴링합니다. 비정상 백엔드에서 다른 백엔드로 자동 재라우팅되지는 않습니다 — 페일오버 맵이나 `onUnhealthy` 정책은 없으며, 다운된 백엔드로의 호출은 다른 호출과 마찬가지로 실패합니다.

라우팅, 백엔드별 인증 및 React 프로바이더는 → [멀티 백엔드](./multi-backend.md)를 참고하세요.

## 오류 {#errors}

서버 측 `TitanError` 서브클래스는 클라이언트에서도 동일한 클래스로 도착합니다 — 와이어 포맷이 생성자 이름과 `code`를 보존합니다:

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

전체 코드 레퍼런스는 → [Titan / 오류 카탈로그](../../titan/modules/errors-catalog.mdx)를 참고하세요.

## 서브패스 {#subpaths}

| 서브패스 | 구성 요소 |
| -------- | --------- |
| `@omnitron-dev/netron-browser` | `AuthenticationClient`, 토큰 스토리지 및 트랜스포트 헬퍼를 포함한 전체 기능 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` 단독 |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` 단독 |
| `@omnitron-dev/netron-browser/middleware` | 모든 내장 미들웨어 |
| `@omnitron-dev/netron-browser/packet` | 와이어 포맷 헬퍼(직접 사용하는 경우는 드묾) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 계층 구조 미러 |
| `@omnitron-dev/netron-browser/utils` | URL 파싱, 헤더 정규화, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | 모든 공개 타입 |

`/core`, `/core-tasks`, `/transport`, `/routing` 서브패스는 존재하지 않습니다 — 해당 항목들은 이 패키지가 갖지 않는 레이아웃을 설명한 것이며, 이를 따르는 임포트는 해석(resolve)에 실패합니다. 그에 해당하는 기능들은 루트 또는 `/client` 아래에 있습니다. 마찬가지로 `AuthenticationClient`도 `/auth` 서브패스가 아닌 루트에 있습니다.

## 성능 특성 {#performance-characteristics}

| 작업 | 비용 |
| ---- | ---- |
| LAN 환경 HTTP RPC | 0.5–2 ms |
| 연결 이후 WebSocket RPC | 0.1–0.5 ms |
| 콜드 상태에서 WS 재연결 | 100 ms – 1 s(백오프에 따라 다름) |
| 캐시된 호출(LRU 적중) | ~0.01 ms(네트워크 요청 없음) |
| 호출당 미들웨어 오버헤드 | 등록된 미들웨어당 ~0.05 ms |
| 프록시 접근 | 속성 읽기당 ~0.01 ms |

번들 크기: 루트 임포트 기준 gzip 압축 약 20–30 kB입니다. 서브패스 임포트를 사용하면 사용하는 트랜스포트만 번들에 포함할 수 있습니다(HTTP 전용: 약 12 kB).

## 예제 {#examples}

이 패키지는 다음 내용을 다루는 실행 가능한 예제를 `packages/netron-browser/examples/`에 포함하고 있습니다:

- 기본 HTTP 사용법
- WebSocket 구독
- 인증 흐름
- 멀티 백엔드 라우팅
- 커스텀 미들웨어

## 모범 사례 {#best-practices}

- **직접 `invoke`를 호출하지 말고 서비스 프록시를 사용하세요.** 타입이 그대로 전달되므로 리팩터링을 안전하게 진행할 수 있습니다.
- **백엔드당 하나의 클라이언트만 사용하세요.** 렌더링할 때마다 새로 생성하지 말고, 클라이언트를 수명이 긴 싱글톤으로 취급하세요.
- **`AuthenticationClient`는 한 번만 연결하세요.** 탭 간 동기화를 위해서는 `storage` 이벤트를 통해 상태를 공유하는 단일 인스턴스가 필요합니다.
- **쓰기가 아닌 멱등적 읽기만 캐시하세요.** 변경(mutation) 작업은 캐시하는 대신 태그별로 무효화해야 합니다.
- **재시도 전에 서킷 브레이커를 확인하세요.** `circuitBreaker`가 구성된 `RetryManager`는 각 시도 전에 브레이커 상태를 확인하므로, 브레이커가 트립되면 재시도 루프가 응답하지 않는 백엔드에 계속 요청을 보내는 것을 방지할 수 있습니다.
- **`timeout`을 명시적으로 설정하세요.** 브라우저 fetch의 기본값은 사실상 타임아웃이 없는 것과 같으므로, 깔끔한 클라이언트 UX를 위해 `TimeoutError`로 처리되도록 하세요.
- **재연결 횟수를 제한하세요.** `maxReconnectAttempts`는 영구적인 장애가 발생한 후에도 탭이 무한정 연결을 시도하는 것을 방지합니다.

## 안티패턴 {#anti-patterns}

- **토큰을 쿠키와 localStorage에 동시에 저장하는 것.** 둘 중 하나만 선택하세요. 크로스 사이트 환경에서는 HttpOnly 쿠키가 더 적합하며, 동일 사이트 앱에서는 localStorage와 `AuthenticationClient` 조합이 더 적합합니다.
- **호출마다 새 클라이언트를 생성하는 것.** 캐싱이 무력화되고 WS 재연결이 끊어지며 연결 리소스가 낭비됩니다.
- **`Error`를 포괄적으로 catch하는 것.** 타입이 지정된 `code` 정보를 잃게 되므로, 항상 `instanceof TitanError`를 확인하세요.
- **`HttpClient`의 `retry` 옵션과 플루언트 `.retry(...)`를 중복 적용하는 것.** 이중 재시도는 장애 부하를 증폭시키므로, 한 계층만 선택하세요.
- **`maxReconnectAttempts: Infinity` 설정.** 서버가 실제로 중단된 경우 모든 탭에서 연결을 영원히 유지하려고 시도하게 됩니다.

## 관련 문서 {#see-also}

- [netron-react](./react.md) — 이 클라이언트를 기반으로 구축된 React 훅
- [Titan / Netron](../../titan/netron.md) — 서버 측
- [Titan / 오류 카탈로그](../../titan/modules/errors-catalog.mdx) — 타입이 지정된 오류
- [Prism](../prism/index.md) — 이 클라이언트와 함께 사용하는 UI 컴포넌트
