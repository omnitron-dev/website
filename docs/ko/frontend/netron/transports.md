---
sidebar_position: 4
id: "ko/frontend/netron/transports"
slug: "/ko/docs/frontend/netron/transports"
title: "전송 방식"
description: "Netron 전송 방식을 선택하고, 호출 수명을 제한하며, 연결 복구 상태를 확인합니다."
locale: "ko"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# 전송 방식 {#transports}

호출하려는 URL에서 서비스가 제공하는 전송 방식을 선택하십시오. 게이트웨이는
한 경로에서 HTTP RPC를 제공하고 다른 경로에서 WebSocket 업그레이드를
처리할 수 있습니다.

| 클라이언트 | 용도 | 전송 방식 선택 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 단일 백엔드에 대한 프레임워크 독립적인 RPC | 기본값 `http`, 또는 명시적 `websocket` |
| `HttpClient` | 인증 또는 커스텀 미들웨어를 사용하는 HTTP RPC | HTTP |
| `WebSocketClient` | 바이너리 RPC, 서버 시작 태스크 및 재연결 이벤트 | WebSocket |
| `createMultiBackendClient` | 별도의 엔드포인트와 정책을 가진 여러 백엔드 | 백엔드별로 `http` 또는 `websocket` 구성 |
| `NetronReactClient` | React 쿼리, 뮤테이션 및 이벤트 구독 | `http`, `websocket` 또는 React 전용 `auto` |

## HTTP {#http}

절대 기본 URL을 제공하십시오. 브라우저 클라이언트는 `/netron/invoke`를
덧붙여 JSON POST를 전송합니다. HTTP `connect()`는 클라이언트를 로컬에서
초기화합니다. 서비스에 도달할 수 있는지 확인하려면 허용된 읽기 작업이나
준비 상태 프로브를 호출하십시오.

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

### 호출 수명 및 재전송 {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal`은 로컬 제어 상태이며, 네트워크 전송 페이로드의 일부가 아닙니다.
취소 시 `signal.reason`과 함께 거부됩니다. 호출 마감 시한은 **`PRE_REQUEST`
미들웨어 이전**에 시작되며(미들웨어는 `ctx.request.timeout`을 단축할 수
있지만 타이머를 재시작하거나 연장할 수는 없습니다), `PRE_REQUEST`, WebSocket
디스커버리, 전송 시도, 백오프, 응답 본문 디코딩 및 `POST_RESPONSE` 미들웨어를
모두 포괄합니다. 마감 시한 전에 헤더가 도착한 응답이라도 본문을 읽는 도중
타임아웃이 발생할 수 있습니다. `HttpClient`에서 `disconnect()`를 호출하거나
`WebSocketClient`의 연결을 닫거나 해제하면, 활성 상태 및 대기열에 있는 모든
호출이 중단되어 교체된 연결을 통해 다시 실행되지 않습니다. 취소 및 마감 시한
만료는 네트워크 재시도나 인증 갱신을 트리거하지 않습니다. 호출자를 중단해도
서버가 이미 수락한 작업은 롤백되지 않습니다.

네트워크 재시도를 수행하려면 클라이언트의 `http.retry: true`와 호출의
`idempotent: true`가 **모두** 필요합니다. 두 번째 옵션은 해당 작업에 대한
호출자의 단언(assertion)일 뿐, 멱등성 키나 서버 측 중복 제거 보장이
아닙니다. 실패한 연결에서 응답을 받지 못했다는 이유만으로 쓰기 작업에 이 옵션을
설정하지 마십시오. 쓰기 작업을 재시도해야 하는 경우 서버 측 재전송(replay)
시맨틱을 갖춘 도메인 작업 ID를 사용하십시오. 직접 HTTP 클라이언트는 메서드
이름으로부터 이 속성을 유추하지 않습니다.

고정된 RPC 엔드포인트의 경우 `createClient`에서 `http.redirect`를 사용하거나
`HttpClient`에 `redirect: 'error'`를 직접 전달하십시오. 그러면 Fetch가 요청을
다른 주소로 재전송하기 전에 리다이렉트를 거부합니다. 이를 통해 발행(publication)
본문과 커스텀 자격 증명 헤더를 보호할 수 있습니다. 여러 백엔드를 사용하는 경우
이 정책이 필요한 백엔드에 `http.redirect`를 설정하십시오. 이 옵션을 생략하면
기본 Fetch 리다이렉트 동작이 유지됩니다.

서비스 쿼리 훅은 쿼리 취소 시그널을 전달합니다. 컴포넌트가 언마운트되어도
뮤테이션이 자동으로 취소되지는 않습니다. 서버 측 결과가 이미 커밋되었을 수
있기 때문입니다.

### HTTP 와이어 포맷 {#http-wire-format}

직접 브라우저 전송 계층은 `/netron/invoke`로 JSON을 POST 전송합니다:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

성공한 응답에는 동일한 `id`, `success: true` 및 `data`가 포함됩니다.
실패한 호출에는 `success: false`와 구조화된 `error`가 포함됩니다. Titan은
RPC 수락 이전에 HTTP 전송 오류로 요청을 거부할 수도 있습니다. 클라이언트는
이러한 거부를 성공한 RPC 엔벨로프와 구분합니다. 일치하지 않는 ID, 잘못된
형식의 엔벨로프, 또는 RPC 성공을 담은 HTTP 실패 응답은 모두 거부됩니다.
애플리케이션 페이로드에는 여전히 자체 런타임 스키마가 필요합니다. TypeScript
반환 타입만으로는 네트워크를 통해 수신된 바이트를 검증할 수 없습니다.

## WebSocket {#websocket}

바이너리 Netron WebSocket 리스너의 URL을 사용하십시오. 호출을 발행하기 전에
`connect()`를 `await`하십시오. 이 메서드는 Netron 핸드셰이크가 완료될 때까지
대기합니다. 연결 이벤트, 서비스 디스커버리 또는 서버 시작 태스크 핸들러가
필요한 경우 직접 클라이언트를 사용하십시오.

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

서비스 디스커버리는 연결된 서버에서 서비스의 와이어 정의 ID를 확인합니다.
이는 선택적 기능(opt-in)이므로 신뢰할 수 있는 엔드포인트에서만 활성화하십시오.
또는 알려진 `serviceDefinitions` 맵을 제공할 수도 있습니다. 서비스 계약에서
요구하는 경우 `socket.onTask(name, handler)`를 사용하여 이름 있는 서버 시작
태스크를 등록하십시오. `discoverServices()`는 동시 조회를 자동 `invoke()`
디스커버리와 병합하며, `clearDiscoveredDefinitions()`와 재연결은 보류 중인
조회를 종료시킵니다(늦게 도착한 응답은 `ConnectionError`로 거부됩니다). 호출에서
오래된 정의 오류가 발생하면 `WebSocketClient`는 캐시된 `defId`를 지우고,
**`options.idempotent === true`인 경우에만** 같은 호출 내에서 자동 재디스커버리
및 재시도를 수행합니다. 멱등성이 없는 호출은 캐시된 정의를 무효화하고 오류를
다시 throw합니다.

`isConnected()`가 `true`가 되고 `'connect'` 이벤트가 발생하는 시점은 Netron
핸드셰이크가 완료된 이후입니다. 소켓 리스너는 현재 소켓 인스턴스에 엄격하게
바인딩되므로, 종료되었거나 닫힌 소켓에서 온 콜백이나 태스크 응답은 무시됩니다.

### 재연결 동작 {#reconnect-behaviour}

자동 재연결은 기본적으로 활성화되어 있습니다. 기본 재시도 간격은 1,000 ms이며
기본 시도 횟수 제한은 `Infinity`입니다. 일반적인 재시도는 지터(jitter)가 적용된
지수 백오프를 사용하며, 기본 간격 기준 최대 30초로 제한됩니다. 종료 코드 1012로
알려진 서버 재시작의 경우 1~3초의 초기 지터 지연이 적용됩니다. `reconnecting`
이벤트는 실제 지연 시간을 노출합니다. 유한한 재시도 제한을 모두 소진하면 상태가
`failed`로 전환되고 `reconnect-failed`가 발생합니다. 명시적인 `disconnect()`
호출은 재연결 루프를 종료합니다.

소켓이 닫히면 대기 중인 호출들이 거부됩니다. 중단된 쓰기 작업의 경우, 다시
제출하기 전에 기록된 결과를 먼저 확인하십시오. 이벤트의 경우 React 구독 관리자가
재연결 후 구독된 이름들을 다시 등록합니다. 중단 기간 동안 누락된 이벤트는
서비스의 커서나 새 스냅샷을 사용하여 복구하십시오.

직접 클라이언트 클래스는 `@omnitron-dev/netron-browser/client/http` 및
`@omnitron-dev/netron-browser/client/websocket`에서 개별적으로 임포트할 수도
있습니다.

### 멀티 탭 WebSocket 리더 선출 {#multi-tab-leader-election}

여러 개의 열린 탭에서 브라우저 프로필당 하나의 공유 WebSocket을 유지하려면
`@omnitron-dev/netron-browser`의 `createLeaderElection`을 사용하십시오
(`createWebLocksAdapter` 및 `createBroadcastChannelAdapter` 기반이며, 테스트에서는
`ILeaderLock` / `ILeaderChannel` 어댑터를 주입할 수 있고, Web Locks와
BroadcastChannel이 모두 없으면 `LeaderElectionUnavailableError`를 throw합니다):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

리더 탭이 닫히거나 `dispose()`를 호출하면 브라우저가 Web Lock을 해제하고
대기 중인 다음 탭을 자동으로 승격시킵니다.

## React 전송 방식 선택 {#react-transport-selection}

HTTP 게이트웨이 뒤에서 동작하는 React 애플리케이션을 포함하여 HTTP 전용 API에는
`transport: 'http'`를 사용하십시오. WebSocket 전용 서비스에는 `'websocket'`을
사용하십시오.

`NetronReactClient`의 기본값은 `'auto'`입니다. 브라우저 `window`가 없는
환경에서는 HTTP를 선택합니다. 브라우저에서는 먼저 WebSocket을 열고 핸드셰이크를
기다린 다음, 동일한 구성된 URL로 HTTP를 초기화합니다. 호출 시에는 연결된
WebSocket을 우선 사용하며, 소켓 연결이 끊긴 동안에는 초기화된 HTTP 클라이언트를
사용할 수 있습니다. 초기 WebSocket 연결에 실패하면 HTTP 초기화 전에 `connect()`가
거부됩니다. 이 모드를 사용하려면 WebSocket 업그레이드와 HTTP RPC 경로를 모두
제공하는 절대 HTTP(S) 기본 URL을 지정해야 합니다. 엔드포인트가 분리되어 있는
경우에는 각 백엔드를 명시적으로 구성하십시오.

## 연결 상태 및 메트릭 {#connection-state-and-metrics}

직접 브라우저 클라이언트는 `getState()`와 `getMetrics()`를 제공합니다.
연결 상태는 `disconnected`, `connecting`, `connected`, `reconnecting` 및
`failed`입니다. `NetronProvider` 내부의 React 컴포넌트는 `useNetronConnection()`에서
`state`, `error` 및 `reconnect`를 읽을 수 있습니다.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

이 카운터들은 해당 클라이언트에 속합니다. `avgLatency`는 선택 사항이며
밀리초 단위로 측정됩니다. 개별 읽기 작업에 캐싱이나 중복 제거가 필요한 경우
쿼리 캐시 또는 [플루언트 HTTP 인터페이스](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)를
사용하십시오.

## 참고 항목 {#see-also}

- [HTTP 및 WebSocket 클라이언트](./browser.md)
- [인증 및 쿠키 전송](./auth.md)
- [React 구독](./react.md)
- [멀티 백엔드 라우팅](./multi-backend.md)
