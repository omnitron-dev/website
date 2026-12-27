---
sidebar_position: 1
id: "ko/titan/netron"
slug: "/ko/docs/titan/netron"
title: "Netron RPC 개요"
description: "전송 계층에 독립적인 RPC 플레인 — HTTP, WebSocket, TCP, Unix 환경 전반에서 동일한 서비스 인터페이스를 제공합니다."
locale: "ko"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# Netron RPC 개요 {#netron-rpc}

Netron은 Titan에 기본 탑재된 RPC 플레인입니다. 역할은 명확합니다. TypeScript 클래스를 받아 메서드를 네트워크로 노출하고, 들어오는 호출을 해당 메서드로 디스패치합니다. 전송 포맷은 바이너리 msgpack이며, 서비스 계약(contract)은 TypeScript 인터페이스입니다.

이 문서는 Netron의 시작점입니다. 세부 동작 방식은 다음 문서에서 다룹니다:

| 문서 | 주제 |
| ------------------------------------------------- | ------------------------------------------------------ |
| [서비스](./netron/services.md) | `@Service` 클래스, 디스크립터, 피어 정의 |
| [전송 계층](./netron/transports.md) | HTTP / WebSocket / TCP / Unix — 상황별 선택 기준 |
| [미들웨어](./netron/middleware.md) | 호출 단위 래핑 (인증, 속도 제한, 추적) |
| [인증 및 권한](./netron/authentication.md) | 신원(Identity), 클레임, 정책 |
| [스트리밍](./netron/streaming.md) | AsyncIterable 메서드, 백프레셔 |
| [멀티 백엔드](./netron/multi-backend.md) | 클라이언트 → 다중 서버, 장애 조치(failover), 로드 밸런싱 |
| [직렬화](./netron/serialization.md) | 전송 포맷, msgpack, 커스텀 코덱 |

## 빠른 둘러보기 {#the-short-tour}

서버 — 서비스를 정의한 뒤, 실행 중인 `Netron` 인스턴스에 전송 서버를 바인딩합니다:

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

클라이언트 — 연결하여 `RemotePeer`를 얻은 다음, 타입이 지정된 프록시를 가져옵니다:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

이것이 핵심 API 인터페이스입니다. 버전 관리, 라우팅, 직렬화, 오류 매핑, 추적 전파는 모두 그 이면에서 처리됩니다.

> 브라우저용 클라이언트는 자체 연결 API를 제공하는 별도 패키지(`@omnitron-dev/netron-browser`)로 분리되어 있으며, 이 문서에서는 서버 측 `@omnitron-dev/titan/netron` 런타임을 다룹니다.

## Netron이 제공하는 기능 {#what-netron-is}

Netron은 각기 명확한 범위를 지닌 다음 핵심 요소들로 구성됩니다:

- **서비스 디스크립터 시스템.** `@Service`가 타입 기반 계약을 등록하면, 클라이언트는 이름과 버전으로 이를 조회(resolve)합니다.
- **전송 계층 추상화.** 동일한 서비스 인터페이스를 공유하는 4가지 전송 방식을 기본 내장하며, 필요 시 커스텀 전송 계층을 플러그인 형태로 추가할 수 있습니다.
- **미들웨어 파이프라인(HTTP 전송).** 인증, 속도 제한(rate limiting), 추적, 로깅 같은 횡단 관심사(cross-cutting concerns)를 호출 단위로 감쌉니다. 지속 연결 기반 전송(WS/TCP/Unix)은 파이프라인을 거치지 않고 디스패치 시점에 인라인으로 인증을 적용합니다.
- **인증 정책 프레임워크.** 인증(Authentication)과 인가(Authorisation)를 별개의 관심사로 분리하며, `BuiltInPolicies`(`requireRole`, `requireAnyRole`, `requirePermission`, …)를 통해 조합 가능한 정책을 제공합니다.
- **멀티 백엔드 클라이언트.** 하나의 클라이언트가 상태 기반 장애 조치(health-aware failover), 서킷 브레이킹(circuit breaking), 서비스별 라우팅 규칙을 적용해 여러 서버로 요청을 라우팅할 수 있습니다.
- **스트리밍 기본 요소.** `NetronReadableStream` / `NetronWritableStream`(Node Web Streams)이 WebSocket / TCP / Unix를 통해 장기 유지 데이터를 전송합니다. `async *` 제너레이터 메서드는 원격 호출자를 위해 자동으로 스트림으로 래핑됩니다.

## Netron의 범위 밖인 영역 {#what-netron-is-not}

- **서비스 메시가 아닙니다.** 클러스터 범위의 서비스 디스커버리, mTLS, 트래픽 셰이핑은 다루지 않습니다. 이러한 기능은 전용 서비스 메시(Linkerd, Istio, Consul Connect)를 사용하시기 바랍니다.
- **메시지 큐가 아닙니다.** Netron 호출은 요청/응답 방식이며, 응답으로 스트림을 반환할 수는 있습니다. 결합도를 낮춘 비동기 작업에는 [`titan-events`](./modules/events) 또는 [`titan-notifications`](./modules/notifications)를 사용하시기 바랍니다.
- **스키마 언어가 아닙니다.** TypeScript 인터페이스 자체가 스키마입니다. `.proto` 파일이나 OpenAPI YAML은 필요하지 않습니다.

## 성능 특성 {#performance-characteristics}

워밍업된 연결(HTTP/1.1, localhost, 미들웨어 없음) 기준 호출당 비용은 다음과 같습니다:

| 작업 | 대략적 비용 |
| ------------------------------- | ----------------- |
| msgpack 인코딩 (작은 페이로드) | 5–10 µs |
| 서비스 디스크립터 조회 | <1 µs |
| 유효성 검증 (일반적인 스키마) | 1–5 µs |
| 메서드 실행 (사용자 코드) | 가변적 |
| msgpack 디코딩 | 5–10 µs |
| HTTP 프레이밍 | 50–200 µs |

지속적인 고처리량이 필요하다면 WebSocket(호출당 HTTP 프레이밍 비용 없음)이나 TCP를 사용하시기 바랍니다. 간헐적이고 수명이 짧은 클라이언트의 경우에는 HTTP로도 충분하며, 모든 리버스 프록시를 문제없이 통과합니다.
