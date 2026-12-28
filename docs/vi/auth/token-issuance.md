---
sidebar_position: 8
id: "vi/auth/token-issuance"
slug: "/vi/docs/auth/token-issuance"
title: "Cấp phát token & các phương thức truyền tải"
description: "Chọn cách token đã ký đi đến client Netron và cách server xác minh token đó trong các request tiếp theo."
locale: "vi"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Cấp phát token & các phương thức truyền tải {#token-issuance-transports}

Token đi đâu sau khi đăng nhập thành công là một quyết định ở tầng **transport** (truyền tải), không phải ở tầng service. Cùng một handler `signin` vẫn hoạt động dù token được gửi qua response body để client tự lưu trữ, hay qua `HttpOnly` cookie mà client không bao giờ nhìn thấy.

Code ở tầng service chỉ quyết định *cấp phát gì*; còn `ITokenTransport` được cấu hình sẽ quyết định *cách thức* token đến được client.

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

Đối với các cấu hình ứng dụng sử dụng `@omnitron-dev/titan-auth`, package này cũng export `createOmniCookieTransport` và `createOmniCompositeCookieBearer` (sẽ fail fast nếu cấu hình `secure: false` trong môi trường production và tự động áp dụng tiền tố `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — ở chế độ production HTTPS chỉ dành cho host). Hãy dùng `issueCookie` và `clearCookie` cho các cookie phụ không chứa token, và dùng `readRequestOrigin` để kiểm tra origin của request đến ngay bên trong handler.

## Cấp phát token {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Hãy trả về các token trong body như đoạn code trên, ngay cả khi đang ở chế độ cookie. **Chế độ cookie sẽ loại bỏ chúng khỏi body trước khi tuần tự hóa (serialisation)**; còn chế độ bearer giữ nguyên body. Mục tiêu chính là viết handler một lần cho cả hai chế độ — một handler bỏ qua việc trả token trong body sẽ không thể chuyển sang bearer, và một handler bỏ qua `issueTokens` sẽ không thể chuyển sang cookie.

`issueTokens` có tính lũy đẳng (idempotent): lời gọi cuối cùng trong một request sẽ có hiệu lực.

## Thu hồi và xóa token {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Chế độ cookie sẽ phát ra `Max-Age=0` cho mọi cookie đã đăng ký. Chế độ bearer không thực hiện thao tác nào (no-op) — client tự xóa bộ nhớ lưu trữ của mình.

## Đọc lại cookie {#reading-a-cookie-back}

`readRequestCookie(name)` đọc từ **`Cookie` header của request hiện tại** và trả về `null` khi không có header đó hoặc không có cookie tương ứng. Đây là cách duy nhất được hỗ trợ để code tầng service đọc được giá trị mà client không đặt vào body:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Thứ tự fallback đó là có chủ đích. Giá trị tường minh trong body được ưu tiên trước để cùng một handler có thể phục vụ bearer client; còn cookie sẽ đáp ứng cho client chạy ở chế độ cookie vốn không mang dữ liệu gì trong body.

## Cách tìm context {#how-the-context-is-found}

Cả hai hàm helper đều sử dụng `AsyncLocalStorage` để truy cập metadata của request hiện tại, nên một phương thức `@Public` **không** bắt buộc phải nhận tham số context của framework. HTTP transport sẽ mở phạm vi (frame) đó bao quanh mọi lần gọi handler.

Khi ở ngoài phạm vi như vậy — ví dụ trong một unit test gọi trực tiếp hàm helper, hoặc trong middleware đang tự giữ context riêng — hãy truyền context một cách tường minh:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Nếu gọi một trong hai hàm mà không có frame hiện hành lẫn context tường minh, hệ thống sẽ **ném ra lỗi (throw)** và nêu rõ hai cách khắc phục trên. Nó sẽ không âm thầm bỏ qua, vì đối với thao tác đăng xuất (sign-out), việc bỏ qua âm thầm sẽ khiến phiên làm việc vẫn còn mở trong khi người dùng tin rằng nó đã đóng.

## Các phương thức truyền tải {#the-transports}

`Netron.tokenTransport` mặc định là `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` đọc từ        | `issue` ghi ra                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | `Authorization` header  | không ghi gì — body mang các token |
| `cookie`    | `true`        | `Cookie` header         | `Set-Cookie`, và loại bỏ khỏi body |
| `composite` | `true` (khi bất kỳ thành phần nào dùng cookie) | cookie hoặc bearer tùy theo từng request | chọn **một** kênh cho mỗi request thông qua `isBrowserRequest(req)`: các request từ trình duyệt (có mặt `Origin` hoặc `Sec-Fetch-Site`, hoặc `req === undefined`) chỉ nhận cookie `Set-Cookie` và bị loại bỏ token khỏi body; các client không phải trình duyệt (CLI, mobile, server-to-server) chỉ nhận bearer trong body và không có cookie |

`usesCookies` không phải để trang trí: **hai middleware dựa vào cờ này để quyết định kích hoạt** — `createCsrfMiddleware` (kiểm tra CSRF double-submit) và `createOriginMiddleware` (kiểm tra danh sách origin cho phép). Cả hai đều bỏ qua khi cờ này là false, dựa trên lập luận rằng một bearer client không tự động đính kèm gì vào request nên không thể bị một trang độc hại lợi dụng để thực hiện hành động. Do đó, một transport có mang cookie nhưng không khai báo cờ này sẽ âm thầm tắt cả hai lớp bảo vệ.

`CompositeTokenTransport` dùng để phục vụ **trình duyệt qua cookie và các client không phải trình duyệt (CLI, mobile, services) qua bearer trên cùng một endpoint** — không dùng để chuyển đổi (migrate) một trang trình duyệt đang dùng bearer (các request từ trình duyệt luôn đi theo nhánh cookie và bị loại bỏ token khỏi response body). Nó báo cáo `usesCookies: true` bất cứ khi nào có thành phần sử dụng cookie để các lớp bảo vệ CSRF và origin luôn được duy trì ở trạng thái bật.

## CSRF gồm hai phần và cả hai đều là tùy chọn {#csrf-is-two-pieces-and-both-are-optional}

Bản thân chế độ cookie không tự động bật tính năng bảo vệ CSRF. Có hai thành phần cần được cấu hình, và mặc định cả hai đều không có:

1. một trình quản lý `csrf` trên `CookieTokenTransport`, giúp `issue()` phát ra một CSRF cookie (có thể đọc được bởi JS ở phía client, khác với các auth cookie) trong mỗi lần đăng nhập và làm mới token (refresh), và xóa nó khi đăng xuất;
2. `createCsrfMiddleware(...)` được cài đặt trên server, nhằm thực thi cơ chế kiểm tra double-submit trên các RPC được bảo vệ.

| `csrf` của transport | middleware | kết quả |
| --- | --- | --- |
| đã thiết lập | đã cài đặt | được bảo vệ |
| đã thiết lập | không có | có CSRF cookie nhưng không ai kiểm tra |
| không có | đã cài đặt | **mọi request xác thực bằng cookie đều bị từ chối** — không có cookie nào được cấp để gửi lên, nên quá trình xác minh luôn thất bại |
| không có | không có | **không có bảo vệ CSRF**, và cũng không có cảnh báo nào |

Trường hợp ở hàng thứ ba thất bại rõ ràng và ngay lập tức, đây là tình huống tốt. Trường hợp ở hàng thứ tư mới đáng lưu tâm: một hệ thống triển khai ở chế độ cookie thiếu cả hai thành phần vẫn hoạt động hoàn hảo cho đến khi có ai đó trỏ một trang độc hại vào nó.

Bản thân các quyết định của middleware hoạt động theo nguyên tắc đóng an toàn (fail-closed), với hai chi tiết cấu hình bạn bắt buộc phải đấu nối tường minh:

1. **Khớp `accessCookieName` trong môi trường production:** `createCsrfMiddleware` mặc định đặt `accessCookieName` là `'omni_access'`, trong khi `createOmniCookieTransport()` lại thêm tiền tố thành `'__Host-omni_access'` trong chế độ production HTTPS chỉ dành cho host. Nếu `accessCookieName` không khớp với cookie mà transport thực sự thiết lập, `hasAccessCookie` sẽ cho kết quả `false` và middleware sẽ coi mọi request là không có cookie — **âm thầm bỏ qua kiểm tra CSRF trên mọi request**. Luôn truyền chính xác tên access cookie của transport vào `createCsrfMiddleware({ accessCookieName, ... })`.
2. **Khai báo `exempt` một cách tường minh:** `exempt` mặc định là `[]` (không có phương thức nào được miễn trừ theo mặc định). Hãy liệt kê tường minh các phương thức cấp cookie chưa xác thực (như đăng nhập, làm mới token và đăng xuất) nếu chúng phải chấp nhận request trước khi CSRF cookie tồn tại.

Một request bị thiếu đối tượng `Request` sẽ nhận về một tập header rỗng thay vì được bỏ qua (bypass); khi xác minh thất bại, hệ thống sẽ ném lỗi `FORBIDDEN` và ghi log `auth.csrf_violation` kèm theo origin mà không ghi bất kỳ byte token nào. Middleware chỉ bỏ qua đối với các bearer transport, các phương thức nằm trong danh sách `exempt` tường minh, và các request gửi đến không có access cookie khớp (client dùng bearer hoặc người gọi ẩn danh).

## Giả định của từng chế độ đối với client {#what-each-mode-assumes-of-the-client}

Chế độ cookie đồng nghĩa với việc trình duyệt giữ thông tin xác thực mà JavaScript không thể đọc được — không có token trong `localStorage` để bị đánh cắp, và ứng dụng cũng không cần tự tay đính kèm token. Đổi lại, request cần có cơ chế bảo vệ CSRF, vì lúc này trình duyệt tự động đính kèm thông tin xác thực.

Chế độ bearer là sự đánh đổi ngược lại: client chịu trách nhiệm tự lưu trữ và tự gửi header, và không cần kiểm tra CSRF vì không có gì được tự động đính kèm.
