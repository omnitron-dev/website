---
sidebar_position: 6
id: "vi/titan/di/contextual-injection"
slug: "/vi/docs/titan/di/contextual-injection"
title: "Tiêm theo ngữ cảnh"
description: "Phân giải các provider khác nhau dựa trên ngữ cảnh runtime — người dùng hiện tại, môi trường, feature flag, tenant."
locale: "vi"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "686bf7490f8d97fa"
---

# Tiêm theo ngữ cảnh {#contextual-injection}

Tiêm theo ngữ cảnh (contextual injection) cho phép một token duy nhất phân giải thành **các provider khác nhau** tùy thuộc vào ngữ cảnh runtime — người dùng hiện tại, tenant đang hoạt động, môi trường, hoặc một feature flag. Cùng một dependency, nhưng triển khai khác nhau, được chọn theo từng request hoặc từng scope.

Toàn bộ hệ thống con này nằm trong
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/titan/src/nexus/context.ts).
Nó gồm bốn thành phần chính:

- **`ContextProvider`** — một túi key/value chứa các giá trị ngữ cảnh
  (`get`/`set`/`has`/…), có cơ chế kế thừa theo chuỗi cha-con.
- **`ContextManager`** — quản lý `ContextProvider` đang hoạt động
  (được cô lập theo từng luồng bất đồng bộ thông qua `AsyncLocalStorage`) và registry
  chứa các chiến lược phân giải.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  khi nhận vào một mảng các provider ứng viên và một `ResolutionContext`, nó
  sẽ chọn ra một provider.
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

Ba kịch bản đều quy về bài toán "dependency này phụ thuộc vào việc ai đang yêu cầu":

1. **Multi-tenancy.** Tenant A sử dụng backend lưu trữ khác
   với tenant B.
2. **Feature flag.** Người dùng mới dùng bộ xử lý thanh toán mới;
   người dùng cũ dùng bộ xử lý kế thừa.
3. **Hành vi theo vai trò.** Quản trị viên thấy các truy vấn có ghi nhật ký kiểm toán; người dùng
   thường thấy các truy vấn thông thường.

Nếu không có tiêm theo ngữ cảnh, bạn sẽ phải viết
`if (tenant === 'X') { useA() } else { useB() }` ở mọi nơi tiêu thụ.
Tiêm theo ngữ cảnh chuyển quyết định đó vào bên trong container.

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
   `keys`/`toObject`/`createChild` đều là các phương thức trên chính đối tượng *đó*
   (interface `ContextProvider` trong `nexus/context.ts`).
2. **Việc chọn chiến lược là một lời gọi tường minh.** Một chiến lược không bao giờ chạy
   "tự động" trên một lời gọi `container.resolve(token)` đơn thuần. Đoạn mã đang giữ
   nhiều provider ứng viên cho một token sẽ gọi
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   hàm này duyệt qua các chiến lược đã đăng ký và trả về một provider
   (`ContextManager.selectProvider`). Trường `ResolutionContext.metadata` mà nó đọc được
   tạo bởi `createResolutionContext`, hàm này làm phẳng `ContextProvider`
   hiện tại thành một plain object thông qua `toObject()`
   (`createResolutionContext`).

Bốn khối xây dựng cơ bản:

- **`ContextProvider`** — túi key/value cho từng luồng thực thi.
- **`ContextKey<T>`** — khóa có kiểu dữ liệu cho một phần thông tin ngữ cảnh.
- **`ResolutionStrategy`** — ánh xạ `(candidate providers, context) →
  one provider`.
- **`ContextAwareProvider`** — một provider có giá trị được tính toán từ
  ngữ cảnh phân giải.

## Các chiến lược tích hợp sẵn {#built-in-strategies}

| Chiến lược              | Dữ liệu được đọc                   |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | Tenant id từ ngữ cảnh              |
| `RoleBasedStrategy`     | Vai trò của người dùng hiện tại    |
| `EnvironmentStrategy`   | `context.metadata['environment']` (được thiết lập thông qua `ContextKeys.Environment` — không tự động đọc `process.env.NODE_ENV`) |
| `FeatureFlagStrategy`   | Truy vấn feature flag              |

Các chiến lược này kết hợp với `ContextManager` để điều phối quá trình phân giải.

## Định nghĩa một context key {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` là một registry chứa các key được định nghĩa sẵn mà framework sử dụng
(xem mã nguồn để biết tập hợp chuẩn).

## Thiết lập ngữ cảnh cho từng request {#setting-context-per-request}

`ContextManager` sở hữu registry chiến lược và ngữ cảnh đang hoạt động.
Các phương thức truy cập key/value —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
nằm trên **`ContextProvider`** được trả về bởi `getCurrentContext()`,
vì vậy middleware xử lý request sẽ thông qua manager để thiết lập giá trị:

`ContextManager` không được tự động đăng ký làm provider của container; bạn cần đăng ký
một instance một cách tường minh hoặc gọi `getContextManager()` từ
`@omnitron-dev/titan/nexus`.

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

Để gắn một ngữ cảnh vào một luồng bất đồng bộ — giúp các request đồng thời không
nhìn thấy giá trị của nhau — hãy bọc hàm xử lý request trong
`runWithContext`. `ContextProvider` đang hoạt động được lưu trong một
frame của `AsyncLocalStorage`, vì vậy mọi lời gọi `getCurrentContext()` bên trong
callback (kể cả qua các `await`) đều thấy cùng một provider
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus `Container` giữ `ContextManager` riêng và một `ContextProvider` gốc.
> `container.getContext()` trả về provider đó và
> `container.withContext(fn)` chạy `fn` bên trong frame ngữ cảnh của container
> (`Container.getContext` / `Container.withContext`) — rất tiện lợi khi bạn kết nối
> ngữ cảnh bên ngoài tầng HTTP.

## Đầu-cuối: lựa chọn provider theo ngữ cảnh {#end-to-end-context-driven-provider-selection}

Dưới đây là vòng lặp đầy đủ, phản ánh bài kiểm thử tích hợp trong
`test/nexus/context/context.spec.ts`. Chúng ta nạp dữ liệu vào một ngữ cảnh
có phạm vi theo request, chạy hàm xử lý bên trong nó, dựng một `ResolutionContext`, và để
các chiến lược chọn ra provider phù hợp từ một mảng ứng viên:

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

Diễn giải từng bước `ContextManager.selectProvider`:

- `selectProvider` trả về ngay khi có 0 hoặc 1 ứng viên.
- Ngược lại, nó duyệt qua các chiến lược **theo thứ tự đăng ký**
  (mặc định là `environment`, rồi `feature-flag`, rồi `tenant`, rồi
  `role-based`) và gọi `applies(token, ctx)` trên từng chiến lược.
- Chiến lược đầu tiên có `applies` trả về `true` sẽ chạy
  `select(providers, ctx)`; nếu hàm đó trả về một provider truthy, provider đó
  sẽ thắng. Ở đây `EnvironmentStrategy.applies` là true (metadata có
  `environment`) và `select` của nó khớp với `provider.environment ===
  'production'`.
- Nếu không có chiến lược nào áp dụng (hoặc không chiến lược nào chọn được), nó lùi về
  `providers[0]`.

Vì `environment` được đăng ký đầu tiên, nó được ưu tiên hơn
`tenant` khi cả hai đều có thể khớp — thứ tự đăng ký là yếu tố phân định khi hòa.

## Xây dựng một provider nhận biết ngữ cảnh {#building-a-context-aware-provider}

`createContextAwareProvider` là một hàm hỗ trợ định danh trên
interface `ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` trong `nexus/context.ts`). Nó trả về nguyên vẹn đối số truyền vào; nhiệm vụ duy nhất của nó
là cung cấp cho bạn cấu trúc có kiểu dữ liệu rõ ràng. Callback `provide` nhận vào
`ResolutionContext` đang hoạt động và trả về giá trị (hoặc một Promise của giá trị đó);
hàm tùy chọn `canProvide` cho phép provider từ chối phục vụ một ngữ cảnh:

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

Mọi logic rẽ nhánh đều nằm bên trong `provide`; hãy đọc bất cứ thứ gì bạn cần từ
`context.metadata`, vốn đã được `createResolutionContext` điền từ
`ContextProvider` hiện tại thông qua `toObject()` — do đó một key được đặt là
`ContextKeys.Tenant` (tên `'tenant'`) có thể đọc tại
`context.metadata['tenant']`.

Đây là một cơ chế **tách biệt** với `ResolutionStrategy`. Một
context-aware provider tính toán ra *một* giá trị từ ngữ cảnh;
còn các chiến lược thì *chọn giữa nhiều* provider đã được tạo sẵn. Hãy dùng
context-aware provider khi giá trị đó rẻ để tính toán trực tiếp; hãy dùng
chiến lược (+ `selectProvider`) khi bạn có nhiều triển khai cụ thể cần lựa chọn.

## Kết hợp với các scope {#composition-with-scopes}

Các provider theo ngữ cảnh thường nằm trong scope `Request` — ngữ cảnh
thay đổi theo từng request, nên việc phân giải cũng cần như vậy. Một provider
theo ngữ cảnh ở scope `Singleton` sẽ chỉ phân giải một lần và lưu cache kết quả,
làm mất đi mục đích ban đầu.

| Scope         | Hành vi với ngữ cảnh                                          |
| ------------- | ------------------------------------------------------------- |
| `Singleton`   | Chiến lược chạy một lần ở lần phân giải đầu tiên; kết quả được cache vĩnh viễn |
| `Request`     | Chiến lược chạy một lần cho mỗi request; kết quả được cache trong phạm vi request |
| `Transient`   | Chiến lược chạy ở mỗi lần phân giải                            |

`Request` hầu như luôn là lựa chọn đúng. (Điều này giả định bạn đã
gắn `selectProvider`/`provide` vào một factory được đăng ký ở scope
đó — scope quyết định tần suất factory đó chạy lại, và factory là nơi
chiến lược hoặc hàm `provide` nhận biết ngữ cảnh được gọi.)

## Decorator `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` là một **parameter** decorator đánh dấu một tham số
của constructor (hoặc phương thức) để nhận vào một **giá trị** ngữ cảnh đơn lẻ,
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

Ở tầng dưới, decorator này chỉ ghi lại metadata: nó ghi key
vào một map `context:inject` đánh khóa theo chỉ số tham số, thông qua
`Reflect.defineMetadata('context:inject', …)` (decorator `InjectContext`).
Hiện tại cả `container.resolve()` lẫn bất kỳ tầng dịch vụ tích hợp nào của Titan đều chưa
tự động đọc metadata `'context:inject'` — hãy đọc nó trong custom factory hoặc
resolver của riêng bạn, hoặc gọi thẳng `getContextManager().getCurrentContext().get(key)`.

Hãy dùng nó một cách chừng mực. Việc kéo ngữ cảnh vào mã nghiệp vụ làm mờ ranh giới
mà tiêm theo ngữ cảnh hướng tới: lý tưởng nhất là một service được
trao đúng *triển khai* và không bao giờ tự mình kiểm tra ngữ cảnh.

## Chiến lược tùy chỉnh {#custom-strategies}

Triển khai `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— và đăng ký nó bằng `contextManager.registerStrategy(...)`:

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

`select` nhận vào **mảng** provider ứng viên và
`ResolutionContext`, rồi trả về provider được chọn. `applies` kiểm soát
việc chiến lược có chạy cho một token/ngữ cảnh cụ thể hay không.

`registerStrategy` đánh khóa các chiến lược theo `name`, vì vậy việc đăng ký một
chiến lược có tên trùng với chiến lược tích hợp sẵn sẽ thay thế chiến lược đó; hãy dùng một tên mới
để thêm vào cùng các chiến lược mặc định, hoặc gọi `unregisterStrategy('environment')`
để bỏ một chiến lược tích hợp sẵn. Các chiến lược mới đăng ký được nối vào cuối danh sách, nên chúng
được kiểm tra *sau* bốn chiến lược mặc định — thứ tự rất quan trọng vì
chiến lược đầu tiên vừa khớp `applies` vừa trả về được provider sẽ thắng
(đăng ký chiến lược và `selectProvider`).

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng contextual injection cho các quyết định tĩnh.** Nếu việc "chọn storage nào" được
  quyết định lúc khởi động, hãy dùng một provider thông thường (hoặc
  `EnvironmentStrategy` tại thời điểm đăng ký). Tiêm theo ngữ cảnh làm tăng
  chi phí ở runtime.
- **Đọc ngữ cảnh thủ công bên trong các service.** Mục đích của
  tiêm theo ngữ cảnh là đẩy quyết định vào chiến lược hoặc
  context-aware provider, không phải đưa vào logic nghiệp vụ.
- **Quên thiết lập ngữ cảnh.** Một chiến lược đọc `tenant` từ một
  ngữ cảnh chưa từng được thiết lập sẽ không có gì để đối chiếu, nên
  `selectProvider` sẽ lùi về `providers[0]`. Hãy đảm bảo middleware
  thiết lập ngữ cảnh chạy (bên trong `runWithContext`) trước khi quá trình lựa chọn
  diễn ra.
- **Chiến lược có tác dụng phụ (side effect).** Các chiến lược được truy vấn trong quá trình
  phân giải; chúng phải là các hàm thuần túy theo ngữ cảnh.
