---
sidebar_position: 2
id: "vi/titan/di/providers"
slug: "/vi/docs/titan/di/providers"
title: "Các Provider"
description: "Các loại provider mà Nexus hỗ trợ và các hàm helper để tạo chúng."
locale: "vi"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Các Provider {#providers}

Một provider cho container biết *cách* tạo ra giá trị cho một token.
Nexus cung cấp bốn dạng cốt lõi cùng với các biến thể async / conditional / multi
— cũng như các hàm helper tạo ra chúng.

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

Dạng mặc định. Container gọi `new` trên class đó, đồng thời phân giải các
dependency trong constructor của nó trước.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Một `ClassProvider` cũng chấp nhận `condition` (một hàm kiểm tra ngữ cảnh) và
`fallback` (một provider được dùng khi điều kiện không thỏa mãn). `async` và
`timeout`/`retry` thuộc về `FactoryProvider`, không phải `ClassProvider`.

Trong Titan, đây chính là dạng mà `@Module({ providers: [ConsoleLogger] })`
được chuyển đổi thành. Dạng truyền trực tiếp class là cách viết rút gọn:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Khi nào dùng: giá trị là một class do bạn kiểm soát và container có thể
khởi tạo được.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Một giá trị đã được tạo sẵn. Container luôn trả về cùng một giá trị đó ở mỗi lần phân giải.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Hoặc thông qua helper — lưu ý các helper nhận vào token và trả về một
tuple `[token, provider]` sẵn sàng để spread vào `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Khi nào dùng: giá trị là dữ liệu, một đối tượng từ bên ngoài, hoặc một hằng số.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Một hàm được gọi một lần (theo từng scope) để tạo ra giá trị. Hàm factory
có thể tự khai báo các dependency của riêng nó thông qua `inject`.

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

Hàm factory có thể trả về một Promise; hãy khai báo với `async: true` hoặc dùng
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

Khi nào dùng: giá trị cần khởi tạo bất đồng bộ, logic khởi tạo phức tạp,
hoặc quyết định tại thời điểm chạy.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tạo bí danh (alias) từ một token sang token khác. Phân giải alias sẽ trả về bất cứ
giá trị nào mà token kia phân giải được.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Khi nào dùng: bạn muốn hai token cùng trỏ tới một đối tượng —
các feature flag quyết định bản cài đặt nào được dùng, các lớp bọc trừu tượng,
hoặc chuyển đổi dần giữa hai interface.

## 5. MultiProvider — `multi: true` (hoặc `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Nhiều provider cùng đăng ký cho một multi-token. Hãy dùng `resolveAll`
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

Hàm kiểm tra `condition` chạy tại thời điểm phân giải dựa trên
`ResolutionContext`; nếu nó trả về false thì provider `fallback` sẽ được
sử dụng. (`condition` và `fallback` là các trường cấp một trên mọi
dạng provider — xem `types.ts`.)

## Tóm tắt các tùy chọn của provider {#provider-options-summary}

| Tùy chọn     | Mặc định             | Tác dụng                                                    |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Vòng đời — xem [Scopes](./scopes.md)                        |
| `inject`     | `[]`                 | Các token cho tham số của `useFactory` hoặc tham số constructor |
| `multi`      | `false`              | Multi-injection — nhiều provider cho một token              |
| `async`      | `false`              | Chỉ dành cho `FactoryProvider` — provider trả về một Promise |
| `condition`  | —                    | Hàm kiểm tra ngữ cảnh; chuyển sang `fallback` khi trả về false |
| `fallback`   | —                    | Provider được dùng khi `condition` trả về false             |

## Các hàm kiểm tra provider {#provider-predicates}

Các hàm helper kiểm tra dùng cho introspection:

| Hàm                            | Kiểm tra điều gì                            |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Giá trị có phải là một class constructor?   |
| `isAsyncProvider(provider)`    | Provider có trả về một Promise?             |
| `isMultiProvider(provider)`    | Có được đăng ký với `multi: true`?          |
| `hasScope(provider, scope)`    | `provider` có khai báo `Scope` được chỉ định (`provider.scope === scope`)? |

## Lựa chọn giữa các loại provider {#choosing-between-provider-types}

| Nếu bạn có …                                                 | Hãy dùng                         |
| ------------------------------------------------------------ | -------------------------------- |
| Một class bạn có thể `new` trực tiếp                         | `useClass`                       |
| Một đối tượng tạo sẵn, literal, hoặc hằng số                 | `useValue`                       |
| Một hàm tạo ra giá trị (đồng bộ hoặc bất đồng bộ)            | `useFactory`                     |
| Một token cần ánh xạ sang token khác                         | `useToken`                       |
| Nhiều thành phần đóng góp độc lập cho một bên tiêu thụ       | `multi: true`                    |
| Điều kiện dựa trên ngữ cảnh / cấu hình                       | `createConditionalProvider`      |

## Các anti-pattern cần tránh {#anti-patterns}

- **`useFactory` cho việc khởi tạo đơn giản.** Nếu factory chỉ là
  `() => new MyClass()`, hãy dùng `useClass`.
- **`useValue` cho trạng thái dùng chung có thể thay đổi.** Một `useValue` provider
  luôn trả về *cùng một tham chiếu* ở mỗi lần. Nếu các bên tiêu thụ chỉnh sửa
  nó, trạng thái đó sẽ mang tính toàn cục. Hãy bọc trạng thái có thể thay đổi trong một class.
- **Các async provider trên hot path.** Việc phân giải bất đồng bộ phải await một
  Promise trên mỗi lần gọi (theo từng scope). Hãy ưu tiên khởi tạo bất đồng bộ ngay từ đầu trong
  các lifecycle hook `onStart`.
