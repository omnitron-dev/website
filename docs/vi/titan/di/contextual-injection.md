---
sidebar_position: 6
id: "vi/titan/di/contextual-injection"
slug: "/vi/docs/titan/di/contextual-injection"
title: "Tiêm phụ thuộc theo ngữ cảnh"
description: "Phân giải các provider khác nhau dựa trên ngữ cảnh runtime — người dùng hiện tại, môi trường, feature flag, tenant."
locale: "vi"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "68ab158a7c82f6ab"
---

# Tiêm phụ thuộc theo ngữ cảnh {#contextual-injection}

Tiêm phụ thuộc theo ngữ cảnh (contextual injection) cho phép một token duy nhất phân giải thành **các provider khác nhau** tùy thuộc vào ngữ cảnh runtime — người dùng hiện tại, tenant đang hoạt động, môi trường hoặc một feature flag. Cùng một dependency nhưng có cách triển khai khác nhau, được lựa chọn theo từng request hoặc theo từng scope.

Toàn bộ phân hệ này nằm trong
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/titan/src/nexus/context.ts).
Nó bao gồm bốn thành phần chính:

- **`ContextProvider`** — một túi chứa cặp khóa/giá trị cho các giá trị ngữ cảnh
  (`get`/`set`/`has`/…), hỗ trợ kế thừa theo chuỗi cha.
- **`ContextManager`** — quản lý `ContextProvider` đang hoạt động
  (được cô lập theo từng luồng bất đồng bộ thông qua `AsyncLocalStorage`) và bộ đăng ký
  của các chiến lược phân giải.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  khi nhận vào một mảng provider ứng viên và một `ResolutionContext`, nó sẽ
  chọn ra một provider.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  một provider có giá trị được tính toán từ ngữ cảnh phân giải.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Khi nào bạn cần dùng {#when-you-need-it}

Ba kịch bản phổ biến đều quy về bài toán "dependency này phụ thuộc vào
ai đang yêu cầu":

1. **Đa thuê bao (Multi-tenancy).** Tenant A sử dụng backend lưu trữ khác
   với tenant B.
2. **Feature flag.** Người dùng mới dùng bộ xử lý thanh toán mới;
   người dùng cũ dùng bộ xử lý kế thừa.
3. **Hành vi theo vai trò.** Quản trị viên thấy các truy vấn có ghi nhật ký kiểm toán; người dùng
   thông thường chỉ thấy các truy vấn cơ bản.

Nếu không có tiêm phụ thuộc theo ngữ cảnh, bạn sẽ phải viết
`if (tenant === 'X') { useA() } else { useB() }` ở mọi nơi sử dụng.
Tiêm phụ thuộc theo ngữ cảnh chuyển phần quyết định đó vào bên trong container.

## Cách quá trình phân giải truyền ngữ cảnh {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Có hai điểm quan trọng về luồng này cần nắm rõ ngay từ đầu:

1. **Các giá trị ngữ cảnh nằm trên `ContextProvider`, không nằm trên
   `ContextManager`.** `ContextManager.getCurrentContext()` trả về
   `ContextProvider` đang hoạt động, và `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` đều là các phương thức trên *chính* đối tượng đó
   (interface `ContextProvider` trong `nexus/context.ts`).
2. **Việc chọn chiến lược là một lời gọi tường minh.** Một chiến lược không bao giờ chạy
   "tự động" chỉ với một lời gọi `container.resolve(token)` thông thường. Đoạn mã có
   nhiều provider ứng viên cho một token sẽ gọi
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   hàm này duyệt qua các chiến lược đã đăng ký và trả về một provider
   (`ContextManager.selectProvider`). Thuộc tính `ResolutionContext.metadata` mà nó đọc được
   tạo bởi `createResolutionContext`, hàm này làm phẳng `ContextProvider` hiện tại
   thành một plain object thông qua `toObject()`
   (`createResolutionContext`).

Bốn khối xây dựng cơ bản:

- **`ContextProvider`** — túi khóa/giá trị theo từng luồng thực thi.
- **`ContextKey<T>`** — khóa định kiểu (typed key) cho một mẩu thông tin ngữ cảnh.
- **`ResolutionStrategy`** — ánh xạ `(candidate providers, context) → one provider`.
- **`ContextAwareProvider`** — một provider có giá trị được tính toán từ
  ngữ cảnh phân giải.

## Các chiến lược tích hợp sẵn {#built-in-strategies}

| Chiến lược              | Dữ liệu được đọc                    |
| ----------------------- | ----------------------------------- |
| `TenantStrategy`        | Tenant id từ ngữ cảnh               |
| `RoleBasedStrategy`     | Vai trò của người dùng hiện tại     |
| `EnvironmentStrategy`   | `NODE_ENV` / môi trường theo cấu hình |
| `FeatureFlagStrategy`   | Truy vấn feature flag               |

Các chiến lược này kết hợp với `ContextManager` để điều khiển quá trình phân giải.

## Định nghĩa một context key {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` là một bộ đăng ký gồm các khóa được định nghĩa sẵn mà framework sử dụng
(xem mã nguồn để biết tập khóa chuẩn).

## Thiết lập ngữ cảnh cho từng request {#setting-context-per-request}

`ContextManager` quản lý bộ đăng ký chiến lược và ngữ cảnh đang
hoạt động. Các phương thức truy cập khóa/giá trị —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
nằm trên **`ContextProvider`** được trả về bởi `getCurrentContext()`,
vì vậy middleware xử lý request sẽ truy cập thông qua manager để thiết lập giá trị:

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Để gắn một ngữ cảnh vào một luồng bất đồng bộ — nhằm đảm bảo các request đồng thời không
nhìn thấy giá trị của nhau — hãy bọc trình xử lý request trong
`runWithContext`. `ContextProvider` đang hoạt động được lưu trong một
frame của `AsyncLocalStorage`, nên mọi lời gọi `getCurrentContext()` bên trong
callback (kể cả qua các `await`) đều nhìn thấy cùng một provider
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus `Container` giữ `ContextManager` riêng và một `ContextProvider`
> gốc. `container.getContext()` trả về provider đó và
> `container.withContext(fn)` chạy `fn` bên trong context frame của container
> (`Container.getContext` / `Container.withContext`) — rất tiện khi bạn kết nối
> ngữ cảnh bên ngoài tầng HTTP.

## Toàn trình: chọn provider theo ngữ cảnh {#end-to-end-context-driven-provider-selection}

Dưới đây là toàn bộ vòng lặp, mô phỏng theo bài kiểm thử tích hợp trong
`test/nexus/context/context.spec.ts`. Chúng ta nạp dữ liệu vào một ngữ cảnh
có phạm vi theo request, chạy một trình xử lý bên trong đó, tạo một `ResolutionContext` và để
các chiến lược chọn đúng provider từ một mảng ứng viên:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Diễn giải cách hoạt động của `ContextManager.selectProvider`:

- `selectProvider` sẽ kết thúc sớm khi có 0 hoặc 1 ứng viên.
- Ngược lại, nó duyệt các chiến lược **theo thứ tự đăng ký**
  (`environment`, rồi `feature-flag`, rồi `tenant`, rồi
  `role-based` theo mặc định) và gọi `applies(token, ctx)` trên từng chiến lược.
- Chiến lược đầu tiên có `applies` trả về `true` sẽ chạy
  `select(providers, ctx)`; nếu hàm đó trả về một provider hợp lệ (truthy), provider đó
  sẽ được chọn. Ở đây `EnvironmentStrategy.applies` trả về true (metadata có
  `environment`) và hàm `select` của nó khớp với `provider.environment === 'production'`.
- Nếu không có chiến lược nào áp dụng (hoặc không chọn được), nó sẽ quay về sử dụng
  `providers[0]`.

Vì `environment` được đăng ký đầu tiên, nó được ưu tiên hơn
`tenant` khi cả hai đều có thể khớp — thứ tự đăng ký là yếu tố phân định khi hòa.

## Xây dựng một provider nhận biết ngữ cảnh {#building-a-context-aware-provider}

`createContextAwareProvider` là một hàm trợ giúp định danh (identity helper) bọc quanh
interface `ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` trong `nexus/context.ts`). Nó trả về nguyên vẹn đối số truyền vào; nhiệm vụ duy nhất của nó
là cung cấp cho bạn đúng cấu trúc kiểu dữ liệu. Callback `provide` nhận vào
`ResolutionContext` đang hoạt động và trả về giá trị (hoặc một Promise chứa giá trị đó);
hàm tùy chọn `canProvide` cho phép một provider từ chối cung cấp trong một ngữ cảnh nhất định:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Mọi logic rẽ nhánh đều nằm bên trong `provide`; bạn có thể đọc bất cứ thứ gì cần thiết từ
`context.metadata`, dữ liệu được `createResolutionContext` nạp từ
`ContextProvider` hiện tại thông qua `toObject()` — vì vậy một khóa được đặt là
`ContextKeys.Tenant` (tên `'tenant'`) có thể đọc tại
`context.metadata['tenant']`.

Đây là một cơ chế **tách biệt** với `ResolutionStrategy`. Một
provider nhận biết ngữ cảnh tính toán ra *một* giá trị từ ngữ cảnh;
còn các chiến lược *lựa chọn giữa nhiều* provider đã được dựng sẵn. Hãy dùng
provider nhận biết ngữ cảnh khi giá trị dễ tính toán trực tiếp; hãy dùng
các chiến lược (+ `selectProvider`) khi bạn có nhiều bản triển khai cụ thể
để lựa chọn.

## Kết hợp với các scope {#composition-with-scopes}

Các provider theo ngữ cảnh thường nằm ở scope `Request` — ngữ cảnh
thay đổi theo từng request, nên quá trình phân giải cũng cần như vậy. Một provider theo ngữ cảnh ở scope `Singleton`
sẽ chỉ phân giải một lần rồi lưu cache kết quả, làm mất đi
mục đích ban đầu.

| Scope       | Hành vi với ngữ cảnh                                               |
| ----------- | ------------------------------------------------------------------ |
| `Singleton` | Chiến lược chạy một lần khi phân giải đầu tiên; kết quả được cache mãi mãi |
| `Request`   | Chiến lược chạy một lần cho mỗi request; kết quả được cache trong suốt request |
| `Transient` | Chiến lược chạy lại ở mỗi lần phân giải                            |

`Request` gần như luôn là lựa chọn đúng đắn. (Điều này giả định bạn đã
gắn `selectProvider`/`provide` vào một factory được đăng ký ở scope đó
— scope quy định tần suất factory đó chạy lại, và factory chính là nơi
chiến lược hoặc hàm `provide` nhận biết ngữ cảnh được gọi.)

## Decorator `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` là một **parameter** decorator đánh dấu một
tham số của constructor (hoặc phương thức) để nhận một **giá trị** ngữ cảnh duy nhất,
được xác định bởi `ContextKey` của nó — nó không tiêm
`ContextManager`:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Ở tầng bên dưới, decorator này chỉ ghi lại metadata: nó lưu khóa
vào một map `context:inject` được đánh chỉ mục theo vị trí tham số, thông qua
`Reflect.defineMetadata('context:inject', …)` (decorator `InjectContext`).
Runtime tích hợp sẽ đọc metadata đó và cung cấp
`getCurrentContext().get(key)` cho tham số được đánh dấu. (Lời gọi
`container.resolve()` thuần túy không tự diễn giải `context:inject` —
nó được xử lý bởi tầng service khi khởi tạo instance.)

Hãy sử dụng tính năng này một cách tiết chế. Việc kéo ngữ cảnh trực tiếp vào mã nghiệp vụ sẽ làm mờ ranh giới
mà tiêm phụ thuộc theo ngữ cảnh hướng tới: lý tưởng nhất là một service được
trao đúng *bản triển khai* cần thiết và không bao giờ phải tự kiểm tra ngữ cảnh.

## Chiến lược tùy chỉnh {#custom-strategies}

Triển khai `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— và đăng ký nó với `contextManager.registerStrategy(...)`:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` nhận vào **mảng** các provider ứng viên và
`ResolutionContext`, rồi trả về provider được chọn. `applies` đóng vai trò cổng kiểm tra
xem chiến lược có chạy cho một token/ngữ cảnh cụ thể hay không.

`registerStrategy` đánh khóa các chiến lược theo `name`, vì vậy việc đăng ký một
chiến lược có tên trùng với chiến lược tích hợp sẵn sẽ thay thế chiến lược đó; hãy dùng một tên mới
để bổ sung song song với các chiến lược mặc định, hoặc gọi `unregisterStrategy('environment')`
để gỡ bỏ một chiến lược tích hợp sẵn. Các chiến lược mới đăng ký được nối vào cuối danh sách, nên chúng
được kiểm tra *sau* bốn chiến lược mặc định — thứ tự rất quan trọng vì
chiến lược đầu tiên vừa thỏa `applies` vừa trả về một provider sẽ thắng
(đăng ký chiến lược và `selectProvider`).

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng ngữ cảnh cho các quyết định tĩnh.** Nếu việc "chọn loại lưu trữ nào" được
  quyết định lúc khởi động, hãy dùng một provider thông thường (hoặc
  `EnvironmentStrategy` tại thời điểm đăng ký). Cơ chế theo ngữ cảnh sẽ tốn thêm
  chi phí tại runtime.
- **Đọc ngữ cảnh thủ công bên trong các service.** Mục tiêu của
  tiêm phụ thuộc theo ngữ cảnh là đẩy phần quyết định vào một chiến lược hoặc
  provider nhận biết ngữ cảnh, chứ không phải đặt vào logic nghiệp vụ.
- **Quên thiết lập ngữ cảnh.** Một chiến lược đọc `tenant` từ một
  ngữ cảnh chưa từng được thiết lập sẽ không có gì để đối chiếu, vì vậy
  `selectProvider` sẽ quay về `providers[0]`. Hãy đảm bảo middleware
  thiết lập ngữ cảnh chạy (bên trong `runWithContext`) trước khi quá trình chọn lựa
  diễn ra.
- **Chiến lược có tác dụng phụ (side effects).** Các chiến lược được truy vấn trong quá trình
  phân giải; chúng phải là các hàm thuần túy (pure function) dựa trên ngữ cảnh.
