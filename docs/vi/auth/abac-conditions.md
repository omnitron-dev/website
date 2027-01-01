---
sidebar_position: 3
id: "vi/auth/abac-conditions"
slug: "/vi/docs/auth/abac-conditions"
title: "Điều kiện ABAC"
description: "Đánh giá các chính sách truy cập theo ngữ cảnh (khung thời gian, quy tắc IP, giới hạn tốc độ, cờ tính năng và vị từ tùy chỉnh) với PolicyEngine và @Auth."
locale: "vi"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# Điều kiện ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` và `@Auth({ policies })`
được triển khai và thực thi trong `@omnitron-dev/titan/netron/auth`. Khi việc
kiểm tra vai trò + quyền là chưa đủ — tức quyền truy cập còn phụ thuộc vào
**thời điểm**, **vị trí**, hoặc **mức độ xác thực gần đây** của bên gọi —
hãy đăng ký một chính sách ABAC tích hợp sẵn hoặc tùy chỉnh trên `PolicyEngine`.

`PolicyDefinition` là một hàm bất đồng bộ, có đặt tên, không gây tác dụng phụ,
nhận vào `ExecutionContext` của yêu cầu và trả về một `PolicyDecision`.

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

`BuiltInPolicies` cung cấp sẵn các mẫu phổ biến:

| Factory                                          | Tên chính sách được tạo / mục đích                             |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Từ chối bên gọi ẩn danh                                        |
| `requireRole(role)`                               | Yêu cầu một vai trò đơn lẻ                                     |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Kết hợp nhiều vai trò                                          |
| `requirePermission(perm)`                         | Yêu cầu một quyền đơn lẻ (hỗ trợ wildcard)                     |
| `requireAnyPermission([…])`                       | Bất kỳ quyền nào trong danh sách                               |
| `requirePermissionPattern(pattern)`               | Khớp quyền của bên gọi theo mẫu glob/regex                     |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Khung thời gian trong ngày (`cacheable: false`)                |
| `requireBusinessHours(config)`                    | Khung ngày và giờ làm việc (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                 | Danh sách cho phép IP (`ip:whitelist:...`) / chặn IP (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Cho phép bên gọi nằm trong một khối CIDR                       |
| `requireAttribute(path, value)`                   | Khớp đường dẫn dạng dấu chấm tùy ý trên `ExecutionContext` (ví dụ `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Phạm vi OAuth2/OIDC                                            |
| `rateLimit(maxRequests, windowMs)`                | Giới hạn tốc độ trong bộ nhớ theo từng bên gọi (`cacheable: false`) |
| `requireRateLimit(logger, config)`                | Giới hạn tốc độ có thể cấu hình gắn với logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Bất biến đa tenant: tenant của tác nhân === tenant của tài nguyên |
| `requireEnvironment(env)`                         | Chỉ cho phép trong một môi trường triển khai cụ thể            |
| `requireFeatureFlag(flag, enabled?)`              | Kiểm soát sau một cờ tính năng (`feature:<flag>:<enabled>`)    |

## Chính sách tùy chỉnh {#custom-policies}

Chính sách tùy chỉnh là một đối tượng thuần — hãy đăng ký nó trên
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

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy (e.g. deny in production)
@Auth({ policies: { not: 'env:production' } })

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

> **Đặt `cacheable: false` cho các chính sách tùy chỉnh nhạy cảm với thời gian và tần suất.**
> Mặc định `PolicyEngine` lưu cache quyết định chính sách trong 60 giây trừ khi
> `policy.cacheable === false`. Các factory khung thời gian và giới hạn tốc độ tích hợp sẵn
> tự động đặt `cacheable: false`; nếu bỏ sót thuộc tính này trên chính sách MFA nâng cao hoặc
> chính sách giới hạn thời gian tùy chỉnh, một lượt kiểm tra đã hết hạn vẫn có thể tiếp tục vượt qua tới 60 giây.

`or` / `evaluateAny` thực thi tuần tự và ngắt mạch ngay khi có một nhánh cho phép;
`and` / `evaluateAll` chạy đồng thời tất cả các nhánh qua `Promise.all` (**không**
ngắt mạch).

## Ngữ nghĩa khi thất bại {#failure-semantics}

`enforceMethodAuthorization` khởi tạo một `TitanError` (`ErrorCode.FORBIDDEN`)
có `message` là `PolicyDecision.reason || 'Access denied by policy'`, và lớp
vận chuyển HTTP tuần tự hóa trực tiếp thông báo đó vào phản hồi JSON HTTP `403`.
Hãy giữ `PolicyDecision.reason` chung chung và an toàn cho bên gọi — không bao giờ đưa
thông tin chẩn đoán nội bộ, dấu thời gian, ngưỡng bí mật hay trạng thái tài khoản vào
`reason`. Hãy đặt chi tiết chỉ dành cho người vận hành vào `PolicyDecision.metadata` và
nhật ký kiểm toán của bạn (xem [Nhật ký kiểm toán](./audit-trail.md)).

## Cấu hình theo từng lời gọi {#per-call-configuration}

Một số chính sách tích hợp sẵn nhận các tham số riêng cho điểm kiểm soát đó.
`@Auth({ policies })` phân giải **các chuỗi tên chính sách** dựa trên bộ đăng ký
của `PolicyEngine` — nó không chấp nhận đối tượng chính sách nội tuyến — vì vậy
hãy đăng ký factory đã truyền tham số một lần khi khởi động, sau đó tham chiếu nó
bằng tên mà factory tạo ra:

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

Mỗi factory suy ra `name` của nó một cách tất định từ các đối số
(xem mã nguồn `BuiltInPolicies`), nhờ đó thực thể đã đăng ký và tham chiếu
trong `@Auth` luôn đồng bộ với nhau.

## Xem thêm {#see-also}

- [Quyền hạn](./permissions.md) — cơ chế kiểm soát chỉ dựa trên quyền đơn giản hơn,
  đáp ứng khoảng ~80% các trường hợp.
- [Ghi đè theo từng người dùng](./overrides.md) — các quyền cấp bổ sung bên trên
  những quyền được suy ra từ vai trò.
- [Nhật ký kiểm toán](./audit-trail.md) — mọi quyết định chính sách đều được
  ghi nhật ký kiểm toán kèm lý do từ chối.
