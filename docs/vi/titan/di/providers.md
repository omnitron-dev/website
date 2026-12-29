---
sidebar_position: 2
id: "vi/titan/di/providers"
slug: "/vi/docs/titan/di/providers"
title: "Các Provider"
description: "Các loại provider mà Nexus hỗ trợ cùng những hàm trợ giúp để khởi tạo chúng."
locale: "vi"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# Các Provider {#providers}

Một provider cho container biết *cách* tạo ra giá trị cho một token.
Nexus cung cấp bốn dạng cốt lõi cùng các biến thể async / có điều kiện (conditional) / đa giá trị (multi) — cũng như các hàm trợ giúp để tạo ra chúng.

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

Dạng mặc định. Container gọi `new` trên lớp đó, đồng thời phân giải các
dependency trong constructor trước.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Một `ClassProvider` cũng chấp nhận `condition` (một hàm vị từ kiểm tra ngữ cảnh) và
`fallback` (provider được sử dụng khi điều kiện không thỏa mãn). `async` và
`timeout`/`retry` thuộc về `FactoryProvider`, không thuộc về `ClassProvider`.

Trong Titan, đây là dạng mà `@Module({ providers: [ConsoleLogger] })`
được chuyển thành. Dạng truyền trực tiếp lớp là cách viết rút gọn:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Dùng khi: giá trị là một lớp do bạn kiểm soát và container có thể
khởi tạo được.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Một giá trị được tạo sẵn. Container trả về cùng một giá trị đó ở mọi lần phân giải.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Hoặc thông qua hàm trợ giúp — lưu ý các hàm trợ giúp nhận vào token và trả về một
tuple `[token, provider]` sẵn sàng để spread vào `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Dùng khi: giá trị là dữ liệu, một đối tượng bên ngoài hoặc một hằng số.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Một hàm được gọi một lần (theo từng scope) để tạo ra giá trị. Hàm factory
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
`resolveAsync` ở phía bên gọi:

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
khai báo `timeout` (tính bằng ms) và `retry`:

- Giá trị `timeout` dương sẽ giới hạn thời gian cho mỗi lần chạy factory — bao gồm cả các hàm thông thường
  trả về Promise ngay cả khi không có `async: true` (hãy đặt `async: true` cho
  các async factory được bọc lại để tránh vô tình gọi `resolve()` đồng bộ).
- Các dependency được inject sẽ được phân giải trước khi bộ đếm thời gian giới hạn bắt đầu: lần thử thứ 1
  tái sử dụng các dependency đã phân giải đó mà không phân giải lặp lại các transient, trong khi
  các lần thử lại tiếp theo sẽ phân giải mới các transient dependency. Quá trình khởi tạo chỉ chạy
  sau khi factory thành công, và các bộ đếm thời gian giới hạn được xóa ngay
  khi kết thúc.
- Hết thời gian chờ **không** hủy bỏ phần thân factory đang chạy — chỉ bật
  `retry` cho các factory an toàn khi chạy chồng chéo.
- `clearCache()` ngăn chặn các quá trình phân giải bất đồng bộ cũ để các factory đang chạy dở không thể
  ghi lại vào cache đã xóa trong khi vẫn giữ nguyên việc theo dõi hủy tài nguyên;
  `destroyInstances()` và `dispose()` sẽ từ chối các lượt khởi tạo đang chạy dở đến muộn bằng
  `ContainerDisposedError` và hủy các tài nguyên đến muộn chưa được nhận.

Dùng khi: giá trị cần thiết lập bất đồng bộ, logic khởi tạo
phức tạp hoặc quyết định tại thời điểm chạy.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tạo bí danh (alias) từ một token sang token khác. Khi phân giải bí danh, container trả về bất kỳ giá trị nào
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

Dùng khi: bạn muốn hai token cùng trỏ đến một đối tượng —
ví dụ như feature flag điều phối implementation nào được dùng, các lớp bọc trừu tượng,
hoặc chuyển đổi dần dần giữa hai interface.

## 5. MultiProvider — `multi: true` (hoặc `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Nhiều provider cùng đăng ký vào một multi-token. Sử dụng `resolveAll`
(hoặc `@InjectAll` from `@omnitron-dev/titan/decorators` trong constructor) để
phân giải tất cả thành một mảng (`container.resolve(VALIDATORS)` chỉ trả về
provider được đăng ký **đầu tiên** và ném ra `DependencyNotFoundError` nếu chưa có provider nào
được đăng ký):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Xem [Multi-injection](./multi-injection.md) để tìm hiểu đầy đủ mô hình này.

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

Hàm vị từ `condition` chạy tại thời điểm phân giải dựa trên
`ResolutionContext`; nếu nó trả về false thì provider `fallback` sẽ
được sử dụng. (`condition` và `fallback` là các trường hạng nhất trên mọi
dạng provider — xem `types.ts`.)

## Tóm tắt các tùy chọn của Provider {#provider-options-summary}

| Tùy chọn     | Mặc định             | Tác dụng                                                    |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Vòng đời — xem [Các Scope](./scopes.md)                     |
| `inject`     | `[]`                 | Các token cho tham số của `useFactory` hoặc tham số constructor |
| `multi`      | `false`              | Multi-injection — nhiều provider cho một token              |
| `async`      | `false`              | Chỉ dành cho `FactoryProvider` — provider tạo ra một Promise (chặn `resolve()` đồng bộ) |
| `timeout`    | —                    | Chỉ dành cho `FactoryProvider` — giới hạn thời gian mỗi lần thử tính bằng ms khi dùng `resolveAsync` (cũng giới hạn các Promise factory không đặt `async`) |
| `retry`      | —                    | Chỉ dành cho `FactoryProvider` — chính sách thử lại cho các async factory an toàn khi chạy chồng chéo dưới `resolveAsync` |
| `condition`  | —                    | Hàm vị từ theo ngữ cảnh; chuyển sang dùng `fallback` khi trả về false |
| `fallback`   | —                    | Provider được sử dụng khi `condition` trả về false          |

## Các hàm vị từ kiểm tra Provider {#provider-predicates}

Các hàm vị từ trợ giúp dùng để kiểm tra thông tin:

| Hàm                            | Kiểm tra điều gì                            |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Giá trị có phải là một class constructor không? |
| `isAsyncProvider(provider)`    | Provider có tạo ra một Promise không?       |
| `isMultiProvider(provider)`    | Provider có được đăng ký với `multi: true` không? |
| `hasScope(provider, scope)`    | `provider` có khai báo `Scope` được chỉ định (`provider.scope === scope`) không? |

## Lựa chọn giữa các loại provider {#choosing-between-provider-types}

| Nếu bạn có …                                                 | Sử dụng                          |
| ------------------------------------------------------------ | -------------------------------- |
| Một lớp mà bạn có thể `new` trực tiếp                        | `useClass`                       |
| Một đối tượng đã tạo sẵn, giá trị literal hoặc hằng số       | `useValue`                       |
| Một hàm tạo ra giá trị (đồng bộ hoặc bất đồng bộ)            | `useFactory`                     |
| Một token cần ánh xạ sang một token khác                     | `useToken`                       |
| Nhiều thành phần đóng góp độc lập cho cùng một consumer      | `multi: true`                    |
| Phụ thuộc điều kiện dựa trên ngữ cảnh / cấu hình             | `createConditionalProvider`      |

## Các phản mẫu (Anti-pattern) {#anti-patterns}

- **Dùng `useFactory` cho việc khởi tạo đơn giản.** Nếu factory chỉ là
  `() => new MyClass()`, hãy dùng `useClass`.
- **Dùng `useValue` cho trạng thái dùng chung có thể thay đổi.** Một `useValue` provider
  luôn trả về *cùng một tham chiếu* mỗi lần phân giải. Nếu các consumer thay đổi
  nó, trạng thái đó sẽ bị ảnh hưởng trên toàn cục. Hãy bọc trạng thái có thể thay đổi vào trong một lớp.
- **Dùng async provider trên các đường dẫn xử lý tần suất cao.** Việc phân giải bất đồng bộ sẽ phải chờ (await) một
  Promise ở mỗi lần gọi (theo từng scope). Hãy ưu tiên thiết lập bất đồng bộ sớm trong
  các lifecycle hook `onStart`.
