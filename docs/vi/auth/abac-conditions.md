---
sidebar_position: 3
id: "vi/auth/abac-conditions"
slug: "/vi/docs/auth/abac-conditions"
title: "Điều kiện ABAC"
description: "Đánh giá các chính sách truy cập theo ngữ cảnh (khung thời gian, quy tắc IP, giới hạn tốc độ, feature flag và vị từ tùy chỉnh) với PolicyEngine và @Auth."
locale: "vi"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# Điều kiện ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` và `@Auth({ policies })`
được triển khai và thực thi trong `@omnitron-dev/titan/netron/auth`. Khi việc kiểm tra
vai trò + quyền hạn là chưa đủ — khi quyền truy cập còn phụ thuộc vào **thời điểm**,
**vị trí**, hoặc **mức độ xác thực gần đây** của caller — hãy đăng ký một
chính sách ABAC tích hợp sẵn hoặc tùy chỉnh trên `PolicyEngine`.

Một `PolicyDefinition` là một hàm bất đồng bộ có tên, không gây tác dụng phụ,
nhận `ExecutionContext` của yêu cầu và trả về một `PolicyDecision`.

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

## Chính sách tích hợp sẵn {#built-in-policies}

`BuiltInPolicies` cung cấp sẵn các dạng phổ biến:

| Factory                                          | Tên chính sách được tạo / mục đích                             |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Từ chối các caller ẩn danh                                     |
| `requireRole(role)`                               | Yêu cầu một vai trò duy nhất                                   |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Kết hợp nhiều vai trò                                          |
| `requirePermission(perm)`                         | Yêu cầu một quyền duy nhất (hỗ trợ wildcard)                   |
| `requireAnyPermission([…])`                       | Chỉ cần một trong các quyền                                    |
| `requirePermissionPattern(pattern)`               | So khớp quyền của caller với mẫu glob/regex                    |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                |
| `requireTimeWindow(start, end, tz?)`              | Khung giờ trong ngày (`cacheable: false`)                      |
| `requireBusinessHours(config)`                    | Khung ngày làm việc và giờ làm việc (`cacheable: false`)       |
| `requireIP([…])` / `blockIP([…])`                 | Danh sách IP cho phép (`ip:whitelist:...`) / chặn (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Cho phép các caller nằm trong một dải CIDR                     |
| `requireAttribute(path, value)`                   | So khớp đường dẫn dấu chấm tùy ý trên `ExecutionContext` (ví dụ `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Phạm vi (scope) OAuth2/OIDC                                      |
| `rateLimit(maxRequests, windowMs)`                | Giới hạn tốc độ trong bộ nhớ theo từng caller (`cacheable: false`) |
| `requireRateLimit(logger, config)`                | Giới hạn tốc độ có thể cấu hình gắn với logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Bất biến multi-tenant: tenant của actor === tenant của tài nguyên |
| `requireEnvironment(env)`                         | Chỉ cho phép trong một môi trường triển khai cụ thể            |
| `requireFeatureFlag(flag, enabled?)`              | Kiểm soát truy cập theo feature flag (`feature:<flag>:<enabled>`) |

## Chính sách tùy chỉnh {#custom-policies}

Một chính sách tùy chỉnh là một plain object — hãy đăng ký nó trên
PolicyEngine và tham chiếu theo tên từ `@Auth`:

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
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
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

> **Đặt `cacheable: false` trên các chính sách tùy chỉnh nhạy cảm với thời gian và tần suất.**
> Mặc định, `PolicyEngine` lưu cache kết quả đánh giá chính sách trong 60 giây trừ khi
> `policy.cacheable === false`. Các factory khung thời gian và giới hạn tốc độ tích hợp sẵn
> tự động đặt `cacheable: false`; nếu bỏ qua tùy chọn này trên một chính sách MFA tăng cường (step-up MFA)
> hoặc chính sách giới hạn thời gian tùy chỉnh, một kiểm tra đã hết hạn vẫn có thể tiếp tục hợp lệ trong tối đa 60 giây.

Engine sẽ ngắt mạch sớm ngay tại nhánh quyết định đầu tiên — AND
thất bại ngay khi có một nhánh lá từ chối, OR thành công ngay khi có một
nhánh lá cho phép.

## Ngữ nghĩa khi thất bại {#failure-semantics}

`enforceMethodAuthorization` khởi tạo một `TitanError` (`ErrorCode.FORBIDDEN`)
với `message` là `PolicyDecision.reason || 'Access denied by policy'`, và
tầng truyền tải HTTP tuần tự hóa thông báo đó trực tiếp vào phản hồi JSON HTTP `403`.
Hãy giữ `PolicyDecision.reason` ở mức tổng quát và an toàn cho caller — không bao giờ đưa
thông tin chẩn đoán nội bộ, dấu thời gian, ngưỡng bí mật hoặc trạng thái tài khoản vào
`reason`. Hãy đặt chi tiết chỉ dành cho người vận hành vào `PolicyDecision.metadata` và
nhật ký kiểm toán của bạn (xem [Nhật ký kiểm toán](./audit-trail.md)).

## Cấu hình cho từng lời gọi {#per-call-configuration}

Một số chính sách tích hợp sẵn nhận các tham số riêng cho cổng kiểm soát.
`@Auth({ policies })` phân giải **chuỗi tên chính sách** dựa trên
registry của `PolicyEngine` — nó không chấp nhận các đối tượng chính sách
khai báo trực tiếp — vì vậy hãy đăng ký factory có tham số một lần lúc khởi tạo,
sau đó tham chiếu nó bằng tên do factory tạo ra:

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
(xem mã nguồn `BuiltInPolicies`), do đó thực thể đã đăng ký và tham chiếu
tại `@Auth` luôn đồng bộ với nhau.

## Xem thêm {#see-also}

- [Phân quyền](./permissions.md) — cổng kiểm soát chỉ dựa trên quyền đơn giản hơn,
  đáp ứng khoảng 80% trường hợp.
- [Ghi đè theo người dùng](./overrides.md) — cấp bổ sung quyền trên nền
  các quyền suy xuất từ vai trò.
- [Nhật ký kiểm toán](./audit-trail.md) — mọi quyết định chính sách đều được
  ghi nhật ký kiểm toán kèm lý do từ chối.
