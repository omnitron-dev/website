---
id: "ko/reference/protocol"
slug: "/ko/docs/reference/protocol"
title: "프로토콜 및 HTTP 기본 요소"
description: "서버와 브라우저 클라이언트가 공유하는 전송 계약과 HTTP 처리 메커니즘을 설명합니다."
locale: "ko"
canonicalId: "reference/protocol"
canonicalSha256: "6dfa8bfe430381a2"
---

# 프로토콜 및 HTTP 기본 요소 {#protocol-and-http-primitives}

두 패키지는 Titan과 브라우저 클라이언트가 공유하는 정의를 담고 있습니다.
대부분의 애플리케이션은 상위 수준의
[서버](../titan/netron.md) 및 [클라이언트](../frontend/netron/browser.md)
API를 사용합니다. 이 패키지들은 어댑터를 구현하거나 전송(wire) 계약을
검사하거나 호환성을 진단할 때 중요합니다.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 내보내기(Export) 계열 | 용도 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`, `netron-browser`, `netron-react` 전반에서 공유되는 단일 진실 공급원(SSOT) 기반의 타입 지정 서비스 계약 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 식별자 생성 및 전송 한도 |
| `Definition`, `Reference` | 서비스 정의 및 원격 참조 |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 공유 서비스 설명 타입 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 패킷 구성, 연산 코드 및 스트림 종류 |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | 난독화/축소(minified)된 빌드에서도 라우팅 이름이 유지되도록 Titan과 브라우저 피어 간에 공유되는 명시적 전송 태스크 이름 |
| `RemoteSubscriptions` | Titan `RemotePeer`와 브라우저 `WebSocketPeer`가 사용하는 공유 연결별 구독 코디네이터: 동시 리스너들을 단일 원격 `subscribe`로 병합하고, 수락 전에 도착하는 수신 `emit` 패킷을 확인 응답하며 순서가 보장된 재생(replay)을 위해 최대 `1000`개의 대기 이벤트(`maxQueued`)를 큐에 저장합니다. 거부 시 큐에 저장된 이벤트를 폐기하고, 재생 오류를 `onReplayError`로 전달하며, 연결 해제 시 대기 중인 작업을 정리하거나 거부합니다 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 양쪽 종단에서 공유하는 오류 분류 체계, HTTP 오류 응답 디코딩 및 `Retry-After` 지연 헬퍼 |
| `TitanError`, `AggregateError`, `ErrorPool` | 구조화된 실패 정보 (`TitanError.responseStatus`는 매핑된 `httpStatus`와 별도로 원시 HTTP 전송 상태를 보존하며, RPC 전송 엔벨로프에서는 제외됩니다) |
| `createError`, `ensureError`, `isErrorCode` | 오류 생성 및 타입 좁히기(narrowing) |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 호출자와 전송 계층을 위한 분류 함수 |
| `getErrorName`, `getDefaultMessage` | 안정적인 오류 이름 및 기본(fallback) 설명 |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

이 패키지에는 런타임 의존성이 없습니다. 단순한 숫자 상수 집합을 넘어
서비스 정의, 패킷 구조 및 오류 계층 구조도 함께 공유합니다. 현재 소스
트리에서 내보내는 정확한 항목은 [API 인덱스](./api-index.mdx)에서 확인하세요.

호환되는 패킷이라고 해서 인증이 성립하거나 비즈니스 페이로드가 검증되는
것은 아닙니다. 이러한 관심사는 문서화된 경계 내에서 유지하세요.
기존 연산 코드에 임의의 독자적인 의미를 부여하지 마세요. 모든 프로토콜
확장은 양쪽 피어가 합의해야 합니다.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 내보내기(Export) | 역할 |
| --- | --- |
| `HttpCacheManager` | 공유 HTTP 캐시 메커니즘: `clear()` 호출 시 순환되는 세대(generation) `scope`, `canContinue` 활성 가드(liveness guard)를 갖춘 정책 일치 단일 비행(single-flight) 병합 `getShared()`, `captureEntry()`, 쓰기 순서 기반 `maxEntries` + `maxSizeBytes` 축출(단일 초과 크기 항목은 우회), 그리고 진행 중(in-flight) 무효화 분리 |
| `RetryManager` | 재시도 및 롤링 윈도우 서킷 브레이커: HTTP `429`뿐만 아니라 `408`, `5xx`, 리셋 및 타임아웃에 대해 `idempotent: true`를 요구하며(`maxDelay` 및 `2_147_483_647` ms 상한까지 `retryDelayFloorMs` 준수), `RangeError`로 타이머 범위를 검증하고, 옵저버 예외를 격리하며, 반개방(half-open) 프로브를 펜싱합니다 |
| `QueryBuilder` | 플루언트(Fluent) 쿼리 구성: 재시도 또는 `.background(interval)` 새로고침을 위해 옵션을 스냅샷으로 저장하고 `methodInput`을 복제하며, `.optimistic()` + `.background()` 조합을 거부하고, `.dedupe(intentId)`의 범위를 전송/캐시 스코프/서비스/메서드/intent/optimistic으로 제한하며(캐시 키만으로 낙관적 쓰기를 중복 제거하지 않음), 성공 시 `.invalidateOn(tags)`를 적용합니다 |
| `ConfigurableProxy` | 실행기(executor)를 감싸는 플루언트 요청 구성 |
| `IHttpRequestExecutor` | 구성된 요청을 실행하기 위한 어댑터 계약 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 어댑터 간에 공유되는 요청 타입 |
| `HttpCoreLogger` | 최소 로깅 계약 |

함께 제공되는 타입에는 `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions`, `QueryOptions`가 포함됩니다(`QueryOptions.customMiddleware`는
타입에 선언되어 있지만 `v0.4.49` 런타임에는 구현되어 있지 않다는 점에 유의하세요).
이 진입점은 `RequestBatcher`를 내보내지 않습니다.

실행기를 직접 구현하는 경우가 아니라면 [브라우저 클라이언트의 HTTP 인터페이스](../frontend/netron/browser.md)를
우선 사용하세요. 캐시 무효화, 취소 및 폐기(disposal)에 대한 소유권을 명확히 정의하세요.
부수 효과(side-effect)가 있는 요청은 해당 작업의 멱등성 계약이 허용하는 경우에만 재시도하세요.

## 서버와 클라이언트를 신중하게 업그레이드하기 {#upgrade-server-and-client-deliberately}

애플리케이션 의존성 버전을 고정하고 락파일(lockfile)을 보존하세요.
의도한 계약에 맞춰 컴파일한 다음, 실제 호출과 오류 왕복(round trip)을 테스트하세요.
서버를 다시 빌드하더라도 이미 배포된 클라이언트가 새 계약을 자동으로 획득하지는 않습니다.
자세한 내용은 [호환성](./compatibility.md) 및 [직렬화](../titan/netron/serialization.md)를 참고하세요.
