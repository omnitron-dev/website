---
sidebar_position: 6
id: "vi/auth/mental-model"
slug: "/vi/docs/auth/mental-model"
title: "Mô hình tư duy"
description: "Lần theo quyết định cấp quyền truy cập ứng dụng được đề xuất từ tác nhân đã xác thực đến quyền hạn và tài nguyên."
locale: "vi"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Mô hình tư duy {#mental-model}

:::caution{title="RFC thiết kế"}
Trang này mô tả mô hình phân quyền mục tiêu. Omnitron hiện chỉ cung cấp bề mặt xác thực cơ bản; kiến trúc phân tầng vai trò/quyền hạn/điều kiện/RLS trình bày bên dưới là tài liệu tham chiếu thiết kế.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Bốn tầng. Chúng dùng chung **một** danh tính (`AuthContext` được phân giải từ JWT), **một** bộ khớp quyền (`permissionMatches` / `hasPermission` trong `netron/auth/utils.ts`), **một** bộ đếm (`perm-v:{userId}`) và **một** đích ghi kiểm toán (`audit_logs`).

## Tầng 1 — Vai trò {#layer-1--roles}

Một người dùng có một hoặc nhiều vai trò. Mỗi vai trò định danh một tập quyền mặc định. Vai trò được phân chia ở mức thô — ít hơn mười vai trò trên toàn nền tảng và chỉ vài vai trò cho mỗi tổ chức. Các vị từ phân cấp (`canModerateUserWithRole`) nằm trong `@yourorg/auth-utils/role-hierarchy` và là thành phần duy nhất sử dụng các con số độ ưu tiên vai trò; các cổng kiểm soát quan tâm đến năng lực cụ thể sẽ kiểm tra **quyền hạn**, chứ không phải vai trò.

## Tầng 2 — Quyền hạn {#layer-2--permissions}

Các chuỗi trong sổ đăng ký chuẩn, được đối khớp bởi `permissionMatches` và nhúng sẵn vào JWT tại thời điểm phát hành. Ký tự đại diện `.*` mở rộng thành tập hợp các khóa nằm dưới tiền tố của nó (một tiền tố trần không có dấu sao *không* phải là cấp quyền phân cấp — nó chỉ khớp chính xác khóa đó). Bộ khớp là **nguồn chân lý duy nhất** cho câu hỏi "tập quyền được cấp này có cho phép quyền được yêu cầu này không?" — được sử dụng nguyên vẹn trên cả phạm vi nền tảng và tổ chức, trong decorator `@Auth` phía máy chủ, trong policy ctx của @kysera/rls và trong `<PermissionGuard>` / `usePermission()` phía frontend.

## Tầng 3 — Điều kiện ABAC {#layer-3--abac-conditions}

Khi vai trò + quyền hạn là chưa đủ, một `PolicyDefinition` sẽ đính kèm phép kiểm tra thuộc tính: khung thời gian, xác thực MFA nâng cao gần đây, IP yêu cầu, cờ tính năng, giới hạn tốc độ. Các factory tích hợp sẵn bao phủ những mẫu phổ biến; các chính sách tùy chỉnh là các đối tượng thuần túy được đăng ký trên `PolicyEngine`. Tổ hợp điều kiện thông qua `{and|or|not}`.

## Tầng 4 — RLS {#layer-4--rls}

Các chính sách @kysera/rls kích hoạt trên mọi truy vấn DB và sử dụng CHÍNH `AuthContext` mà các cổng kiểm soát phía ứng dụng nhìn thấy. Tầng STRICT (`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`) từ chối mặc định (fail closed) khi thiếu ngữ cảnh xác thực — SQL thô không có ngữ cảnh không thể lọt qua được. Các bảng khác chạy ở chế độ nới lỏng cho các thao tác đọc ẩn danh.

## Lan truyền trực tiếp {#live-propagation}

Mọi thay đổi đối với tập quyền hiệu lực của người dùng đều tăng bộ đếm `perm-v:{userId}`. Lớp bọc lệnh gọi sẽ so sánh ảnh chụp `pv` của JWT với bộ đếm trực tiếp trên mỗi lần gọi; không khớp ⇒ luồng refresh-token ⇒ JWT mới với tập quyền đã cập nhật. Độ trễ lan truyền được giới hạn trong một lượt khứ hồi RPC — không cần đăng nhập lại.

## Tại sao chỉ một mô hình tư duy? {#why-one-mental-model}

Trước khi hợp nhất:

- Bộ khớp phạm vi nền tảng (`shared/permissions.ts`) chỉ chấp nhận ký tự đại diện `.*`.
- Bộ khớp phạm vi tổ chức (`dynamic-policy.service.ts`) duyệt các ký tự đại diện theo phân đoạn VÀ tuân theo cấp quyền theo tiền tố phân cấp.
- Hai sổ đăng ký (`shared/permissions.ts` + org-roles JSON) có thể không nhất quán với nhau.
- Ba bản sao phía frontend của `ADMIN_ROLES = ['admin','superadmin']` bị sai lệch dần.
- `audit_logs` có một chính sách RLS cho qua mặc định (pass-through).
- Tuyến đường `/admin` kiểm soát truy cập bằng một tập vai trò viết tay mà âm thầm loại bỏ các tầng kiểm duyệt viên và bảo mật.

Mỗi vấn đề trên đều là một lỗi thực tế. Kiến trúc nêu trên khắc phục chúng bằng cách cho các tầng dùng chung nền tảng — chỉ có duy nhất một nơi để kiểm tra khi có điều gì đó cấp quyền (hoặc từ chối quyền) ngoài ý muốn.

## Xem thêm {#see-also}

- [Quyền hạn](./permissions.md) — ngữ pháp, bộ khớp, sổ đăng ký.
- [Ghi đè theo người dùng](./overrides.md) — cấp quyền bổ sung và lan truyền trực tiếp.
- [Điều kiện ABAC](./abac-conditions.md) — các cổng kiểm soát không dựa trên quyền hạn.
- [Cầu nối RLS](./rls-bridge.md) — thực thi tầng DB + đấu nối permVer.
- [Nhật ký kiểm toán](./audit-trail.md) — tầng giải trình trách nhiệm.
