---
sidebar_position: 4
id: "ko/frontend/netron/transports"
slug: "/ko/docs/frontend/netron/transports"
title: "트랜스포트"
description: "Netron 트랜스포트를 선택하고, 호출 수명을 제한하며, 연결 복구 과정을 관찰합니다."
locale: "ko"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# 트랜스포트 {#transports}

호출하려는 URL에서 서비스가 노출하는 트랜스포트를 선택합니다. 게이트웨이는 한 경로에서 HTTP RPC를 제공하고 다른 경로에서 WebSocket 업그레이드를 제공할 수 있습니다.

| 클라이언트 | 용도 | 트랜스포트 선택 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 단일 백엔드에 대한 프레임워크 독립적인 RPC | 기본값 `http` 또는 명시적 `websocket` |
| `HttpClient` | 인증 또는 커스텀 미들웨어가 포함된 HTTP RPC | HTTP |
| `WebSocketClient` | 바이너리 RPC, 서버 시작 작업 및 재연결 이벤트 | WebSocket |
| `createMultiBackendClient` | 별도의 엔드포인트와 정책을 가진 여러 백엔드 | 백엔드별로 `http` 또는 `websocket` 구성 |
| `NetronReactClient` | React 쿼리, 뮤테이션 및 이벤트 구독 | `http`, `websocket` 또는 React 전용 `auto` |

## HTTP {#http}

절대 기본 URL을 지정합니다. 브라우저 클라이언트는 `/netron/invoke`를 덧붙여 JSON POST 요청을 전송합니다. HTTP `connect()`는 클라이언트를 로컬에서 초기화합니다. 서비스에 연결 가능한지 확인하려면 허용된 읽기 작업이나 준비 상태 프로브(readiness probe)를 호출합니다.

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### 호출 수명과 재실행 {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal`은 로컬 제어 상태이며, 와이어 페이로드에 절대 포함되지 않습니다. 취소 시 `signal.reason`으로 거부됩니다. 마감 기한(deadline)은 전송 시도, 백오프(backoff), 응답 본문 디코딩 및 응답 미들웨어를 모두 포함합니다. 헤더가 마감 기한 전에 도착한 응답이라도 본문을 읽는 도중에 시간 초과가 발생할 수 있습니다. 취소와 마감 기한 만료는 네트워크 재시도나 인증 갱신을 트리거하지 않습니다. 호출 측을 중단(abort)하더라도 서버가 이미 수락한 작업은 롤백되지 않습니다.

네트워크 재시도에는 클라이언트 설정 `http.retry: true`와 호출 옵션 `idempotent: true`가 **모두** 필요합니다. 두 번째 옵션은 멱등성 키나 서버 측 중복 제거 보장이 아니라, 해당 작업에 대한 호출자의 선언입니다. 연결 실패로 응답을 받지 못했다는 이유만으로 쓰기 작업에 이 옵션을 설정해서는 안 됩니다. 쓰기 작업을 재시도해야 하는 경우에는 서버 측 재실행(replay) 시맨틱이 적용된 도메인 작업 ID를 사용해야 합니다. 직접 HTTP 클라이언트는 메서드 이름만으로 이 속성을 추론하지 않습니다.

고정된 RPC 엔드포인트의 경우 `createClient`에서 `http.redirect`를 사용하거나 `HttpClient`에 `redirect: 'error'`를 직접 전달합니다.
그러면 Fetch는 다른 주소로 요청을 재실행하기 전에 리다이렉트를 거부합니다.
이를 통해 게시 본문(publication body)과 커스텀 자격 증명 헤더를 보호할 수 있습니다. 다중 백엔드 환경에서는 이 정책이 필요한 백엔드에 `http.redirect`를 설정합니다. 옵션을 생략하면 기본 Fetch 리다이렉트 동작이 유지됩니다.

서비스 쿼리 훅은 쿼리 취소 시그널을 전달합니다. 컴포넌트가 마운트 해제되더라도 뮤테이션은 자동으로 취소되지 않습니다. 서버 측 결과가 이미 커밋되었을 수 있기 때문입니다.

### HTTP 와이어 포맷 {#http-wire-format}

직접 브라우저 트랜스포트는 `/netron/invoke`로 JSON을 POST 전송합니다.

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

성공 응답에는 동일한 `id`, `success: true`, 그리고 `data`가 포함됩니다.
실패한 호출에는 `success: false`와 구조화된 `error`가 포함됩니다. 또한 Titan은 RPC 수락(admission) 이전에 HTTP 트랜스포트 오류로 요청을 거부할 수도 있습니다. 클라이언트는 이러한 거부를 정상적인 RPC 엔벨로프(envelope)와 구분합니다. ID 불일치, 잘못된 형식의 엔벨로프, 또는 RPC 성공을 담은 HTTP 실패 응답은 모두 거부됩니다. 애플리케이션 페이로드에는 여전히 자체 런타임 스키마가 필요합니다. TypeScript 반환 타입만으로는 네트워크를 통해 수신된 바이트를 검증할 수 없습니다.

## WebSocket {#websocket}

바이너리 Netron WebSocket 리스너의 URL을 사용합니다. 호출을 보내기 전에 `connect()`를 대기(`await`)합니다. 이 메서드는 Netron 핸드셰이크가 완료될 때까지 기다립니다. 연결 이벤트, 서비스 디스커버리 또는 서버 시작 작업 핸들러가 필요한 경우 직접 클라이언트를 사용합니다.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

서비스 디스커버리는 연결된 서버에서 서비스의 와이어 정의 ID를 확인합니다. 이는 선택적(opt-in) 기능이며, 신뢰할 수 있는 엔드포인트에 대해서만 활성화해야 합니다. 대안으로, 이미 알고 있는 `serviceDefinitions` 맵을 제공할 수도 있습니다. 서비스 계약(contract)에서 요구하는 경우 `socket.onTask(name, handler)`를 사용하여 이름 있는 서버 시작 작업을 등록합니다.

### 재연결 동작 {#reconnect-behaviour}

자동 재연결은 기본적으로 활성화되어 있습니다. 기본 재시도 간격은 1,000 ms이며 기본 시도 횟수 제한은 `Infinity`입니다. 일반적인 재시도는 지터(jitter)가 포함된 지수 백오프를 사용하며, 기본 간격 기준 최대 30초로 제한됩니다. 종료 코드 1012로 통지되는 서버 재시작의 경우 1–3초의 초기 지터 지연이 적용됩니다. `reconnecting` 이벤트는 실제 지연 시간을 노출합니다. 유한한 재시도 제한 횟수를 모두 소진하면 상태가 `failed`로 설정되고 `reconnect-failed` 이벤트가 발생합니다. 명시적으로 `disconnect()`를 호출하면 재연결 루프가 종료됩니다.

닫힌 소켓은 대기 중인 호출을 거부합니다. 중단된 쓰기 작업의 경우, 다시 제출하기 전에 기록된 결과를 먼저 확인해야 합니다. 이벤트의 경우 React 구독 관리자가 재연결 후 구독된 이름을 다시 등록합니다. 중단 기간 동안 누락된 이벤트는 서비스의 커서나 새 스냅샷을 사용하여 복구합니다.

## React 트랜스포트 선택 {#react-transport-selection}

HTTP 게이트웨이 뒤에 있는 React 애플리케이션을 포함하여 HTTP 전용 API에는 `transport: 'http'`를 사용합니다. WebSocket 전용 서비스에는 `'websocket'`을 사용합니다.

`NetronReactClient`의 기본값은 `'auto'`입니다. 브라우저 `window`가 없으면 HTTP를 선택합니다. 브라우저 환경에서는 먼저 WebSocket을 열고 핸드셰이크를 기다린 다음, 동일한 구성 URL로 HTTP를 초기화합니다. 호출은 연결된 WebSocket을 우선 사용하며, 소켓이 끊긴 동안에는 초기화된 HTTP 클라이언트를 사용할 수 있습니다. 초기 WebSocket 연결이 실패하면 `connect()`는 HTTP 초기화 이전에 거부됩니다. 이 모드를 사용하려면 WebSocket 업그레이드와 HTTP RPC 경로를 모두 제공하는 절대 HTTP(S) 기본 URL을 지정해야 합니다. 엔드포인트가 분리되어 있는 경우에는 각 백엔드를 명시적으로 구성해야 합니다.

## 연결 상태 및 메트릭 {#connection-state-and-metrics}

직접 브라우저 클라이언트는 `getState()`와 `getMetrics()`를 노출합니다. 연결 상태는 `disconnected`, `connecting`, `connected`, `reconnecting`, `failed`입니다. `NetronProvider` 내부의 React 컴포넌트는 `useNetronConnection()`에서 `state`, `error`, `reconnect`를 읽을 수 있습니다.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

이 카운터들은 해당 클라이언트에 속합니다. `avgLatency`는 선택 사항이며 밀리초 단위로 측정됩니다. 개별 읽기 작업에 캐싱이나 중복 제거가 필요한 경우 쿼리 캐시 또는 [플루언트 HTTP 인터페이스](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)를 사용합니다.

## 관련 문서 {#see-also}

- [HTTP 및 WebSocket 클라이언트](./browser.md)
- [인증 및 쿠키 트랜스포트](./auth.md)
- [React 구독](./react.md)
- [다중 백엔드 라우팅](./multi-backend.md)
