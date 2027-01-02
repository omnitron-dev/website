---
sidebar_position: 8
id: "vi/auth/token-issuance"
slug: "/vi/docs/auth/token-issuance"
title: "Cấp phát token & các transport"
description: "Chọn cách một token đã ký đi tới Netron client và cách máy chủ xác minh token đó ở các request tiếp theo."
locale: "vi"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Cấp phát token & các transport {#token-issuance-transports}

Nơi lưu giữ token sau khi đăng nhập thành công là một quyết định về **transport**, không phải về service. Cùng một handler `signin` đều hoạt động bất kể token được truyền trong response body để client tự lưu trữ hay trong các cookie `HttpOnly` mà client không bao giờ nhìn thấy.

Mã nguồn service chỉ định *cần cấp phát gì*; còn `ITokenTransport` được cấu hình sẽ quyết định *cách thức* nó đến được client.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

Đối với các cấu hình ứng dụng sử dụng `@omnitron-dev/titan-auth`, package này cũng export `createOmniCookieTransport` và `createOmniCompositeCookieBearer`, mỗi hàm trả về `{ transport, csrf, accessCookieName }` (sẽ báo lỗi ngay lập tức nếu `secure: false` được cấu hình ở môi trường production và tự động áp dụng tiền tố `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — ở chế độ production HTTPS chỉ dành cho host). Hãy dùng `issueCookie` và `clearCookie` cho các cookie phụ trợ không phải token, và `readRequestOrigin` để kiểm tra origin của request đến bên trong các handler.

## Cấp phát {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Hãy trả về các token trong body như cách viết ở trên, ngay cả ở chế độ cookie. **Chế độ cookie sẽ loại bỏ chúng khỏi body trước khi tuần tự hóa (serialisation)**; chế độ bearer giữ nguyên body không thay đổi. Viết handler một lần cho cả hai chế độ là mục tiêu cốt lõi — một handler bỏ qua chúng sẽ không thể chuyển sang bearer, và một handler bỏ qua `issueTokens` sẽ không thể chuyển sang cookie.

`issueTokens` có tính bất biến (idempotent): lệnh gọi cuối cùng trong một request sẽ có hiệu lực.

## Xóa bỏ {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Chế độ cookie phát ra `Max-Age=0` cho mọi cookie đã đăng ký. Chế độ bearer là một thao tác không thực hiện gì (no-op) — client tự xóa bộ nhớ lưu trữ của riêng nó.

## Đọc lại cookie {#reading-a-cookie-back}

`readRequestCookie(name)` đọc từ **header `Cookie` của request hiện tại** và trả về `null` khi header hoặc cookie đó vắng mặt. Đây là cách duy nhất được hỗ trợ để mã nguồn service đọc được một giá trị mà client không hề đưa vào body:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Thứ tự dự phòng (fallback) này là có chủ ý. Một giá trị body tường minh sẽ được ưu tiên để cùng một handler có thể phục vụ bearer client; cookie sẽ đáp ứng cho client ở chế độ cookie vốn có body rỗng.

## Cách tìm context {#how-the-context-is-found}

Cả hai helper đều sử dụng `AsyncLocalStorage` để truy cập metadata của request hiện tại, nhờ đó một phương thức `@Public` **không** cần phải nhận tham số context của framework. HTTP transport sẽ mở khung thực thi (frame) đó bao quanh mỗi lần gọi handler.

Bên ngoài khung thực thi như vậy — ví dụ một unit test gọi trực tiếp helper, hoặc middleware đang tự nắm giữ context riêng — hãy truyền context một cách tường minh:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Việc gọi một trong hai hàm mà không có frame bao quanh lẫn không có context tường minh sẽ **ném ra ngoại lệ**, đồng thời chỉ rõ hai cách khắc phục. Nó không âm thầm bỏ qua không làm gì, vì với thao tác đăng xuất điều đó đồng nghĩa với việc một phiên vẫn còn mở trong khi người dùng tin rằng nó đã đóng.

## Các transport {#the-transports}

`Netron.tokenTransport` mặc định là `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` đọc từ        | `issue` ghi                          |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | header `Authorization`  | không ghi gì — body mang theo các token |
| `cookie`    | `true`        | header `Cookie`         | `Set-Cookie`, và loại bỏ khỏi body   |
| `composite` | `true` (khi có bất kỳ thành phần nào dùng cookie) | cookie hoặc bearer theo từng request | chọn **một** kênh cho mỗi request thông qua `isBrowserRequest(req)`: các request từ trình duyệt (có `Origin` hoặc `Sec-Fetch-Site`, hoặc `req === undefined`) chỉ nhận `Set-Cookie` với body đã bị loại bỏ token; các client không phải trình duyệt (CLI, mobile, server-to-server) chỉ nhận bearer trong body và không có cookie |

`usesCookies` không phải để trang trí: **hai middleware dựa vào nó để kích hoạt** — `createCsrfMiddleware` (kiểm tra CSRF double-submit) và `createOriginMiddleware` (kiểm tra danh sách origin cho phép). Cả hai đều bỏ qua khi giá trị này là false, dựa trên lập luận rằng một bearer client không tự động đính kèm gì cả nên không thể bị một trang độc hại lợi dụng thực hiện hành động. Do đó, một transport mang cookie mà không khai báo điều này sẽ vô tình tắt cả hai lớp bảo vệ một cách âm thầm.

`CompositeTokenTransport` dùng để phục vụ **trình duyệt qua cookie và các client không phải trình duyệt (CLI, mobile, service) qua bearer trên cùng một endpoint** — không dùng để chuyển đổi một trang trình duyệt đang dùng bearer (các request từ trình duyệt luôn đi theo nhánh cookie và bị loại bỏ token khỏi response body). Nó báo cáo `usesCookies: true` bất cứ khi nào có thành phần sử dụng cookie để các lớp bảo vệ CSRF và origin luôn duy trì hoạt động.

## CSRF gồm hai phần, và cả hai đều tùy chọn {#csrf-is-two-pieces-and-both-are-optional}

Bản thân chế độ cookie không tự động bật bảo vệ CSRF. Hai thành phần phải được cấu hình, và mỗi thành phần mặc định đều vắng mặt:

1. một trình quản lý `csrf` trên `CookieTokenTransport`, giúp `issue()` phát ra một CSRF cookie (có thể đọc được bởi JS ở client, khác với các auth cookie) trong mỗi lần đăng nhập và làm mới token, và xóa nó khi đăng xuất;
2. `createCsrfMiddleware(...)` được cài đặt trên máy chủ, thực thi kiểm tra double-submit đối với các RPC được bảo vệ.

| `csrf` của transport | middleware | kết quả |
| --- | --- | --- |
| đã thiết lập | đã cài đặt | được bảo vệ |
| đã thiết lập | vắng mặt | có CSRF cookie nhưng không ai kiểm tra |
| vắng mặt | đã cài đặt | **mọi request xác thực bằng cookie đều bị từ chối** — không có cookie nào được cấp phát để gửi lên, nên việc xác minh luôn thất bại |
| vắng mặt | vắng mặt | **không có bảo vệ CSRF**, và không có gì cảnh báo điều đó |

Hàng thứ ba thất bại rõ ràng và ngay lập tức, đây là trường hợp tốt. Hàng thứ tư mới là điều đáng lo ngại: một bản triển khai ở chế độ cookie không có cả hai thành phần vẫn hoạt động hoàn hảo cho đến khi ai đó trỏ một trang độc hại vào nó.

Các quyết định của chính middleware đều theo nguyên tắc fail-closed (đóng mặc định khi lỗi), với hai chi tiết cấu hình bạn bắt buộc phải đấu nối tường minh:

1. **Khớp `accessCookieName` ở môi trường production (cho cả CSRF và Origin middleware):**
   cả `createCsrfMiddleware` và `createOriginMiddleware` đều mặc định `accessCookieName` là `'omni_access'`, trong khi `createOmniCookieTransport()` và `createOmniCompositeCookieBearer()` thêm tiền tố thành `'__Host-omni_access'` trong chế độ production HTTPS chỉ dành cho host. Nếu `accessCookieName` không khớp với cookie mà transport của bạn thực sự thiết lập, cả hai middleware sẽ coi mọi request như không có cookie — **âm thầm bỏ qua cả hai bước thực thi CSRF và Origin**. Luôn destructure `{ transport, csrf, accessCookieName }` từ factory và truyền cùng một `accessCookieName` đó vào cả hai middleware:

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` nhận `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (mặc định `'omni_access'`), và
   `alwaysEnforce?: boolean`; nó sẽ từ chối (fail closed) khi thiếu `Origin` trên các request trình duyệt xác thực bằng cookie.
2. **Khai báo `exempt` tường minh:** `exempt` mặc định là `[]` (không có phương thức nào được miễn trừ theo mặc định). Hãy liệt kê tường minh các phương thức cấp phát cookie chưa xác thực (chẳng hạn như đăng nhập, làm mới token và đăng xuất) nếu chúng phải chấp nhận request trước khi một CSRF cookie tồn tại.

Với mặc định `alwaysEnforce: false`, một request bị thiếu đối tượng `Request` sẽ nhận về tập header rỗng (và do đó không có access cookie khớp), nên nó sẽ đi theo nhánh bỏ qua non-cookie cùng với các lời gọi bearer và ẩn danh; đặt `alwaysEnforce: true` để một `Request` bị thiếu bị từ chối với `FORBIDDEN` và ghi log `auth.csrf_violation` (kèm origin và không có byte token nào). Khi có access cookie (hoặc `alwaysEnforce: true`), việc xác minh thất bại sẽ ném ra `FORBIDDEN` và chỉ bỏ qua các bearer transport cũng như các phương thức được `exempt` tường minh.

## Giả định của mỗi chế độ đối với client {#what-each-mode-assumes-of-the-client}

Chế độ cookie đồng nghĩa với việc trình duyệt giữ các thông tin xác thực mà JavaScript không thể đọc — không có token trong `localStorage` để bị đánh cắp, và ứng dụng cũng không phải tự tay đính kèm token. Đổi lại, request cần có lớp bảo vệ CSRF, vì trình duyệt giờ đây tự động đính kèm thông tin xác thực.

Chế độ bearer là sự đánh đổi ngược lại: client chịu trách nhiệm lưu trữ và gửi header, và không cần kiểm tra CSRF vì không có gì được đính kèm tự động.
