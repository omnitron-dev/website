---
id: "ko/frontend/prism/http"
slug: "/ko/docs/frontend/prism/http"
title: "HTTP 클라이언트"
description: "타입이 지정된 REST 요청, 취소, 인터셉터 및 명시적 재시도를 제공합니다."
locale: "ko"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# HTTP 클라이언트 {#http-client}

`@omnitron-dev/prism/http`는 일반 HTTP API를 위한 `createHttpClient`와 공유 `http` 인스턴스를 제공합니다. 이는 Netron RPC 클라이언트와 분리되어 있습니다. REST 엔드포인트와 다운로드에는 이 모듈을 사용하고, 명명된 RPC 서비스에는 [Prism의 Netron 바인딩](./index.md#netron-integration--omnitron-devprismnetron)을 사용합니다.

## 요청 보내기 {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

반환 결과는 `data`, `status`, `statusText`, `headers`(소문자 키로 정규화됨), 그리고 원본 `config`를 포함하는 `HttpResponse<T>`입니다. 제네릭은 예상되는 페이로드 타입을 설명할 뿐이며 런타임에 JSON을 검증하지는 않습니다. 신뢰할 수 없는 페이로드는 애플리케이션 경계에서 검증하세요.

요청 `data`는 항상 `JSON.stringify`로 직렬화되므로 `FormData`, `Blob`, `URLSearchParams` 및 원시 문자열 본문은 그대로 전달되지 않습니다(멀티파트 업로드나 바이너리 요청 본문에는 네이티브 `fetch`를 사용하세요). 자동 `Content-Type: application/json` 검사는 소문자 `headers['content-type']`를 확인합니다. `responseType`이 `'json'`일 때 JSON이 아닌 응답 본문은 예외를 던지지 않고 `data: null`로 조용히 이행됩니다.

## 요청 인터페이스 {#request-surface}

| 메서드 | 인수 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL 및 선택적 요청 설정 |
| `post`, `put`, `patch` | URL, 본문 및 선택적 요청 설정 |
| `request` | 전체 `HttpRequestConfig` |
| `extend` | 병합된 설정으로 새 클라이언트를 생성 |
| `getConfig` | 현재 클라이언트 설정을 조회 |

`createHttpClient`는 `baseUrl`, `headers`, `timeout`(기본값 `30_000` ms), `retry`, `withCredentials`(기본값 `false`, `credentials: 'same-origin'`에 매핑), 그리고 초기 `requestInterceptors`, `responseInterceptors`, `errorInterceptors`를 인수로 받습니다. 요청별 설정(`HttpRequestConfig`)에는 쿼리 매개변수용 `params`, `headers`, `responseType`(`json`, `text`, `blob` 또는 `arraybuffer`), `rawResponse`(응답 파싱 건너뛰기), `tags`(호출자 메타데이터)가 추가됩니다. `withCredentials: true`가 교차 출처(cross-origin) 요청에 사용될 때는 서버의 CORS 및 CSRF 정책을 반드시 구성하세요. `extend()`는 부모 클라이언트의 현재 인터셉터를 스냅샷으로 복사하고 `headers`를 얕게 병합합니다(중첩된 `retry` 옵션은 깊게 병합하지 않습니다).

## 정리 시 작업 취소 {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError`는 런타임 클래스가 아니라 TypeScript 인터페이스이므로(`err instanceof Error && err.name === 'HttpError'`로 포착된 값을 좁혀야 함), 선택적 필드인 `status`, `statusText`, `data`, `headers`, `cancelled`, `timeout`과 요청 `config`를 노출합니다. 네트워크 오류에는 HTTP 상태가 없을 수 있으므로, 해당 속성을 읽기 전에 포착된 오류 값의 타입을 좁히세요.

## 인터셉터와 재시도 {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor`, `addErrorInterceptor`는 제거 함수를 반환합니다. 수명이 긴 인터셉터는 한 번만 등록하고, 임시 인터셉터는 소유자가 정리될 때 제거하세요. 요청 인터셉터는 재시도할 때마다 다시 실행되며, 오류 인터셉터는 재시도가 모두 소진된 후에만 실행되고 항상 오류를 다시 던집니다(복구 응답으로 대체할 수 없습니다).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

재시도 설정은 `maxRetries`(기본값 `0`), `retryDelay`(기본 지수 백오프 `Math.min(1000 * 2 ** attempt, 30_000)` ms), `retryCondition(error, attempt)`(기본값은 네트워크 오류, `5xx` 및 `429`를 재시도하며 취소되거나 시간 초과된 요청은 절대 재시도하지 않음)를 받습니다. 기본 요청 `timeout`은 `30_000` ms입니다. 작업 특성에 맞게 재시도 정책을 명시적으로 설정하세요. 결제나 생성 요청을 재전송하면 부수 효과가 중복 발생할 수 있으므로, 이러한 요청을 안전하게 재시도하려면 멱등성 키(idempotency key)와 서버 지원이 선행되어야 합니다.

이 클라이언트는 React 캐시가 아니라 전송 메커니즘을 제공합니다. Netron 서버 상태에는 [Netron 쿼리 훅](../netron/react.md)을 사용하고, REST API의 캐싱과 무효화는 사용하는 애플리케이션에서 직접 관리하세요.
