---
sidebar_position: 6
id: "vi/titan/recipes/multi-tenant-saas"
slug: "/vi/docs/titan/recipes/multi-tenant-saas"
title: "SaaS đa tenant"
description: "Cơ sở dữ liệu cô lập theo tenant (RLS), tiêm phụ thuộc theo ngữ cảnh cho từng tenant, giới hạn tốc độ theo phạm vi tenant."
locale: "vi"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# SaaS đa tenant {#multi-tenant-saas}

Một backend SaaS nơi một tiến trình duy nhất phục vụ nhiều tenant và **không được phép** rò rỉ dữ liệu giữa các tenant với nhau. Ba thành phần nền tảng cốt lõi giúp việc này trở nên an toàn và thuận tiện:

1. **Row-level security (bảo mật cấp dòng) trên cơ sở dữ liệu.** Mọi truy vấn đều tự động bị giới hạn trong phạm vi tenant hiện tại.
2. **Tiêm phụ thuộc theo ngữ cảnh (contextual injection) trong DI container.** Cùng một service token có thể phân giải ra các provider khác nhau cho từng tenant mà mã nguồn của bạn không cần phải biết.
3. **Giới hạn tốc độ theo phạm vi tenant.** Các gói free / pro / enterprise được áp dụng theo từng tenant, không phải theo từng tiến trình.

Công thức này mở rộng từ [Ngăn xếp dịch vụ API](./api-service.md) — hãy đọc tài liệu đó trước; các điểm khác biệt ở đây là những mẫu cô lập tenant được xếp lớp lên trên.

## Cấu trúc {#shape}

- **Danh tính → tenant.** JWT mang theo `tenantId`; middleware xác thực sẽ gán giá trị này vào ngữ cảnh yêu cầu (request context).
- **RLS ở mọi truy vấn.** `@Policy`, `@Filter`, `@Allow`, `@Deny` trên các repository giới hạn kết quả theo `tenantId`.
- **Phân giải theo từng tenant.** Một token `STORAGE` phân giải thành S3 cho các tenant gói enterprise và thành đĩa cục bộ (local disk) cho gói free — cùng một mã nguồn, khác backend lưu trữ.
- **Giới hạn phân cấp theo gói.** Giới hạn tốc độ của mỗi tenant phản ánh đúng gói dịch vụ của họ.
- **Khóa cache theo từng tenant.** Các khóa cache bao gồm tiền tố tenant để các lượt đọc không bao giờ lẫn chéo giữa các tenant.

## Kiến trúc {#architecture}

```mermaid
flowchart LR
  Req[Incoming request<br/>JWT with tenantId]
  Req --> Auth[titan-auth<br/>validate JWT]
  Auth --> Ctx[ContextManager<br/>set TENANT_ID]
  Ctx --> Strat[ResolutionStrategy<br/>per-tenant provider selection]
  Strat --> Service[Your @Service classes]
  Service --> RLS[titan-database<br/>RLS-enforced query]
  Service --> Cache[titan-cache<br/>key prefixed with tenantId]
  Service --> RL[titan-ratelimit<br/>tier from tenant plan]
  RLS --> PG[(PostgreSQL)]
  Cache -.L2.-> Redis[(Redis)]
  RL --> Redis
```

## Thiết lập ngữ cảnh tenant {#setting-the-tenant-context}

Bước middleware xác thực tùy chỉnh, sau khi xác minh JWT, sẽ gắn `tenantId` vào ngữ cảnh yêu cầu:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { getContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt: JWTService,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    const ctxMgr = getContextManager();
    const scoped = ctxMgr.createScopedContext();
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // Always populate a per-request scoped context (never mutate globalContext).
      scoped.set(TENANT_ID, claims.tenant_id as string);
      scoped.set(USER_TIER, claims.tier as string);
    }
    return ctxMgr.runWithContext(scoped, () => next());
  }
}
```

Đấu nối thành một middleware của Netron (hoặc trong transport adapter của bạn), để nó chạy trước mọi phương thức `@Service`.

## DI theo từng tenant — các provider theo ngữ cảnh {#per-tenant-di--contextual-providers}

Mục tiêu: một token `STORAGE` duy nhất phân giải thành S3 cho các tenant gói enterprise và đĩa cục bộ cho gói free — cùng một mã nguồn dịch vụ, khác backend, không để các câu lệnh `if` rò rỉ vào logic nghiệp vụ.

Đăng ký `STORAGE` trong Nexus dưới dạng một **factory provider có phạm vi `Scope.Request`** đọc `USER_TIER` từ ngữ cảnh theo phạm vi đang hoạt động (`Scope.Singleton` sẽ lưu đệm backend của tenant đầu tiên cho tất cả mọi người):

```typescript
import { createToken, getContextManager, Scope }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = {
  provide: STORAGE,
  scope:   Scope.Request,
  useFactory: () => {
    const tier = getContextManager().getCurrentContext().get(USER_TIER);
    return tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
};
```

> **`createContextAwareProvider` so với các provider của Nexus `Container`:**
> `createContextAwareProvider` (từ `@omnitron-dev/titan/nexus`) xây dựng một đối tượng `ContextAwareProvider` (`{ provide(context), canProvide?(context) }`) cho `ContextManager.selectProvider(...)` và các lớp `ResolutionStrategy` (`TenantStrategy`, v.v.), thay vì được truyền trực tiếp như một định nghĩa provider của `Container`. Khi sử dụng `createContextAwareProvider` cùng với `ContextManager.createResolutionContext()`, hãy đọc `USER_TIER` thông qua `getContextManager().getCurrentContext().get(USER_TIER)` (không dùng một khóa `'tenant'` không định kiểu) từ ngữ cảnh đang hoạt động. Xem [DI / Tiêm phụ thuộc theo ngữ cảnh](../di/contextual-injection.md) để biết toàn bộ mô hình provider theo ngữ cảnh, `@InjectContext`, và cách viết một `ResolutionStrategy` tùy chỉnh.

## RLS trên mọi repository {#rls-on-every-repository}

```typescript
import { BaseRepository, Repository, Policy, Filter, BypassRLS }
  from '@omnitron-dev/titan-database';
import { rlsContext } from '@kysera/rls';

@Repository<Order>({ table: 'orders' })
@Policy({ skipFor: ['admin', 'service_role'] })       // these roles bypass RLS
// BaseRepository is an alias of @kysera/repository's ContextAwareRepository,
// which takes two parameters: the DB schema and the table name. The row type
// comes from Database['orders'] — there is no third parameter.
class OrdersRepository extends BaseRepository<Database, 'orders'> {
  // Filter: auto-adds a WHERE clause to reads. The context is the
  // @kysera/rls auth context (ctx.auth), NOT the DI ContextManager.
  @Filter({ operations: ['select', 'update', 'delete'] })
  tenantFilter(ctx: { auth: { tenantId: string } }) {
    return { tenant_id: ctx.auth.tenantId };
  }

  @BypassRLS()
  async adminListAllAcrossTenants() {
    // Reserved for admin / system flows
    return this.findAll();
  }
}
```

Ngữ cảnh RLS được thiết lập bằng `rlsContext.runAsync(...)` (từ `@kysera/rls`) bao quanh truy vấn — hãy đấu nối nó từ middleware xác thực của bạn để mọi yêu cầu đều chạy bên trong ngữ cảnh của tenant tương ứng:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Mọi truy vấn thông thường thông qua `OrdersRepository` sau đó đều bị giới hạn ở tenant trong ngữ cảnh RLS đang hoạt động. `@BypassRLS` là lối thoát tường minh cho các thao tác liên tenant — mọi lần sử dụng đều phải được kiểm toán.

> Việc thực thi RLS yêu cầu `rlsPlugin` của Kysera phải được kích hoạt trên kết nối (thêm nó vào `kysera.plugins`). Các decorator `@Policy`/`@Filter`/`@Allow`/`@Deny` khai báo các quy tắc; còn plugin sẽ thực thi chúng.

## Khóa cache theo phạm vi tenant {#tenant-scoped-cache-keys}

Các callback `keyGenerator`/`tags` của `@Cacheable` nhận vào **các đối số của phương thức** (`(...args)`), chứ không phải một ngữ cảnh bao quanh (ambient context). Vì vậy `tenantId` dùng làm tiền tố cho khóa phải có thể truy cập được từ các đối số — giao ước đơn giản nhất là truyền nó một cách tường minh:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import {
  Cacheable,
  CacheInvalidate,
  CACHE_SERVICE_TOKEN,
  type ICacheService,
} from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    // @Cacheable and @CacheInvalidate read the cache off `this.cacheService`
    @Inject(CACHE_SERVICE_TOKEN) private readonly cacheService: ICacheService,
  ) {}

  @Public()
  @Cacheable({
    cacheName:    'users',
    keyGenerator: (tenantId: string, id: string) => `${tenantId}:u:${id}`,
    ttl:          60,
    tags:         (tenantId: string, id: string) => [`tenant:${tenantId}:user:${id}`],
  })
  async findById(tenantId: string, id: string) {
    return this.repo.find(id);            // RLS applies inside the repo
  }

  @CacheInvalidate({
    cacheName: 'users',
    tags:      (tenantId: string, input: { id: string }) => [`tenant:${tenantId}:user:${input.id}`],
  })
  async update(tenantId: string, input: { id: string; patch: Partial<User> }) {
    return this.repo.update(input.id, input.patch);
  }
}
```

Các khóa cache được gắn tiền tố `tenantId`; một lượt cache hit của tenant A **không thể** được trả về cho tenant B. (Nếu bạn muốn lấy tenant từ ngữ cảnh yêu cầu thay vì qua tham số, hãy đọc nó từ `ContextManager` của nexus bên trong thân phương thức và tạo khóa bằng `keyPrefix` + một cache handle theo từng lần gọi thay vì dùng `keyGenerator`.)

## Giới hạn tốc độ theo gói dịch vụ của tenant {#tenant-tier-rate-limits}

```typescript
TitanRateLimitModule.forRoot({
  storageType: 'redis',
  strategy:    'sliding-window',
  defaultTier: { name: 'free', limit: 100, windowMs: 60_000 },
  tiers: {                                          // each tier needs a `name`
    free:       { name: 'free',       limit: 100,     windowMs: 60_000 },
    pro:        { name: 'pro',        limit: 1_000,   windowMs: 60_000 },
    enterprise: { name: 'enterprise', limit: 100_000, windowMs: 60_000 },
  },
})
```

Trong dịch vụ của bạn, `@RateLimit` chỉ nhận một đối tượng tùy chọn; `keyGenerator` nhận các đối số của phương thức (không phải ngữ cảnh), và `tier` là một chuỗi tên gói. Hãy truyền tenant (và gói đã phân giải của nó) làm đối số:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` kiểm tra `this.__rateLimitService__` trước và dùng phương án dự phòng là `RateLimitService` bao quanh được cung cấp bởi `TitanRateLimitModule` (việc tiêm `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__` giúp phụ thuộc trở nên tường minh và là bắt buộc khi chạy bên ngoài `TitanRateLimitModule`).

## Lưu ý đấu nối liên mô-đun {#cross-module-wiring-notes}

| Khía cạnh | Chi tiết đấu nối |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Lan truyền ngữ cảnh | Hai ngữ cảnh riêng biệt: `ContextManager` của nexus (thiết lập trong middleware) cung cấp cho `ResolutionStrategy` + DI theo từng tenant; ngữ cảnh xác thực `@kysera/rls` (thiết lập qua `rlsContext.runAsync`) cung cấp cho các quy tắc RLS `@Filter`/`@Allow`. Các khóa cache/giới hạn tốc độ đến từ đối số phương thức |
| Bỏ qua RLS | `@BypassRLS` mang tính cấu trúc — mọi trường hợp sử dụng cần có giải trình bằng văn bản; đi kèm với nhật ký kiểm toán |
| Tiền tố khóa cache | Luôn gộp tenant vào `keyGenerator` (từ một đối số phương thức) — không bao giờ dùng một id thô làm khóa |
| Cơ sở dữ liệu theo từng tenant (nâng cao) | Để cô lập vật lý, đăng ký nhiều kết nối đặt tên (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + provider theo ngữ cảnh chọn đúng kết nối |
| Khóa giới hạn tốc độ | Khóa theo phạm vi tenant ngăn một tenant dùng cạn hạn mức của tenant khác |
| Các claim trong JWT | `tenantId` và `tier` phải là các claim đã được ký trên JWT — chúng không thể do client tự cung cấp |
| Tính thuần khiết của strategy | `applies`/`select` của một `ResolutionStrategy` (và `provide` của một provider) phải là các hàm thuần túy theo ngữ cảnh — các hiệu ứng phụ khiến chúng không thể kiểm thử và bị phụ thuộc vào thứ tự |

## Danh sách kiểm tra cho môi trường production {#production-checklist}

- [ ] **JWT mang `tenantId` và `tier` dưới dạng các claim đã ký** (không lấy từ header)
- [ ] **Mọi repository đều có `@Filter` cho phạm vi tenant** HOẶC có giải trình cho `@BypassRLS`
- [ ] **Mọi khóa cache đều bao gồm tiền tố tenant** — không có ngoại lệ
- [ ] **Các khóa giới hạn tốc độ bao gồm tiền tố tenant** — tương tự
- [ ] **`STORAGE` (hoặc các provider có điều kiện theo tenant khác) được phân giải theo từng yêu cầu** (phạm vi per-request) — một `Singleton` sẽ lưu đệm thực thể của tenant đầu tiên cho mọi người
- [ ] **Các truy vấn liên tenant (luồng quản trị) được kiểm toán** — mọi lệnh gọi `@BypassRLS` đều được ghi nhật ký
- [ ] **Các khóa ngữ cảnh `TENANT_ID` và `USER_TIER` được định nghĩa tại một nơi duy nhất** và được import ở mọi nơi — lỗi chính tả ở tên khóa sẽ âm thầm phá vỡ sự cô lập
- [ ] **Các bài kiểm thử tích hợp bao phủ các nỗ lực truy cập chéo tenant** — xác nhận rằng các nỗ lực rò rỉ chỉ nhận được kết quả rỗng, không có quyền truy cập

## Các anti-pattern đặc thù cho mô hình đa tenant {#anti-patterns-specific-to-multi-tenant}

- **Lưu cache không có tiền tố tenant.** Cache hit của tenant A được trả về cho tenant B. Rất dễ bị bỏ sót khi review code; hãy chặn bằng quy tắc lint yêu cầu phải có `keyGenerator` trên `@Cacheable`.
- **Các provider theo ngữ cảnh dạng `Singleton`.** Thực thể của tenant đầu tiên bị lưu đệm vĩnh viễn. Luôn dùng `Scope.Request`.
- **Kết nối cơ sở dữ liệu theo từng tenant mà không có giới hạn pool.** Một pod với 100 tenant × pool tối đa 20 = 2_000 kết nối; Postgres sẽ từ chối sau vài trăm kết nối.
- **`@BypassRLS` không có nhật ký kiểm toán.** Hãy sử dụng một decorator kiểm toán theo phương thức để ghi nhật ký mọi lệnh gọi bỏ qua RLS.
- **Lấy `tenantId` từ header.** Rất dễ bị giả mạo. Luôn trích xuất từ các claim JWT đã được ký.

## Xem thêm {#see-also}

- [Ngăn xếp dịch vụ API](./api-service.md) — nền tảng mà công thức này mở rộng
- [DI / Tiêm phụ thuộc theo ngữ cảnh](../di/contextual-injection.md) — mẫu thiết kế nền tảng bên dưới
- [RLS của `titan-database`](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` cho các khóa theo từng tenant
- [`titan-ratelimit`](../modules/ratelimit.mdx) — các gói phân cấp
