---
sidebar_position: 2
id: "vi/titan/di/providers"
slug: "/vi/docs/titan/di/providers"
title: "Các loại Provider"
description: "Các kiểu provider mà Nexus hỗ trợ và những hàm trợ giúp để khởi tạo chúng."
locale: "vi"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Các Provider {#providers}

Một provider cho container biết *cách* tạo ra giá trị cho một token.
Nexus cung cấp bốn dạng cốt lõi cùng các biến thể bất đồng bộ / có điều kiện /
đa giá trị — và các hàm trợ giúp để tạo ra chúng.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

Dạng mặc định. Container gọi `new` trên lớp đó, sau khi đã
phân giải các dependency trong constructor trước.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Một `ClassProvider` cũng chấp nhận `condition` (một hàm kiểm tra ngữ cảnh) và
`fallback` (provider được dùng khi điều kiện không thỏa mãn). `async` và
`timeout`/`retry` thuộc về `FactoryProvider`, không thuộc `ClassProvider`.

Trong Titan, đây là dạng mà `@Module({ providers: [ConsoleLogger] })`
được chuyển đổi thành. Dạng truyền trực tiếp lớp là cách viết rút gọn:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Dùng khi: giá trị là một lớp do bạn kiểm soát và container có thể
tự khởi tạo được.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Một giá trị đã được tạo sẵn. Container trả về cùng một giá trị đó ở mọi lần phân giải.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Hoặc thông qua hàm trợ giúp — lưu ý rằng các hàm trợ giúp nhận vào token và trả về một
tuple `[token, provider]` sẵn sàng để spread vào `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Dùng khi: giá trị là dữ liệu, một đối tượng bên ngoài, hoặc một hằng số.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Một hàm được gọi một lần (theo mỗi scope) để tạo ra giá trị. Factory
có thể tự khai báo các dependency của mình thông qua `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

Factory có thể trả về một Promise; hãy khai báo với `async: true` hoặc sử dụng
`resolveAsync` ở phía người gọi:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Khi sử dụng `resolveAsync` (hoặc `resolveManyAsync`), một `FactoryProvider` cũng có thể
khai báo `timeout` (ms) và `retry`:

- Một giá trị `timeout` dương sẽ giới hạn thời gian cho mỗi lần thực thi factory — bao gồm cả các hàm thông thường
  trả về Promise ngay cả khi không có `async: true` (hãy đặt `async: true` trên
  các async factory được bọc để tránh vô tình gọi `resolve()` đồng bộ).
- Các dependency được inject sẽ được phân giải trước khi bộ đếm thời gian giới hạn bắt đầu: lần thử 1
  tái sử dụng các dependency đã phân giải đó mà không phân giải lại các transient dependency hai lần, trong khi
  các lần thử lại tiếp theo sẽ phân giải mới các transient dependency. Quá trình khởi tạo chỉ chạy
  sau khi factory thành công, và các bộ đếm thời gian giới hạn được xóa ngay lập tức
  khi hoàn tất.
- Việc hết thời gian chờ **không** hủy phần thân factory đang chạy — chỉ bật
  `retry` trên các factory an toàn khi chạy chồng chéo.
- `clearCache()` rào chắn các lượt phân giải bất đồng bộ đã cũ để các factory đang chạy dở không thể
  ghi lại vào cache đã xóa trong khi vẫn giữ nguyên việc theo dõi giải phóng tài nguyên;
  `destroyInstances()` và `dispose()` từ chối các lượt khởi tạo đang chạy dở đến muộn bằng
  `ContainerDisposedError` và giải phóng các tài nguyên chưa được nhận đến muộn.

Dùng khi: giá trị yêu cầu thiết lập bất đồng bộ, logic khởi tạo
phức tạp, hoặc quyết định tại thời điểm chạy.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Ánh xạ bí danh từ một token sang một token khác. Khi phân giải bí danh sẽ trả về
bất cứ thứ gì mà token kia phân giải ra.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Dùng khi: bạn muốn hai token trỏ đến cùng một đối tượng —
cờ tính năng quyết định implementation nào được dùng, lớp bọc trừu tượng,
chuyển đổi dần dần giữa hai interface.

## 5. MultiProvider — `multi: true` (hoặc `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Nhiều provider đăng ký vào cùng một multi-token. Sử dụng `resolveAll`
(hoặc `@InjectAll` từ `@omnitron-dev/titan/decorators` trong constructor) để
phân giải tất cả chúng thành một mảng (`container.resolve(VALIDATORS)` chỉ trả về
provider được đăng ký **đầu tiên** và ném ra `DependencyNotFoundError` nếu chưa có
provider nào được đăng ký):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Xem [Multi-injection](./multi-injection.md) để nắm mẫu thiết kế đầy đủ.

## Provider có điều kiện — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

Hàm kiểm tra `condition` chạy tại thời điểm phân giải dựa trên
`ResolutionContext`; nếu trả về false, provider `fallback` sẽ được
sử dụng. (`condition` và `fallback` là các trường hạng nhất trên mọi
dạng provider — xem `types.ts`.)

## Tóm tắt tùy chọn provider {#provider-options-summary}

| Tùy chọn     | Mặc định             | Tác dụng                                                    |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Vòng đời — xem [Scopes](./scopes.md)                        |
| `inject`     | `[]`                 | Các token cho tham số của `useFactory` hoặc constructor     |
| `multi`      | `false`              | Multi-injection — nhiều provider cho mỗi token              |
| `async`      | `false`              | Chỉ dành cho `FactoryProvider` — provider tạo ra Promise (chặn `resolve()` đồng bộ) |
| `timeout`    | —                    | Chỉ dành cho `FactoryProvider` — giới hạn thời gian mỗi lần thử (ms) khi dùng `resolveAsync` (cũng giới hạn cả các factory trả về Promise không gắn `async`) |
| `retry`      | —                    | Chỉ dành cho `FactoryProvider` — chính sách thử lại cho các async factory an toàn khi chạy chồng chéo dưới `resolveAsync` |
| `condition`  | —                    | Hàm kiểm tra ngữ cảnh; chuyển sang `fallback` khi trả về false |
| `fallback`   | —                    | Provider được dùng khi `condition` trả về false             |

## Các hàm kiểm tra provider {#provider-predicates}

Các hàm kiểm tra trợ giúp phục vụ việc tự kiểm (introspection):

| Hàm                            | Nội dung kiểm tra                           |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Giá trị có phải là constructor của một lớp không? |
| `isAsyncProvider(provider)`    | Provider có tạo ra một Promise không?       |
| `isMultiProvider(provider)`    | Provider có được đăng ký với `multi: true` không? |
| `hasScope(provider, scope)`    | `provider` có khai báo đúng `Scope` được chỉ định (`provider.scope === scope`) không? |

## Lựa chọn giữa các loại provider {#choosing-between-provider-types}

| Nếu bạn có …                                                 | Hãy dùng                         |
| ------------------------------------------------------------ | -------------------------------- |
| Một lớp có thể gọi `new` trực tiếp                           | `useClass`                       |
| Một đối tượng dựng sẵn, giá trị trực tiếp (literal), hoặc hằng số | `useValue`                       |
| Một hàm tạo ra giá trị (đồng bộ hoặc bất đồng bộ)            | `useFactory`                     |
| Một token cần phản chiếu sang một token khác                 | `useToken`                       |
| Nhiều thành phần đóng góp độc lập cho một nơi tiêu thụ       | `multi: true`                    |
| Có điều kiện dựa trên ngữ cảnh / cấu hình                    | `createConditionalProvider`      |

## Các anti-pattern cần tránh {#anti-patterns}

- **`useFactory` cho việc khởi tạo tầm thường.** Nếu factory chỉ đơn giản là
  `() => new MyClass()`, hãy dùng `useClass`.
- **`useValue` cho trạng thái chia sẻ có thể thay đổi.** Một provider `useValue`
  luôn trả về *cùng một tham chiếu* ở mọi lần gọi. Nếu các nơi tiêu thụ thay đổi
  nó, trạng thái đó sẽ bị thay đổi trên toàn cục. Hãy bọc trạng thái có thể thay đổi bên trong một lớp.
- **Các async provider trên đường dẫn nóng.** Việc phân giải bất đồng bộ phải `await`
  một Promise ở mỗi lần gọi (theo từng scope). Nên ưu tiên thiết lập bất đồng bộ chủ động trong
  các hook vòng đời `onStart`.

## Giải phóng tài nguyên và xóa cache {#disposal-and-cache-clearing}

`container.clearCache()` xóa cả các instance đã lưu trong cache của container lẫn
các mục `resolutionState.resolved` đang xử lý hiện tại mà không làm thay đổi
`scopedInstances` của container cha. Các lệnh gọi `container.dispose()` đồng thời theo dõi đồ thị
giải phóng đang hoạt động thông qua `AsyncLocalStorage`: các bên gọi độc lập sẽ chờ quá trình thu dọn hoàn tất
trước khi `LifecycleEvent.ContainerDisposed` được kích hoạt (có thể kiểm tra qua
`LifecycleManager.hasListeners(event)`), trong khi các lệnh gọi `dispose()` lồng nhau theo chu trình
sẽ trả về ngay lập tức thay vì gây deadlock.
