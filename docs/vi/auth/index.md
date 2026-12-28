---
sidebar_position: 0
id: "vi/auth/index"
slug: "/vi/docs/auth"
title: "Xác thực & Phân quyền"
description: "Tìm các API truy cập và token đã được triển khai, sau đó khám phá mô hình phân quyền ứng dụng được đề xuất."
locale: "vi"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# Xác thực & Phân quyền {#authentication-authorisation}

:::info{title="Trạng thái triển khai"}
[Chính sách truy cập dùng chung](./access-policy.md), các adapter JWT/phiên của Titan và các cổng phân quyền của Netron đã được triển khai. Các trang được đánh dấu rõ là Design RFC mô tả kiến trúc ứng dụng bổ sung. Daemon Omnitron hiện tại đi kèm với việc cấp phát JWT, vòng đời phiên và các vai trò `admin`, `operator` và `viewer` (xem `OmnitronAuth` trong [tài liệu tham chiếu dịch vụ](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Các trang này mô tả thiết kế phân quyền ứng dụng ở phạm vi rộng hơn. Xem [xác thực người vận hành](../omnitron/auth-rbac.md) để biết các kiểm tra vai trò daemon đã được triển khai.
:::

Bề mặt xác thực và phân quyền (auth) của Titan/Omnitron được chia thành bốn tầng. Mỗi tầng có thể kết hợp độc lập với nhau; trang bạn đọc tiếp theo nên được chọn dựa trên việc bạn đang muốn thực hiện.

| Nếu bạn muốn…                                                  | Bắt đầu tại đây                           |
|----------------------------------------------------------------|-------------------------------------------|
| Chia sẻ vai trò và quyền giữa máy chủ và giao diện người dùng (UI) | [Chính sách truy cập dùng chung](./access-policy.md) |
| Xác minh JWT và phân giải người dùng                           | [Các thành phần cơ bản JWT của `@titan-auth`](../titan/modules/auth.mdx) (cùng với `./preset/shared-session`, `./preset/session-authority` và `./owner-recovery`) |
| Bảo vệ một phương thức RPC dựa trên vai trò / quyền / chính sách | [Decorator `@Auth` & PolicyEngine](../titan/netron/authentication.md) |
| Cấu thành chuỗi quyền (ngữ pháp, ký tự đại diện, phân cấp)     | [Quyền hạn (Permissions)](./permissions.md) |
| Cấp quyền cho một người dùng cụ thể bên cạnh vai trò của họ     | [Ghi đè theo từng người dùng](./overrides.md) |
| Áp dụng điều kiện dựa trên thuộc tính (khung thời gian, MFA, IP) | [Điều kiện ABAC](./abac-conditions.md)   |
| Ánh xạ ngữ cảnh xác thực vào chính sách `@kysera/rls`          | [Cầu nối RLS](./rls-bridge.md)             |
| Ghi nhận mọi quyết định phân quyền để kiểm toán                | [Nhật ký kiểm toán (Audit trail)](./audit-trail.md) |
| Truyền token tới client — cookie hoặc bearer, và CSRF          | [Cấp phát token & phương thức truyền tải](./token-issuance.md) |
| Hiểu cách bốn tầng phối hợp với nhau                           | [Mô hình tư duy](./mental-model.md)         |
| Di chuyển từ `@RequireRole(...)` sang chuỗi quyền              | [Di chuyển phiên bản: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Thứ tự đọc cho người tích hợp lần đầu {#reading-order-for-first-time-integrators}

1. **[Mô hình tư duy](./mental-model.md)** — một trang, một sơ đồ về cách vai trò / quyền / điều kiện / RLS kết hợp với nhau.
2. **[Quyền hạn (Permissions)](./permissions.md)** — ngữ pháp, ký tự đại diện, cấp quyền theo tiền tố phân cấp. Đọc một lần, tra cứu mãi mãi.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — thiết lập trình xác minh JWT và decorator `@Auth`.
4. **[Điều kiện ABAC](./abac-conditions.md)** khi bạn cần các cổng kiểm soát vượt ra ngoài vai trò/quyền (thời điểm trong ngày, xác thực tăng cường MFA, IP yêu cầu, feature flag).
5. **[Cầu nối RLS](./rls-bridge.md)** khi các cổng kiểm soát của bạn cũng cần được áp dụng ở tầng cơ sở dữ liệu.
6. **[Nhật ký kiểm toán (Audit trail)](./audit-trail.md)** khi bạn cần chứng minh, sau khi sự việc đã xảy ra, rằng một quyết định đã được đưa ra đúng như vậy.

Mỗi trang đều liên kết trở lại các ví dụ có thể chạy trực tiếp trong
[`recipes/api-service`](../titan/recipes/api-service.md) và
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
