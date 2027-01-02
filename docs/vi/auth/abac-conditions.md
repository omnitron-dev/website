---
sidebar_position: 3
id: "vi/auth/abac-conditions"
slug: "/vi/docs/auth/abac-conditions"
title: "Điều kiện ABAC"
description: "Đánh giá các chính sách truy cập theo ngữ cảnh (khung thời gian, quy tắc IP, giới hạn tốc độ, feature flag và các vị từ tùy chỉnh) bằng PolicyEngine và @Auth."
locale: "vi"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# Điều kiện ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` và `BuiltInPolicies` được triển khai trong
`@omnitron-dev/titan/netron/auth`, trong khi các decorator `@Auth`, `@Public` và `@Service`
đến từ `@omnitron-dev/titan/decorators`. Khi việc kiểm tra vai trò
và quyền hạn là chưa đủ — khi quyền truy cập còn phụ thuộc vào **thời điểm**,
**vị trí** hoặc **mức độ xác thực gần đây** của bên gọi — hãy đăng ký một
chính sách ABAC tích hợp sẵn hoặc tùy chỉnh trên `PolicyEngine`.

Một `PolicyDefinition` là một hàm bất đồng bộ, có tên, không gây tác dụng phụ,
nhận vào `ExecutionContext` của request và trả về một `PolicyDecision`.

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

`BuiltInPolicies` cung cấp sẵn các dạng chính sách phổ biến:

| Factory                                          | Tên chính sách được tạo / mục đích                             |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Từ chối các bên gọi ẩn danh                                    |
| `requireRole(role)`                               | Yêu cầu một vai trò duy nhất                                   |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Kết hợp nhiều vai trò                                          |
| `requirePermission(perm)`                         | Yêu cầu một quyền duy nhất (hỗ trợ wildcard)                   |
| `requireAnyPermission([…])`                       | Khớp bất kỳ quyền nào trong danh sách                          |
| `requirePermissionPattern(pattern)`               | Khớp quyền của bên gọi theo wildcard phân đoạn `*` phân tách bằng dấu hai chấm (`[^:]*`, tối đa 5 wildcard; các ký tự đặc biệt của regex được escape) |
| `requireResourceOwner()`                          | `auth.userId === resource.owner` (chỉ dùng với `ExecutionContext` thủ công qua `policyEngine.evaluate()` — Netron RPC không điền `context.resource`) |
| `requireTimeWindow(start, end, tz?)`              | Khung giờ trong ngày (`cacheable: false`)                      |
| `requireBusinessHours(config)`                    | Khung ngày và giờ làm việc (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                 | Danh sách IP cho phép (`ip:whitelist:...`) / chặn (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Cho phép các bên gọi nằm trong một dải CIDR                    |
| `requireAttribute(path, value)`                   | Khớp đường dẫn dạng dấu chấm bất kỳ trên `ExecutionContext` (ví dụ: `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Scope của OAuth2/OIDC                                          |
| `rateLimit(maxRequests, windowMs)`                | Giới hạn tốc độ trong bộ nhớ theo từng bên gọi (`cacheable: false`) |
| `requireRateLimit(logger, config)`                | Giới hạn tốc độ có thể cấu hình dựa trên logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Bất biến đa tenant: tenant của actor === tenant của resource (chỉ dùng với `ExecutionContext` thủ công qua `policyEngine.evaluate()` — Netron RPC không điền `context.resource`) |
| `requireEnvironment(env)`                         | Chỉ cho phép trong một môi trường triển khai cụ thể (chỉ dùng với `ExecutionContext` thủ công qua `policyEngine.evaluate()` — Netron RPC không điền `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`              | Kiểm soát truy cập theo feature flag (`feature:<flag>:<enabled>`) |

## Chính sách tùy chỉnh {#custom-policies}

Chính sách tùy chỉnh là một đối tượng thuần (plain object) — hãy đăng ký nó trên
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

// Import `Auth`, `Public`, `Service` from '@omnitron-dev/titan/decorators'
@Service('transfers@1.0.0')
class Transfers {
  @Public()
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

// NOT — negate an allow-policy built from Netron-populated fields
// (Do NOT use `env:*`, `requireResourceOwner()`, or `requireTenantIsolation()` directly in `@Auth`:
// Netron RPC does not populate `context.environment.env` or `context.resource`, so `{ not: 'env:production' }`
// would evaluate to allowed everywhere, including in production.)
@Auth({ policies: { not: 'role:guest' } })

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
> `PolicyEngine` mặc định lưu cache các quyết định chính sách trong 60 giây trừ khi
> `policy.cacheable === false`. Các factory khung thời gian và giới hạn tốc độ tích hợp sẵn
> tự động đặt `cacheable: false`; nếu bỏ sót thuộc tính này trên chính sách step-up MFA tùy chỉnh hoặc
> chính sách giới hạn thời gian, một kiểm tra đã hết hạn vẫn có thể tiếp tục hợp lệ trong tối đa 60 giây.

`or` / `evaluateAny` thực hiện short-circuit tuần tự ngay khi có một nhánh cho phép;
`and` / `evaluateAll` chạy đồng thời tất cả các nhánh qua `Promise.all` (**không**
short-circuit).

## Ngữ nghĩa khi thất bại {#failure-semantics}

`enforceMethodAuthorization` khởi tạo một `TitanError` (`ErrorCode.FORBIDDEN`)
có `message` là `PolicyDecision.reason || 'Access denied by policy'`, và
tầng truyền tải HTTP tuần tự hóa trực tiếp thông điệp đó vào phản hồi JSON HTTP `403`.
Hãy giữ `PolicyDecision.reason` ở mức chung và an toàn cho bên gọi — không bao giờ đưa
thông tin chẩn đoán nội bộ, dấu thời gian, ngưỡng bí mật hoặc trạng thái tài khoản vào
`reason`. Đặt các chi tiết chỉ dành cho người vận hành vào `PolicyDecision.metadata` và
nhật ký kiểm toán của bạn (xem [Nhật ký kiểm toán](./audit-trail.md)).

## Cấu hình cho từng lệnh gọi {#per-call-configuration}

Một số chính sách tích hợp sẵn nhận các tham số riêng cho từng cổng kiểm tra.
`@Auth({ policies })` phân giải **các chuỗi tên chính sách** dựa trên
registry của `PolicyEngine` — nó không chấp nhận các đối tượng chính sách inline —
vì vậy hãy đăng ký factory có tham số một lần khi khởi động (bootstrap),
sau đó tham chiếu nó bằng tên mà factory đó tạo ra:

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

Mỗi factory suy ra `name` của nó một cách xác định từ các đối số
truyền vào (xem mã nguồn `BuiltInPolicies`), nhờ đó instance đã đăng ký
và tham chiếu trong `@Auth` luôn đồng bộ với nhau.

## Xem thêm {#see-also}

- [Quyền hạn](./permissions.md) — cơ chế kiểm tra chỉ dựa trên quyền đơn giản hơn,
  đáp ứng khoảng 80% trường hợp.
- [Ghi đè theo người dùng](./overrides.md) — cấp bổ sung quyền trên nền
  các quyền suy ra từ vai trò.
- [Nhật ký kiểm toán](./audit-trail.md) — các quyết định chính sách được
  ghi nhật ký kiểm toán qua `auditLogger.logAuth(...)` (bao gồm lý do từ chối)
  khi một instance `AuditLogger` được cung cấp cho `PolicyEngine`.
