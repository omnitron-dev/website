---
sidebar_position: 2
id: "ko/titan/netron/transports"
slug: "/ko/docs/titan/netron/transports"
title: "트랜스포트"
description: "HTTP, WebSocket, TCP, Unix — 선택 기준과 구성 방법."
locale: "ko"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# 트랜스포트 {#transports}

트랜스포트는 Netron이 통신에 사용하는 와이어 프로토콜입니다. 네 가지가 기본으로 내장되어 있으며, 각각 필요에 따라 선택해 활성화(opt-in)합니다. 바인딩한 어떤 트랜스포트를 통해서든 동일한 `@Service` 클래스에 동일한 호출 규약과 동일한 미들웨어 스택으로 접근할 수 있습니다.

## 네 가지 트랜스포트 {#the-four-transports}

| 트랜스포트 | 적합한 용도                                            | 지연 시간 | 처리량 | 스트리밍 |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | 브라우저, REST 연동, 리버스 프록시 환경 | 보통  | 낮음–보통    | 아니요        |
| WebSocket  | 브라우저 구독, 지속적인 클라이언트 세션   | 낮음     | 높음       | 예       |
| TCP        | 클러스터 내부의 서비스 간 통신                 | 가장 낮음  | 가장 높음    | 예       |
| Unix       | 사이드카, CLI ↔ 데몬, 오버헤드가 낮은 로컬 IPC     | 가장 낮음  | 가장 높음    | 예       |

## 트랜스포트 구성 {#configuring-transports}

애플리케이션을 **시작하기 전에** `Netron` 인스턴스에 트랜스포트를 등록하세요. `registerTransportServer`는 서버 구성을 저장하고, `app.start()`가 등록된 리스너를 시작합니다:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })`는 트랜스포트 키, 서버 레이블, 그리고 `options` 객체(`{ host?, port?, path?, … }`)를 받습니다. 시작한 트랜스포트만 바인딩됩니다. 제한이 없는 공개 서비스에는 바인딩된 각 트랜스포트를 통해 모두 접근할 수 있습니다. 서비스 또는 멤버 선언에서 원격 노출 범위를 제한할 수 있습니다:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

실제 적용되는 노출 범위는 서비스 제한과 멤버 제한의 교집합입니다. `transports`를 생략하면 제한이 추가되지 않으며, `[]`는 모든 원격 트랜스포트를 거부합니다. `ws`는 `websocket`으로 정규화됩니다. 커스텀 트랜스포트는 리스너 레이블이 아니라 구현체의 `name`을 사용합니다. 잘못된 선언은 게시(publication) 단계에서 실패합니다. 제한 설정은 리스너를 시작하거나 인증 및 권한 검사를 대체하지 않습니다.

서버가 인그레스 트랜스포트를 결정합니다. 요청 헤더나 RPC 인자로 다른 트랜스포트 식별자를 선택할 수 없습니다. HTTP 호출 및 배치, 지속적 메서드 호출, 프로퍼티 연산 모두 동일한 경계를 강제합니다. 디스커버리, OpenAPI, 반환되는 중첩 서비스 인터페이스에도 해당 노출 범위가 반영되며, 알려진 서비스 이름이나 정의 ID를 호출하더라도 이를 우회할 수 없습니다. 신뢰할 수 있는 프로세스 내 호출은 로컬 연산으로 유지됩니다.

트랜스포트 제한에 의해 인터페이스 디스커버리가 거부되면, 클라이언트는 존재하지 않는 서비스에 대해서와 동일한 서비스 미발견 응답을 받습니다. 서버는 요청된 서비스, 피어 ID, 실제 인그레스 트랜스포트가 포함된 경고를 기록하므로, 운영자는 호출자에게 비공개 서비스를 노출하지 않으면서도 거부된 라우트와 누락된 게시를 구분할 수 있습니다.

전달된(forwarded) 정의는 선택적 트랜스포트 제한을 함께 전달할 수 있습니다. 게이트웨이는 이 제한을 넓힐 수 없으며, 해당 필드가 없는 이전 게시자의 정의는 트랜스포트 제한 없이 유지됩니다. 원격 전달에는 명시적인 [게이트웨이 ACL](./authentication.md#forwarding-through-a-gateway)도 필요합니다.

## 용도별 선택 기준 {#when-to-choose-what}

### HTTP {#http}

다음과 같은 경우 HTTP를 선택하세요:

- 브라우저가 서비스를 직접 호출하는 경우. (스트리밍이나 장기 유지 세션이 필요한 경우에만 WebSocket을 사용하세요.)
- 클라이언트와 서버 사이에 리버스 프록시(NGINX, Cloud Load Balancer, K8s Ingress)가 있는 경우. HTTP/1.1은 별도 구성 없이 이러한 프록시를 통과합니다.
- curl로 디버깅할 수 있는 엔드포인트가 필요한 경우.

비용: 호출당 HTTP 프레이밍 오버헤드(~50–200 µs)가 발생합니다. 사람이 발생시키는 트래픽에서는 무시할 수준이지만, 서비스 간 핫 패스(hot path)에서는 무시할 수 없습니다. Node.js에서 `HttpNativeServer`는 `res.once('close', ...)`에 `AbortController`를 바인딩하고(본문을 읽는 도중 클라이언트가 연결을 끊으면 상태 코드 `499`로 속도 제한기를 정산함), 본문이 없는 `Request` 인스턴스를 복제 없이 재사용하며, 크기가 작은 HTTP `200` `application/json` `/netron/invoke` 응답(`<= 4096`자, `content-encoding` 없음)을 Web `ReadableStream`으로 감싸지 않고 백프레셔 드레이닝(backpressure draining)과 함께 `ServerResponse`에 직접 기록합니다.

### WebSocket {#websocket}

다음과 같은 경우 WebSocket을 선택하세요:

- 서버 푸시(구독, 장기 유지 이벤트)가 필요한 경우.
- 지속적인 세션(연결당 한 번 인증을 설정하고 여러 호출에 걸쳐 재사용)이 필요한 경우.
- 브라우저에서 호출당 오버헤드를 낮추고 싶은 경우.

비용: 서버에 연결 상태가 유지됩니다. WebSocket은 상태를 유지하므로(stateful) 파드(pod)당 연결 수 제한이 적용됩니다.

### TCP {#tcp}

다음과 같은 경우 TCP를 선택하세요:

- 사설 네트워크 뒤의 클러스터 내부에서 서버 간 통신을 수행하는 경우.
- 가능한 가장 낮은 지연 시간이 필요한 경우.
- 리버스 프록시가 필요하지 않은 경우(TCP는 대부분의 HTTP 전용 프록시를 통과하지 못합니다).

비용: 피어 쌍당 하나의 지속적인 TCP 연결이 유지됩니다. RPC 호출은 해당 연결 위에서 멀티플렉싱되므로 별도의 연결 풀이 필요하지 않습니다.

### Unix 소켓 {#unix-sockets}

다음과 같은 경우 Unix를 선택하세요:

- 같은 호스트에 있는 두 프로세스가 통신해야 하는 경우(사이드카 패턴, CLI ↔ 데몬).
- 파일시스템 권한을 통한 OS 수준의 접근 제어가 필요한 경우.
- TCP/TLS 오버헤드를 없애고 싶은 경우.

제약 사항: 같은 호스트 내에서만 사용할 수 있습니다. Omnitron CLI는 로컬 슈퍼바이저와 통신할 때 Unix 소켓을 사용합니다.

## 트랜스포트 옵션 — 공통 {#transport-options--common}

모든 트랜스포트는 공통 `TransportOptions` 기반(`netron/transport/types.ts`)을 확장합니다. 가장 자주 사용되는 필드는 다음과 같습니다:

| 옵션              | 기본값                | 동작                                          |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | 수신 대기 위치(서버 `options`를 통해 설정)  |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | 바인딩할 인터페이스             |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | 인바운드 패킷의 최대 크기 상한(디코드 전에 검사) |
| `connectTimeout`    | `10_000`               | 클라이언트 및 서버에서 트랜스포트 연결 수립 및 피어 인사(greeting) 제한 시간 |
| `requestTimeout`    | `5_000` (기본); `HttpNativeServer`에서는 `30_000` (`0`이면 비활성화) | 요청당 타임아웃 |
| `streamTimeout`     | `30_000`               | 유휴 스트림 타임아웃                             |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Keepalive 구성 객체            |
| `compression`       | `false`                | 메시지 압축 활성화                      |

트랜스포트별 옵션은 그 위에 계층화됩니다:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay`(Nagle 알고리즘 비활성화), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize`(예: `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

통합된 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 옵션은 **없습니다** — 해당 이름들은 존재하지 않으므로 위의 실제 옵션 이름을 사용하세요.

## HTTP와 WebSocket 간 요청 예산 공유 {#share-a-request-budget-across-http-and-websocket}

프로세스당 하나의 제한기(limiter)를 생성하고 동일한 클라이언트를 처리하는 리스너들에 같은 객체를 전달하세요. 클라이언트 키는 두 트랜스포트에 걸쳐 하나의 고정 윈도우를 공유합니다. 제한기는 모든 클라이언트에 대한 전역 고정 윈도우도 함께 유지합니다. 각 윈도우는 첫 번째 허용 요청 시 시작되며 `windowMs` 경과 후 초기화됩니다.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP는 본문을 읽기 전에 1단위를 예약합니다. N개의 호출로 구성된 배치는 첫 번째 핸들러가 실행되기 전에 N−1단위를 추가로 필요로 합니다. 배치가 남은 허용량을 초과하더라도 인그레스 요청 자체는 횟수에 포함되며 핸들러는 실행되지 않습니다. WebSocket을 열거나 호출 또는 태스크를 시작할 때도 각각 1단위를 소비합니다. 윈도우가 가득 찬 상태에서도 이미 처리 중인(in-flight) 요청에 대한 응답은 완료될 수 있습니다.

기본 키는 원격 소켓 주소입니다. 일반 요청과 업그레이드 요청 모두에서 전달 헤더를 덮어쓰는 신뢰할 수 있는 프록시를 통해서만 접근 가능한 리스너에서만 `trustProxy`를 활성화하세요. 허용량이 소진된 HTTP 요청이나 업그레이드는 `429` 상태 코드와 초 단위의 `Retry-After` 헤더를 받습니다(`HttpClient`는 이를 `retryAfterMs`로 파싱하며 두 번째 디스패치를 발생시키지 않습니다. 공유 `RetryManager` 기본 정책에서는 핸들러가 쓰기를 커밋한 뒤에 `429`를 반환할 수도 있으므로 HTTP `429`를 자동 재시도하기 전에 `idempotent: true`를 요구합니다). 클라이언트별 윈도우와 전역 윈도우가 동시에 소진되면, 제한기는 어느 예산도 차감하지 않은 채 `clientRefusals`에 거부를 1회만 집계하고 `limit: maxRequests`를 보고하며, `retryAfter`가 두 윈도우를 모두 포괄하도록 `resetAt = Math.max(client.resetAt, global.resetAt)`를 계산합니다.

`requestLimiter.getStats()`를 호출하면 `totals` 아래에서 실시간 허용 집계를 확인할 수 있습니다: `{ admitted, refunded, clientRefusals, globalRefusals }` (생성 시점 또는 네 가지 카운터를 모두 `0`으로 초기화하는 마지막 `destroy()` 호출 이후 허용/환불된 비용 단위와 거부 횟수를 집계합니다). 이미 연결된 WebSocket에서는 호출자가 Netron 속도 제한 오류를 받습니다. 다음 프레임을 전달할 수 없는 스트림이나 거부가 대기 중인 상태에서도 계속 전송하는 피어는 WebSocket 코드 1013으로 연결이 종료됩니다. 이러한 종료는 상한이 있는 재연결 백오프(bounded reconnect backoff)로 처리하세요. 선택적 `whitelist`에 등록된 키는 두 상한을 모두 우회합니다. 별도의 데몬 프로세스들은 독립적인 윈도우를 유지합니다. 메서드 권한 검사는 트랜스포트 허용 이후에도 여전히 적용됩니다.

## 연결 제한 및 수명 주기 {#connection-limits-and-lifecycle}

`Netron`은 하나의 연결 관리자를 통해 `maxTotalConnections`(기본값 **100**)와 `maxConnectionsPerPeer`(기본값 **10**)를 강제합니다. 대기 중인 수신 인사(greeting)도 용량을 차지합니다. 아웃바운드 HTTP 피어 핸들 역시 개수에 포함되며, 인바운드 HTTP 요청은 해당 트랜스포트 미들웨어의 제한을 사용합니다. 이전에는 이 설정이 경고만 발생시키던 구버전에서 업그레이드하기 전에 측정된 최대 동시성을 기준으로 제한을 구성하세요.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()`는 실제 연결 수, 피어별 연결 수, 트랜스포트 바이트 합계를 보고합니다. 슬롯은 연결 해제, 거부된 핸드셰이크, 종료 시 반환되며, 수신 대기 서버를 시작하지 않는 클라이언트에서도 동일하게 반환됩니다.

피어 ID는 라우팅 식별자이지 **인증 수단이 아닙니다**. 수신 인사는 이미 연결된 식별자를 대체할 수 없습니다. 동시 접속하는 각 인증 주체마다 별도의 `Netron` 인스턴스를 사용하거나, 같은 서버에서 해당 식별자를 재사용하기 전에 기존 연결을 먼저 해제하세요. ID는 공백 및 제어 문자를 제외한 256자로 제한됩니다. 인사는 4096바이트 이내여야 하며 `connectTimeout` 내에 완료되어야 합니다.

Netron은 피어 핸드셰이크와 함께 재연결을 직접 소유합니다. 자신이 소유한 소켓에 대해서는 하위(raw) 트랜스포트의 재연결을 비활성화하여 복구 루프가 서로 충돌하지 않도록 방지합니다. Netron을 중지하면 대기 중인 핸드셰이크와 재연결이 취소되며, 늦게 도착한 결과는 닫힙니다.

시작은 구성된 모든 서버 트랜스포트가 사용 가능하고 정상적으로 시작된 경우에만 성공합니다. 어느 한 리스너라도 실패하면 Netron은 다른 팩토리들이 완료될 때까지 기다린 뒤, 생성된 모든 리스너와 연결을 `stop()`과 동일한 정리 경로를 통해 닫습니다. 늦게 완료된 팩토리가 실패한 시작 뒤에 소켓을 남겨 둘 수 없습니다. WebSocket 준비 완료는 호스트 해석과 외부 HTTP 서버를 포함해 네이티브 리스너를 기다립니다. 바인딩 오류가 발생하면 준비된 어댑터를 반환하는 대신 시작을 거부합니다. 옵션이나 `ws://host:0` 주소에 포트 `0`을 지정하면 OS에 사용 가능한 포트를 요청하며, 프로토콜 기본 포트를 선택하지 않습니다.
동시에 호출된 `stop()`은 해당 수명 주기에 합류하며, 정리가 진행되는 동안 새로운 `start()` 또는 `connect()` 호출은 거부됩니다. 구성 정보는 재시도를 위해 유지됩니다.

종료(close) 실패는 정상 중지로 처리되지 않고 오류로 보고됩니다. 다른 리소스들은 계속 해제되며, 실패한 리스너들은 `stop()`을 다시 시도할 수 있도록 등록된 상태로 남습니다. 불완전한 정리로 남겨진 리스너에 대해 `start()`가 준비 완료를 선언할 수는 없습니다. 재시도하기 전에 원래의 시작 오류와 정리 오류들을 함께 확인하세요.

지속적인 RPC 연결은 연결이 끊어질 때까지 임대(leased) 상태를 유지합니다. 풀 크기, 유휴 정리 및 풀 하트비트 옵션은 `connectionManager`를 통해 직접 관리되는 미임대 예비(spare) 연결에만 적용되며, 추가 RPC 소켓을 생성하거나 다른 사유로 유휴 상태인 지속 피어를 축출하지 않습니다. `ConnectionManager`는 체크아웃/획득/오류/종료 시 오래된 상태 점검 프로브를 취소하고, 트랜스포트 종료를 직렬화하며(`stop()`에서 이미 종료 중인 연결을 대기), `connection:idle` 이후 유휴 후보를 다시 확인하고, 리스너 예외를 격리합니다. `BaseConnection`은 디코딩된 바이너리 패킷을 재인코딩 없이 단독 `BinaryTransportAdapter` → `RemotePeer` 리스너로 직접 전달하며, 추가 리스너가 등록된 경우에는 순서가 보장된 `'packet'` / `'message'` 이벤트를 계속 전달합니다. 트랜스포트 keepalive가 연결 활성(liveness) 상태를 담당합니다.

## TLS {#tls}

Netron 트랜스포트는 현재 내장된 TLS/`tls` 옵션을 제공하지 않습니다. 프로세스 앞단의 로드 밸런서, 인그레스(ingress) 또는 리버스 프록시에서 TLS를 종료하세요. HTTP와 WebSocket은 이러한 구성을 문제없이 통과합니다. 호스트 간 TCP 통신의 경우 사설 네트워크나 터널을 통해 실행하세요.

Unix 소켓은 전송 암호화가 필요하지 않으며, 접근 제어는 파일 시스템 권한으로 이루어집니다.

## 동일한 서비스, 여러 트랜스포트 — 무엇이 달라지나요? {#same-service-multiple-transports--what-changes}

서비스 코드에서는 아무것도 달라지지 않습니다. 동일한 디스패치 로직, 동일한 미들웨어 스택, 동일한 오류 매핑이 그대로 적용됩니다. 메서드 본문에서는 트랜스포트가 보이지 않습니다.

클라이언트 측에는 몇 가지 차이점이 있습니다.

- **브라우저**는 HTTP와 WebSocket만 사용할 수 있습니다.
- **스트리밍 메서드**(`AsyncIterable<T>`를 반환하는 메서드)는 WS, TCP 또는 Unix가 필요합니다. HTTP는 스트리밍을 지원하지 않습니다.
- **WS 연결 상태**는 호출 간에 유지됩니다. 초기 자격 증명은 각 호출 전에 재검증되므로, 권한 취소와 역할 변경이 연결 시점에 고정되지 않습니다. HTTP는 요청마다 인증을 수행합니다.

## 트랜스포트 레지스트리 {#the-transport-registry}

트랜스포트는 플러그인 방식으로 확장할 수 있습니다. **모든 `Netron` 인스턴스는 자체 레지스트리를 소유**하며(생성자의 `new TransportRegistry()`), 이 레지스트리는 `tcp`, `ws`/`websocket`, `unix`를 자동으로 등록합니다. 트랜스포트 인터페이스를 구현하고 **인스턴스에** 등록하여 직접 만든 트랜스포트를 추가할 수 있습니다.

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer`는 해당 이름이 먼저 등록되어 있지 않으면 `NotFound` 오류를 발생시키므로, 두 호출의 순서가 중요합니다.

커스텀 트랜스포트는 이를 제공하는 각 Netron 인스턴스에 등록하세요. 인스턴스가 자체 트랜스포트 레지스트리를 소유합니다.

## 런타임별 트랜스포트 지원 현황 {#cross-runtime-transport-availability}

| 런타임 | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| 브라우저 | ✓    | ✓         | —   | —    |

새로 생성된 `Netron`에는 이미 `tcp`, `ws`/`websocket`, `unix`가 등록되어 있습니다.
**HTTP는 절대 자동으로 등록되지 않으므로**, HTTP 서버를 시작하기 전에 인스턴스에 직접 등록해야 합니다.

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

브라우저 환경에서는 [Netron 브라우저 클라이언트](../../frontend/netron/browser.md)를 사용하세요.

## HTTP 실패 및 데드라인 {#http-failures-and-deadlines}

Titan과 브라우저 클라이언트는 동일한 `netron-protocol` 계약을 통해 HTTP 오류를 디코딩합니다. 숫자, 십진수 문자열 및 공유 심볼릭 코드는 피어, 직접 연결, 요청별 힌트 경로 전반에서 해당 카테고리를 유지합니다. 알 수 없는 애플리케이션 심볼은 `details.errorCode`에 남으며, HTTP 실패 상태가 카테고리로 사용됩니다. 요청, 상관관계(correlation) 및 추적(trace) 헤더는 디코딩 후에도 보존됩니다. 401/403 거부는 내부 오류나 재시도 가능한 장애로 변환되어서는 안 됩니다.

요청 데드라인은 응답 헤더와 본문 소비를 모두 포함합니다. HTTP 서버에서 실제 적용되는 호출 데드라인은 `requestTimeout`과 호출자의 `hints.timeout` 중 더 짧은 양수 값입니다(`2_147_483_647` ms 상한 적용; `requestTimeout: 0`은 서버 상한을 비활성화하지만 양수인 호출자 힌트는 여전히 적용됩니다). 순차 배치 항목은 각각 배치 시작 시점부터 데드라인을 측정하며, 시간 초과된 선행 항목이 정리(unwind)되는 동안에도 순서를 유지합니다. 패스트 패스(fast-path)와 미들웨어 호출 모두 `getCurrentInvocationContext()` 및 `NetronMiddlewareContext`에서 `signal`(`AbortSignal`)과 `deadline`(로컬 `performance.now()` 클록)을 노출하며, 미들웨어, 핸들러 및 비동기 제너레이터 `yield` 전후로 취소 여부를 확인합니다. 중단된 핸들러는 `finishing`에서 계속 추적되므로 `HttpServer.drain()`이 (드레인 타임아웃까지) 완료를 기다립니다. Node Netron HTTP 클라이언트(`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`)는 상위 호출의 `signal`/`deadline`을 자동으로 상속하고, 네트워크상으로는 남은 상대적 `hints.timeout`만 전송하며, `/netron/invoke` POST 요청에 대해 `redirect: 'error'`를 강제합니다. 각 동시 요청은 자체 취소 컨트롤러를 가지며, 연결을 닫으면 대기 중인 모든 요청이 취소됩니다. `connection.send()`를 통해 전송된 유효한 요청은 트랜스포트 실패와 원격 거부를 호출자에게 전파합니다. 타임아웃은 확인 응답을 받지 못했다는 의미이지, 원격 변경 작업이 취소되었다는 의미가 아닙니다.

## 안티패턴 {#anti-patterns}

- **기본적으로 네 가지 트랜스포트를 모두 바인딩하는 경우.** 열려 있는 각 트랜스포트는 하나의 포트이자 공격 표면(attack surface)입니다. 필요한 것만 바인딩하세요.
- **서비스 간 핫 패스(hot path)에 HTTP를 사용하는 경우.** 호출당 프레이밍 비용이 지배적이 됩니다. 클러스터 내부에서는 TCP나 WS를 사용하세요.
- **수명이 짧은 클라이언트에 WebSocket을 사용하는 경우.** 연결 후 한 번 호출하고 바로 끊는 단기 클라이언트는 연결 설정 비용을 매번 반복해서 지불하게 됩니다. 이 경우 HTTP가 더 단순합니다.
- **패킷 상한을 기본값인 16 MiB로 두는 경우.** `maxPacketSize`(및 HTTP의 `maxRequestSize`)를 계약에 실제로 필요한 크기로 줄이세요. 이는 신뢰할 수 없는 피어 트랜스포트에서 의도치 않은 메모리 증폭(memory amplification)을 방지합니다.
