---
sidebar_position: 2
id: "vi/titan/di/providers"
slug: "/vi/docs/titan/di/providers"
title: "Các Provider"
description: "Các kiểu provider mà Nexus hiểu và những hàm trợ giúp để tạo ra chúng."
locale: "vi"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Các Provider {#providers}

Một provider cho container biết *cách* tạo ra giá trị cho một token.
Nexus cung cấp bốn dạng cốt lõi cùng các biến thể bất đồng bộ / có điều kiện / đa giá trị (multi) — và các hàm trợ giúp để tạo ra chúng.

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

Dạng mặc định. Container sẽ gọi `new` trên lớp đó, sau khi phân giải các dependency trong constructor trước.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Một `ClassProvider` cũng chấp nhận `condition` (một predicate theo ngữ cảnh) và
`fallback` (provider được dùng khi điều kiện không thỏa mãn). `async` và
`timeout`/`retry` thuộc về `FactoryProvider`, không thuộc `ClassProvider`.

Trong Titan, đây là dạng mà `@Module({ providers: [ConsoleLogger] })`
được chuyển đổi thành. Dạng chỉ truyền tên lớp là cách viết rút gọn:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Khi nào nên dùng: giá trị là một lớp do bạn kiểm soát và container có thể
khởi tạo được.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Một giá trị đã được tạo sẵn. Container sẽ trả về cùng một giá trị đó ở mọi lần phân giải.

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

Khi nào nên dùng: giá trị là dữ liệu, một đối tượng từ bên ngoài, hoặc một hằng số.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Một hàm được gọi một lần (theo từng scope) để tạo ra giá trị. Factory
có thể khai báo các dependency riêng của nó thông qua `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

Factory có thể trả về một Promise; hãy khai báo với `async: true` hoặc sử dụng
`resolveAsync` ở phía gọi:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Khi sử dụng `resolveAsync` (hoặc `resolveManyAsync`), một `FactoryProvider` cũng có thể
khai báo `timeout` (ms) và `retry`:

- Một giá trị `timeout` dương sẽ giới hạn thời gian cho mỗi lần thực thi factory — bao gồm cả các hàm thông thường
  trả về Promise ngay cả khi không đặt `async: true` (hãy đặt `async: true` trên
  các async factory được bọc lại để tránh vô tình gọi `resolve()` đồng bộ).
- Các dependency được inject sẽ được phân giải trước khi bộ đếm thời gian giới hạn bắt đầu: lần thử thứ 1
  tái sử dụng các dependency đã phân giải đó mà không phân giải lại các transient dependency hai lần, trong khi
  các lần thử lại (retry) tiếp theo sẽ phân giải các transient dependency mới. Quá trình khởi tạo chỉ chạy
  sau khi factory thành công, và bộ đếm thời gian giới hạn sẽ được xóa ngay
  khi Promise kết thúc (settled).
- Hết thời gian chờ (timeout) **không** hủy phần thân factory đang chạy — chỉ bật
  `retry` trên các factory an toàn khi chạy chồng chéo.
- `clearCache()` chặn các lần phân giải bất đồng bộ cũ để các factory đang chạy dở không thể
  ghi lại vào cache đã xóa trong khi vẫn giữ nguyên việc theo dõi hủy tài nguyên (disposal tracking);
  `destroyInstances()` và `dispose()` sẽ từ chối các lượt khởi tạo đang chạy dở đến muộn bằng lỗi
  `ContainerDisposedError` và hủy các tài nguyên đến muộn chưa được tiếp nhận.

Khi nào nên dùng: giá trị cần thiết lập bất đồng bộ, logic khởi tạo
phức tạp, hoặc quyết định tại thời điểm chạy (runtime).

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tạo bí danh (alias) từ một token này sang một token khác. Khi phân giải bí danh sẽ trả về bất cứ thứ gì
mà token kia phân giải ra.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Khi nào nên dùng: bạn muốn hai token cùng trỏ tới một đối tượng —
chẳng hạn như feature flag chọn implementation nào được dùng, các lớp bọc trừu tượng,
hoặc chuyển đổi dần giữa hai interface.

## 5. MultiProvider — `multi: true` (hoặc `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Nhiều provider cùng đăng ký cho một multi-token. Sử dụng `resolveAll`
(hoặc `@InjectAll` từ `@omnitron-dev/titan/decorators` trong constructor) để
phân giải tất cả chúng dưới dạng một mảng (`container.resolve(VALIDATORS)` chỉ trả về
provider được đăng ký **đầu tiên** và ném ra `DependencyNotFoundError` nếu chưa có
provider nào được đăng ký):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Xem [Multi-injection](./multi-injection.md) để biết mẫu thiết kế đầy đủ.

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

Predicate `condition` chạy tại thời điểm phân giải dựa trên
`ResolutionContext`; nếu trả về false, provider `fallback` sẽ được
sử dụng. (`condition` và `fallback` là các trường hạng nhất trên mọi
dạng provider — xem `types.ts`.)

## Tóm tắt các tùy chọn provider {#provider-options-summary}

| Tùy chọn     | Mặc định             | Tác dụng                                                    |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Vòng đời — xem [Các Scope](./scopes.md)                     |
| `inject`     | `[]`                 | Các token cho tham số của `useFactory` hoặc tham số constructor |
| `multi`      | `false`              | Multi-injection — nhiều provider cho mỗi token              |
| `async`      | `false`              | Chỉ dành cho `FactoryProvider` — provider tạo ra Promise (chặn `resolve()` đồng bộ) |
| `timeout`    | —                    | Chỉ dành cho `FactoryProvider` — giới hạn thời gian cho mỗi lần thử tính bằng ms khi dùng `resolveAsync` (cũng giới hạn cả các Promise factory không đặt `async`) |
| `retry`      | —                    | Chỉ dành cho `FactoryProvider` — chính sách thử lại cho các async factory an toàn khi chạy chồng chéo dưới `resolveAsync` |
| `condition`  | —                    | Predicate theo ngữ cảnh; chuyển sang dùng `fallback` khi trả về false |
| `fallback`   | —                    | Provider được sử dụng khi `condition` trả về false          |

## Các hàm predicate cho provider {#provider-predicates}

Các hàm predicate trợ giúp để kiểm tra thông tin (introspection):

| Hàm                            | Kiểm tra điều gì                            |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Giá trị có phải là một constructor của lớp không? |
| `isAsyncProvider(provider)`    | Provider có tạo ra một Promise không?       |
| `isMultiProvider(provider)`    | Provider có được đăng ký với `multi: true` không? |
| `hasScope(provider, scope)`    | `provider` có khai báo `Scope` được chỉ định (`provider.scope === scope`) không? |

## Lựa chọn giữa các kiểu provider {#choosing-between-provider-types}

| Nếu bạn có …                                                 | Hãy dùng                         |
| ------------------------------------------------------------ | -------------------------------- |
| Một lớp mà bạn có thể gọi `new` trực tiếp                    | `useClass`                       |
| Một đối tượng tạo sẵn, giá trị literal, hoặc hằng số         | `useValue`                       |
| Một hàm tạo ra giá trị (đồng bộ hoặc bất đồng bộ)            | `useFactory`                     |
| Một token cần phản chiếu (mirror) token khác                 | `useToken`                       |
| Nhiều đóng góp độc lập cho cùng một bên tiêu thụ             | `multi: true`                    |
| Có điều kiện dựa trên ngữ cảnh / cấu hình                    | `createConditionalProvider`      |

## Các anti-pattern {#anti-patterns}

- **Dùng `useFactory` cho việc khởi tạo đơn giản.** Nếu factory chỉ là
  `() => new MyClass()`, hãy dùng `useClass`.
- **Dùng `useValue` cho trạng thái dùng chung có thể thay đổi (mutable).** Một `useValue` provider
  luôn trả về *cùng một tham chiếu* ở mọi lần gọi. Nếu các bên tiêu thụ thay đổi
  giá trị đó, trạng thái sẽ bị ảnh hưởng trên toàn cục. Hãy bọc trạng thái có thể thay đổi vào trong một lớp.
- **Dùng async provider trong các hot path.** Việc phân giải bất đồng bộ sẽ phải `await` một
  Promise ở mỗi lần gọi (theo từng scope). Hãy ưu tiên thiết lập bất đồng bộ sớm (eager) trong
  các lifecycle hook `onStart`.

## Hủy tài nguyên và xóa cache {#disposal-and-cache-clearing}

`container.clearCache()` xóa cả các instance đã lưu trong cache của container lẫn
các mục `resolutionState.resolved` đang trong quá trình thực thi (in-flight) hiện tại mà không làm thay đổi
`scopedInstances` của container cha. Các lệnh gọi `container.dispose()` đồng thời theo dõi đồ thị
hủy tài nguyên đang hoạt động thông qua `AsyncLocalStorage`: các bên gọi độc lập sẽ chờ toàn bộ quá trình dọn dẹp hoàn tất
trước khi `LifecycleEvent.ContainerDisposed` được kích hoạt (có thể kiểm tra qua
`LifecycleManager.hasListeners(event)`), trong khi các lệnh gọi `dispose()` lồng nhau theo vòng tròn
sẽ trả về ngay lập tức thay vì gây deadlock.
