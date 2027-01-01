---
id: "ko/reference/protocol"
slug: "/ko/docs/reference/protocol"
title: "프로토콜 및 HTTP 기본 요소"
description: "서버와 브라우저 클라이언트가 공유하는 전송 계층 계약과 HTTP 메커니즘입니다."
locale: "ko"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# 프로토콜 및 HTTP 기본 요소 {#protocol-and-http-primitives}

두 패키지는 Titan과 브라우저 클라이언트가 공유하는 정의를 담고 있습니다.
대부분의 애플리케이션은 상위 수준의
[서버](../titan/netron.md) 및 [클라이언트](../frontend/netron/browser.md)
API를 사용합니다. 이 패키지들은 어댑터를 구현하거나, 전송 계층(wire)
계약을 점검하거나, 호환성 문제를 진단할 때 중요합니다.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 내보내기 그룹 | 용도 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`, `netron-browser`, `netron-react` 전반에서 단일 진실 공급원(SSOT)으로 공유되는 타입 지정 서비스 계약 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 식별자 생성 및 전송 계층 한계값 |
| `Definition`, `Reference` | 서비스 정의 및 원격 참조 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 공유 서비스 설명 타입 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 패킷 생성, 연산 코드 및 스트림 종류 |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | 축소(minified) 빌드에서도 라우팅 이름이 보존되도록 Titan과 브라우저 피어 간에 공유하는 명시적 전송 작업 이름 |
| `RemoteSubscriptions` | Titan `RemotePeer`와 브라우저 `WebSocketPeer`가 사용하는 공유 연결별 구독 조정자: 동시 리스너를 단일 원격 `subscribe`로 병합하고, 수락 전에 도착하는 수신 `emit` 패킷을 확인 응답하며, 순서대로 재실행하기 위해 최대 `1000`개의 대기 이벤트(`maxQueued`)를 큐에 적재하고, 거부 시 큐에 있는 이벤트를 폐기하며, 재실행 오류를 `onReplayError`로 라우팅하고, 연결 해제 시 대기 중인 작업을 정리 및 거부 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 양쪽 종단이 공유하는 오류 분류 체계, HTTP 오류 응답 디코딩 및 `Retry-After` 지연 헬퍼 |
| `TitanError`, `AggregateError`, `ErrorPool` | 구조화된 실패 객체(`TitanError.responseStatus`는 매핑된 `httpStatus`와 별개로 원시 HTTP 전송 상태를 유지하며, RPC 전송 엔벨로프에서는 제외됨) |
| `createError`, `ensureError`, `isErrorCode` | 오류 생성 및 타입 좁히기 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 호출자 및 전송 계층을 위한 오류 분류 |
| `getErrorName`, `getDefaultMessage` | 일관된 오류 이름 및 기본 설명 |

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

이 패키지에는 런타임 의존성이 없습니다. 단순한 숫자 상수 집합이
아니라 서비스 정의, 패킷 구조 및 오류 계층 구조도 함께 공유합니다.
현재 소스 트리의 정확한 내보내기 목록은 [API 색인](./api-index.mdx)을
확인하시기 바랍니다.

호환되는 패킷이라고 해서 인증이 성립하거나 비즈니스 페이로드가
검증되는 것은 아닙니다. 이러한 관심사는 문서화된 경계 내에 두어야 합니다.
기존 연산 코드에 임의의 독자적인 의미를 부여하지 마십시오. 모든 프로토콜
확장에 대해서는 양쪽 피어가 합의해야 합니다.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 내보내기 | 역할 |
| --- | --- |
| `HttpCacheManager` | 공유 HTTP 캐시 메커니즘: `clear()` 시 순환되는 세대 `scope`, `canContinue` 활성 가드가 포함된 `getShared()` 정책 일치 싱글 플라이트(single-flight) 병합, `captureEntry()`, 쓰기 순서 기반 `maxEntries` + `maxSizeBytes` 축출(크기 제한을 초과하는 단일 항목은 우회), 그리고 진행 중(in-flight) 무효화 분리 |
| `RetryManager` | 재시도 및 슬라이딩 윈도우 서킷 브레이커: `408`, `5xx`, 연결 재설정 및 타임아웃뿐만 아니라 HTTP `429`에 대해서도 `idempotent: true`를 요구(`retryDelayFloorMs`를 `maxDelay` 및 `2_147_483_647` ms 상한까지 준수), `RangeError`로 타이머 범위를 검증, 옵저버 예외를 격리, 반열림(half-open) 상태의 프로브를 제한 |
| `QueryBuilder` | 플루언트(fluent) 쿼리 구성: 재시도나 `.background(interval)` 갱신을 위해 옵션을 스냅샷하고 `methodInput`을 복제, `.optimistic()` + `.background()` 조합을 거부, `.dedupe(intentId)`의 범위를 전송 계층/캐시 범위/서비스/메서드/인텐트/낙관적 여부로 지정(캐시 키만으로 낙관적 쓰기를 중복 제거하지 않음), 성공 시 `.invalidateOn(tags)`를 적용 |
| `ConfigurableProxy` | 실행기(executor)를 감싸는 플루언트 요청 구성 |
| `IHttpRequestExecutor` | 구성된 요청을 실행하기 위한 어댑터 계약 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 어댑터 간에 공유되는 요청 타입 |
| `HttpCoreLogger` | 최소 로깅 계약 |

함께 제공되는 관련 타입에는 `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` 및 `QueryOptions`가 포함됩니다.
이 진입점은 `RequestBatcher`를 내보내지 않습니다.

실행기(executor)를 직접 구현하는 경우가 아니라면
[브라우저 클라이언트의 HTTP 인터페이스](../frontend/netron/browser.md)를
사용하는 것이 좋습니다. 캐시 무효화, 취소 및 리소스 해제의 소유권을
명확히 정의하십시오. 부작용이 있는 요청은 해당 작업의 멱등성(idempotency)
계약이 허용하는 경우에만 재시도하십시오.

## 신중한 서버 및 클라이언트 업그레이드 {#upgrade-server-and-client-deliberately}

애플리케이션 의존성 버전을 고정하고 잠금 파일(lockfile)을 보존하십시오.
의도한 계약에 맞춰 컴파일한 다음, 실제 호출과 오류 왕복(round trip)을
테스트하십시오. 서버를 다시 빌드하더라도 이미 배포된 클라이언트가 새로운
계약을 자동으로 획득하지는 않습니다. [호환성](./compatibility.md) 및
[직렬화](../titan/netron/serialization.md) 문서를 참조하시기 바랍니다.
