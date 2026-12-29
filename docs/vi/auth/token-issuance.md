---
sidebar_position: 8
id: "vi/auth/token-issuance"
slug: "/vi/docs/auth/token-issuance"
title: "Phát hành token & cơ chế truyền tải"
description: "Chọn cách một token đã ký đi đến Netron client và cách máy chủ xác minh token đó ở các yêu cầu tiếp theo."
locale: "vi"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Phát hành token & cơ chế truyền tải {#token-issuance-transports}

Nơi lưu trữ và truyền đi của các token sau khi đăng nhập thành công là quyết định ở tầng **truyền tải** (transport), không phải ở tầng dịch vụ (service). Cùng một trình xử lý `signin` vẫn hoạt động dù token được gửi trong phần thân phản hồi (response body) để client tự lưu trữ, hay nằm trong cookie `HttpOnly` mà client không bao giờ nhìn thấy.

Mã dịch vụ chỉ định *cái gì* cần phát hành; `ITokenTransport` được cấu hình sẽ quyết định *cách thức* nó đến tay client.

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

Đối với các ứng dụng sử dụng `@omnitron-dev/titan-auth`, gói này cũng export `createOmniCookieTransport` và `createOmniCompositeCookieBearer`, mỗi hàm trả về `{ transport, csrf, accessCookieName }` (báo lỗi ngay từ đầu nếu `secure: false` được cấu hình trong môi trường production và tự động thêm tiền tố `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — ở chế độ production HTTPS chỉ dành cho host gốc). Sử dụng `issueCookie` và `clearCookie` cho các cookie phụ trợ không chứa token, và dùng `readRequestOrigin` để kiểm tra origin của yêu cầu đến bên trong các trình xử lý.

## Phát hành {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Hãy trả về các token trong phần thân phản hồi như cách viết ở trên, ngay cả ở chế độ cookie. **Chế độ cookie sẽ loại bỏ chúng khỏi phần thân trước khi tuần tự hóa (serialisation)**; chế độ bearer giữ nguyên phần thân. Viết trình xử lý một lần duy nhất cho cả hai chế độ là mục tiêu cốt lõi — một trình xử lý bỏ qua chúng trong phần thân sẽ không thể chuyển sang bearer, còn trình xử lý bỏ qua `issueTokens` sẽ không thể chuyển sang cookie.

`issueTokens` có tính bất biến khi lặp lại (idempotent): lần gọi cuối cùng trong một yêu cầu sẽ có hiệu lực.

## Xóa token {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Chế độ cookie phát hành `Max-Age=0` cho mọi cookie đã đăng ký. Chế độ bearer không thực hiện thao tác gì (no-op) — client tự xóa bộ nhớ lưu trữ của mình.

## Đọc lại cookie {#reading-a-cookie-back}

`readRequestCookie(name)` đọc từ **header `Cookie` của yêu cầu hiện tại** và trả về `null` khi header đó hoặc cookie tương ứng không tồn tại. Đây là cách duy nhất được hỗ trợ để mã dịch vụ đọc được giá trị mà client không hề đưa vào phần thân yêu cầu:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Thứ tự dự phòng này là có chủ đích. Giá trị tường minh trong phần thân được ưu tiên để cùng một trình xử lý có thể phục vụ bearer client; cookie sẽ đáp ứng cho client ở chế độ cookie vốn không mang theo gì trong phần thân.

## Cách xác định ngữ cảnh {#how-the-context-is-found}

Cả hai hàm trợ giúp đều sử dụng `AsyncLocalStorage` để truy cập siêu dữ liệu của yêu cầu hiện tại, nhờ đó phương thức `@Public` **không** cần phải nhận tham số ngữ cảnh của framework. Tầng truyền tải HTTP sẽ mở khung ngữ cảnh đó bao quanh mỗi lần gọi trình xử lý.

Bên ngoài khung ngữ cảnh như vậy — chẳng hạn trong unit test gọi trực tiếp hàm trợ giúp, hoặc middleware tự nắm giữ ngữ cảnh riêng — hãy truyền ngữ cảnh một cách tường minh:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Việc gọi một trong hai hàm khi không có khung ngữ cảnh ngầm định lẫn ngữ cảnh truyền vào tường minh sẽ **ném ra ngoại lệ**, đồng thời nêu rõ hai cách khắc phục. Hệ thống không im lặng bỏ qua, bởi với thao tác đăng xuất, điều đó sẽ khiến phiên làm việc vẫn còn hiệu lực dù người dùng tin rằng đã đóng.

## Các cơ chế truyền tải {#the-transports}

`Netron.tokenTransport` mặc định là `BearerTokenTransport`.

| Cơ chế truyền tải | `usesCookies` | `extract` đọc từ | `issue` ghi vào |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | header `Authorization`  | không ghi gì — phần thân mang các token |
| `cookie`    | `true`        | header `Cookie`         | `Set-Cookie`, và loại bỏ khỏi phần thân |
| `composite` | `true` (khi bất kỳ thành phần nào dùng cookie) | cookie hoặc bearer theo từng yêu cầu | chọn **một** kênh cho mỗi yêu cầu qua `isBrowserRequest(req)`: yêu cầu từ trình duyệt (có `Origin` hoặc `Sec-Fetch-Site`, hoặc `req === undefined`) chỉ nhận cookie `Set-Cookie` với phần thân đã bị loại bỏ token; client không phải trình duyệt (CLI, di động, server-to-server) chỉ nhận bearer trong phần thân và không có cookie |

`usesCookies` không phải là thuộc tính trang trí: **hai middleware dựa vào nó để quyết định thực thi** — `createCsrfMiddleware` (kiểm tra CSRF double-submit) và `createOriginMiddleware` (kiểm tra danh sách origin được phép). Cả hai đều bỏ qua kiểm tra khi giá trị này là false, dựa trên lập luận rằng bearer client không tự động đính kèm thông tin xác thực nào nên không thể bị một trang web độc hại lợi dụng để gửi yêu cầu. Do đó, một cơ chế truyền tải mang cookie mà không khai báo thuộc tính này sẽ âm thầm vô hiệu hóa cả hai lớp bảo vệ.

`CompositeTokenTransport` dùng để phục vụ **trình duyệt qua cookie và các client không phải trình duyệt (CLI, di động, dịch vụ) qua bearer trên cùng một endpoint** — không dùng để di chuyển một trang web trình duyệt hiện có đang dùng bearer (yêu cầu từ trình duyệt luôn đi theo nhánh cookie và token bị loại bỏ khỏi phần thân phản hồi). Nó báo cáo `usesCookies: true` bất cứ khi nào có thành phần sử dụng cookie để các lớp bảo vệ CSRF và origin luôn được kích hoạt.

## CSRF gồm hai phần và cả hai đều tùy chọn {#csrf-is-two-pieces-and-both-are-optional}

Bản thân chế độ cookie không tự động bật tính năng bảo vệ CSRF. Cần phải cấu hình hai thành phần, và mặc định cả hai đều không được thiết lập:

1. một trình quản lý `csrf` trên `CookieTokenTransport`, giúp `issue()` phát hành một CSRF cookie (JS phía client có thể đọc được, khác với các auth cookie) ở mỗi lần đăng nhập và làm mới token, đồng thời xóa nó khi đăng xuất;
2. `createCsrfMiddleware(...)` được cài đặt trên máy chủ, thực thi cơ chế kiểm tra double-submit trên các RPC được bảo vệ.

| `csrf` của transport | middleware | kết quả |
| --- | --- | --- |
| đã thiết lập | đã cài đặt | được bảo vệ |
| đã thiết lập | không có | có CSRF cookie nhưng không ai kiểm tra |
| không có | đã cài đặt | **mọi yêu cầu xác thực bằng cookie đều bị từ chối** — không có cookie nào được phát hành để gửi kèm, nên bước xác minh luôn thất bại |
| không có | không có | **không có bảo vệ CSRF**, và không có cảnh báo nào cho biết điều đó |

Hàng thứ ba báo lỗi rõ ràng và ngay lập tức, đây là trường hợp an toàn. Hàng thứ tư là trường hợp cần cảnh giác: một bản triển khai dùng chế độ cookie mà thiếu cả hai thành phần vẫn hoạt động bình thường cho đến khi ai đó trỏ một trang web độc hại vào hệ thống.

Các quyết định của bản thân middleware tuân theo nguyên tắc chặn mặc định (fail-closed), với hai chi tiết cấu hình bạn phải kết nối tường minh:

1. **Khớp `accessCookieName` trong môi trường production (cho cả middleware CSRF và Origin):**
   cả `createCsrfMiddleware` và `createOriginMiddleware` đều mặc định `accessCookieName` là `'omni_access'`, trong khi `createOmniCookieTransport()` và `createOmniCompositeCookieBearer()` thêm tiền tố thành `'__Host-omni_access'` ở chế độ production HTTPS chỉ dành cho host gốc. Nếu `accessCookieName` không khớp với cookie mà cơ chế truyền tải thực tế thiết lập, cả hai middleware sẽ coi mọi yêu cầu là không có cookie — **âm thầm bỏ qua cả cơ chế thực thi CSRF lẫn Origin**. Hãy luôn destructure `{ transport, csrf, accessCookieName }` từ hàm factory và truyền cùng giá trị `accessCookieName` đó vào cả hai middleware:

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

   `createOriginMiddleware` nhận vào `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (mặc định `'omni_access'`), và
   `alwaysEnforce?: boolean`; middleware này sẽ chặn mặc định (fail-closed) khi thiếu header `Origin` trên các yêu cầu từ trình duyệt được xác thực bằng cookie.
2. **Khai báo `exempt` một cách tường minh:** `exempt` mặc định là `[]` (mặc định không có phương thức nào được miễn trừ). Hãy liệt kê rõ ràng các phương thức phát hành cookie chưa xác thực (chẳng hạn đăng nhập, làm mới token và đăng xuất) nếu chúng cần chấp nhận yêu cầu trước khi CSRF cookie tồn tại.

Một yêu cầu bị thiếu đối tượng `Request` sẽ nhận tập header rỗng thay vì được bỏ qua kiểm tra; khi xác minh thất bại, hệ thống ném lỗi `FORBIDDEN` và ghi log `auth.csrf_violation` kèm theo origin nhưng không ghi bất kỳ byte nào của token. Cơ chế kiểm tra chỉ bỏ qua đối với cơ chế truyền tải bearer, các phương thức được khai báo tường minh trong `exempt`, và các yêu cầu đến không mang access cookie khớp (các client dùng bearer hoặc ẩn danh).

## Giả định của từng chế độ đối với client {#what-each-mode-assumes-of-the-client}

Chế độ cookie nghĩa là trình duyệt nắm giữ thông tin xác thực mà JavaScript không thể đọc được — không có token trong `localStorage` để bị đánh cắp, và ứng dụng cũng không cần tự đính kèm token thủ công. Đổi lại, yêu cầu cần được bảo vệ chống CSRF vì lúc này trình duyệt tự động đính kèm thông tin xác thực.

Chế độ bearer là sự đánh đổi ngược lại: client chịu trách nhiệm lưu trữ và gửi header, đồng thời không cần kiểm tra CSRF vì không có gì được tự động đính kèm.
