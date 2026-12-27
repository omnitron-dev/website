---
sidebar_position: 2
id: "vi/titan/di/providers"
slug: "/vi/docs/titan/di/providers"
title: "Các Provider"
description: "Các loại provider mà Nexus hỗ trợ và những hàm trợ giúp để tạo chúng."
locale: "vi"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# Các Provider {#providers}

Một provider cho container biết *cách* tạo ra giá trị cho một token.
Nexus cung cấp bốn dạng cốt lõi cùng các biến thể bất đồng bộ / có điều kiện / đa phần tử (async / conditional / multi) — kèm theo các hàm trợ giúp để tạo ra chúng.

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

Đây là dạng mặc định. Container sẽ gọi `new` trên lớp đó, đồng thời phân giải các dependency trong constructor của nó trước.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Một `ClassProvider` cũng chấp nhận `condition` (một hàm vị từ kiểm tra ngữ cảnh) và `fallback` (provider sẽ dùng khi điều kiện không thỏa mãn). `async` và `timeout`/`retry` thuộc về `FactoryProvider`, không thuộc `ClassProvider`.

Trong Titan, đây chính là thứ mà `@Module({ providers: [ConsoleLogger] })` được chuyển đổi thành. Dạng truyền trực tiếp lớp là cách viết rút gọn:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Dùng khi: giá trị là một lớp do bạn kiểm soát và container có thể khởi tạo được nó.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Một giá trị đã được tạo sẵn. Container luôn trả về cùng một giá trị này mỗi lần phân giải.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Hoặc dùng qua hàm trợ giúp — lưu ý các hàm trợ giúp nhận vào token và trả về một tuple `[token, provider]` sẵn sàng để spread vào `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Dùng khi: giá trị là dữ liệu, một đối tượng bên ngoài hoặc một hằng số.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Một hàm được gọi một lần (theo từng phạm vi) để tạo ra giá trị. Hàm factory có thể tự khai báo các dependency của riêng nó thông qua `inject`.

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

Hàm factory có thể trả về một Promise; hãy khai báo với `async: true` hoặc sử dụng `resolveAsync` ở phía người gọi:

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

Dùng khi: giá trị đòi hỏi quá trình khởi tạo bất đồng bộ, logic khởi tạo phức tạp hoặc cần quyết định tại thời điểm chạy (runtime).

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tạo bí danh (alias) từ một token này sang một token khác. Khi phân giải token bí danh, kết quả trả về sẽ là bất kỳ giá trị nào mà token kia phân giải ra.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Dùng khi: bạn muốn hai token cùng trỏ tới một đối tượng — chẳng hạn các feature flag quyết định dùng bản triển khai nào, các lớp bọc trừu tượng hóa, hoặc chuyển đổi dần dần giữa hai interface.

## 5. MultiProvider — `multi: true` (hoặc `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Nhiều provider cùng đăng ký vào chung một multi-token. Khi phân giải sẽ trả về một mảng.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

Xem [Cơ chế Multi-injection](./multi-injection.md) để nắm rõ toàn bộ mẫu thiết kế này.

## Các provider có điều kiện — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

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

Hàm vị từ `condition` được chạy tại thời điểm phân giải dựa trên `ResolutionContext`; nếu nó trả về `false`, provider `fallback` sẽ được sử dụng. (`condition` và `fallback` là các trường hạng nhất trên mọi dạng provider — xem thêm tại `types.ts`.)

## Tóm tắt các tùy chọn của provider {#provider-options-summary}

| Tùy chọn     | Mặc định             | Tác dụng                                                                |
| ------------ | -------------------- | ----------------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Vòng đời — xem [Phạm vi (Scopes)](./scopes.md)                          |
| `inject`     | `[]`                 | Các token dùng làm tham số cho `useFactory` hoặc tham số constructor    |
| `multi`      | `false`              | Multi-injection — cho phép nhiều provider trên cùng một token           |
| `async`      | `false`              | Chỉ dành cho `FactoryProvider` — provider trả về một Promise            |
| `condition`  | —                    | Hàm vị từ kiểm tra ngữ cảnh; chuyển sang `fallback` khi trả về `false` |
| `fallback`   | —                    | Provider được dùng khi `condition` trả về `false`                       |

## Các hàm vị từ kiểm tra provider {#provider-predicates}

Các hàm vị từ trợ giúp phục vụ việc kiểm tra thông tin:

| Hàm                            | Nội dung kiểm tra                                     |
| ------------------------------ | ----------------------------------------------------- |
| `isConstructor(value)`         | Giá trị có phải là một constructor của lớp hay không? |
| `isAsyncProvider(provider)`    | Provider có tạo ra một Promise hay không?             |
| `isMultiProvider(provider)`    | Provider có được đăng ký với `multi: true` hay không? |
| `hasScope(provider)`           | Provider có khai báo scope tường minh hay không?      |

## Lựa chọn giữa các loại provider {#choosing-between-provider-types}

| Nếu bạn có …                                                 | Hãy dùng                         |
| ------------------------------------------------------------ | -------------------------------- |
| Một lớp bạn có thể gọi `new` trực tiếp                       | `useClass`                       |
| Một đối tượng dựng sẵn, giá trị literal hoặc hằng số         | `useValue`                       |
| Một hàm tạo ra giá trị (đồng bộ hoặc bất đồng bộ)            | `useFactory`                     |
| Một token cần ánh xạ giống hệt một token khác                | `useToken`                       |
| Nhiều thành phần đóng góp độc lập cho một bên tiêu thụ       | `multi: true`                    |
| Điều kiện dựa trên ngữ cảnh / cấu hình                       | `createConditionalProvider`      |

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng `useFactory` cho việc khởi tạo tầm thường.** Nếu hàm factory chỉ đơn giản là `() => new MyClass()`, hãy dùng `useClass`.
- **Dùng `useValue` cho trạng thái chia sẻ có thể thay đổi (mutable).** Một provider `useValue` luôn trả về *cùng một tham chiếu* mỗi lần gọi. Nếu các bên tiêu thụ chỉnh sửa nó, trạng thái đó sẽ bị thay đổi trên phạm vi toàn cục. Hãy bọc trạng thái có thể thay đổi vào bên trong một lớp.
- **Dùng provider bất đồng bộ trên các đường xử lý nóng (hot path).** Việc phân giải bất đồng bộ phải `await` một Promise ở mỗi lần gọi (theo từng scope). Hãy ưu tiên khởi tạo bất đồng bộ ngay từ đầu trong các lifecycle hook `onStart`.
