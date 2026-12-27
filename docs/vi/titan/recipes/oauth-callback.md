---
sidebar_position: 8
id: "vi/titan/recipes/oauth-callback"
slug: "/vi/docs/titan/recipes/oauth-callback"
title: "Callback OAuth"
description: "Ranh giới trạng thái OAuth và phiên thuộc quyền quản lý của ứng dụng xung quanh các thành phần xác thực cơ bản của Titan."
locale: "vi"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# Callback OAuth {#oauth-callback}

Titan cung cấp các khối xây dựng gồm xác minh JWT, token tài nguyên có chữ ký, giới hạn tốc độ (rate limiting) và lưu trữ. Thư viện này không triển khai một OAuth client hoàn chỉnh hay một kho lưu trữ trạng thái OAuth dùng một lần. Trang này mô tả các ranh giới mà ứng dụng cần thiết lập xung quanh các thành phần cơ bản đó; chỉ import các module thôi sẽ không tạo nên một luồng đăng nhập hoạt động hoàn chỉnh hoặc an toàn trước tấn công phát lại (replay-safe).

## Cấu trúc luồng {#shape}

- Tạo state ngẫu nhiên và PKCE verifier; chỉ gửi challenge trong yêu cầu cấp phép (authorization request).
- Gắn kết state với trình duyệt/phiên khởi tạo và tiêu thụ nó một cách nguyên tử (atomic) kèm theo kiểm tra thời hạn.
- Đổi mã (code) tại nhà cung cấp đã cấu hình; xác thực identity token dựa trên khóa và các claim của nhà cung cấp đó.
- Tạo phiên cục bộ thông qua cơ chế quản lý phiên (session authority) và chính sách cookie đã chọn của ứng dụng.

`titan-cache` không có API so sánh-và-tiêu thụ nguyên tử (atomic compare-and-consume). Việc gọi riêng lẻ `get` và `delete` có thể xảy ra tranh chấp (race condition) và không gắn kết yêu cầu với một trình duyệt cụ thể. Một token tài nguyên có chữ ký chứa thời hạn hết hạn và ID duy nhất, nhưng không có sẵn kho lưu trữ theo dõi việc sử dụng một lần.

## Kiến trúc {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Thiết lập {#setup}

Cấu hình một bộ xác minh JWT tương ứng với thuật toán thực tế, JWKS URL, issuer và audience của nhà cung cấp. Khóa bí mật đối xứng cho phiên cục bộ không phải là khóa xác minh của nhà cung cấp bên ngoài. Không tái sử dụng cùng một cấu hình xác minh cho các issuer hoặc audience không liên quan.

Ứng dụng cũng tự cung cấp kho lưu trữ trạng thái có thẩm quyền (authoritative state store) hỗ trợ tiêu thụ nguyên tử, các route/cookie HTTP, cấu hình nhà cung cấp, bước đổi token và khởi tạo phiên cục bộ. Hãy lưu trữ bền vững trạng thái trong bộ nhớ dùng chung khi callback có thể đi tới một replica khác. Bộ nhớ đệm LRU có thể tự loại bỏ (evict) trạng thái và không đảm bảo tính nhất quán khi tiêu thụ xuyên suốt các replica.

Áp dụng giới hạn tốc độ (rate limit) cho các HTTP/RPC handler thực tế. Chỉ đăng ký `TitanRateLimitModule` thôi sẽ không bảo vệ được một endpoint chưa được gắn cơ chế kiểm soát.

## Triển khai {#implementation}

Việc tạo PKCE là mã nguồn phía ứng dụng sử dụng các hàm mật mã cơ bản của Node:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

Đoạn mã sau đây là một **contract thuộc quyền sở hữu của ứng dụng**, không phải phần được export từ Titan:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Hãy triển khai và kiểm thử thao tác nguyên tử đó trong cơ sở dữ liệu hoặc Redis script bạn đã chọn. Callback phải từ chối nếu kết quả bị thiếu trước khi thực hiện đổi token. Cả việc gọi `get` theo sau bởi `delete` lẫn `createSignedToken` đều không triển khai contract này.

Sau khi đổi token, hãy xác minh identity token của nhà cung cấp và các claim đặc thù của ứng dụng trước khi cấp phát phiên cục bộ. `JWTService.createSignedToken` ký một payload tài nguyên (`resourceId`, `resourcePath`, `operation`, tùy chọn `transform`); đây không phải là API cấp phát đăng nhập/phiên tổng quát. Nếu ứng dụng chọn dùng liên kết khởi tạo (bootstrap link), ứng dụng phải bổ sung việc lưu trữ và tiêu thụ nguyên tử quyền cấp dùng một lần (one-time grant) của liên kết đó. Chỉ đặt thời hạn ngắn thôi không ngăn chặn được việc tái sử dụng.

## Lưu ý kết nối liên module {#cross-module-wiring-notes}

| Thành phần | Ranh giới |
| --- | --- |
| State và PKCE | Ứng dụng tự tạo, gắn kết trình duyệt, dùng chung thời hạn và tiêu thụ nguyên tử |
| JWT của nhà cung cấp | `JWTService.verify` với khóa/issuer/audience riêng của nhà cung cấp; hành vi OAuth client đầy đủ vẫn nằm ở mã nguồn ứng dụng |
| Lưu trữ đệm state | Cache TTL và `get`/`delete` không đảm bảo tính chất dùng một lần |
| Token tài nguyên có chữ ký | Chỉ đảm bảo chữ ký và thời hạn, không dùng để tạo phiên hay chống phát lại (replay) |
| Giới hạn tốc độ | Áp dụng trực tiếp lên cả handler bắt đầu và handler callback |
| Phiên (Session) | Cơ chế thẩm quyền của ứng dụng xác thực danh tính và tạo/thu hồi phiên |
| Refresh token | Lưu giữ trong kho lưu trữ phía máy chủ được bảo vệ của ứng dụng |

## Danh sách kiểm tra cho môi trường production {#production-checklist}

- Kiểm thử các callback đồng thời: chỉ một yêu cầu được phép tiêu thụ cùng một state đã gắn kết với trình duyệt.
- Từ chối state đã hết hạn và các callback đến từ một trình duyệt/phiên khởi tạo khác.
- Xác minh identity token của nhà cung cấp đã chọn trước khi tạo phiên cục bộ.
- Giữ redirect URI và các endpoint của nhà cung cấp trong cấu hình đáng tin cậy của ứng dụng.
- Xác minh việc định tuyến callback và lưu trữ state qua các replica và các lần khởi động lại.
- Nếu sử dụng bootstrap grant, hãy kiểm thử cơ chế tiêu thụ nguyên tử và từ chối phát lại tách biệt với bước xác minh chữ ký.

## Xem thêm {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + URL có chữ ký
- [`titan-cache`](../modules/cache.mdx) — lưu trữ trạng thái
- [`titan-ratelimit`](../modules/ratelimit.mdx) — bảo vệ cả hai endpoint
- [Ngăn xếp dịch vụ API](./api-service.md) — những gì chạy sau khi người dùng được xác thực
