---
sidebar_position: 1
id: "ko/titan/netron"
slug: "/ko/docs/titan/netron"
title: "Netron 원격 프로시저 호출(RPC)"
description: "전송 계층에 구애받지 않는 RPC 플레인 — HTTP, WebSocket, TCP, Unix 전반에서 동일한 서비스 인터페이스를 제공합니다."
locale: "ko"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# Netron 원격 프로시저 호출(RPC) {#netron-rpc}

Netron은 Titan에 기본 탑재된 RPC 플레인입니다. 하는 일은 명확합니다. TypeScript 클래스를 받아 메서드를 네트워크상에 노출하고, 들어오는 호출을 해당 메서드로 디스패치합니다. 전송 포맷(wire format)은 바이너리 msgpack이며, 계약(contract)은 TypeScript 인터페이스입니다.

이 페이지는 Netron의 시작점입니다. 세부 동작 방식은 다음 문서에서 다룹니다.

| 페이지 | 주제 |
| ------------------------------------------------- | ------------------------------------------------------ |
| [서비스](./netron/services.md) | `@Service` 클래스, 디스크립터, 피어 정의 |
| [전송 계층](./netron/transports.md) | HTTP / WebSocket / TCP / Unix — 상황별 선택 기준 |
| [미들웨어](./netron/middleware.md) | 호출 단위 래핑(인증, 속도 제한, 트레이싱) |
| [인증](./netron/authentication.md) | 신원(Identity), 클레임(Claim), 정책(Policy) |
| [스트리밍](./netron/streaming.md) | AsyncIterable 메서드, 백프레셔(Backpressure) |
| [멀티 백엔드](./netron/multi-backend.md) | 클라이언트 → 다수 서버, 장애 조치(Failover), 로드 밸런싱 |
| [직렬화](./netron/serialization.md) | 전송 포맷, msgpack, 커스텀 코덱 |

## 간단한 둘러보기 {#the-short-tour}

서버 — 서비스를 정의한 뒤, 실행 중인 `Netron` 인스턴스에 전송 서버를 바인딩합니다.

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

클라이언트 — 연결하여 `RemotePeer`를 얻은 다음, 타입이 지정된 프록시를 확인(resolve)합니다.

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

이것이 핵심 API 인터페이스입니다. 버전 관리, 라우팅, 직렬화, 오류 매핑, 트레이스 전파(trace propagation)는 모두 이 뒤에서 자동으로 처리됩니다.

> 브라우저용 클라이언트는 자체 연결 API를 갖춘 별도 패키지(`@omnitron-dev/netron-browser`)로 제공됩니다. 이 페이지에서는 서버 측 `@omnitron-dev/titan/netron` 런타임을 다룹니다.

## Netron이란 무엇인가 {#what-netron-is}

각각 명확한 범위를 갖는 몇 가지 핵심 기능으로 구성됩니다.

- **서비스 디스크립터 시스템.** `@Service`가 타입이 지정된 계약을 등록하며, 클라이언트는 이름과 버전으로 이를 조회(resolve)합니다.
- **전송 계층 추상화.** 네 가지 전송 방식이 기본 내장되어 모두 동일한 서비스 인터페이스를 공유하며, 커스텀 전송 방식을 플러그인 형태로 추가할 수 있습니다.
- **미들웨어 파이프라인(HTTP 전송).** 인증, 속도 제한, 트레이싱, 로깅과 같은 횡단 관심사(cross-cutting concerns)를 호출 단위로 래핑합니다. 영구 연결 전송(WS/TCP/Unix)은 파이프라인을 거치지 않고 디스패치 시점에 인라인으로 인증을 수행합니다.
- **인증 정책 프레임워크.** 인증(Authentication)과 인가(Authorisation)를 별도의 관심사로 분리하며, `BuiltInPolicies`(`requireRole`, `requireAnyRole`, `requirePermission`, …)를 통해 조합 가능한 정책을 제공합니다.
- **멀티 백엔드 클라이언트.** 하나의 클라이언트가 상태 기반 장애 조치(health-aware failover), 서킷 브레이커(circuit breaking), 서비스별 라우팅 규칙을 적용해 여러 서버로 요청을 라우팅할 수 있습니다.
- **스트리밍 프리미티브.** `NetronReadableStream` / `NetronWritableStream`(`readable-stream` 기반의 객체 모드 Node 스트림)이 WebSocket / TCP / Unix를 통해 수명이 긴 데이터를 전송합니다. `async *` 제너레이터 메서드는 원격 호출자를 위해 자동으로 스트림으로 래핑됩니다.

## Netron이 아닌 것 {#what-netron-is-not}

- **서비스 메시가 아닙니다.** 클러스터 범위의 서비스 디스커버리, mTLS, 트래픽 셰이핑은 범위 밖입니다. 이러한 용도에는 전용 서비스 메시(Linkerd, Istio, Consul Connect)를 사용하시기 바랍니다.
- **메시지 큐가 아닙니다.** Netron 호출은 요청/응답 방식이며, 응답이 스트림일 수는 있습니다. 비동기적으로 분리된(decoupled) 작업에는 [`titan-events`](./modules/events) 또는 [`titan-notifications`](./modules/notifications)를 사용하시기 바랍니다.
- **스키마 언어가 아닙니다.** TypeScript 인터페이스가 곧 스키마입니다. `.proto` 파일이나 OpenAPI YAML은 사용하지 않습니다.

## 성능 특성 {#performance-characteristics}

워밍업된 연결(HTTP/1.1, localhost, 미들웨어 없음)에서의 호출당 비용입니다.

| 작업 | 대략적인 비용 |
| ------------------------------- | ----------------- |
| msgpack 인코딩(작은 페이로드) | 5–10 µs |
| 서비스 디스크립터 조회 | <1 µs |
| 유효성 검사(일반적인 스키마) | 1–5 µs |
| 메서드 호출(사용자 코드) | 가변 |
| msgpack 디코딩 | 5–10 µs |
| HTTP 프레이밍 | 50–200 µs |

지속적인 처리량(throughput)이 필요한 경우 WebSocket(호출당 HTTP 프레이밍 비용 없음) 또는 TCP를 사용하시기 바랍니다. 간헐적으로 짧게 연결되는(bursty short-lived) 클라이언트에는 HTTP로 충분하며, 모든 리버스 프록시를 통해 문제없이 동작합니다.
