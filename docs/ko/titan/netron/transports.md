---
sidebar_position: 2
id: "ko/titan/netron/transports"
slug: "/ko/docs/titan/netron/transports"
title: "트랜스포트"
description: "HTTP, WebSocket, TCP, Unix — 선택 기준과 구성 방법을 안내합니다."
locale: "ko"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# 트랜스포트 {#transports}

트랜스포트(transport)는 Netron이 통신에 사용하는 유선 프로토콜입니다. 네 가지 트랜스포트가 내장되어 있으며, 각각 선택적으로 활성화할 수 있습니다. 바인딩한 어떤 트랜스포트를 통해서든 동일한 호출 규약과 동일한 미들웨어 스택으로 같은 `@Service` 클래스에 접근할 수 있습니다.

## 네 가지 트랜스포트 {#the-four-transports}

| 트랜스포트 | 적합한 용도                                            | 지연 시간 | 처리량 | 스트리밍 |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | 브라우저, REST 연동, 리버스 프록시 환경 | 보통  | 낮음–보통    | 아니오        |
| WebSocket  | 브라우저 구독, 영구 클라이언트 세션   | 낮음     | 높음       | 예       |
| TCP        | 클러스터 내부 서비스 간 통신                 | 최저  | 최고    | 예       |
| Unix       | 사이드카, CLI ↔ 데몬, 저오버헤드 로컬 IPC     | 최저  | 최고    | 예       |

## 트랜스포트 구성 {#configuring-transports}

**시작 전**에 애플리케이션의 `Netron` 인스턴스에 트랜스포트를 등록해야 합니다. `registerTransportServer`는 서버 구성을 저장하며, `app.start()`가 등록된 리스너들을 시작합니다.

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

`registerTransportServer(name, { name, options })`는 트랜스포트 키, 서버 레이블, 그리고 `options` 객체(`{ host?, port?, path?, … }`)를 받습니다. 시작한 트랜스포트만 바인딩됩니다. 제한이 없는 공개 서비스는 바인딩된 모든 트랜스포트를 통해 접근할 수 있습니다. 서비스 또는 멤버 선언에서 원격 노출 범위를 제한할 수 있습니다.

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

유효 노출 범위는 서비스 제한과 멤버 제한의 교집합입니다. `transports`를 생략하면 제한이 추가되지 않으며, `[]`는 모든 원격 트랜스포트를 거부합니다. `ws`는 `websocket`으로 정규화됩니다. 커스텀 트랜스포트는 리스너 레이블이 아니라 해당 구현체의 `name`을 사용합니다. 잘못된 선언은 게시(publication) 단계에서 실패합니다. 이러한 제한은 리스너를 시작하거나 인증 및 권한 검사를 대체하지 않습니다.

수신(ingress) 트랜스포트는 서버가 결정합니다. 요청 헤더나 RPC 인자로 다른 트랜스포트 식별자를 선택할 수 없습니다. HTTP 호출 및 배치, 영구 연결 메서드 호출, 프로퍼티 작업 모두 동일한 경계를 강제합니다. 디스커버리, OpenAPI, 반환된 중첩 서비스 인터페이스는 해당 트랜스포트에 맞는 노출 범위만 보여주며, 알려진 서비스 이름이나 정의 ID를 직접 호출하더라도 이를 우회할 수 없습니다. 신뢰할 수 있는 프로세스 내(in-process) 호출은 로컬 작업으로 유지됩니다.

트랜스포트 제한으로 인해 인터페이스 디스커버리가 거부되면, 클라이언트는 알 수 없는 서비스와 동일한 서비스 미발견(service-not-found) 응답을 받습니다. 서버는 요청된 서비스, 피어 ID, 실제 수신 트랜스포트를 포함한 경고를 로그로 남겨, 운영자가 호출자에게 비공개 서비스를 노출하지 않으면서도 거부된 라우트와 누락된 게시를 구분할 수 있도록 합니다.

전달(forwarded)되는 정의에는 선택적 트랜스포트 제한이 포함될 수 있습니다. 게이트웨이는 이 제한을 넓힐 수 없으며, 해당 필드가 없는 이전 게시자의 정의는 트랜스포트 제한을 받지 않습니다. 원격 전달에는 명시적인 [게이트웨이 ACL](./authentication.md#forwarding-through-a-gateway)도 필요합니다.

## 선택 기준 {#when-to-choose-what}

### HTTP {#http}

다음 경우에 HTTP를 선택합니다.

- 브라우저가 서비스를 직접 호출하는 경우 (스트리밍이나 장기 연결 세션이 필요한 경우에만 WebSocket을 사용하세요.)
- 클라이언트와 서버 사이에 리버스 프록시(NGINX, Cloud Load Balancer, K8s Ingress)가 있는 경우. HTTP/1.1은 별도 설정 없이 이를 통과합니다.
- curl로 디버깅할 수 있는 엔드포인트가 필요한 경우

비용: 호출당 HTTP 프레이밍 오버헤드(약 50–200 µs)가 발생합니다. 사용자 주도 트래픽에서는 무시할 수 있는 수준이지만, 서비스 간 핫 패스(hot path)에서는 상당한 부담이 될 수 있습니다.

### WebSocket {#websocket}

다음 경우에 WebSocket을 선택합니다.

- 서버 푸시(구독, 장기 이벤트)가 필요한 경우
- 영구 세션(연결당 한 번 인증을 설정하고 여러 호출에 걸쳐 재사용)이 필요한 경우
- 브라우저에서 호출당 오버헤드를 낮추고 싶은 경우

비용: 서버 측 연결 상태 유지가 필요합니다. WebSocket은 상태 저장(stateful) 프로토콜이므로 파드(pod)당 연결 수 제한이 적용됩니다.

### TCP {#tcp}

다음 경우에 TCP를 선택합니다.

- 사설 네트워크 뒤의 클러스터 내부 서버 간 통신
- 가능한 가장 낮은 지연 시간이 필요한 경우
- 리버스 프록시가 필요 없는 경우 (TCP는 대부분의 HTTP 전용 프록시를 통과하지 못합니다.)

비용: 피어 쌍당 하나의 영구 TCP 연결이 유지됩니다. RPC 호출은 해당 연결 위에서 멀티플렉싱되므로 별도의 커넥션 풀이 필요하지 않습니다.

### Unix 소켓 {#unix-sockets}

다음 경우에 Unix를 선택합니다.

- 동일 호스트의 두 프로세스가 통신해야 하는 경우(사이드카 패턴, CLI ↔ 데몬)
- 파일 시스템 권한을 통한 OS 수준 접근 제어가 필요한 경우
- TCP/TLS 오버헤드를 전혀 없애고 싶은 경우

제한 사항: 동일 호스트 내에서만 사용할 수 있습니다. Omnitron CLI는 로컬 슈퍼바이저와 통신할 때 Unix 소켓을 사용합니다.

## 공통 트랜스포트 옵션 {#transport-options--common}

모든 트랜스포트는 공통 기반인 `TransportOptions`(`netron/transport/types.ts`)를 확장합니다. 가장 자주 사용되는 필드는 다음과 같습니다.

| 옵션              | 기본값                | 효과                                          |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | 리스닝 위치 (서버 `options`를 통해 설정)  |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | 바인딩할 인터페이스             |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | 인바운드 패킷의 하드 상한 (디코딩 전에 검사) |
| `connectTimeout`    | `10_000`               | 클라이언트와 서버에서의 트랜스포트 연결 수립 및 피어 인사(greeting) 제한 시간 |
| `requestTimeout`    | `5_000`                | 요청당 타임아웃                             |
| `streamTimeout`     | `30_000`               | 유휴 스트림 타임아웃                             |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Keepalive 설정 객체            |
| `compression`       | `false`                | 메시지 압축 활성화                      |

그 위에 트랜스포트별 옵션이 추가됩니다.

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay`(Nagle 비활성화), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize`(예: `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

통합된 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 옵션은 **없습니다** — 이러한 이름은 존재하지 않으므로 위의 실제 옵션 이름을 사용하세요.

## HTTP와 WebSocket 간 요청 한도 공유 {#share-a-request-budget-across-http-and-websocket}

프로세스당 하나의 리미터(limiter)를 생성하고, 동일한 클라이언트를 처리하는 리스너들에 같은 객체를 전달하세요. 각 클라이언트 키는 두 트랜스포트에 걸쳐 하나의 고정 윈도우를 공유합니다. 리미터는 또한 모든 클라이언트에 대한 전체 고정 윈도우도 가집니다. 각 윈도우는 처음 수락된 요청 시점에 시작되며 `windowMs` 후에 초기화됩니다.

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

HTTP는 본문을 읽기 전에 1단위를 예약합니다. N개의 호출로 구성된 배치는 첫 번째 핸들러가 실행되기 전에 추가로 N−1단위가 필요합니다. 배치가 남은 허용량을 초과하면 수신 요청 자체는 횟수에 반영되지만 핸들러는 실행되지 않습니다. WebSocket 연결을 열거나 호출 또는 작업을 시작할 때도 각각 1단위를 소모합니다. 윈도우가 가득 찬 상태에서도 이미 처리 중인 요청에 대한 응답은 완료될 수 있습니다.

기본 키는 원격 소켓 주소입니다. 일반 요청과 업그레이드 요청에서 전달(forwarding) 헤더를 덮어쓰는 신뢰할 수 있는 프록시를 통해서만 접근 가능한 리스너에서만 `trustProxy`를 활성화하세요. 한도가 소진된 HTTP 요청이나 업그레이드는 `429` 상태 코드와 초 단위의 `Retry-After`를 반환합니다(`HttpClient`는 이를 `retryAfterMs`로 파싱하며 두 번째 발송을 수행하지 않습니다). 클라이언트별 윈도우와 전역 윈도우가 동시에 소진된 경우, 리미터는 두 한도를 모두 차감하지 않고 `clientRefusals`에 거부를 1회로 집계하며, `limit: maxRequests`를 보고하고 두 윈도우를 모두 포함하도록 `resetAt = Math.max(client.resetAt, global.resetAt)`로 `retryAfter`를 계산합니다.

`requestLimiter.getStats()`를 호출하면 `totals` 아래에서 실시간 수락 집계를 확인할 수 있습니다: `{ admitted, refunded, clientRefusals, globalRefusals }`(생성 시점 또는 네 가지 카운터를 모두 `0`으로 초기화하는 마지막 `destroy()` 이후 수락/환불된 비용 단위와 거부 횟수를 집계). 이미 연결된 WebSocket에서는 호출자가 Netron 속도 제한(rate-limit) 오류를 받습니다. 다음 프레임을 전달할 수 없는 스트림이나 거부가 대기 중인 상태에서 계속 전송하는 피어는 WebSocket 코드 1013으로 연결이 종료됩니다. 이러한 종료는 제한된 재연결 백오프(bounded reconnect backoff)로 처리하세요. 선택적 `whitelist`에 포함된 키는 두 상한을 모두 우회합니다. 별도의 데몬 프로세스들은 독립적인 윈도우를 유지합니다. 메서드 권한 부여(authorization)는 트랜스포트 수락(admission) 이후에도 여전히 적용됩니다.

## 연결 제한 및 수명 주기 {#connection-limits-and-lifecycle}

`Netron`은 하나의 연결 관리자(connection manager)를 통해 `maxTotalConnections`(기본값 **100**)와 `maxConnectionsPerPeer`(기본값 **10**)를 강제합니다. 대기 중인 수신 인사(greeting)도 용량을 점유합니다. 아웃바운드 HTTP 피어 핸들 역시 집계되며, 인바운드 HTTP 요청은 해당 트랜스포트 미들웨어 제한을 사용합니다. 이 설정들이 경고만 출력하던 이전 빌드에서 업그레이드하기 전에 측정된 최대 동시성을 기준으로 제한 값을 구성하세요.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()`는 실제 연결 수, 피어별 연결 수, 트랜스포트 바이트 총량을 보고합니다. 리스닝 서버를 시작하지 않는 클라이언트를 포함하여 연결 해제, 핸드셰이크 거부, 종료 시 슬롯이 반환됩니다.

피어 ID는 라우팅 식별자이지 **인증 수단이 아닙니다**. 수신 인사는 이미 연결된 식별자를 대체할 수 없습니다. 동시 인증된 주체(principal)마다 별도의 `Netron` 인스턴스를 사용하거나, 같은 서버에서 식별자를 재사용하기 전에 기존 연결을 끊으세요. ID는 공백/제어 문자 없이 최대 256자로 제한됩니다. 인사는 4096바이트 이내여야 하며 `connectTimeout` 내에 완료되어야 합니다.

Netron은 피어 핸드셰이크와 함께 재연결을 직접 소유·관리합니다. Netron이 소유한 소켓에서는 로우(raw) 트랜스포트 재연결이 비활성화되어 복구 루프가 서로 충돌하는 것을 방지합니다. Netron을 중지하면 대기 중인 핸드셰이크와 재연결이 취소되며, 늦게 도착한 결과는 닫힙니다.

구성에 포함된 모든 서버 트랜스포트가 사용 가능하고 시작되었을 때만 시작이 성공합니다. 리스너 중 하나라도 실패하면 Netron은 다른 팩토리들이 완료될 때까지 기다린 후, `stop()`과 동일한 정리 경로를 통해 생성된 모든 리스너와 연결을 닫습니다. 늦게 완료된 팩토리가 실패한 시작 뒤에 소켓을 남겨둘 수 없습니다. WebSocket 준비 상태는 호스트 해석 및 외부 HTTP 서버를 포함한 네이티브 리스너를 기다립니다. 바인딩 오류가 발생하면 준비 완료된 어댑터를 반환하지 않고 시작을 거부합니다. 옵션이나 `ws://host:0` 주소에 포트 `0`을 지정하면 OS에 사용 가능한 포트를 요청하며, 프로토콜 기본 포트를 선택하지 않습니다.
동시 `stop()` 호출은 해당 수명 주기에 합류하며, 정리가 실행되는 동안 새로운 `start()` 또는 `connect()` 호출은 거부됩니다. 구성은 재시도를 위해 그대로 유지됩니다.

종료(close) 실패는 정상 중지로 처리되지 않고 보고됩니다. 다른 리소스는 여전히 해제되며, 실패한 리스너는 `stop()`을 재시도할 수 있도록 등록된 상태로 남습니다. 불완전한 정리로 인해 남겨진 리스너 위에서 `start()`가 준비 완료를 선언할 수는 없습니다. 재시도하기 전에 원래의 시작 오류와 정리 오류를 확인하세요.

영구 RPC 연결은 연결 해제 전까지 임대(leased) 상태로 유지됩니다. 풀 크기, 유휴 정리, 풀 하트비트 옵션은 `connectionManager`를 통해 직접 관리되는 미임대 예비 연결에만 적용되며, 추가 RPC 소켓을 생성하거나 다른 이유 없이 유휴 상태인 영구 피어를 축출하지 않습니다. 트랜스포트 keepalive가 해당 연결의 활성 상태(liveness)를 관리합니다.

## TLS {#tls}

현재 Netron 트랜스포트는 내장 TLS/`tls` 옵션을 노출하지 않습니다. 프로세스 앞단의 로드 밸런서, 인그레스(ingress), 또는 리버스 프록시에서 TLS를 종료(terminate)하세요 — HTTP와 WebSocket은 이를 깔끔하게 통과합니다. 호스트 간 TCP 통신의 경우 사설 네트워크나 터널 위에서 실행하세요.

Unix 소켓은 전송 암호화가 필요하지 않으며, 파일 시스템 권한으로 접근을 제어합니다.

## 하나의 서비스, 여러 트랜스포트 — 무엇이 달라지나요? {#same-service-multiple-transports--what-changes}

서비스 코드에서는 아무것도 달라지지 않습니다. 디스패치 로직, 미들웨어 스택, 오류 매핑이 모두 동일합니다. 트랜스포트는 메서드 본문에 보이지 않습니다.

클라이언트 측에서는 몇 가지 차이가 있습니다.

- **브라우저**는 HTTP와 WebSocket만 사용할 수 있습니다.
- **스트리밍 메서드**(`AsyncIterable<T>` 반환)는 WS, TCP 또는 Unix가 필요합니다 — HTTP는 스트리밍할 수 없습니다.
- **WS 연결 상태**는 여러 호출에 걸쳐 유지됩니다. 초기 자격 증명은 각 호출 전에 다시 검증되므로, 권한 취소나 역할 변경이 연결 시점에 고정되지 않습니다. HTTP는 요청마다 인증합니다.

## 전송 레지스트리 {#the-transport-registry}

전송(transport)은 플러그인 방식으로 확장할 수 있습니다. **모든 `Netron` 인스턴스는 자체 레지스트리를 소유하며**(생성자의 `new TransportRegistry()`), `tcp`, `ws`/`websocket`, `unix`를 자동으로 등록합니다. 직접 전송을 추가하려면 전송 인터페이스를 구현한 뒤 **인스턴스에** 등록합니다:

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

`registerTransportServer`는 이름이 먼저 등록되어 있지 않으면 `NotFound` 오류를 발생시키므로 두 호출의 순서를 지켜야 합니다.

커스텀 전송은 이를 제공하는 각 Netron 인스턴스에 등록하세요. 전송 레지스트리는 각 인스턴스가 소유합니다.

## 런타임별 전송 지원 현황 {#cross-runtime-transport-availability}

| 런타임 | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| 브라우저 | ✓    | ✓         | —   | —    |

새 `Netron` 인스턴스에는 이미 `tcp`, `ws`/`websocket`, `unix`가 등록되어 있습니다.
**HTTP는 자동으로 등록되지 않으므로** HTTP 서버를 시작하기 전에 인스턴스에 등록해야 합니다:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

브라우저 환경에서는 [Netron 브라우저 클라이언트](../../frontend/netron/browser.md)를 사용하세요.

## HTTP 실패 및 데드라인 {#http-failures-and-deadlines}

Titan과 브라우저 클라이언트는 동일한 `netron-protocol` 계약을 통해 HTTP 오류를 디코딩합니다. 숫자 코드, 10진수 문자열 코드, 공유 심볼릭 코드는 피어(peer), 직접 연결, 요청별 힌트 경로 모두에서 원래의 카테고리를 유지합니다. 알 수 없는 애플리케이션 심볼은 `details.errorCode`에 남으며, HTTP 실패 상태가 카테고리로 사용됩니다. 요청, 상관관계(correlation), 추적(trace) 헤더는 디코딩 후에도 유지됩니다. 401/403 거부는 내부 오류나 재시도 가능한 장애로 변환되어서는 안 됩니다.

요청 데드라인은 응답 헤더와 본문 소비를 모두 포함합니다. 각 동시 요청은 고유한 취소 컨트롤러를 가지며, 연결을 닫으면 대기 중인 모든 요청이 취소됩니다. `connection.send()`를 통해 전송된 유효한 요청은 전송 실패와 원격 거부를 호출자에게 전파합니다. 타임아웃은 확인을 받지 못했음을 의미할 뿐, 원격에서 수행된 변경이 취소되었음을 의미하지는 않습니다.

## 안티패턴 {#anti-patterns}

- **기본적으로 네 가지 전송을 모두 바인딩하는 것.** 열린 전송은 각각 하나의 포트이자 공격 표면입니다. 필요한 전송만 바인딩하세요.
- **서비스 간 핫 패스(hot path)에 HTTP를 사용하는 것.** 호출당 프레이밍 비용이 지배적이 됩니다. 클러스터 내부에서는 TCP 또는 WS를 사용하세요.
- **수명이 짧은 클라이언트에 WebSocket을 사용하는 것.** 연결한 뒤 한 번만 호출하고 바로 끊는 클라이언트는 연결 설정 비용을 매번 반복해서 지불하게 됩니다. 이 경우 HTTP가 더 단순합니다.
- **패킷 상한을 기본값인 16 MiB로 그대로 두는 것.** `maxPacketSize`(및 HTTP의 `maxRequestSize`)를 계약에서 실제로 필요한 크기로 줄이세요. 이를 통해 신뢰할 수 없는 피어 전송에서 의도치 않은 메모리 증폭을 방지할 수 있습니다.
