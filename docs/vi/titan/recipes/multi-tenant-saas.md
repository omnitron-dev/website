---
sidebar_position: 6
id: "vi/titan/recipes/multi-tenant-saas"
slug: "/vi/docs/titan/recipes/multi-tenant-saas"
title: "SaaS đa khách thuê (Multi-tenant)"
description: "Cơ sở dữ liệu cô lập theo từng tenant (RLS), injection theo ngữ cảnh cho mỗi tenant, giới hạn tần suất theo phạm vi tenant."
locale: "vi"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# SaaS đa khách thuê (Multi-tenant) {#multi-tenant-saas}

Một backend SaaS trong đó một tiến trình phục vụ nhiều tenant và **không được phép** làm rò rỉ dữ liệu giữa họ. Ba thành phần nền tảng chịu tải chính giúp việc này vừa an toàn vừa thuận tiện:

1. **Bảo mật cấp hàng (Row-level security) trên cơ sở dữ liệu.** Mọi truy vấn đều tự động bị giới hạn trong phạm vi tenant hiện tại.
2. **Injection theo ngữ cảnh trong DI container.** Cùng một service token có thể phân giải ra các provider khác nhau theo từng tenant mà mã nguồn của bạn không cần biết.
3. **Giới hạn tần suất theo phạm vi tenant.** Các gói free / pro / enterprise được áp dụng theo từng tenant, không phải theo tiến trình.

Công thức này mở rộng từ [ngăn xếp dịch vụ API](./api-service.md) — hãy đọc tài liệu đó trước; các điểm khác biệt ở đây là những mẫu cô lập tenant được xếp lớp lên trên.

## Cấu trúc tổng quan {#shape}

- **Danh tính → tenant.** JWT mang theo `tenantId`; middleware xác thực sẽ thiết lập giá trị này trên ngữ cảnh yêu cầu (request context).
- **RLS ở mọi truy vấn.** `@Policy`, `@Filter`, `@Allow`, `@Deny` trên các repository giới hạn kết quả theo `tenantId`.
- **Phân giải theo từng tenant.** Một token `STORAGE` phân giải thành S3 cho các tenant enterprise, và ổ đĩa cục bộ cho gói miễn phí — cùng một mã nguồn, khác backend.
- **Giới hạn phân tầng.** Giới hạn tần suất của mỗi tenant phản ánh gói dịch vụ của họ.
- **Khóa cache theo từng tenant.** Khóa cache bao gồm tiền tố tenant để các lượt đọc không bao giờ lẫn sang tenant khác.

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
import { ContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt:     JWTService,
    private readonly context:                            ContextManager,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // `set` lives on the ContextProvider, not on the manager: the manager
      // selects and scopes providers, the provider holds the values.
      const ctx = this.context.getCurrentContext();
      ctx.set(TENANT_ID, claims.tenant_id as string);
      ctx.set(USER_TIER, claims.tier as string);
    }
    return next();
  }
}
```

Kết nối thành một middleware của Netron (hoặc trong transport adapter của bạn), để nó chạy trước mọi phương thức `@Service`.

## DI theo từng tenant — các provider nhận biết ngữ cảnh {#per-tenant-di--contextual-providers}

Mục tiêu: một token `STORAGE` duy nhất phân giải thành S3 cho các tenant enterprise và ổ đĩa cục bộ cho gói miễn phí — cùng một mã service, khác backend, không có các câu lệnh `if` rò rỉ vào logic nghiệp vụ.

`createContextAwareProvider` là một hàm trợ giúp định danh (identity helper) trên interface `ContextAwareProvider` — một đối tượng duy nhất có phương thức `provide(context)` và bộ kiểm tra tùy chọn `canProvide(context)` (`createContextAwareProvider` trong `packages/titan/src/nexus/context.ts`). **Không có** mảng `strategies` và **không có** khóa `factory`; việc phân nhánh nằm bên trong `provide`, và tenant được đọc từ `metadata` của ngữ cảnh phân giải:

```typescript
import { createContextAwareProvider, createToken }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = createContextAwareProvider<IStorage>({
  // `context` is the active ResolutionContext; read tenant from its metadata.
  provide(context) {
    const tenant = context.metadata?.['tenant'] as { id: string; tier: string } | undefined;
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
});
```

Tenant được đưa vào `context.metadata` vì `ContextManager.createResolutionContext` gộp `ContextProvider` đang hoạt động vào `metadata` (nhờ vậy `TENANT_ID` do middleware của bạn thiết lập, cùng với `ContextKeys.Tenant` tích hợp sẵn, đều hiển thị tại đó). Các lớp `ResolutionStrategy` tích hợp sẵn (`TenantStrategy`, v.v.) là một cơ chế **tách biệt** — `ContextManager.selectProvider()` sử dụng chúng để chọn giữa *nhiều* provider đã đăng ký; chúng không được truyền vào `createContextAwareProvider`.

Hãy phân giải `storageProvider` ở **`Scope.Request`** để callback `provide` chạy lại cho mỗi yêu cầu (một `Singleton` sẽ lưu cache backend của tenant đầu tiên cho tất cả mọi người). Xem [DI / Injection theo ngữ cảnh](../di/contextual-injection.md) để biết mô hình đầy đủ của provider nhận biết ngữ cảnh, `@InjectContext`, và cách viết một `ResolutionStrategy` tùy chỉnh.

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

Ngữ cảnh RLS được thiết lập bằng `rlsContext.runAsync(...)` (từ `@kysera/rls`) bao quanh truy vấn — hãy kết nối nó từ middleware xác thực của bạn để mọi yêu cầu đều chạy trong ngữ cảnh của tenant tương ứng:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Khi đó, mọi truy vấn thông thường qua `OrdersRepository` đều bị giới hạn theo tenant trong ngữ cảnh RLS đang hoạt động. `@BypassRLS` là lối thoát tường minh cho các thao tác liên tenant — mọi lần sử dụng đều cần được kiểm toán (audit).

> Việc thực thi RLS yêu cầu `rlsPlugin` của Kysera phải đang kích hoạt trên kết nối (thêm nó vào `kysera.plugins`). Các decorator `@Policy`/`@Filter`/`@Allow`/`@Deny` khai báo các quy tắc; plugin sẽ thực thi chúng.

## Khóa cache theo phạm vi tenant {#tenant-scoped-cache-keys}

Các callback `keyGenerator`/`tags` của `@Cacheable` nhận vào **các đối số của phương thức** (`(...args)`), chứ không phải một ngữ cảnh môi trường xung quanh. Vì vậy `tenantId` dùng làm tiền tố cho khóa phải có thể truy cập được từ các đối số — giao ước đơn giản nhất là truyền nó một cách tường minh:

```typescript
import { Cacheable, CacheInvalidate } from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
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

Các khóa cache được thêm tiền tố bằng `tenantId`; một lượt cache hit cho tenant A **không thể** bị trả về cho tenant B. (Nếu bạn muốn suy ra tenant từ ngữ cảnh yêu cầu thay vì tham số, hãy đọc nó từ `ContextManager` của nexus bên trong thân phương thức và tạo khóa bằng `keyPrefix` + một cache handle theo từng lời gọi thay vì dùng `keyGenerator`.)

## Giới hạn tần suất theo gói tenant {#tenant-tier-rate-limits}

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

Trong service của bạn. `@RateLimit` chỉ nhận một đối tượng tùy chọn; `keyGenerator` nhận các đối số của phương thức (không phải ngữ cảnh), và `tier` là một chuỗi tên gói. Truyền tenant (và gói đã phân giải của nó) làm đối số:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Decorator này cũng cần bộ giới hạn được inject dưới tên `__rateLimitService__` (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — xem tài liệu ngăn xếp dịch vụ API — nếu không nó sẽ âm thầm cho phép mọi yêu cầu đi qua.

## Lưu ý kết nối liên module {#cross-module-wiring-notes}

| Vấn đề | Chi tiết kết nối |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Lan truyền ngữ cảnh | Hai ngữ cảnh tách biệt: `ContextManager` của nexus (thiết lập trong middleware) cung cấp cho `ResolutionStrategy` + DI theo từng tenant; ngữ cảnh xác thực của `@kysera/rls` (thiết lập qua `rlsContext.runAsync`) cung cấp cho các quy tắc `@Filter`/`@Allow` của RLS. Các khóa cache/rate-limit lấy từ đối số phương thức |
| Bỏ qua RLS | `@BypassRLS` mang tính cấu trúc — mọi trường hợp sử dụng đều cần lý do giải trình bằng văn bản; đi kèm với nhật ký kiểm toán |
| Tiền tố khóa cache | Luôn gộp tenant vào `keyGenerator` (từ một đối số phương thức) — không bao giờ dùng khóa chỉ dựa trên một id thô |
| Cơ sở dữ liệu riêng cho từng tenant (nâng cao) | Để cô lập vật lý, đăng ký nhiều kết nối có tên (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + provider nhận biết ngữ cảnh chọn đúng kết nối |
| Khóa giới hạn tần suất | Khóa theo phạm vi tenant ngăn một tenant dùng cạn hạn mức của tenant khác |
| Các claim trong JWT | `tenantId` và `tier` phải là các claim đã được ký trên JWT — không thể để client tự cung cấp |
| Tính thuần khiết của strategy | `applies`/`select` của một `ResolutionStrategy` (và `provide` của một provider) phải là các hàm thuần khiết dựa trên ngữ cảnh — tác dụng phụ khiến chúng không thể kiểm thử và phụ thuộc vào thứ tự |

## Danh sách kiểm tra cho production {#production-checklist}

- [ ] **JWT mang theo `tenantId` và `tier` dưới dạng các claim đã ký** (không lấy từ header)
- [ ] **Mọi repository đều có `@Filter` cho phạm vi tenant** HOẶC có lý do chính đáng cho `@BypassRLS`
- [ ] **Mọi khóa cache đều bao gồm tiền tố tenant** — không có ngoại lệ
- [ ] **Các khóa giới hạn tần suất đều bao gồm tiền tố tenant** — tương tự
- [ ] **`STORAGE` (hoặc các provider phụ thuộc tenant khác) được phân giải theo từng yêu cầu** (phạm vi per-request) — một `Singleton` sẽ lưu cache thực thể của tenant đầu tiên cho tất cả mọi người
- [ ] **Các truy vấn liên tenant (luồng quản trị) được kiểm toán** — mọi lệnh gọi `@BypassRLS` đều được ghi nhật ký
- [ ] **Các khóa ngữ cảnh `TENANT_ID` và `USER_TIER` được định nghĩa tại một nơi duy nhất** và được import ở mọi nơi — lỗi chính tả ở khóa sẽ âm thầm phá vỡ cơ chế cô lập
- [ ] **Kiểm thử tích hợp bao phủ các nỗ lực truy cập chéo tenant** — khẳng định rằng các nỗ lực rò rỉ nhận được kết quả rỗng, chứ không có quyền truy cập

## Các phản mẫu đặc thù của multi-tenant {#anti-patterns-specific-to-multi-tenant}

- **Lưu cache không có tiền tố tenant.** Cache hit của tenant A trả về cho tenant B. Rất dễ bị bỏ sót khi review code; hãy phát hiện bằng một quy tắc lint bắt buộc `keyGenerator` trên `@Cacheable`.
- **Các provider nhận biết ngữ cảnh dạng `Singleton`.** Thực thể của tenant đầu tiên bị cache mãi mãi. Luôn dùng `Scope.Request`.
- **Kết nối cơ sở dữ liệu theo từng tenant không có giới hạn pool.** Một pod với 100 tenant × pool tối đa 20 = 2_000 kết nối; Postgres sẽ từ chối sau vài trăm kết nối.
- **`@BypassRLS` không có dấu vết kiểm toán.** Sử dụng một decorator kiểm toán theo phương thức để ghi nhật ký mọi lần gọi bỏ qua.
- **Lấy `tenantId` từ header.** Dễ dàng bị giả mạo. Luôn suy ra từ các JWT claim đã được ký.

## Xem thêm {#see-also}

- [Ngăn xếp dịch vụ API](./api-service.md) — nền tảng mà công thức này mở rộng
- [DI / Injection theo ngữ cảnh](../di/contextual-injection.md) — mẫu thiết kế nền tảng
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` cho các khóa theo từng tenant
- [`titan-ratelimit`](../modules/ratelimit.mdx) — các gói phân tầng
