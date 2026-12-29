---
sidebar_position: 9
id: "vi/frontend/netron/errors"
slug: "/vi/docs/frontend/netron/errors"
title: "Xử lý lỗi"
description: "Lỗi định kiểu qua mạng, phân loại thử lại và các mẫu khôi phục."
locale: "vi"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Xử lý lỗi {#error-handling}

Các lỗi từ xa sử dụng `TitanError` và một `code` số ổn định. RPC nhị phân có thể khôi phục một constructor đã đăng ký; các HTTP client không cam kết giữ nguyên lớp con gốc phía máy chủ. Hãy rẽ nhánh theo `code`, không phải theo tên constructor hay thông báo lỗi.

## TitanError {#titanerror}

`TitanError` và `ErrorCode` được xuất từ subpath `/errors`, không phải từ gốc của gói. Gốc của gói xuất các lỗi ở tầng truyền tải (`NetronError`, `ConnectionError`, `TimeoutError`, …) — những lỗi do chính client ném ra — trong khi `/errors` mang theo những gì máy chủ gửi về, bao gồm `ErrorCode`, factory `Errors` và `toTitanError`.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

Enum `ErrorCode` đầy đủ phản ánh các mã trạng thái HTTP — xem [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) để biết tài liệu tham khảo đầy đủ.

## Hợp đồng lỗi HTTP {#http-error-contract}

Các HTTP client trên Node và trình duyệt dùng chung bộ giải mã trong `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Các đường dẫn peer, kết nối và gợi ý theo từng yêu cầu bảo toàn mã số, chuỗi mã thập phân và các mã ký hiệu dùng chung như `FORBIDDEN`. Các ký hiệu đặc thù của ứng dụng nằm lại trong `details.errorCode`; danh mục số của chúng đến từ trạng thái HTTP. `TitanError.responseStatus` ghi lại trạng thái truyền tải HTTP thực tế tách biệt với `httpStatus` được ánh xạ (nó bị lược bỏ khỏi RPC wire envelope để một mã giới hạn tốc độ bên trong payload HTTP 503 không thể giả mạo thành một từ chối 429 trước khi thực thi). Với các phản hồi HTTP `429` và `503`, `decodeHttpError` phân tích `Retry-After` thông qua `parseRetryAfterMs` và hợp nhất khoảng thời gian dài hơn vào `details.retryAfter`; `retryDelayFloorMs(error)` tính toán ngưỡng tối thiểu kết hợp theo mili-giây (trả về `Infinity` đối với giá trị sai định dạng hoặc âm để bên gọi thử lại không bao giờ lên lịch một bộ đếm thời gian tức thì), và `TitanError.getRetryStrategy()` từ chối các độ trễ vượt quá `2_147_483_647` ms.
Các mã sai định dạng quay về một danh mục thất bại, không bao giờ thành `NaN` hoặc trạng thái thành công.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` và `X-Span-Id` vẫn sẵn có trên đối tượng lỗi để phục vụ chẩn đoán, bao gồm cả lỗi xác thực và lỗi giới hạn tốc độ.

Một từ chối quyền truy cập vẫn là 403; một sự cố ngừng hoạt động của authority vẫn là 503. Sự phân biệt này chi phối cả thông báo hiển thị cho người vận hành lẫn quyết định mà một tác nhân có thể đưa ra.
Không lặp lại một mutation đã bị từ chối hoặc diễn giải lỗi quá thời gian chờ như bằng chứng của việc hủy bỏ.
Thời hạn yêu cầu bao gồm cả việc đọc phần thân phản hồi, không chỉ việc nhận phần tiêu đề; một yêu cầu hết hạn không hủy bỏ một yêu cầu khác trên cùng kết nối.

## Lỗi tầng truyền tải {#transport-level-errors}

Các lỗi không xuất phát từ hệ thống `TitanError` của máy chủ:

| Lớp | Khi nào | Có thể khôi phục? |
| --- | ------- | :---------------: |
| `NetworkError` | Lỗi DNS, kết nối bị từ chối, trình duyệt ngoại tuyến | ✓ (thường có) |
| `TimeoutError` | Yêu cầu vượt quá `timeout` | ⚠ (đôi khi) |
| `ConnectionError` | Nâng cấp WS thất bại; chứng chỉ HTTP không hợp lệ | ✗ |
| `TransportError` | Lỗi tầng truyền tải chung | ⚠ |

Các lớp này được xuất từ gốc của gói cùng với các lớp lỗi Netron khác (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> **Không** có lớp `CircuitOpenError`. Khi circuit breaker của giao diện HTTP dạng fluent đang mở, nó ném ra một `TitanError` với `code: ErrorCode.SERVICE_UNAVAILABLE` (thông báo `"Circuit breaker is open"`) — hãy kiểm tra `code`, không phải lớp.

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Lỗi trong `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Lỗi được đặt trên `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Đối với mutation:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Lỗi xác thực phía máy chủ {#server-side-validation-errors}

Khi `@Validate({ input: schema })` của máy chủ từ chối, lỗi mang theo chi tiết ở cấp độ trường:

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

Ánh xạ chúng lên các trường biểu mẫu:

```tsx
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Lỗi xuất hiện bên dưới `<Field>` tương ứng giống hệt như lỗi phía client — không cần luồng UI đặc biệt nào.

## Phân loại thử lại {#retry-classification}

Cơ chế thử lại của giao diện HTTP dạng fluent (`RetryOptions`, thông qua `.retry({ ... })`) đi kèm hàm `shouldRetry` mặc định giúp phân loại lỗi theo việc yêu cầu có chắc chắn chưa từng chạm tới máy chủ hay là một lỗi *mơ hồ* khi yêu cầu có thể đã được xử lý. Các lỗi mơ hồ **chỉ** được thử lại **khi bạn đánh dấu lệnh gọi là `idempotent: true`**, nhờ đó một mutation không bao giờ bị thực thi lại một cách âm thầm:

| Lỗi | Thử lại mặc định? | Lý do |
| --- | :---------------: | ----- |
| Kết nối bị từ chối / DNS / không thể kết nối | ✓ | Yêu cầu chắc chắn chưa từng chạm tới máy chủ |
| `429 TOO_MANY_REQUESTS` | chỉ khi `idempotent` | Một handler hoặc post-invocation hook có thể trả về `429` sau khi đã commit thao tác ghi; tuân thủ `Retry-After` (`retryDelayFloorMs`) |
| Đặt lại kết nối / hết thời gian chờ | chỉ khi `idempotent` | Mơ hồ — có thể đã được xử lý |
| `5xx` (máy chủ) / `408` | chỉ khi `idempotent` | Mơ hồ |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | chỉ khi `idempotent` | Mơ hồ |
| Các `4xx` khác (`400`/`403`/`404`/`409`/`422`) | ✗ | Lỗi client mang tính tất định — sẽ không thay đổi |
| `TypeError` / `ReferenceError` | ✗ | Lỗi lập trình |
| `401 UNAUTHORIZED` | đặc biệt | Một middleware lỗi xác thực sẽ làm mới token và gọi lại một lần (tách biệt với thử lại) |

`responseStatus` ở tầng truyền tải (khi có mặt) được ưu tiên hơn các mã lỗi đã giải mã khi phân loại thử lại, và bất kỳ độ trễ `Retry-After` nào vượt quá `maxDelay` hoặc `2_147_483_647` ms sẽ từ chối ngay lập tức thay vì chờ đợi vô thời hạn.

Một hàm `shouldRetry` tùy chỉnh sẽ ghi đè hoàn toàn cơ chế cổng kiểm tra — bạn tự nắm quyền quyết định (chữ ký `(error, attempt) => boolean | Promise<boolean>`):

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
  .api.findById(id);
```

## Tích hợp circuit breaker {#circuit-breaker-integration}

Circuit breaker **không** phải là một middleware — nó nằm trên một `RetryManager` (giao diện HTTP dạng fluent) được cấu hình với `CircuitBreakerOptions`:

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
await users.retry({ attempts: 3 }).api.findById(id);
```

Breaker được kiểm tra **trước mỗi lần thử**: khi nó đang mở, các lệnh gọi thất bại nhanh — `RetryManager` ném ra một `TitanError` với `code: ErrorCode.SERVICE_UNAVAILABLE` (thông báo `"Circuit breaker is open"`) mà không gửi yêu cầu. Sau `cooldownTime`, một lượt thăm dò sẽ chạy; nếu thành công thì đóng breaker. Không có lớp `CircuitOpenError` — hãy đối chiếu theo `code`.

## Các mẫu UI hiển thị lỗi {#error-ui-patterns}

### Lỗi biểu mẫu nội tuyến (mutation) {#inline-form-errors-mutations}

`FormAlert` nhận thông báo dưới dạng **children** — không có prop `error`. Sự khác biệt này quan trọng hơn vẻ ngoài của nó: thành phần vẫn render với children rỗng thay vì hủy gắn kết (nên một vị trí có điều kiện không gây dịch chuyển bố cục), và nó tự thông báo với `role="alert"`, `aria-live="assertive"` cùng `aria-atomic="true"`. Do đó, việc truyền đối tượng lỗi vào một prop không tồn tại sẽ tạo ra một cảnh báo mà trình đọc màn hình đọc là rỗng — hoàn toàn im lặng ở nơi lẽ ra phải báo lỗi.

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
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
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
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Dùng toast cho **các sự kiện chạy nền** (tự động lưu thất bại, webhook gặp lỗi); thẻ cấp trang cho nội dung chính; cảnh báo nội tuyến cho việc gửi biểu mẫu.

## Error boundary {#error-boundaries}

Đối với các lỗi render đồng bộ (hiếm gặp khi tìm nạp dữ liệu đúng cách):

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

Boundary chỉ bắt các lỗi **tại thời điểm render** — các lỗi bất đồng bộ đi qua luồng `error` tiêu chuẩn của `useQuery`.

## Xử lý lỗi toàn cục {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

Hãy dùng một cách tiết chế — hầu hết các lỗi nên được xử lý tại điểm gọi nơi ngữ cảnh đầy đủ hơn.

## Báo cáo tới Sentry {#reporting-to-sentry}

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

Lọc bỏ nhiễu — không báo cáo `NOT_FOUND` hay `UNAUTHORIZED`, chúng không phải lỗi phần mềm.

## Các mẫu cần tránh {#anti-patterns}

- **Bắt `Error` một cách chung chung.** Làm mất danh tính kiểu lỗi; luôn kiểm tra `instanceof TitanError`.
- **Ánh xạ mọi lỗi thành "Something went wrong".** Người dùng không nhận được thông tin hữu ích để hành động; hãy kiểm tra `code` và điều hướng tương ứng.
- **Thử lại với `4xx`.** Không giúp ích gì; chỉ làm cạn kiệt sự kiên nhẫn của người dùng.
- **Ghi log đầy đủ `details` của `TitanError` ở phía client.** Chi tiết từ máy chủ có thể chứa thông tin nhạy cảm; hãy ghi log `code` + `message`.
- **Ném các lớp lỗi tùy chỉnh mà không đăng ký chúng.** Định dạng truyền trên dây chỉ bảo toàn các lớp mà bên nhận biết đến; đối với lỗi đặc thù ứng dụng, hãy kế thừa `TitanError` và đảm bảo cả hai phía nhập cùng một định nghĩa.
- **Không có UI báo lỗi cho `useQuery`.** Người dùng sẽ thấy vòng xoay tải vô hạn khi backend gặp sự cố; luôn xử lý `isError`.

## Thực hành tốt nhất {#best-practices}

- **Rẽ nhánh theo `code`, không phải `message`.** Thông báo dùng để con người đọc; mã lỗi mới ổn định.
- **Hiển thị lỗi cấp trường ngay cạnh trường nhập**; lỗi cấp biểu mẫu ở phía trên biểu mẫu; lỗi thoáng qua/chạy nền trong toast.
- **Kết nối `sentryMiddleware` một lần** cho việc báo cáo toàn cục; để các điểm gọi tự xử lý UI.
- **Kết hợp thử lại với circuit breaker.** Cấu hình `RetryManager` với `circuitBreaker` để các lần thử lại không khuếch đại tải lỗi lên một backend đang gặp sự cố.
- **Đánh dấu các lệnh gọi idempotent là `idempotent: true`.** Cơ chế thử lại fluent mặc định chỉ thử lại các lỗi mơ hồ (`429`, `5xx`, `408`, đặt lại kết nối, hết thời gian chờ) cho các lệnh gọi idempotent — giúp mutation luôn an toàn.
- **Tuân thủ `Retry-After`** đối với `TOO_MANY_REQUESTS` — `RetryManager` của giao diện fluent tự động đọc giá trị này; hãy tự xử lý thủ công nếu bạn viết vòng lặp thử lại riêng.

## Xem thêm {#see-also}

- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — tài liệu tham khảo lỗi phía máy chủ đầy đủ
- [Client trình duyệt / Giao diện HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — thử lại dạng fluent & ngắt mạch (circuit breaking)
- [Middleware / Không phải middleware](./middleware.md#not-middleware) — lý do thử lại/bộ nhớ đệm/ngắt mạch không phải là middleware
- [Xác thực / Xử lý 401](./auth.md#auto-refresh-flow)
