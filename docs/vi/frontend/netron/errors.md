---
sidebar_position: 9
id: "vi/frontend/netron/errors"
slug: "/vi/docs/frontend/netron/errors"
title: "Xử lý lỗi"
description: "Lỗi định kiểu qua mạng, phân loại thử lại, các mẫu khôi phục."
locale: "vi"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# Xử lý lỗi {#error-handling}

Cấu trúc lỗi từ xa khác nhau giữa `HttpClient` mặc định trên trình duyệt và các tầng truyền tải nhị phân/peer:

- **`HttpClient` mặc định** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, HTTP `MultiBackendClient`) ném ra một `Error` thuần khớp với interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, chỉ được export dưới dạng **type**, không phải class runtime) đối với các phản hồi từ chối từ máy chủ, với `code` dạng chuỗi (chuỗi mã trạng thái HTTP như `'404'` hoặc `details.errorCode` nghiệp vụ). Lỗi hết thời gian chờ (timeout) và lỗi fetch ném ra `Error` thuần với `code: 'TIMEOUT'` hoặc `code: 'NETWORK_ERROR'`.
- **`WebSocketClient` nhị phân** và tầng thấp hơn **`HttpRemotePeer` / `HttpConnection`** tái tạo lại các thực thể `TitanError` (mang `ErrorCode` dạng số) và phát sinh `NetworkError` / `TimeoutError`.

Hãy rẽ nhánh dựa trên mã trạng thái HTTP (`errorStatus(e)` từ `@omnitron-dev/netron-browser/middleware`) hoặc kiểm tra `code` thay vì giả định `instanceof TitanError` trên các HTTP client.

## TitanError và `errorStatus` {#titanerror}

`TitanError` và `ErrorCode` được import từ subpath `/errors`, không phải
từ root của package. Root export các lỗi ở tầng truyền tải
(`NetronError`, `ConnectionError`, `TimeoutError`, …) được dùng bởi
`WebSocketClient` và `HttpRemotePeer`, trong khi `/errors` chứa
`TitanError`, `ErrorCode`, factory `Errors` và `toTitanError`.

Việc sử dụng `errorStatus(e)` hoạt động đồng nhất trên cả `HttpClient`
(`HttpRefusalError`) lẫn `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

Enum `ErrorCode` đầy đủ ánh xạ theo các mã trạng thái HTTP — xem
[Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx)
để tra cứu tài liệu tham chiếu đầy đủ.

## Hợp đồng lỗi HTTP {#http-error-contract}

Các HTTP client trên Node và trình duyệt dùng chung bộ giải mã trong `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Các nhánh peer,
connection và gợi ý theo từng yêu cầu bảo toàn mã số, chuỗi mã thập phân
và các mã ký hiệu dùng chung như `FORBIDDEN`. Các ký hiệu đặc thù của ứng dụng được giữ
trong `details.errorCode`; nhóm mã số của chúng lấy từ trạng thái HTTP.
`TitanError.responseStatus` ghi lại trạng thái truyền tải HTTP thực tế tách biệt
với `httpStatus` đã ánh xạ (thuộc tính này bị lược bỏ khỏi RPC wire envelope để một
mã giới hạn tốc độ bên trong payload HTTP 503 không thể giả mạo thành một phản hồi
từ chối 429 trước khi thực thi). Với các phản hồi HTTP `429` và `503`, `decodeHttpError` phân tích cú pháp
`Retry-After` thông qua `parseRetryAfterMs` và gộp khoảng thời gian dài hơn vào
`details.retryAfter`; `retryDelayFloorMs(error)` tính toán ngưỡng tối thiểu kết hợp theo mili-giây
(trả về `Infinity` nếu giá trị sai định dạng hoặc âm để bên gọi thử lại không bao giờ
lên lịch timer ngay lập tức), và `TitanError.getRetryStrategy()` từ chối các độ trễ
vượt quá `2_147_483_647` ms. `HttpClient` cũng export TypeScript interface `HttpRefusalError` (từ
`@omnitron-dev/netron-browser` và `/client`), biểu diễn các lỗi từ chối `Error` thuần
bao gồm các phản hồi từ chối gateway HTTP `429`/`503` không tương quan
(`{ success: false, error }` không có `id`/`data`/`result`) với `retryAfterMs` tùy chọn,
đồng thời từ chối nghiêm ngặt các RPC envelope bị trộn lẫn bằng `InvalidResponseError`.
Các mã sai định dạng sẽ rơi về một nhóm lỗi mặc định, không bao giờ trả về `NaN` hoặc trạng thái thành công.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` và `X-Span-Id` vẫn sẵn có trên
đối tượng lỗi phục vụ chẩn đoán, bao gồm cả lỗi xác thực và giới hạn tốc độ.

Từ chối quyền truy cập vẫn là 403; sự cố gián đoạn dịch vụ thẩm quyền vẫn là 503. Sự phân biệt này
chi phối cả thông báo hiển thị cho người vận hành lẫn quyết định mà một agent có thể đưa ra.
Không được lặp lại một mutation đã bị từ chối hoặc diễn giải lỗi timeout là bằng chứng đã hủy thao tác.
Thời hạn yêu cầu (request deadline) bao gồm cả việc đọc phần thân (body), không chỉ nhận phần đầu (header);
một yêu cầu hết hạn không làm hủy một yêu cầu khác trên cùng kết nối.

## Lỗi tầng truyền tải {#transport-level-errors}

Các lỗi không xuất phát từ hệ thống `TitanError` của máy chủ:

| Class | Khi nào | Có thể khôi phục? |
| ----- | ------- | :----------------: |
| `NetworkError` | Lỗi DNS, từ chối kết nối, trình duyệt ngoại tuyến | ✓ (thường có) |
| `TimeoutError` | Yêu cầu vượt quá `timeout` | ⚠ (đôi khi) |
| `ConnectionError` | Nâng cấp WS thất bại; chứng chỉ HTTP không hợp lệ | ✗ |
| `TransportError` | Lỗi chung ở tầng truyền tải | ⚠ |

Các lỗi này được export từ root của package cùng với các class
lỗi khác của Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **Không có** class `CircuitOpenError`. Khi circuit breaker của giao diện
> HTTP fluent đang ở trạng thái mở, nó ném ra một `TitanError`
> với `code: ErrorCode.SERVICE_UNAVAILABLE` (thông điệp
> `"Circuit breaker is open"`) — hãy kiểm tra mã lỗi, không kiểm tra tên class.

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Lỗi trong `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Lỗi được trả về trong `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Đối với mutation:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Lỗi xác thực phía máy chủ {#server-side-validation-errors}

Khi một dịch vụ được bọc trong `ValidationMiddleware` từ chối bằng `ValidationError`
(`422`), lỗi mang theo thông tin chi tiết cấp trường trong `details.errors` (lưu ý rằng
xác thực đầu vào `@Contract` tích hợp sẵn của Netron khi không có `ValidationMiddleware`
sẽ trả về `400 INVALID_ARGUMENT` với thông điệp tối giản — xem
[Titan / Xác thực](../../titan/validation/overview.md)):

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

Ánh xạ các lỗi này lên các trường của biểu mẫu:

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Lỗi xuất hiện bên dưới `<Field>` tương ứng giống hệt như
lỗi phía client — không cần luồng giao diện đặc biệt nào.

## Phân loại thử lại {#retry-classification}

Cơ chế thử lại của giao diện HTTP fluent (`RetryOptions`, thông qua
`.retry({ ... })`) đi kèm hàm `shouldRetry` mặc định giúp phân loại
lỗi theo tiêu chí yêu cầu chắc chắn chưa từng chạm tới
máy chủ so với lỗi *mơ hồ* nơi yêu cầu có thể đã được
xử lý. Các lỗi mơ hồ **chỉ** được thử lại **khi bạn đánh dấu
lệnh gọi là `idempotent: true`**, nhờ đó một mutation không bao giờ bị
thực thi lại một cách âm thầm:

| Lỗi | Thử lại mặc định? | Lý do |
| --- | :---------------: | ----- |
| Từ chối kết nối / DNS / không thể truy cập | ✓ | Yêu cầu chắc chắn chưa từng tới máy chủ |
| `429 TOO_MANY_REQUESTS` | chỉ khi `idempotent` | Một handler hoặc post-invocation hook có thể trả về `429` sau khi đã ghi dữ liệu; tuân thủ `Retry-After` (`retryDelayFloorMs`) |
| Đặt lại kết nối / hết thời gian chờ | chỉ khi `idempotent` | Mơ hồ — có thể đã được xử lý |
| `5xx` (máy chủ) / `408` | chỉ khi `idempotent` | Mơ hồ |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | chỉ khi `idempotent` | Mơ hồ |
| Các mã `4xx` khác (`400`/`403`/`404`/`409`/`422`) | ✗ | Lỗi xác định từ client — thử lại cũng không thay đổi kết quả |
| `TypeError` / `ReferenceError` | ✗ | Lỗi lập trình |
| `401 UNAUTHORIZED` | đặc biệt | Middleware xử lý lỗi xác thực sẽ làm mới token và gọi lại một lần (tách biệt với cơ chế retry) |

`responseStatus` của tầng truyền tải (khi hiện diện) được ưu tiên hơn các mã lỗi đã giải mã
khi phân loại thử lại, và bất kỳ độ trễ `Retry-After` nào vượt quá `maxDelay`
hoặc `2_147_483_647` ms sẽ bị từ chối ngay lập tức thay vì chờ đợi vô thời hạn.

Một hàm `shouldRetry` tùy chỉnh sẽ ghi đè hoàn toàn điều kiện chặn — bạn toàn quyền
quyết định (chữ ký `(error, attempt) => boolean | Promise<boolean>`):

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .findById(id);
```

## Tích hợp circuit breaker {#circuit-breaker-integration}

Circuit breaker **không phải** là một middleware — nó nằm trên
`RetryManager` (giao diện HTTP fluent) được cấu hình với
`CircuitBreakerOptions`:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).findById(id);
```

Breaker được kiểm tra **trước khi `execute()` bắt đầu** (các lần thử lại đang chạy
kiểm tra `circuitRevision` để phát hiện xem một lệnh gọi khác có vừa kích hoạt ngắt
breaker hay không): trong khi breaker mở, các lệnh gọi thất bại nhanh —
`RetryManager` ném ra một `TitanError` với
`code: ErrorCode.SERVICE_UNAVAILABLE` (thông điệp `"Circuit breaker
is open"`) mà không gửi yêu cầu đi. Sau `cooldownTime`,
breaker chuyển sang trạng thái `half-open` và đóng lại sau
`successThreshold` lần thăm dò thành công liên tiếp (mặc định `3`).
Không có class `CircuitOpenError` — hãy đối chiếu theo mã lỗi.

## Các mẫu giao diện hiển thị lỗi {#error-ui-patterns}

### Lỗi biểu mẫu nội tuyến (mutation) {#inline-form-errors-mutations}

`FormAlert` nhận thông điệp qua **children** — không có
prop `error`. Sự khác biệt này quan trọng hơn vẻ ngoài của nó: component
render với children rỗng thay vì bị unmount (nhờ vậy một vị trí hiển thị
có điều kiện không gây ra dịch chuyển bố cục), và nó tự thông báo
với `role="alert"`, `aria-live="assertive"` cùng
`aria-atomic="true"`. Do đó, truyền đối tượng lỗi vào một prop không
tồn tại sẽ tạo ra một cảnh báo mà trình đọc màn hình đọc lên
là rỗng — im lặng ngay tại nơi đáng lẽ phải báo lỗi.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### Lỗi cấp trang (truy vấn thất bại) {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast (lỗi chạy nền) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Dùng toast cho **các sự kiện chạy nền** (tự động lưu thất bại, webhook
bị lỗi); dùng card cấp trang cho nội dung chính; dùng cảnh báo nội tuyến
cho việc gửi biểu mẫu.

## Error boundary {#error-boundaries}

Đối với các lỗi render đồng bộ (hiếm gặp khi lấy dữ liệu đúng cách):

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

Boundary chỉ bắt các lỗi **lúc render** — các lỗi bất đồng bộ
đi qua luồng `error` tiêu chuẩn của `useQuery`.

## Xử lý lỗi toàn cục {#global-error-handling}

`NetronClient` và `HttpClient` không cung cấp trình lắng nghe `.on('error', ...)`
(và `WebSocketClient` / `NetronReactClient` chỉ phát sự kiện `'error'` cho lỗi kết nối
socket không kèm ngữ cảnh RPC). Để quan sát các lỗi RPC trên toàn cục qua
mọi lệnh gọi, hãy đăng ký một handler `MiddlewareStage.ERROR` (hoặc
`createAuthErrorMiddleware` để xử lý 401/403/429):

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

Hãy dùng một cách tiết chế — hầu hết lỗi nên được xử lý tại nơi gọi
nơi có đầy đủ ngữ cảnh hơn.

## Báo cáo lên Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

Hãy lọc bỏ nhiễu — đừng báo cáo `NOT_FOUND` hay `UNAUTHORIZED`,
chúng không phải là lỗi phần mềm.

## Các mẫu phản diện (anti-pattern) {#anti-patterns}

- **Bắt `Error` một cách chung chung mà không kiểm tra status/code.** Hãy dùng `errorStatus(e)` (hoặc kiểm tra `e instanceof TitanError` trên các tầng truyền tải nhị phân/peer và `(e as HttpRefusalError).status` trên `HttpClient`) để định tuyến chính xác 401/403/404/422/503.
- **Ánh xạ mọi lỗi thành "Something went wrong".** Người dùng sẽ không nhận được
  thông tin hữu ích để xử lý; hãy kiểm tra `code` và điều hướng phù hợp.
- **Thử lại với lỗi `4xx`.** Không giúp ích gì; chỉ làm người dùng
  hết kiên nhẫn.
- **Ghi log toàn bộ chi tiết `TitanError` ở phía client.** Chi tiết từ
  máy chủ có thể chứa thông tin nhạy cảm; chỉ log `code` + `message`.
- **Ném các class lỗi tùy chỉnh mà không đăng ký chúng.**
  Định dạng truyền qua mạng chỉ giữ lại các class mà bên nhận biết;
  với các lỗi đặc thù của ứng dụng, hãy kế thừa `TitanError` và đảm bảo cả hai
  phía cùng import chung định nghĩa.
- **Không có giao diện lỗi cho `useQuery`.** Người dùng sẽ thấy vòng xoay tải vô tận
  khi backend gặp sự cố; luôn xử lý `isError`.

## Thực hành tốt nhất {#best-practices}

- **Rẽ nhánh theo `code`, không theo `message`.** Thông điệp dùng để
  người dùng đọc; mã lỗi mới ổn định.
- **Hiển thị lỗi cấp trường ngay cạnh trường nhập liệu**; lỗi cấp biểu mẫu
  ở phía trên biểu mẫu; lỗi tạm thời/chạy nền trong toast.
- **Gắn `sentryMiddleware` một lần** để báo cáo toàn cục; để
  từng nơi gọi tự xử lý giao diện.
- **Kết hợp thử lại với circuit breaker.** Cấu hình
  `RetryManager` cùng `circuitBreaker` để các lần thử lại không khuếch đại
  tải lỗi lên một backend đang suy yếu.
- **Đánh dấu các lệnh gọi lũy đẳng là `idempotent: true`.** Cơ chế thử lại fluent
  mặc định chỉ thử lại các lỗi mơ hồ (`429`, `5xx`, `408`,
  reset, timeout) đối với các lệnh gọi lũy đẳng — các mutation vẫn được bảo vệ an toàn.
- **Tuân thủ `Retry-After`** khi gặp `TOO_MANY_REQUESTS` — `RetryManager` fluent
  tự động đọc giá trị này; hãy tự xử lý thủ công nếu bạn
  tự viết vòng lặp thử lại.

## Xem thêm {#see-also}

- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — tài liệu tham chiếu đầy đủ lỗi phía máy chủ
- [Browser client / Giao diện HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — thử lại fluent & ngắt mạch (circuit breaking)
- [Middleware / Không phải middleware](./middleware.md#not-middleware) — lý do retry/cache/circuit-breaking không phải là middleware
- [Xác thực / Xử lý 401](./auth.md#auto-refresh-flow)
