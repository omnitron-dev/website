---
id: "ko/frontend/prism/http"
slug: "/ko/docs/frontend/prism/http"
title: "HTTP 클라이언트"
description: "타입이 지정된 REST 요청, 취소, 인터셉터 및 명시적 재시도."
locale: "ko"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# HTTP 클라이언트 {#http-client}

`@omnitron-dev/prism/http`는 일반 HTTP API를 위한 `createHttpClient`와 공유 `http` 인스턴스를 제공합니다. 이는 Netron RPC 클라이언트와는 별개입니다. REST 엔드포인트 및 다운로드에는 이를 사용하고, 이름이 지정된 RPC 서비스에는 [Prism의 Netron 바인딩](./index.md#netron-integration--omnitron-devprismnetron)을 사용하십시오.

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

결과는 `data`, `status`, `statusText`, `headers`(소문자 키로 정규화됨) 및 원본 `config`를 포함하는 `HttpResponse<T>`입니다. 제네릭은 예상 페이로드를 설명할 뿐이며 런타임에 JSON을 검증하지는 않습니다. 신뢰할 수 없는 페이로드는 애플리케이션 경계에서 검증하십시오.

요청 `data`는 항상 `JSON.stringify`로 직렬화되므로 `FormData`, `Blob`, `URLSearchParams` 및 원시 문자열 본문은 그대로 전달되지 않습니다(멀티파트 업로드나 바이너리 요청 본문에는 네이티브 `fetch`를 사용하십시오). 자동 `Content-Type: application/json` 확인은 소문자 `headers['content-type']`을 검사합니다. `responseType`이 `'json'`일 때 읽을 수 없거나 JSON이 아닌 응답 본문은 이제 HTTP 상태를 포함한 `HttpError`로 거부됩니다(`data: null`을 조용히 반환하거나 2xx 응답을 재실행하지 않습니다).

## 요청 인터페이스 {#request-surface}

| 메서드 | 인자 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL 및 선택적 요청 구성 |
| `post`, `put`, `patch` | URL, 본문 및 선택적 요청 구성 |
| `request` | 전체 `HttpRequestConfig` |
| `extend` | 병합된 구성으로 다른 클라이언트를 생성 |
| `getConfig` | 현재 클라이언트 구성을 읽음 |

`createHttpClient`는 `baseUrl`, `headers`, `timeout`(기본값 `30_000` ms), `retry`, `withCredentials`(기본값 `false`, `credentials: 'same-origin'`에 매핑됨), 그리고 초기 `requestInterceptors`, `responseInterceptors` 및 `errorInterceptors`를 받습니다. 요청별 구성(`HttpRequestConfig`)에는 쿼리 매개변수를 위한 `params`, `headers`, `responseType`(`json`, `text`, `blob` 또는 `arraybuffer`), `rawResponse`(응답 파싱 건너뛰기) 및 `tags`(호출자 메타데이터)가 추가됩니다. `withCredentials: true`가 교차 출처(cross-origin) 요청에 사용될 때는 항상 서버의 CORS 및 CSRF 정책을 구성하십시오. `extend()`는 상위 클라이언트의 현재 인터셉터를 스냅샷으로 복사하고 `headers`를 얕은 병합(shallow merge)합니다(중첩된 `retry` 옵션은 깊은 병합하지 않습니다).

## 해제 시 작업 취소 {#cancel-work-on-disposal}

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

`HttpError`는 런타임 클래스가 아니라 TypeScript 인터페이스이므로(`err instanceof Error && err.name === 'HttpError'`로 포착된 값을 좁혀야 합니다), 선택적 `status`, `statusText`, `data`, `headers`, `cancelled`, `timeout` 필드와 요청 `config`를 노출합니다. `signal`과 `timeout`은 모두 응답 본문을 읽는 동안과 재시도 백오프 대기 중에도 활성 상태로 유지됩니다. 네트워크 실패에는 HTTP 상태가 없을 수 있습니다. 해당 속성을 읽기 전에 포착된 값의 타입을 먼저 좁히십시오.

## 인터셉터와 재시도 {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` 및 `addErrorInterceptor`는 제거 함수를 반환합니다. 수명이 긴 인터셉터는 한 번만 설치하고, 임시 인터셉터는 소유자가 해제될 때 제거하십시오. 요청 인터셉터는 각 재시도 시마다 다시 실행되며, 오류 인터셉터는 모든 재시도가 소진된 후에만 실행되고 항상 오류를 다시 던집니다(복구 응답으로 대체할 수 없습니다).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

재시도 구성은 `maxRetries`(기본값 `0`), `retryDelay`(기본 지수 백오프 `Math.min(1000 * 2 ** attempt, 30_000)` ms) 및 `retryCondition(error, attempt)`를 받습니다. 재시도가 활성화되면 기본 `retryCondition`은 네트워크 오류, `5xx` 및 `429`에 대해 **안전한 HTTP 메서드(`GET`, `HEAD`, `OPTIONS`)만** 재시도합니다(취소되었거나 시간 초과된 요청, 2xx 본문 파싱 실패 또는 응답 인터셉터 실패는 절대 재시도하지 않습니다). 쓰기 메서드(`POST`, `PUT`, `PATCH`, `DELETE`)는 재실행이 안전해지려면 명시적인 호출자 `retryCondition`과 서버 측 멱등성(idempotency) 지원이 필요합니다. 기본 요청 `timeout`은 `30_000` ms입니다.

이 클라이언트는 React 캐시가 아니라 전송 메커니즘을 제공합니다. Netron 서버 상태에는 [Netron 쿼리 훅](../netron/react.md)을 사용하거나, REST API의 경우 사용하는 애플리케이션이 캐싱과 무효화를 직접 관리하도록 하십시오.
