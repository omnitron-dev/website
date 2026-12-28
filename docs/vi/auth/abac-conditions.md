---
sidebar_position: 3
id: "vi/auth/abac-conditions"
slug: "/vi/docs/auth/abac-conditions"
title: "Điều kiện ABAC"
description: "Đánh giá các chính sách truy cập theo ngữ cảnh (khung thời gian, quy tắc IP, giới hạn tốc độ, feature flag và các vị từ tùy chỉnh) với PolicyEngine và @Auth."
locale: "vi"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# Điều kiện ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` và `@Auth({ policies })`
được triển khai và thực thi trong `@omnitron-dev/titan/netron/auth`. Khi việc kiểm tra
vai trò + quyền hạn là chưa đủ — tức là khi quyền truy cập còn phụ thuộc vào **thời điểm**,
**vị trí** hoặc **mức độ xác thực gần đây** của người gọi — hãy đăng ký một
chính sách ABAC tích hợp sẵn hoặc tùy chỉnh trên `PolicyEngine`.

Một `PolicyDefinition` là một hàm bất đồng bộ có tên, không có tác dụng phụ,
nhận `ExecutionContext` của yêu cầu và trả về
một `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Các chính sách tích hợp sẵn {#built-in-policies}

`BuiltInPolicies` cung cấp sẵn các dạng phổ biến:

| Factory                                          | Tên chính sách được tạo / mục đích                             |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Từ chối người gọi ẩn danh                                      |
| `requireRole(role)`                               | Yêu cầu một vai trò cụ thể                                     |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Kết hợp nhiều vai trò                                          |
| `requirePermission(perm)`                         | Yêu cầu một quyền cụ thể (có hỗ trợ ký tự đại diện)           |
| `requireAnyPermission([…])`                       | Đáp ứng bất kỳ quyền nào trong danh sách                       |
| `requirePermissionPattern(pattern)`               | Khớp quyền của người gọi với mẫu glob/regex                    |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Khung giờ trong ngày (`cacheable: false`)                      |
| `requireBusinessHours(config)`                    | Khung ngày và giờ làm việc (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                 | Danh sách cho phép (`ip:whitelist:...`) / chặn (`ip:blacklist:...`) IP |
| `requireIPRange(cidr)`                            | Cho phép người gọi thuộc một khối CIDR                         |
| `requireAttribute(path, value)`                   | Khớp đường dẫn phân tách bằng dấu chấm tùy ý trên `ExecutionContext` (ví dụ: `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Phạm vi OAuth2/OIDC                                            |
| `rateLimit(maxRequests, windowMs)`                | Giới hạn tốc độ trong bộ nhớ theo từng người gọi (`cacheable: false`) |
| `requireRateLimit(logger, config)`                | Giới hạn tốc độ có thể cấu hình gắn với logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Bất biến multi-tenant: tenant của tác nhân === tenant của tài nguyên |
| `requireEnvironment(env)`                         | Chỉ cho phép trong một môi trường triển khai cụ thể            |
| `requireFeatureFlag(flag, enabled?)`              | Kiểm soát truy cập theo feature flag (`feature:<flag>:<enabled>`) |

## Chính sách tùy chỉnh {#custom-policies}

Một chính sách tùy chỉnh là một đối tượng thuần túy — hãy đăng ký nó trên
`PolicyEngine` và tham chiếu theo tên từ `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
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

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **Đặt `cacheable: false` cho các chính sách tùy chỉnh nhạy cảm với thời gian và tốc độ.**
> `PolicyEngine` lưu cache kết quả quyết định chính sách trong 60 giây theo mặc định trừ khi
> `policy.cacheable === false`. Các factory khung thời gian và giới hạn tốc độ tích hợp sẵn
> tự động đặt `cacheable: false`; nếu bỏ sót thuộc tính này trên chính sách MFA tăng cường hoặc
> chính sách giới hạn thời gian tùy chỉnh, một lần kiểm tra đã hết hạn có thể tiếp tục vượt qua trong tối đa 60 giây.

Engine sẽ ngắt mạch (short-circuit) ngay tại nhánh quyết định đầu tiên — AND
thất bại ngay khi một nhánh lá từ chối, còn OR thành công ngay khi có một nhánh
cho phép.

## Ngữ nghĩa khi thất bại {#failure-semantics}

`PolicyDecision.reason` được ghi lại vào nhật ký kiểm tra (audit-log) cùng với
quyết định `false` để người vận hành biết cổng nào đã từ chối và
vì sao. Chỉ hiển thị lý do này cho quản trị viên thông qua cùng giao diện audit-log đó
(xem [Nhật ký kiểm tra](./audit-trail.md)); tuyệt đối không trả ngược thông tin này về cho
người gọi — đó là hành vi rò rỉ thông tin.

## Cấu hình theo từng điểm gọi {#per-call-configuration}

Một vài chính sách tích hợp sẵn nhận các tham số riêng cho cổng kiểm tra.
`@Auth({ policies })` phân giải **chuỗi tên chính sách** dựa trên
bộ đăng ký của `PolicyEngine` — nó không chấp nhận đối tượng chính sách
nội tuyến — vì vậy hãy đăng ký factory có tham số một lần lúc khởi động,
sau đó tham chiếu nó bằng tên mà factory tạo ra:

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

Mỗi factory suy xuất `name` một cách tất định từ các tham số của nó
(xem mã nguồn `BuiltInPolicies`), nhờ vậy thực thể đã đăng ký
và tham chiếu trong `@Auth` luôn đồng bộ với nhau.

## Xem thêm {#see-also}

- [Quyền hạn](./permissions.md) — cổng kiểm tra chỉ dựa trên quyền đơn giản hơn,
  đáp ứng khoảng ~80% trường hợp.
- [Ghi đè theo người dùng](./overrides.md) — cấp quyền bổ sung lên trên
  các quyền suy xuất từ vai trò.
- [Nhật ký kiểm tra](./audit-trail.md) — mọi quyết định chính sách đều được
  ghi nhật ký kiểm tra kèm theo lý do từ chối.
