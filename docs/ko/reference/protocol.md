---
id: "ko/reference/protocol"
slug: "/ko/docs/reference/protocol"
title: "프로토콜 및 HTTP 기본 요소"
description: "서버와 브라우저 클라이언트가 공유하는 전송 계약과 HTTP 처리 메커니즘입니다."
locale: "ko"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# 프로토콜 및 HTTP 기본 요소 {#protocol-and-http-primitives}

두 패키지는 Titan과 브라우저 클라이언트가 공유하는 정의를 담고 있습니다.
대부분의 애플리케이션은 상위 수준인
[서버](../titan/netron.md) 및 [클라이언트](../frontend/netron/browser.md)
API를 사용합니다. 이 패키지들은 어댑터를 구현하거나 전송 계약을 검사하거나
호환성을 진단할 때 중요합니다.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 내보내기 그룹 | 목적 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | `@Service(...)`, `netron-browser`, `netron-react` 간에 공유되는 단일 진실 공급원(SSOT) 기반 타입 지정 서비스 계약 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 식별자 생성 및 전송 한계값 |
| `Definition`, `Reference` | 서비스 정의 및 원격 참조 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 공유 서비스 설명 타입 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 패킷 구성, 연산 코드 및 스트림 종류 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | 양측이 공유하는 오류 분류 체계 및 HTTP 오류 응답 디코딩 |
| `TitanError`, `AggregateError`, `ErrorPool` | 구조화된 실패 객체 |
| `createError`, `ensureError`, `isErrorCode` | 오류 생성 및 타입 좁히기 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 호출자 및 전송 계층을 위한 오류 분류 |
| `getErrorName`, `getDefaultMessage` | 고정된 오류 이름 및 기본 설명 |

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
서비스 정의, 패킷 형태, 오류 계층 구조까지 함께 공유합니다.
현재 소스 트리의 정확한 내보내기 목록은 [API 색인](./api-index.mdx)에서 확인하시기 바랍니다.

호환되는 패킷이라고 해서 인증이 성립하거나 비즈니스 페이로드가 검증되는 것은
아닙니다. 이러한 관심사는 문서화된 경계 내에서 처리해야 합니다.
기존 연산 코드에 임의의 독자적 의미를 부여하지 마십시오. 프로토콜을 확장할 때는
양측 피어가 모두 합의해야 합니다.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 내보내기 | 역할 |
| --- | --- |
| `HttpCacheManager` | 공유 HTTP 캐시 메커니즘 |
| `RetryManager` | 재시도 및 서킷 브레이커 동작 |
| `QueryBuilder` | 쿼리 구성 |
| `ConfigurableProxy` | 실행기를 감싸는 플루언트 요청 구성 |
| `IHttpRequestExecutor` | 구성된 요청을 실행하기 위한 어댑터 계약 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 어댑터 간에 공유되는 요청 타입 |
| `HttpCoreLogger` | 최소 로깅 계약 |

함께 제공되는 타입에는 `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions`, `QueryOptions`가 포함됩니다.
이 진입점은 `RequestBatcher`를 내보내지 않습니다.

실행기를 직접 구현하는 경우가 아니라면 [브라우저 클라이언트의 HTTP 인터페이스](../frontend/netron/browser.md)를
우선 사용하시기 바랍니다. 캐시 무효화, 취소 및 해제의 소유권을 명확히 정의하십시오.
부수 효과가 있는 요청은 해당 연산의 멱등성 계약이 허용할 때만 재시도해야 합니다.

## 서버와 클라이언트를 계획적으로 업그레이드하기 {#upgrade-server-and-client-deliberately}

애플리케이션 의존성 버전을 고정하고 잠금 파일(lockfile)을 보존하십시오.
의도한 계약에 맞춰 컴파일한 다음, 실제 호출과 오류 왕복(round trip)을 테스트하시기 바랍니다.
서버를 다시 빌드하더라도 이미 배포된 클라이언트는 새 계약을 자동으로 획득하지 않습니다.
자세한 내용은 [호환성](./compatibility.md) 및
[직렬화](../titan/netron/serialization.md)를 참조하시기 바랍니다.
