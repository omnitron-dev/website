---
id: "ko/reference/protocol"
slug: "/ko/docs/reference/protocol"
title: "프로토콜 및 HTTP 기본 요소"
description: "서버와 브라우저 클라이언트가 공유하는 와이어 계약 및 HTTP 메커니즘입니다."
locale: "ko"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# 프로토콜 및 HTTP 기본 요소 {#protocol-and-http-primitives}

Titan과 브라우저 클라이언트가 공유하는 정의는 두 패키지에 담겨 있습니다.
대부분의 애플리케이션은 상위 수준의
[서버](../titan/netron.md) 및 [클라이언트](../frontend/netron/browser.md)
API를 사용합니다. 이 패키지들은 어댑터를 구현하거나, 와이어 계약을 검사하거나, 호환성을 진단할 때 중요합니다.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 내보내기 계열 | 목적 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`, `netron-browser`, `netron-react` 전반에서 공유되는 단일 진실 공급원(SSOT) 타입 서비스 계약 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 식별자 생성 및 와이어 제한 |
| `Definition`, `Reference` | 서비스 정의 및 원격 참조 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 공유 서비스 설명 타입 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 패킷 구성, 연산 코드 및 스트림 종류 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 양측에서 공유하는 오류 분류 체계, HTTP 오류 응답 디코딩 및 `Retry-After` 지연 헬퍼 |
| `TitanError`, `AggregateError`, `ErrorPool` | 구조화된 실패 정보(`TitanError.responseStatus`는 매핑된 `httpStatus`와 별도로 원시 HTTP 전송 상태를 유지하며, RPC 와이어 엔벨로프에서는 제외됩니다) |
| `createError`, `ensureError`, `isErrorCode` | 오류 생성 및 타입 좁히기 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 호출자 및 전송 계층을 위한 분류 |
| `getErrorName`, `getDefaultMessage` | 안정적인 이름 및 폴백 메시지 |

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

이 패키지에는 런타임 의존성이 없습니다. 단순한 숫자 상수 모음 이상으로,
서비스 정의, 패킷 형태 및 오류 계층 구조도 함께 공유합니다. 현재 소스 트리의 정확한
내보내기 목록은 [API 인덱스](./api-index.mdx)에서 확인하세요.

호환되는 패킷이라고 해서 인증이 성립하거나 비즈니스 페이로드가 검증되는 것은 아닙니다.
이러한 관심사는 문서화된 경계 내에 유지하세요.
기존 연산 코드에 임의의 독자적인 의미를 부여하지 마세요. 모든 프로토콜 확장은 양측 피어가 모두 합의해야 합니다.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 내보내기 | 역할 |
| --- | --- |
| `HttpCacheManager` | 공유 HTTP 캐시 메커니즘: `clear()` 시 회전되는 세대 `scope`, `canContinue` 활성 가드를 갖춘 `getShared()` 정책 일치 단일 플라이트 병합(single-flight coalescing), `captureEntry()`, 쓰기 순서 기반 `maxEntries` + `maxSizeBytes` 축출(단일 초과 크기 항목은 우회), 인플라이트(in-flight) 무효화 분리 |
| `RetryManager` | 재시도 및 슬라이딩 윈도우 서킷 브레이커: `408`, `5xx`, 연결 재설정 및 타임아웃뿐 아니라 HTTP `429`에도 `idempotent: true` 필요(`retryDelayFloorMs`를 `maxDelay` 및 `2_147_483_647` ms 상한까지 준수), `RangeError`로 타이머 범위 검증, 옵저버 예외 격리, 하프오픈(half-open) 프로브 펜싱 |
| `QueryBuilder` | 플루언트 쿼리 구성: 재시도 또는 `.background(interval)` 갱신을 위해 옵션을 스냅샷하고 `methodInput`을 복제하며, `.optimistic()` + `.background()` 조합을 거부하고, `.dedupe(intentId)` 범위를 전송/캐시 스코프/서비스/메서드/인텐트/낙관적 여부로 지정하며(캐시 키만으로 낙관적 쓰기를 중복 제거하지 않음), 성공 시 `.invalidateOn(tags)` 적용 |
| `ConfigurableProxy` | 실행기(executor) 주변의 플루언트 요청 구성 |
| `IHttpRequestExecutor` | 구성된 요청을 실행하기 위한 어댑터 계약 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 어댑터 간에 공유되는 요청 타입 |
| `HttpCoreLogger` | 최소 로깅 계약 |

함께 제공되는 타입에는 `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions`, `QueryOptions`가 포함됩니다.
이 진입점은 `RequestBatcher`를 내보내지 않습니다.

실행기를 직접 구현하는 경우가 아니라면 [브라우저 클라이언트의 HTTP 인터페이스](../frontend/netron/browser.md)를
우선 사용하세요. 캐시 무효화, 취소 및 폐기에 대한 소유권을 명확히 정의하세요.
부수 효과가 있는 요청은 연산의 멱등성 계약이 허용하는 경우에만 재시도하세요.

## 서버와 클라이언트를 신중하게 업그레이드하세요 {#upgrade-server-and-client-deliberately}

애플리케이션 의존성 버전을 고정하고 락파일(lockfile)을 보존하세요. 의도한 계약에 맞춰 컴파일한 다음, 실제 호출과 오류 왕복 테스트를 수행하세요. 서버를 다시 빌드하더라도 이미 배포된 클라이언트가 새로운 계약을 자동으로 획득하지는 않습니다. 자세한 내용은 [호환성](./compatibility.md) 및 [직렬화](../titan/netron/serialization.md)를 참조하세요.
