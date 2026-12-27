---
sidebar_position: 3
id: "vi/auth/abac-conditions"
slug: "/vi/docs/auth/abac-conditions"
title: "Điều kiện ABAC"
description: "Đề xuất thiết kế cho việc đánh giá các quy tắc truy cập theo ngữ cảnh như khung thời gian, điều kiện mạng và xác thực gần đây."
locale: "vi"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Điều kiện ABAC {#abac-conditions}

:::caution{title="RFC thiết kế"}
Các điều kiện ABAC (khung giờ trong ngày, địa chỉ IP, cổng kiểm tra MFA gần đây) là một phần của hệ thống phân quyền dự kiến. Omnitron hiện tại chưa đánh giá các vị từ theo thuộc tính yêu cầu; các cấu trúc chính sách dưới đây là thiết kế mục tiêu.
:::

Khi việc kiểm tra vai trò + quyền là chưa đủ — khi quyền truy cập còn phụ thuộc vào **thời điểm**, **vị trí**, hoặc **mức độ xác thực gần đây** của bên gọi — hãy viết một chính sách ABAC.

Một `PolicyDefinition` là một hàm bất đồng bộ có tên, không gây tác dụng phụ (side-effect-free), nhận vào `ExecutionContext` của yêu cầu và trả về một `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Chính sách tích hợp sẵn {#built-in-policies}

`BuiltInPolicies` cung cấp sẵn các mẫu chính sách phổ biến:

| Factory                                          | Mục đích                                                        |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Từ chối các bên gọi ẩn danh                                       |
| `requireRole(role)`                               | Yêu cầu một vai trò cụ thể                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Kết hợp nhiều vai trò                                          |
| `requirePermission(perm)`                         | Yêu cầu một quyền cụ thể (hỗ trợ ký tự đại diện)                     |
| `requireAnyPermission([…])`                       | Yêu cầu bất kỳ quyền nào trong danh sách                                                          |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                |
| `requireTimeWindow(start, end, tz?)`              | Khung giờ trong ngày                                              |
| `requireIP([…])` / `blockIP([…])`                 | Danh sách IP cho phép / chặn                                          |
| `requireAttribute(path, value)`                   | Khớp đường dẫn dạng dấu chấm tùy ý trên `ExecutionContext` (ví dụ `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Phạm vi (scope) OAuth2/OIDC                                                |
| `rateLimit(maxRequests, windowMs)`                | Giới hạn tốc độ theo từng bên gọi (chính sách trả về từ chối khi vượt ngưỡng)    |
| `requireTenantIsolation()`                        | Bất biến đa đối tượng thuê (multi-tenant): tenant của tác nhân === tenant của tài nguyên    |
| `requireEnvironment(env)`                         | Chỉ cho phép trong một môi trường triển khai cụ thể                     |
| `requireFeatureFlag(flag, enabled?)`              | Kiểm soát truy cập thông qua feature flag                                       |

## Chính sách tùy chỉnh {#custom-policies}

Một chính sách tùy chỉnh là một đối tượng thuần túy — hãy đăng ký nó trên PolicyEngine và tham chiếu theo tên từ `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

class Transfers {
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## Kết hợp chính sách {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

Engine sẽ ngắn mạch (short-circuit) ngay tại nhánh mang tính quyết định đầu tiên — AND thất bại ngay khi một nhánh lá từ chối, OR thành công ngay khi một nhánh lá cho phép.

## Ngữ nghĩa khi thất bại {#failure-semantics}

`PolicyDecision.reason` được ghi lại vào nhật ký kiểm toán cùng với quyết định `false` để người vận hành biết được cổng nào đã từ chối và lý do tại sao. Hãy hiển thị lý do này cho quản trị viên thông qua giao diện nhật ký kiểm toán đó (xem [Nhật ký kiểm toán](./audit-trail.md)); tuyệt đối không trả lý do đó về cho bên gọi — đó là hành vi rò rỉ thông tin.

## Cấu hình theo từng lời gọi {#per-call-configuration}

Một số chính sách tích hợp sẵn nhận các tham số riêng cho từng cổng kiểm tra. `@Auth({ policies })` phân giải **các chuỗi tên chính sách** từ registry của `PolicyEngine` — nó không chấp nhận các đối tượng chính sách nội tuyến — vì vậy hãy đăng ký factory có tham số một lần lúc khởi động (bootstrap), sau đó tham chiếu nó bằng tên do factory tạo ra:

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

Mỗi factory suy xuất `name` của nó một cách tất định từ các đối số truyền vào (xem mã nguồn `BuiltInPolicies`), nhờ đó instance đã đăng ký và tham chiếu trong `@Auth` luôn đồng bộ với nhau.

## Xem thêm {#see-also}

- [Quyền hạn](./permissions.md) — cổng kiểm tra chỉ dựa trên quyền đơn giản hơn, đáp ứng ~80% các trường hợp.
- [Ghi đè theo từng người dùng](./overrides.md) — cấp quyền bổ sung trên nền các quyền suy xuất từ vai trò.
- [Nhật ký kiểm toán](./audit-trail.md) — mọi quyết định của chính sách đều được ghi nhật ký kiểm toán kèm theo lý do từ chối.
