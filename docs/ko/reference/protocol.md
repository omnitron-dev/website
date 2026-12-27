---
id: "ko/reference/protocol"
slug: "/ko/docs/reference/protocol"
title: "프로토콜 및 HTTP 기본 요소"
description: "서버와 브라우저 클라이언트가 공유하는 전송 계약과 HTTP 메커니즘입니다."
locale: "ko"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# 프로토콜 및 HTTP 기본 요소 {#protocol-and-http-primitives}

두 패키지는 Titan과 브라우저 클라이언트가 공유하는 정의를 담고 있습니다.
대부분의 애플리케이션은 상위 수준의
[서버](../titan/netron.md) 및 [클라이언트](../frontend/netron/browser.md)
API를 사용합니다. 이 패키지들은 어댑터를 구현하거나, 전송 계약을 검사하거나,
호환성 문제를 진단할 때 중요합니다.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 내보내기(Export) 계열 | 용도 |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 식별자 생성 및 전송 한계값 |
| `Definition`, `Reference` | 서비스 정의 및 원격 참조 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 공유 서비스 설명 타입 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 패킷 생성, 작업 코드 및 스트림 종류 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | 양단 간 공유되는 오류 분류 체계 |
| `TitanError`, `AggregateError`, `ErrorPool` | 구조화된 실패 객체 |
| `createError`, `ensureError`, `isErrorCode` | 오류 생성 및 타입 좁히기(narrowing) |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 호출자와 전송 계층을 위한 분류 함수 |
| `getErrorName`, `getDefaultMessage` | 안정적인 오류 이름 및 기본 설명 |

이 패키지에는 런타임 의존성이 없습니다. 단순한 숫자 상수 집합이 아니라
서비스 정의, 패킷 구조, 오류 계층 구조까지 함께 공유합니다.
현재 소스 트리의 정확한 내보내기 목록은 [API 색인](./api-index.mdx)에서 확인하세요.

호환되는 패킷이라고 해서 인증이 성립하거나 비즈니스 페이로드가 검증되는 것은
아닙니다. 이러한 관심사는 문서화된 경계 내에 유지하세요.
기존 작업 코드에 임의의 독자적인 의미를 부여하지 마세요. 모든 프로토콜 확장은
양측 피어가 합의해야 합니다.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 내보내기(Export) | 역할 |
| --- | --- |
| `HttpCacheManager` | 공유 HTTP 캐시 메커니즘 |
| `RetryManager` | 재시도 및 서킷 브레이커 동작 |
| `QueryBuilder` | 쿼리 구성 |
| `ConfigurableProxy` | 실행기(executor) 주변의 플루언트(fluent) 요청 구성 |
| `IHttpRequestExecutor` | 구성된 요청을 실행하기 위한 어댑터 계약 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 어댑터들이 공유하는 요청 타입 |
| `HttpCoreLogger` | 최소 로깅 계약 |

함께 제공되는 타입에는 `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions`, `QueryOptions`가 포함됩니다.
이 진입점에서는 `RequestBatcher`를 내보내지 않습니다.

실행기를 직접 구현하는 경우가 아니라면
[브라우저 클라이언트의 HTTP 인터페이스](../frontend/netron/browser.md)를 우선 사용하세요.
캐시 무효화, 요청 취소 및 리소스 해제의 소유권을 명확히 정의하세요.
부수 효과(side effect)가 있는 요청은 해당 작업의 멱등성 계약이 허용할 때만
재시도하세요.

## 서버와 클라이언트를 신중하게 업그레이드하기 {#upgrade-server-and-client-deliberately}

애플리케이션 의존성 버전을 고정하고 락파일(lockfile)을 보존하세요.
의도한 계약에 맞춰 컴파일한 다음, 실제 호출과 오류 왕복(round trip)을
테스트하세요. 서버를 다시 빌드하더라도 이미 배포된 클라이언트가 새 계약을
자동으로 획득하지는 않습니다. 자세한 내용은 [호환성](./compatibility.md)과
[직렬화](../titan/netron/serialization.md)를 참고하세요.
