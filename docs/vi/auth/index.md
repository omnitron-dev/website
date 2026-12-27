---
sidebar_position: 0
id: "vi/auth/index"
slug: "/vi/docs/auth"
title: "Xác thực & Phân quyền"
description: "Tìm các API truy cập và token đã được triển khai, sau đó khám phá mô hình phân quyền ứng dụng được đề xuất."
locale: "vi"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# Xác thực & Phân quyền {#authentication-authorisation}

:::info{title="Trạng thái triển khai"}
[Chính sách truy cập dùng chung](./access-policy.md), các adapter JWT/session của Titan và các cổng phân quyền của Netron đã được triển khai. Những trang được đánh dấu rõ ràng là Design RFC mô tả kiến trúc ứng dụng bổ sung. Daemon Omnitron hiện tại tích hợp sẵn việc cấp phát JWT, vòng đời phiên (session lifecycle) và các vai trò `admin`, `operator`, `viewer` (xem `OmnitronAuth` trong [tài liệu tham chiếu dịch vụ](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Các trang này mô tả thiết kế phân quyền ứng dụng ở phạm vi rộng hơn. Xem [xác thực operator](../omnitron/auth-rbac.md) để biết các bước kiểm tra vai trò daemon đã triển khai.
:::

Bề mặt xác thực và phân quyền của Titan/Omnitron được chia thành bốn lớp. Mỗi lớp có thể kết hợp độc lập; bạn nên chọn trang đọc tiếp theo dựa trên tác vụ mình đang muốn thực hiện.

| Nếu bạn muốn…                                                  | Bắt đầu tại đây                           |
|----------------------------------------------------------------|-------------------------------------------|
| Chia sẻ vai trò và quyền giữa server và UI                     | [Chính sách truy cập dùng chung](./access-policy.md) |
| Xác minh JWT và phân giải người dùng                           | [Các primitive JWT của `@titan-auth`](../titan/modules/auth.mdx) |
| Bảo vệ phương thức RPC dựa trên vai trò / quyền / chính sách   | [Decorator `@Auth` & PolicyEngine](../titan/netron/authentication.md) |
| Kết hợp chuỗi quyền (ngữ pháp, wildcard, phân cấp)             | [Quyền hạn](./permissions.md)             |
| Cấp quyền cho một người dùng cụ thể bên cạnh vai trò của họ    | [Ghi đè theo từng người dùng](./overrides.md) |
| Áp dụng điều kiện dựa trên thuộc tính (khung thời gian, MFA, IP) | [Điều kiện ABAC](./abac-conditions.md)  |
| Ánh xạ ngữ cảnh xác thực lên chính sách `@kysera/rls`          | [Cầu nối RLS](./rls-bridge.md)            |
| Ghi lại mọi quyết định phân quyền để kiểm toán                 | [Nhật ký kiểm toán](./audit-trail.md)     |
| Gửi token đến client — cookie hoặc bearer, và CSRF             | [Cấp phát token & truyền tải](./token-issuance.md) |
| Hiểu cách bốn lớp kết hợp với nhau                             | [Mô hình tư duy](./mental-model.md)       |
| Di chuyển từ `@RequireRole(...)` sang chuỗi quyền              | [Di chuyển: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Thứ tự đọc cho người mới tích hợp {#reading-order-for-first-time-integrators}

1. **[Mô hình tư duy](./mental-model.md)** — một trang, một sơ đồ về cách
   vai trò / quyền / điều kiện / RLS kết hợp với nhau.
2. **[Quyền hạn](./permissions.md)** — ngữ pháp, wildcard, cấp quyền theo
   tiền tố phân cấp. Đọc một lần, tra cứu mãi mãi.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — thiết lập bộ xác minh
   JWT và decorator `@Auth`.
4. **[Điều kiện ABAC](./abac-conditions.md)** khi bạn cần các cổng kiểm soát
   vượt ra ngoài vai trò/quyền (thời điểm trong ngày, xác thực MFA nâng cao,
   IP của request, feature flag).
5. **[Cầu nối RLS](./rls-bridge.md)** khi các cổng kiểm soát của bạn cũng cần
   áp dụng ở lớp cơ sở dữ liệu.
6. **[Nhật ký kiểm toán](./audit-trail.md)** khi bạn cần chứng minh, sau khi
   sự việc đã xảy ra, lý do một quyết định được đưa ra như vậy.

Mỗi trang đều liên kết ngược về các ví dụ có thể chạy được trong
[`recipes/api-service`](../titan/recipes/api-service.md) và
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
