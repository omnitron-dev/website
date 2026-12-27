---
sidebar_position: 8
id: "vi/auth/token-issuance"
slug: "/vi/docs/auth/token-issuance"
title: "Cấp phát token & các cơ chế truyền tải"
description: "Lựa chọn cách thức token đã ký đến được Netron client và cách máy chủ xác minh token đó ở các request tiếp theo."
locale: "vi"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Cấp phát token & các cơ chế truyền tải {#token-issuance-transports}

Việc token đi đâu sau khi đăng nhập thành công là quyết định của tầng **truyền tải (transport)**, không phải của tầng service. Cùng một handler `signin` đều hoạt động dù token được truyền trong response body để client tự lưu trữ, hay trong các cookie `HttpOnly` mà client không bao giờ nhìn thấy.

Mã nguồn service chỉ định *cần cấp phát gì*; `ITokenTransport` được cấu hình sẽ quyết định *cách* token đến được với client.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## Cấp phát {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Hãy trả về các token trong body như đã viết ở trên, ngay cả ở chế độ cookie. **Chế độ cookie sẽ loại bỏ chúng khỏi body trước khi tuần tự hóa (serialisation)**; chế độ bearer giữ nguyên body không thay đổi. Mục đích là chỉ cần viết handler một lần cho cả hai chế độ — một handler bỏ qua chúng sẽ không thể chuyển sang dùng bearer, và một handler bỏ qua `issueTokens` sẽ không thể chuyển sang dùng cookie.

`issueTokens` có tính lũy đẳng (idempotent): lời gọi cuối cùng trong một request sẽ là kết quả cuối cùng được áp dụng.

## Xóa token {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Chế độ cookie phát ra `Max-Age=0` cho mọi cookie đã đăng ký. Chế độ bearer không thực hiện thao tác nào (no-op) — client tự xóa bộ nhớ lưu trữ của mình.

## Đọc lại cookie {#reading-a-cookie-back}

`readRequestCookie(name)` đọc từ **header `Cookie` của request hiện tại** và trả về `null` khi không có header đó hoặc không có cookie đó. Đây là cách duy nhất được hỗ trợ để mã nguồn service nhìn thấy một giá trị mà client không hề đưa vào body:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Thứ tự dự phòng (fallback) đó là có chủ đích. Giá trị được truyền tường minh trong body sẽ được ưu tiên để cùng một handler có thể phục vụ bearer client; còn cookie sẽ đáp ứng cho cookie-mode client có body không mang theo gì.

## Cách tìm context {#how-the-context-is-found}

Cả hai hàm trợ giúp đều sử dụng `AsyncLocalStorage` để truy cập metadata của request hiện tại, nhờ vậy một phương thức `@Public` **không** cần phải nhận tham số context của framework. HTTP transport sẽ mở phạm vi (frame) đó bao quanh mỗi lần gọi handler.

Bên ngoài phạm vi như vậy — ví dụ một unit test gọi trực tiếp hàm trợ giúp, hoặc middleware đang giữ context riêng của nó — hãy truyền context một cách tường minh:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Việc gọi một trong hai hàm mà không có phạm vi ngầm định lẫn context tường minh sẽ **ném lỗi (throw)**, đồng thời chỉ rõ hai cách khắc phục. Nó không âm thầm bỏ qua không làm gì cả, bởi với thao tác đăng xuất (sign-out), điều đó sẽ để lại một phiên đăng nhập mà người dùng cứ tưởng đã được đóng.

## Các cơ chế truyền tải (transports) {#the-transports}

`Netron.tokenTransport` mặc định là `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` đọc           | `issue` ghi                            |
| ----------- | ------------- | ----------------------- | -------------------------------------- |
| `bearer`    | `false`       | header `Authorization`  | không ghi gì — body mang các token     |
| `cookie`    | `true`        | header `Cookie`         | `Set-Cookie`, và loại bỏ khỏi body     |
| `composite` | nếu một trong hai có | cả hai, theo thứ tự | ủy quyền lại (delegates)               |

`usesCookies` không phải để trang trí: **hai middleware dựa vào nó để quyết định** — bước kiểm tra CSRF double-submit và bước kiểm tra origin. Cả hai đều bỏ qua khi giá trị này là false, dựa trên cơ sở rằng một bearer client không tự động đính kèm gì cả và do đó không thể bị một trang độc hại lợi dụng để thực hiện hành động. Vì vậy, một transport có mang theo cookie nhưng không khai báo thuộc tính này sẽ âm thầm vô hiệu hóa cả hai cơ chế bảo vệ.

`composite` tồn tại để phục vụ quá trình chuyển đổi (migration): chấp nhận cả hai cơ chế trong khi các client chuyển dịch, sau đó loại bỏ một cái. Nó báo `usesCookies` là true nếu bất kỳ thành phần nào là true, nhờ vậy kiểm tra CSRF vẫn được bật trong suốt giai đoạn chuyển đổi thay vì chỉ cho một nửa cần đến nó.

## CSRF gồm hai phần, và cả hai đều tùy chọn {#csrf-is-two-pieces-and-both-are-optional}

Chế độ cookie không tự động bật cơ chế bảo vệ CSRF. Có hai thành phần cần được cấu hình, và mặc định cả hai đều không được thiết lập:

1. một trình quản lý `csrf` trên `CookieTokenTransport`, giúp `issue()` phát ra một CSRF cookie (JavaScript phía client có thể đọc được, khác với các auth cookie) ở mỗi lần đăng nhập và làm mới token (refresh), và xóa nó khi đăng xuất;
2. `createCsrfMiddleware(...)` được cài đặt trên máy chủ, thực thi kiểm tra double-submit trên các RPC được bảo vệ.

| `csrf` của transport | middleware | kết quả |
| --- | --- | --- |
| đã thiết lập | đã cài đặt | được bảo vệ |
| đã thiết lập | không có | có một CSRF cookie nhưng không ai kiểm tra |
| không có | đã cài đặt | **mọi request xác thực bằng cookie đều bị từ chối** — không có cookie nào được cấp để gửi lên, nên việc xác minh luôn thất bại |
| không có | không có | **không có bảo vệ CSRF**, và cũng không có cảnh báo nào |

Hàng thứ ba báo lỗi rõ ràng và ngay lập tức, đó là trường hợp tốt. Hàng thứ tư là trường hợp cần lưu ý: một bản triển khai ở chế độ cookie không có cả hai thành phần vẫn hoạt động hoàn hảo cho đến khi có ai đó trỏ một trang độc hại vào nó.

Các quyết định của chính middleware đều theo nguyên tắc đóng khi gặp sự cố (fail-closed). Một request bị thiếu đối tượng `Request` sẽ nhận được một tập header rỗng thay vì được cho qua; nếu xác minh thất bại, middleware sẽ ném lỗi `FORBIDDEN` và ghi log `auth.csrf_violation` kèm theo origin nhưng không ghi bất kỳ byte token nào. Nó chỉ bỏ qua ở những nơi không thể áp dụng CSRF: các bearer transport, danh sách miễn trừ (đăng nhập, làm mới token, đăng xuất — những lời gọi chưa có cookie), và các request gửi đến mà hoàn toàn không có access cookie, vốn là request dạng bearer hoặc ẩn danh (anonymous).

## Giả định của mỗi chế độ đối với client {#what-each-mode-assumes-of-the-client}

Chế độ cookie có nghĩa là trình duyệt nắm giữ thông tin xác thực mà JavaScript không thể đọc — không có token trong `localStorage` để bị đánh cắp, và ứng dụng cũng không phải đính kèm token thủ công. Đổi lại, request cần được bảo vệ CSRF, vì lúc này trình duyệt tự động đính kèm thông tin xác thực.

Chế độ bearer là sự đánh đổi ngược lại: client chịu trách nhiệm lưu trữ và gửi header, và không cần kiểm tra CSRF vì không có gì được đính kèm tự động.
