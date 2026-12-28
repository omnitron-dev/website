---
id: "ko/frontend/prism/http"
slug: "/ko/docs/frontend/prism/http"
title: "HTTP 클라이언트"
description: "타입이 지정된 REST 요청, 요청 취소, 인터셉터 및 명시적 재시도."
locale: "ko"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# HTTP 클라이언트 {#http-client}

`@omnitron-dev/prism/http`는 일반 HTTP API를 위한 `createHttpClient`와 공유 `http` 인스턴스를 제공합니다. 이는 Netron RPC 클라이언트와는 별개입니다. REST 엔드포인트와 다운로드에는 이 클라이언트를 사용하고, 이름이 지정된 RPC 서비스에는 [Prism의 Netron 바인딩](./index.md#netron-integration--omnitron-devprismnetron)을 사용하세요.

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

결과는 `data`, `status`, `statusText`, `headers` 및 원본 `config`를 포함한 `HttpResponse<T>`입니다. 제네릭은 예상되는 페이로드 타입을 설명할 뿐 런타임에 JSON을 검증하지는 않습니다. 신뢰할 수 없는 페이로드는 애플리케이션 경계에서 검증하세요.

## 요청 인터페이스 {#request-surface}

| 메서드 | 인자 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL 및 선택적 요청 설정 |
| `post`, `put`, `patch` | URL, 본문 및 선택적 요청 설정 |
| `request` | 전체 `HttpRequestConfig` |
| `extend` | 병합된 설정으로 새 클라이언트 생성 |
| `getConfig` | 현재 클라이언트 설정 조회 |

쿼리 파라미터에는 `params`를, 요청별 헤더에는 `headers`를, 응답 형식(`json`, `text`, `blob` 또는 `arraybuffer`) 지정에는 `responseType`을 사용합니다. `withCredentials`는 쿠키 자격 증명을 제어하며, 자격 증명이 오리진을 넘나들 때는 서버의 CORS 및 CSRF 정책도 함께 구성해야 합니다.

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

`HttpError`는 선택적 필드인 `status`, `data`, `headers`, `cancelled`, `timeout`과 요청 `config`를 제공합니다. 네트워크 장애의 경우 HTTP 상태 코드가 없을 수 있습니다. 해당 속성을 읽기 전에 catch된 값의 타입을 좁혀서 확인하세요.

## 인터셉터와 재시도 {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor`, `addErrorInterceptor`는 제거 함수를 반환합니다. 수명이 긴 인터셉터는 한 번만 등록하고, 임시 인터셉터는 소유자가 정리될 때 제거하세요.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

재시도 설정은 `maxRetries`(기본값 `0`), `retryDelay`(기본 지수 백오프 `Math.min(1000 * 2 ** attempt, 30_000)`ms), `retryCondition(error, attempt)`(기본적으로 네트워크 오류, `5xx`, `429`를 재시도하며 취소되거나 시간 초과된 요청은 절대 재시도하지 않음)를 받습니다. 기본 요청 `timeout`은 `30_000`ms입니다. 작업 특성에 맞게 재시도 정책을 명시적으로 설정하세요. 결제나 생성 요청을 다시 실행하면 부수 효과가 중복될 수 있습니다. 이러한 요청을 안전하게 재시도하려면 멱등성 키와 서버 측 지원이 필요합니다.

이 클라이언트는 전송 메커니즘을 제공할 뿐 React 캐시를 제공하지 않습니다. Netron 서버 상태에는 [Netron 쿼리 훅](../netron/react.md)을 사용하고, REST API의 캐싱과 무효화는 사용하는 애플리케이션에서 직접 관리하도록 하세요.
