---
sidebar_position: 1
id: "ko/titan/netron"
slug: "/ko/docs/titan/netron"
title: "Netron 원격 프로시저 호출(RPC)"
description: "HTTP, WebSocket, TCP, Unix 전반에서 동일한 서비스 인터페이스를 제공하는 전송 계층 독립적 RPC 플레인입니다."
locale: "ko"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# Netron 원격 프로시저 호출(RPC) {#netron-rpc}

Netron은 Titan이 기본 제공하는 RPC 플레인입니다. 하는 일은 명확합니다. TypeScript 클래스를 받아 메서드를 네트워크로 노출하고, 들어오는 호출을 다시 해당 메서드로 디스패치합니다. 지속 연결 기반 패킷 전송(WebSocket, TCP, Unix)은 바이너리 msgpack을 사용하고 HTTP는 JSON을 사용하며, 계약은 TypeScript 인터페이스로 정의됩니다.

이 페이지는 Netron의 시작점입니다. 세부 동작 원리는 다음 문서에서 다룹니다.

| 페이지                                            | 주제                                                   |
| ------------------------------------------------- | ------------------------------------------------------ |
| [서비스](./netron/services.md)                    | `@Service` 클래스, 디스크립터, 피어 정의               |
| [전송 계층](./netron/transports.md)               | HTTP / WebSocket / TCP / Unix — 상황별 선택 기준       |
| [미들웨어](./netron/middleware.md)                | 호출별 래핑(인증, 속도 제한, 트레이싱)                 |
| [인증](./netron/authentication.md)                | 신원, 클레임, 정책                                     |
| [스트리밍](./netron/streaming.md)                 | AsyncIterable 메서드, 배압(backpressure)               |
| [멀티 백엔드](./netron/multi-backend.md)          | 클라이언트 → 다중 서버, 장애 조치, 로드 밸런싱         |
| [직렬화](./netron/serialization.md)               | 와이어 포맷, msgpack, 커스텀 코덱                      |

## 간단한 둘러보기 {#the-short-tour}

서버 — 서비스를 정의한 다음 실행 중인 `Netron` 인스턴스에 전송 서버를 바인딩합니다.

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

클라이언트 — 연결하여 `RemotePeer`를 얻은 다음 타입이 지정된 프록시를 확인(resolve)합니다.

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

이것이 핵심 API 표면입니다. 버전 관리, 라우팅, 직렬화, 오류 매핑은 모두 이 뒤에서 처리됩니다(분산 트레이스 전파를 위해서는 미들웨어와 아웃바운드 호출자에서 `@omnitron-dev/titan/tracing`을 명시적으로 연결하세요).

> 브라우저 내 클라이언트는 자체 연결 API를 갖춘 별도 패키지(`@omnitron-dev/netron-browser`)로 제공되며, 이 페이지에서는 서버 측 `@omnitron-dev/titan/netron` 런타임을 다룹니다.

## Netron이란 무엇인가 {#what-netron-is}

각각 명확한 범위를 가진 몇 가지 핵심 기능으로 구성됩니다.

- **서비스 디스크립터 시스템.** `@Service`가 타입이 지정된 계약을 등록하며, 클라이언트는 이름과 버전으로 이를 조회합니다.
- **전송 계층 추상화.** 동일한 서비스 표면을 공유하는 네 가지 전송 계층이 내장되어 있으며, 커스텀 전송 계층도 플러그인 형태로 확장할 수 있습니다.
- **미들웨어 파이프라인(HTTP 전송).** 인증, 속도 제한, 트레이싱, 로깅 등 횡단 관심사를 위한 호출별 래핑을 제공합니다. 지속 연결 기반 전송(WS/TCP/Unix)은 파이프라인 대신 디스패치 시점에 인라인으로 인증을 적용합니다.
- **인증 정책 프레임워크.** 인증(Authentication)과 인가(Authorisation)가 분리된 관심사로 다루어지며, `BuiltInPolicies`(`requireRole`, `requireAnyRole`, `requirePermission` 등)를 통해 조합 가능한 정책을 제공합니다.
- **멀티 백엔드 클라이언트.** 하나의 클라이언트가 상태 기반 장애 조치(health-aware failover), 서킷 브레이킹, 서비스별 라우팅 규칙을 통해 여러 서버로 요청을 라우팅할 수 있습니다.
- **스트리밍 프리미티브.** `NetronReadableStream` / `NetronWritableStream`(`readable-stream` 기반 객체 모드 Node 스트림)이 WebSocket / TCP / Unix를 통해 장기 실행 데이터를 전송합니다. `async *` 제너레이터 메서드는 원격 호출자를 위해 자동으로 스트림으로 래핑됩니다.

## Netron이 아닌 것 {#what-netron-is-not}

- **서비스 메시가 아닙니다.** 클러스터 범위의 서비스 디스커버리, mTLS, 트래픽 셰이핑은 범위 밖입니다. 이러한 용도에는 실제 서비스 메시(Linkerd, Istio, Consul Connect)를 사용하세요.
- **큐(Queue)가 아닙니다.** Netron 호출은 요청/응답 방식이며, 응답이 스트림일 수 있습니다. 분리된 비동기 작업에는 [`titan-events`](./modules/events) 또는 [`titan-notifications`](./modules/notifications)를 사용하세요.
- **스키마 언어가 아닙니다.** TypeScript 인터페이스 자체가 스키마입니다. `.proto` 파일이나 OpenAPI YAML은 필요하지 않습니다.

## 성능 특성 {#performance-characteristics}

워밍업된 연결에서의 호출당 비용(JSON 기반 HTTP/1.1, localhost, 미들웨어 없음 기준 — WebSocket/TCP/Unix에서의 바이너리 msgpack 인코딩/디코딩은 약 5–10 µs입니다):

| 작업                            | 대략적인 비용     |
| ------------------------------- | ----------------- |
| JSON 인코딩(작은 페이로드)      | 5–15 µs           |
| 서비스 디스크립터 조회          | <1 µs             |
| 유효성 검사(일반적인 스키마)    | 1–5 µs            |
| 메서드 호출(사용자 코드)        | 가변적            |
| JSON 디코딩                     | 5–15 µs           |
| HTTP 프레이밍                   | 50–200 µs         |

지속적인 높은 처리량이 필요하다면 WebSocket(호출당 HTTP 프레이밍 비용 없음)이나 TCP를 사용하세요. 일시적으로 몰리는 단기 연결 클라이언트에는 HTTP로도 충분하며 모든 리버스 프록시를 통해 동작합니다.
