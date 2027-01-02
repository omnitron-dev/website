---
sidebar_position: 2
id: "ko/titan/netron/transports"
slug: "/ko/docs/titan/netron/transports"
title: "트랜스포트"
description: "HTTP, WebSocket, TCP, Unix — 선택 기준과 구성 방법을 안내합니다."
locale: "ko"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# 트랜스포트 {#transports}

트랜스포트는 Netron이 통신에 사용하는 와이어 프로토콜입니다. 4가지가 기본 내장되어 있으며, 각각 선택적으로 활성화할 수 있습니다. 동일한 `@Service` 클래스에 대해 바인딩한 어떤 트랜스포트를 통해서든 동일한 호출 규약, 호출 권한 검증, 오류 매핑으로 접근할 수 있습니다(HTTP의 경우 `MiddlewarePipeline`이 추가로 실행됩니다).

## 4가지 트랜스포트 {#the-four-transports}

| 트랜스포트 | 적합한 용도                                            | 지연 시간 | 처리량    | 스트리밍 |
| ---------- | ------------------------------------------------------ | --------- | --------- | -------- |
| HTTP       | 브라우저, REST 연동, 리버스 프록시 환경                | 보통      | 낮음–보통 | 아니요   |
| WebSocket  | 브라우저 구독, 지속형 클라이언트 세션                  | 낮음      | 높음      | 예       |
| TCP        | 클러스터 내부 서비스 간 통신                           | 최저      | 최고      | 예       |
| Unix       | 사이드카, CLI ↔ 데몬, 저오버헤드 로컬 IPC              | 최저      | 최고      | 예       |

## 트랜스포트 구성하기 {#configuring-transports}

애플리케이션의 `Netron` 인스턴스에 트랜스포트를 **시작 전에** 등록하세요. `registerTransportServer`는 서버 구성을 저장하고, `app.start()`가 등록된 리스너를 시작합니다:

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

`registerTransportServer(name, { name, options })`는 트랜스포트 키, 서버 레이블, `options` 객체(`{ host?, port?, path?, … }`)를 인자로 받습니다. 시작한 트랜스포트만 바인딩됩니다. 제한이 없는 공개 서비스는 바인딩된 모든 트랜스포트를 통해 접근할 수 있습니다. 서비스 또는 멤버 선언에서 원격 노출 범위를 제한할 수 있습니다:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

실제 유효한 노출 범위는 서비스 제한과 멤버 제한의 교집합입니다. `transports`를 생략하면 제한이 추가되지 않으며, `[]`는 모든 원격 트랜스포트를 거부합니다. `ws`는 `websocket`으로 정규화됩니다. 커스텀 트랜스포트는 리스너 레이블이 아니라 해당 구현체의 `name`을 사용합니다. 잘못된 선언은 게시(publication) 단계에서 실패합니다. 이러한 제한은 리스너를 시작하지 않으며 인증 및 권한 검증을 대체하지도 않습니다.

수신(ingress) 트랜스포트는 서버가 결정합니다. 요청 헤더나 RPC 인자로 다른 트랜스포트 식별자를 선택할 수 없습니다. HTTP 호출 및 배치, 지속 연결 메서드 호출, 프로퍼티 연산 모두 동일한 경계를 적용합니다. 서비스 탐색(discovery), OpenAPI, 반환되는 중첩 서비스 인터페이스에는 해당 노출 범위가 반영되며, 이미 알려진 서비스 이름이나 정의 ID를 호출하더라도 이 제한을 우회할 수 없습니다. 신뢰할 수 있는 프로세스 내(in-process) 호출은 로컬 연산으로 유지됩니다.

트랜스포트 제한으로 인터페이스 탐색이 거부되면, 클라이언트는 알 수 없는 서비스에 대한 요청과 동일한 서비스 미발견(service-not-found) 응답을 받습니다. 서버는 요청된 서비스, 피어 ID, 실제 수신 트랜스포트를 경고 로그로 기록하므로, 운영자는 호출자에게 비공개 서비스의 존재를 노출하지 않으면서도 거부된 경로와 게시되지 않은 서비스를 구분할 수 있습니다.

전달(forwarded)되는 정의에는 선택적 트랜스포트 제한이 포함될 수 있습니다. 게이트웨이는 이 제한을 넓힐 수 없으며, 해당 필드가 없는 이전 게시자의 정의는 트랜스포트 제한이 없는 상태로 유지됩니다. 원격 전달을 사용하려면 명시적인 [게이트웨이 ACL](./authentication.md#forwarding-through-a-gateway)도 필요합니다.

## 상황별 선택 기준 {#when-to-choose-what}

### HTTP {#http}

다음과 같은 경우 HTTP를 선택하세요:

- 브라우저가 서비스를 직접 호출할 때(스트리밍이나 장기 유지 세션이 필요한 경우에만 WebSocket을 사용하세요).
- 클라이언트와 서버 사이에 리버스 프록시(NGINX, Cloud Load Balancer, K8s Ingress)가 있을 때. HTTP/1.1은 별도의 설정 없이 이를 통과합니다.
- curl로 디버깅할 수 있는 엔드포인트가 필요할 때.

비용: 호출당 HTTP 프레이밍 오버헤드(약 50–200 µs)가 발생합니다. 사용자 중심 트래픽에서는 무시할 수준이지만, 서비스 간 핫 패스(hot path)에서는 영향이 큽니다. Node.js 환경에서 `HttpNativeServer`는 `AbortController`를 `res.once('close', ...)`에 바인딩하여(본문을 읽는 도중 클라이언트가 연결을 끊으면 상태 코드 `499`로 속도 제한기를 정산함) 본문이 없는 `Request` 인스턴스를 복제 없이 재사용하며, 작은 크기의 HTTP `200` `application/json` `/netron/invoke` 응답(`<= 4096`자, `content-encoding` 없음)은 Web `ReadableStream`으로 감싸는 대신 백프레셔 드레이닝(backpressure draining)을 적용해 `ServerResponse`에 직접 씁니다.

### WebSocket {#websocket}

다음과 같은 경우 WebSocket을 선택하세요:

- 서버 푸시(구독, 장기 유지 이벤트)가 필요할 때.
- 지속형 세션(연결당 인증을 한 번만 설정하고 여러 호출에서 재사용)이 필요할 때.
- 브라우저에서 호출당 오버헤드를 낮추고 싶을 때.

비용: 서버에 연결 상태가 유지됩니다. WebSocket은 상태 저장형(stateful)이므로 파드당 연결 수 제한이 적용됩니다.

### TCP {#tcp}

다음과 같은 경우 TCP를 선택하세요:

- 프라이빗 네트워크 뒤의 클러스터 내부에서 서버 간 통신을 할 때.
- 가능한 한 가장 낮은 지연 시간이 필요할 때.
- 리버스 프록시가 필요하지 않을 때(TCP는 대부분의 HTTP 전용 프록시를 통과하지 못합니다).

비용: 피어 쌍당 하나의 지속형 TCP 연결이 유지됩니다. RPC 호출은 해당 연결 위에서 멀티플렉싱되므로 별도의 커넥션 풀이 필요하지 않습니다.

### Unix 소켓 {#unix-sockets}

다음과 같은 경우 Unix 소켓을 선택하세요:

- 동일 호스트의 두 프로세스가 통신해야 할 때(사이드카 패턴, CLI ↔ 데몬).
- 파일 시스템 권한을 통한 OS 수준의 접근 제어를 원할 때.
- TCP/TLS 오버헤드를 없애고 싶을 때.

제약 사항: 동일 호스트 내에서만 사용할 수 있습니다. Omnitron CLI는 로컬 슈퍼바이저와 통신할 때 Unix 소켓을 사용합니다.

## 공통 트랜스포트 옵션 {#transport-options--common}

모든 트랜스포트는 공통 `TransportOptions` 기본 인터페이스(`netron/transport/types.ts`)를 확장합니다. 가장 자주 사용되는 필드는 다음과 같습니다:

| 옵션             | 기본값                                                       | 동작                                                                                                       |
| ---------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `port` / `path`  | —                                                            | 리스닝 위치(서버 `options`를 통해 설정)                                                                    |
| `host`           | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP)                   | 바인딩할 인터페이스                                                                                        |
| `maxPacketSize`  | `16 * 1024 * 1024` (16 MiB)                                  | 디코딩 전에 검사하는 인바운드 패킷의 최대 크기 상한                                                        |
| `connectTimeout` | `10_000`                                                     | 클라이언트 및 서버에서의 트랜스포트 수립 및 피어 인사(greeting) 제한 시간                                  |
| `requestTimeout` | `5_000` (기본); `HttpNativeServer`에서는 `30_000` (`0`이면 비활성화) | 요청당 제한 시간                                                                                   |
| `streamTimeout`  | `60_000` (`NetronOptions`에서 설정)                          | 유휴 스트림 제한 시간(`NetronReadableStream`은 트랜스포트별 `TransportOptions`가 아니라 `NetronOptions.streamTimeout`을 읽음) |
| `keepAlive`      | `{ enabled?, interval?, timeout? }`                          | Keepalive 설정 객체                                                                                        |
| `compression`    | `false`                                                      | 메시지 압축 활성화 여부                                                                                    |

트랜스포트별 전용 옵션은 이 위에 추가로 적용됩니다:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle 알고리즘 비활성화), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (예: `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

통합된 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 옵션은 **존재하지 않습니다**. 해당 이름들은 실제로 없는 옵션이므로 위에 안내된 실제 옵션 이름을 사용하세요.

## HTTP와 WebSocket 간 요청 예산 공유하기 {#share-a-request-budget-across-http-and-websocket}

프로세스당 하나의 리미터(limiter)를 생성하고 동일한 클라이언트를 처리하는 리스너들에 같은 객체를 전달하세요. 하나의 클라이언트 키는 두 트랜스포트에 걸쳐 하나의 고정 윈도우를 공유합니다. 리미터는 모든 클라이언트를 아우르는 전체 고정 윈도우도 함께 가집니다. 각 윈도우는 첫 번째 허용된 요청 시점에 시작되며 `windowMs` 이후 초기화됩니다.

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

HTTP는 본문을 읽기 전에 1단위(unit)를 예약합니다. N개의 호출로 구성된 배치는 첫 번째 핸들러가 실행되기 전에 N−1단위를 추가로 필요로 합니다. 배치가 남은 허용량을 초과하면 수신 요청 자체는 카운트에 포함되지만 핸들러는 실행되지 않습니다. WebSocket을 열거나 호출 또는 작업을 시작할 때도 각각 1단위를 소비합니다. 윈도우가 가득 찬 상태에서도 이미 처리 중인 요청에 대한 응답은 완료될 수 있습니다.

기본 키는 원격 소켓 주소입니다. `trustProxy`는 일반 요청 및 업그레이드 요청의 전달 헤더를 덮어쓰는 신뢰할 수 있는 프록시를 통해서만 접근 가능한 리스너에서만 활성화하세요. 할당량이 소진된 HTTP 요청이나 업그레이드는 `429` 상태 코드와 초 단위의 `Retry-After` 헤더를 반환받습니다(`HttpClient`는 두 번째 요청을 전송하지 않고 이를 `retryAfterMs`로 파싱합니다. 또한 핸들러가 쓰기를 커밋한 뒤에 `429`를 반환할 수 있으므로, 공유 `RetryManager` 기본 정책은 HTTP `429`를 자동 재시도하기 전에 `idempotent: true`를 요구합니다). 클라이언트별 윈도우와 전역 윈도우가 동시에 소진된 경우, 리미터는 양쪽 예산을 모두 차감하지 않고 `clientRefusals` 아래에 거부를 1회만 집계하며 `limit: maxRequests`를 보고하고, `retryAfter`가 두 윈도우를 모두 포괄하도록 `resetAt = Math.max(client.resetAt, global.resetAt)`을 계산합니다.

`requestLimiter.getStats()`를 호출하면 `totals` 아래의 실시간 허용 집계를 확인할 수 있습니다: `{ admitted, refunded, clientRefusals, globalRefusals }`(생성 시점 또는 마지막 `destroy()` 이후 허용/환불된 비용 단위와 거부 횟수를 집계하며, `destroy()`는 네 가지 카운터를 모두 `0`으로 초기화합니다). 이미 수립된 WebSocket에서는 호출자가 Netron 속도 제한 오류를 수신합니다. 다음 프레임을 전달할 수 없는 스트림이나 거부 처리가 대기 중인 상태에서 계속 전송하는 피어는 WebSocket 코드 1013으로 연결이 종료됩니다. 이러한 종료는 상한이 있는 재연결 백오프(bounded reconnect backoff)로 처리하세요. 선택적 `whitelist`에 포함된 키는 두 상한을 모두 우회합니다. 별도의 데몬 프로세스는 각각 독립적인 윈도우를 유지합니다. 트랜스포트 수준에서 허용된 이후에도 메서드 권한 검증은 계속 적용됩니다.

## 연결 제한 및 생명주기 {#connection-limits-and-lifecycle}

`Netron`은 하나의 연결 관리자(connection manager)를 통해 `maxTotalConnections`(기본값 **100**)와 `maxConnectionsPerPeer`(기본값 **10**)를 강제합니다. 대기 중인 수신 인사(greeting)도 용량을 차지합니다. 아웃바운드 HTTP 피어 핸들 역시 개수에 포함되며, 인바운드 HTTP 요청은 해당 전송 미들웨어의 제한을 사용합니다. 이전에는 이러한 설정이 경고만 출력했던 구버전 빌드에서 업그레이드하기 전에, 측정된 최대 동시성을 기준으로 제한을 구성하세요.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()`는 실제 연결 수, 피어별 개수 및 전송 바이트 합계를 보고합니다. 리스닝 서버를 시작하지 않는 클라이언트를 포함하여 연결 해제, 거부된 핸드셰이크 및 종료 시 슬롯이 해제됩니다.

피어 ID는 라우팅 식별자이지 **인증이 아닙니다**. 수신 인사는 이미 연결된 식별자를 대체할 수 없습니다. 동시에 인증되는 각 주체(principal)마다 별도의 `Netron` 인스턴스를 사용하고, 동일한 서버에서 해당 식별자를 재사용하기 전에 기존 연결을 먼저 해제하세요. ID는 공백이나 제어 문자 없이 최대 256자로 제한됩니다. 인사는 4096바이트 이내여야 하며 `connectTimeout` 내에 완료되어야 합니다.

Netron은 피어 핸드셰이크와 함께 재연결을 직접 관리합니다. Netron이 소유한 소켓에 대해서는 로우(raw) 전송 계층 재연결이 비활성화되어 복구 루프 간의 충돌을 방지합니다. Netron을 중지하면 대기 중인 핸드셰이크와 재연결이 취소되며, 뒤늦게 도착한 결과는 닫힙니다.

시작(startup)은 구성된 모든 서버 전송이 사용 가능하고 시작되었을 때만 성공합니다. 리스너 중 하나라도 실패하면 Netron은 다른 팩토리들이 완료(settle)될 때까지 기다린 다음, `stop()`과 동일한 정리(cleanup) 경로를 통해 생성된 모든 리스너와 연결을 닫습니다. 뒤늦게 완료된 팩토리가 실패한 시작 뒤에 소켓을 남길 수 없습니다. WebSocket 준비 상태(readiness)는 호스트 확인(resolution)과 외부 HTTP 서버를 포함해 네이티브 리스너를 기다립니다. 바인드 오류는 준비된 어댑터를 반환하는 대신 시작을 거부(reject)합니다. 옵션이나 `ws://host:0` 주소의 포트 `0`은 OS에 사용 가능한 포트를 요청하며, 프로토콜 기본 포트를 선택하지 않습니다.
동시 호출된 `stop()`은 해당 생명주기에 합류하며, 정리가 실행되는 동안 새로운 `start()` 또는 `connect()`는 거부됩니다. 구성 정보는 재시도를 위해 유지됩니다.

종료(close) 실패는 정상 중지로 처리되지 않고 오류로 보고됩니다. 다른 리소스는 계속 해제되며, 실패한 리스너는 `stop()`으로 재시도할 수 있도록 등록된 상태로 남습니다. 불완전한 정리로 인해 남아 있는 리스너 위에서 `start()`가 준비 상태를 선언할 수 없습니다. 재시도하기 전에 원래의 시작 오류와 모든 정리 오류를 확인하세요.

영구(persistent) RPC 연결은 연결이 해제될 때까지 대여(leased) 상태를 유지합니다. 풀 크기, 유휴 정리(idle cleanup) 및 풀 하트비트 옵션은 `connectionManager`를 통해 직접 관리되는 미대여 여분 연결에 적용되며, 추가 RPC 소켓을 생성하거나 유휴 상태인 영구 피어를 제거(evict)하지 않습니다. `ConnectionManager`는 체크아웃/획득/오류/종료 시 오래된(stale) 상태 프로브를 취소하고, 전송 종료를 직렬화하며(`stop()`에서 이미 종료 중인 연결을 대기), `connection:idle` 이후 유휴 후보를 다시 확인하고, 리스너 예외를 격리합니다. `BaseConnection`은 추가 리스너가 등록되어 있을 때마다 순서가 보장된 `'packet'` / `'message'` 이벤트를 계속 전달하면서도, 단독 `BinaryTransportAdapter` → `RemotePeer` 리스너에게는 디코딩된 바이너리 패킷을 재인코딩 없이 직접 넘겨줍니다. 전송 계층 keepalive가 활성 상태(liveness)를 담당합니다.

## TLS {#tls}

현재 Netron 전송 계층은 내장 TLS/`tls` 옵션을 노출하지 않습니다. 프로세스 앞단의 로드 밸런서, 인그레스(ingress) 또는 리버스 프록시에서 TLS를 종료하세요 — HTTP와 WebSocket은 이를 문제없이 통과합니다. 호스트 간 TCP의 경우 사설 네트워크 또는 터널을 통해 실행하세요.

Unix 소켓은 전송 암호화가 필요하지 않으며, 파일시스템 권한으로 접근을 제어합니다.

## 동일한 서비스, 여러 전송 계층 — 무엇이 달라지나요? {#same-service-multiple-transports--what-changes}

서비스 코드에는 아무 변화가 없습니다. 동일한 디스패치 로직, 동일한 호출 권한 부여, 동일한 오류 매핑이 적용됩니다(HTTP는 추가로 `MiddlewarePipeline`을 실행합니다). 메서드 본문에서는 전송 계층이 보이지 않습니다.

클라이언트 측에는 몇 가지 차이점이 있습니다:

- **브라우저**는 HTTP와 WebSocket만 사용할 수 있습니다.
- **스트리밍 메서드**(`AsyncIterable<T>`를 반환)에는 WS, TCP 또는 Unix가 필요합니다 — HTTP는 스트리밍을 지원하지 않습니다.
- **WS 연결 상태**는 호출 간에 유지됩니다. 초기 자격 증명은 매 호출 전에 재검증되므로 권한 취소나 역할 변경이 연결 시점에 고정되지 않습니다. HTTP는 요청마다 인증을 수행합니다.

## 전송 레지스트리 {#the-transport-registry}

전송 계층은 플러그인 방식으로 교체할 수 있습니다. **모든 `Netron` 인스턴스는 자체 레지스트리를 소유하며**(생성자 내 `new TransportRegistry()`), `tcp`, `ws`/`websocket` 및 `unix`를 자동으로 등록합니다. 전송 인터페이스를 구현하고 **인스턴스에** 등록하여 직접 전송 계층을 추가할 수 있습니다:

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

`registerTransportServer`는 해당 이름이 먼저 등록되어 있지 않으면 `NotFound`를 throw하므로 두 호출은 순서를 지켜야 합니다.

사용자 지정 전송 계층은 이를 제공하는 각 Netron 인스턴스에 등록하세요. 인스턴스가 자체 전송 레지스트리를 소유합니다.

## 크로스 런타임 전송 지원 현황 {#cross-runtime-transport-availability}

| 런타임 | HTTP | WebSocket | TCP | Unix |
| ------ | ---- | --------- | --- | ---- |
| Node   | ✓    | ✓         | ✓   | ✓    |
| Bun    | ✓    | ✓         | ✓   | ✓    |
| Deno   | ✓    | ✓         | ✓   | ✓    |
| 브라우저 | ✓  | ✓         | —   | —    |

새로 생성된 `Netron`에는 이미 `tcp`, `ws`/`websocket` 및 `unix`가 등록되어 있습니다. **HTTP는 절대 자동으로 등록되지 않으므로** HTTP 서버를 시작하기 전에 인스턴스에 등록하세요:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

브라우저 환경에서는 [Netron 브라우저 클라이언트](../../frontend/netron/browser.md)를 사용하세요.

## HTTP 실패 및 데드라인 {#http-failures-and-deadlines}

Titan과 브라우저 클라이언트는 동일한 `netron-protocol` 계약을 통해 HTTP 오류를 디코딩합니다. 숫자, 10진수 문자열 및 공유 심볼릭 코드는 피어, 직접 연결 및 요청별 힌트(per-request-hint) 경로에서 각각의 카테고리를 유지합니다. 알 수 없는 애플리케이션 심볼은 `details.errorCode`에 남고, HTTP 실패 상태가 카테고리로 사용됩니다. 요청(request), 상관관계(correlation) 및 추적(trace) 헤더는 디코딩 후에도 유지됩니다. 401/403 거부는 내부 오류나 재시도 가능한 장애로 변환되어서는 안 됩니다.

요청 데드라인은 응답 헤더와 본문(body) 소비를 모두 포괄합니다. HTTP 서버에서 유효 호출 데드라인은 `requestTimeout`과 호출자 `hints.timeout` 중 더 짧은 양수 값입니다(최대 `2_147_483_647` ms로 제한되며, `requestTimeout: 0`은 서버 상한을 비활성화하지만 양수인 호출자 힌트는 여전히 적용됩니다). 순차 배치(sequential batch) 항목들은 각각 배치 시작 시점부터 데드라인을 측정하며, 시간 초과된 선행 항목이 정리(unwind)되는 동안에도 순서를 유지합니다. 패스트 패스(fast-path)와 미들웨어 호출 모두 `getCurrentInvocationContext()` 및 `NetronMiddlewareContext`에 `signal`(`AbortSignal`)과 `deadline`(로컬 `performance.now()` 기준)을 노출하여 미들웨어, 핸들러 및 비동기 제너레이터 `yield` 전후로 취소 여부를 확인합니다. 중단된 핸들러는 `finishing` 상태에서 계속 추적되므로 `HttpServer.drain()`이 (드레인 타임아웃까지) 해당 핸들러를 기다립니다. Node Netron HTTP 클라이언트(`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`)는 상위 호출의 `signal`/`deadline`을 자동으로 상속하고, 네트워크상에는 남은 상대적 `hints.timeout`만 전송하며, `/netron/invoke` POST 요청에 `redirect: 'error'`를 강제합니다. 각 동시 요청은 고유한 취소 컨트롤러를 가지며, 연결을 닫으면 대기 중인 모든 요청이 취소됩니다. `connection.send()`를 통해 전송된 유효한 요청은 전송 실패와 원격 거부를 호출자에게 전파합니다. 타임아웃은 확인 응답을 받지 못했음을 의미할 뿐, 원격의 상태 변경(mutation)이 되돌려졌음을 의미하지는 않습니다.

## 안티패턴 {#anti-patterns}

- **기본적으로 네 가지 전송 계층을 모두 바인딩하기.** 열린 모든 전송 계층은 하나의 포트이자 공격 표면입니다. 필요한 것만 바인딩하세요.
- **서비스 간 핫 패스(hot path)에 HTTP 사용하기.** 호출당 프레이밍 비용이 지배적이 됩니다. 클러스터 내부에서는 TCP나 WS를 사용하세요.
- **수명이 짧은 클라이언트에 WebSocket 사용하기.** 연결한 뒤 한 번 호출하고 바로 끊는 수명이 짧은 클라이언트는 연결 설정 비용을 매번 반복해서 지불하게 됩니다. 이 경우 HTTP가 더 단순합니다.
- **패킷 상한을 기본값인 16 MiB로 두기.** `maxPacketSize`(및 HTTP의 `maxRequestSize`)를 실제 계약에 필요한 크기로 줄여 설정하세요 — 신뢰할 수 없는 피어 전송에서 의도치 않은 메모리 증폭을 방어할 수 있습니다.
