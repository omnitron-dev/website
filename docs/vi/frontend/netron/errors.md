---
sidebar_position: 9
id: "vi/frontend/netron/errors"
slug: "/vi/docs/frontend/netron/errors"
title: "Xử lý lỗi"
description: "Lỗi định kiểu qua đường truyền, phân loại thử lại, các mẫu khôi phục."
locale: "vi"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# Xử lý lỗi {#error-handling}

Các lỗi từ xa sử dụng `TitanError` và một `code` dạng số ổn định. RPC nhị phân có thể
khôi phục constructor đã đăng ký; các client HTTP không đảm bảo giữ nguyên
lớp con gốc phía máy chủ. Hãy rẽ nhánh theo `code`, không dựa vào tên constructor hay message.

## TitanError {#titanerror}

`TitanError` và `ErrorCode` được import từ subpath `/errors`, không phải
từ package root. Package root export các lỗi tầng truyền tải
(`NetronError`, `ConnectionError`, `TimeoutError`, …) — những lỗi
do chính client phát sinh — trong khi `/errors` chứa những gì
máy chủ trả về, bao gồm `ErrorCode`, factory `Errors` và
`toTitanError`.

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

Enum `ErrorCode` đầy đủ ánh xạ theo các mã trạng thái HTTP — xem
[Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx)
để tra cứu đầy đủ.

## Quy ước lỗi HTTP {#http-error-contract}

Các client HTTP trên Node và trình duyệt dùng chung bộ giải mã trong `netron-protocol`. Các đường dẫn
peer, kết nối và per-request-hint đều bảo toàn mã số, chuỗi mã thập phân
và các mã ký hiệu dùng chung như `FORBIDDEN`. Các ký hiệu đặc thù của ứng dụng được giữ
trong `details.errorCode`; nhóm mã số của chúng được lấy từ trạng thái HTTP.
Các mã sai định dạng sẽ rơi về một nhóm lỗi mặc định, không bao giờ là `NaN` hay trạng thái thành công.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` và `X-Span-Id` vẫn được giữ lại trên
đối tượng lỗi phục vụ chẩn đoán, kể cả đối với lỗi xác thực và giới hạn tốc độ (rate-limit).

Việc từ chối quyền vẫn là 403; sự cố gián đoạn authority vẫn là 503. Sự phân biệt này
quyết định cả thông báo hiển thị cho người vận hành lẫn quyết định mà một agent có thể đưa ra.
Không lặp lại một mutation đã bị từ chối hoặc diễn giải timeout là bằng chứng đã hủy.
Thời hạn yêu cầu (request deadline) bao gồm cả thời gian đọc phần body, không chỉ nhận header;
một yêu cầu hết hạn không làm hủy một yêu cầu khác trên cùng kết nối.

## Lỗi tầng truyền tải {#transport-level-errors}

Các lỗi không xuất phát từ hệ thống `TitanError` của máy chủ:

| Lớp | Khi nào | Có thể khôi phục? |
| --- | ------- | :----------------: |
| `NetworkError` | Lỗi DNS, từ chối kết nối, trình duyệt ngoại tuyến | ✓ (thường có) |
| `TimeoutError` | Yêu cầu vượt quá `timeout` | ⚠ (tùy trường hợp) |
| `ConnectionError` | Nâng cấp WS thất bại; chứng chỉ HTTP không hợp lệ | ✗ |
| `TransportError` | Lỗi chung ở tầng truyền tải | ⚠ |

Các lớp này được export từ package root cùng với các lớp
lỗi Netron khác (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **Không** có lớp `CircuitOpenError`. Khi circuit breaker của giao diện
> HTTP fluent đang mở, nó ném ra một `TitanError`
> với `code: ErrorCode.SERVICE_UNAVAILABLE` (message
> `"Circuit breaker is open"`) — hãy kiểm tra mã lỗi, không kiểm tra lớp.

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

Lỗi được trả về tại `error`:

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

Khi `@Validate({ input: schema })` phía máy chủ từ chối dữ liệu, lỗi
sẽ mang thông tin chi tiết ở cấp từng trường:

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

Lỗi xuất hiện ngay bên dưới `<Field>` tương ứng hệt như
lỗi phía client — không cần luồng UI đặc biệt nào.

## Phân loại thử lại {#retry-classification}

Cơ chế thử lại của giao diện HTTP fluent (`RetryOptions`, thông qua
`.retry({ ... })`) đi kèm hàm `shouldRetry` mặc định giúp phân loại
lỗi dựa trên việc yêu cầu chắc chắn chưa từng đến được
máy chủ hay là một lỗi *mơ hồ* mà máy chủ có thể đã xử lý.
Các lỗi mơ hồ **chỉ được thử lại khi bạn đánh dấu
lệnh gọi là `idempotent: true`**, nhờ đó một mutation không bao giờ bị âm thầm
thực thi lại:

| Lỗi | Thử lại mặc định? | Lý do |
| --- | :----------------: | ----- |
| Connection refused / DNS / unreachable | ✓ | Yêu cầu chắc chắn chưa đến được máy chủ |
| `429 TOO_MANY_REQUESTS` | ✓ | Máy chủ từ chối khi chưa xử lý; tôn trọng `Retry-After` |
| Connection reset / timeout | chỉ khi `idempotent` | Mơ hồ — có thể đã được xử lý |
| `5xx` (máy chủ) / `408` | chỉ khi `idempotent` | Mơ hồ |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | chỉ khi `idempotent` | Mơ hồ |
| Các mã `4xx` khác (`400`/`403`/`404`/`409`/`422`) | ✗ | Lỗi phía client mang tính tất định — thử lại không đổi kết quả |
| `TypeError` / `ReferenceError` | ✗ | Lỗi lập trình |
| `401 UNAUTHORIZED` | đặc biệt | Một middleware xử lý lỗi xác thực làm mới token và gọi lại một lần (tách biệt khỏi retry) |

Hàm `shouldRetry` tùy chỉnh sẽ ghi đè hoàn toàn cơ chế kiểm soát này — bạn tự quyết định
(chữ ký `(error, attempt) => boolean | Promise<boolean>`):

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
await users.retry({ attempts: 3 }).api.findById(id);
```

Breaker được kiểm tra **trước mỗi lần thử**: khi nó đang mở,
các lệnh gọi sẽ thất bại nhanh (fail fast) — `RetryManager` ném ra một `TitanError` với
`code: ErrorCode.SERVICE_UNAVAILABLE` (message `"Circuit breaker
is open"`) mà không gửi yêu cầu. Sau khoảng `cooldownTime`,
một lượt thăm dò (probe) sẽ chạy; nếu thành công sẽ đóng breaker lại. Không có
lớp `CircuitOpenError` — hãy đối chiếu theo mã lỗi.

## Các mẫu giao diện hiển thị lỗi {#error-ui-patterns}

### Lỗi biểu mẫu nội tuyến (mutation) {#inline-form-errors-mutations}

`FormAlert` nhận thông điệp qua **children** — không có
prop `error`. Sự khác biệt này quan trọng hơn vẻ ngoài:
component render với children rỗng thay vì unmount (vì vậy
một vùng hiển thị có điều kiện không gây dịch chuyển bố cục), và nó tự công bố
trạng thái với `role="alert"`, `aria-live="assertive"` cùng
`aria-atomic="true"`. Do đó, việc truyền đối tượng lỗi vào một prop không
tồn tại sẽ tạo ra một cảnh báo mà trình đọc màn hình
đọc là rỗng — im lặng ngay tại nơi lẽ ra phải báo lỗi.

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

Dùng toast cho **các sự kiện chạy nền** (tự động lưu thất bại, webhook
bị lỗi); dùng thẻ cấp trang cho nội dung chính; dùng cảnh báo nội tuyến
cho việc gửi biểu mẫu.

## Error boundary {#error-boundaries}

Đối với các lỗi render đồng bộ (hiếm gặp khi nạp dữ liệu đúng cách):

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
sẽ đi qua luồng `error` tiêu chuẩn của `useQuery`.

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

Hãy dùng tiết chế — phần lớn lỗi nên được xử lý ngay tại nơi gọi,
nơi có ngữ cảnh đầy đủ hơn.

## Gửi báo cáo lên Sentry {#reporting-to-sentry}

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

Hãy lọc nhiễu — đừng báo cáo `NOT_FOUND` hay `UNAUTHORIZED`,
chúng không phải là lỗi phần mềm (bug).

## Anti-pattern {#anti-patterns}

- **Bắt `Error` một cách chung chung.** Làm mất danh tính kiểu lỗi;
  luôn kiểm tra `instanceof TitanError`.
- **Ánh xạ mọi lỗi thành "Something went wrong".** Người dùng không nhận được
  thông tin để xử lý; hãy kiểm tra `code` và điều hướng phù hợp.
- **Thử lại với mã `4xx`.** Sẽ không giúp ích gì; chỉ làm người dùng
  mất hết kiên nhẫn.
- **Ghi log toàn bộ `TitanError` chi tiết ở phía client.** Chi tiết từ máy chủ
  có thể chứa thông tin nhạy cảm; chỉ log `code` + `message`.
- **Ném các lớp lỗi tùy chỉnh mà không đăng ký.**
  Định dạng truyền tải chỉ giữ được các lớp mà bên nhận biết trước;
  đối với lỗi đặc thù của ứng dụng, hãy kế thừa `TitanError` và đảm bảo cả hai
  phía đều import cùng một định nghĩa.
- **Không có giao diện báo lỗi cho `useQuery`.** Người dùng sẽ thấy vòng xoay tải vô tận
  khi backend gặp sự cố; luôn xử lý `isError`.

## Thực hành tốt nhất {#best-practices}

- **Rẽ nhánh theo `code`, không theo `message`.** Message dành cho
  con người đọc; mã lỗi mới ổn định.
- **Hiển thị lỗi cấp trường ngay cạnh trường đó**; lỗi cấp biểu mẫu
  ở phía trên biểu mẫu; lỗi tạm thời/chạy nền trong toast.
- **Gắn `sentryMiddleware` một lần** để báo cáo toàn cục; để
  từng nơi gọi tự xử lý giao diện.
- **Kết hợp thử lại với circuit breaker.** Cấu hình
  `RetryManager` kèm `circuitBreaker` để việc thử lại không khuếch đại
  tải lỗi lên một backend đang yếu.
- **Đánh dấu các lệnh gọi lũy đẳng là `idempotent: true`.** Cơ chế thử lại
  fluent mặc định chỉ thử lại các lỗi mơ hồ (5xx / reset /
  timeout) cho các lệnh gọi lũy đẳng — giúp các mutation luôn an toàn.
- **Tôn trọng `Retry-After`** khi gặp `TOO_MANY_REQUESTS` — `RetryManager` fluent
  tự động đọc header này; hãy tự xử lý nếu bạn
  tự viết vòng lặp thử lại riêng.

## Xem thêm {#see-also}

- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — tài liệu tham chiếu đầy đủ các lỗi phía máy chủ
- [Browser client / Giao diện HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — thử lại fluent & circuit breaking
- [Middleware / Không phải middleware](./middleware.md#not-middleware) — vì sao retry/cache/circuit-breaking không phải là middleware
- [Xác thực / Xử lý 401](./auth.md#auto-refresh-flow)
