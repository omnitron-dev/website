---
sidebar_position: 0
id: "vi/auth/index"
slug: "/vi/docs/auth"
title: "Xác thực & Phân quyền"
description: "Tìm hiểu các API truy cập và token đã được triển khai, sau đó khám phá mô hình phân quyền ứng dụng được đề xuất."
locale: "vi"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# Xác thực & Phân quyền {#authentication-authorisation}

:::info{title="Trạng thái triển khai"}
[Chính sách truy cập dùng chung](./access-policy.md), các adapter JWT/phiên của Titan và các cổng phân quyền Netron đã được triển khai. Các trang được đánh dấu rõ ràng là Design RFC mô tả kiến trúc ứng dụng bổ sung. Daemon Omnitron hiện tại đi kèm tính năng cấp phát JWT, vòng đời phiên và các vai trò `admin`, `operator` và `viewer` (xem `OmnitronAuth` trong [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Các trang này mô tả thiết kế phân quyền ứng dụng rộng hơn. Xem [xác thực operator](../omnitron/auth-rbac.md) để biết các bước kiểm tra vai trò daemon đã triển khai.
:::

Bề mặt xác thực/phân quyền của Titan/Omnitron được chia thành bốn lớp. Mỗi
lớp có thể kết hợp độc lập với nhau; trang tiếp theo bạn nên đọc
tùy thuộc vào việc bạn đang muốn thực hiện.

| Nếu bạn muốn…                                                   | Bắt đầu tại đây                           |
|----------------------------------------------------------------|-------------------------------------------|
| Chia sẻ vai trò và quyền hạn giữa máy chủ và giao diện người dùng | [Chính sách truy cập dùng chung](./access-policy.md) |
| Xác minh JWT và phân giải người dùng                           | [Các primitive JWT của `@titan-auth`](../titan/modules/auth.mdx) (cùng `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` được kiểm soát bởi `service_role` + `sessions.resolve` — `./preset/service-token` cho các token S2S có phạm vi `ServiceTokenPolicy`, và `./owner-recovery` cho khôi phục bằng mã ngoại tuyến/passkey) |
| Kiểm soát quyền truy cập phương thức RPC theo vai trò / quyền hạn / chính sách | [Decorator `@Auth` & PolicyEngine](../titan/netron/authentication.md) |
| Cấu thành chuỗi quyền hạn (ngữ pháp, ký tự đại diện, phân cấp)  | [Quyền hạn](./permissions.md)             |
| Cấp quyền cho một người dùng cụ thể bên cạnh vai trò của họ     | [Ghi đè theo từng người dùng](./overrides.md) |
| Áp dụng các điều kiện dựa trên thuộc tính (khung giờ, MFA, IP) | [Điều kiện ABAC](./abac-conditions.md)    |
| Ánh xạ ngữ cảnh xác thực lên chính sách `@kysera/rls`          | [Cầu nối RLS](./rls-bridge.md)            |
| Ghi lại mọi quyết định phân quyền để kiểm toán                  | [Nhật ký kiểm toán](./audit-trail.md)     |
| Đưa token đến client — cookie hoặc bearer, và CSRF             | [Cấp phát token & phương thức truyền tải](./token-issuance.md) |
| Hiểu cách bốn lớp kết hợp với nhau                             | [Mô hình tư duy](./mental-model.md)       |
| Di chuyển từ `@RequireRole(...)` sang chuỗi quyền hạn          | [Di chuyển: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Thứ tự đọc dành cho người tích hợp lần đầu {#reading-order-for-first-time-integrators}

1. **[Mô hình tư duy](./mental-model.md)** — một trang, một sơ đồ,
   cách kết hợp vai trò / quyền hạn / điều kiện / RLS.
2. **[Quyền hạn](./permissions.md)** — ngữ pháp, ký tự đại diện,
   cấp quyền theo tiền tố phân cấp. Đọc một lần, tra cứu mãi mãi.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — thiết lập
   trình xác minh JWT và decorator `@Auth`.
4. **[Điều kiện ABAC](./abac-conditions.md)** khi bạn cần
   các cổng kiểm soát vượt ngoài vai trò/quyền hạn (thời gian trong ngày,
   nâng bậc MFA, IP yêu cầu, feature flag).
5. **[Cầu nối RLS](./rls-bridge.md)** khi các cổng kiểm soát của bạn
   cũng cần áp dụng ở lớp cơ sở dữ liệu.
6. **[Nhật ký kiểm toán](./audit-trail.md)** khi bạn cần chứng minh
   lại sau sự việc rằng một quyết định đã được đưa ra đúng như vậy.

Mọi trang đều liên kết ngược lại các ví dụ có thể chạy được trong
[`recipes/api-service`](../titan/recipes/api-service.md) và
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
