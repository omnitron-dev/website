---
sidebar_position: 1
id: "vi/titan/decorators/index"
slug: "/vi/docs/titan/decorators"
title: "Các Decorator"
description: "Tất cả các decorator đi kèm với Titan — công dụng, thời điểm sử dụng và đường dẫn import."
locale: "vi"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Các Decorator {#decorators}

Các decorator của Titan đến từ hai nguồn:

| Đường dẫn import                       | Phạm vi cung cấp                                            |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Bộ cốt lõi: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Bộ đầy đủ: toàn bộ các decorator ở trên cùng với `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, và các helper tạo decorator tùy chỉnh (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

Với mã nguồn hàng ngày, hãy import bộ cốt lõi từ entry chính. Chỉ dùng
subpath `/decorators` khi bạn cần các tiện ích bổ sung.

## Cấp lớp {#class-level}

### `@Module(options)` {#moduleoptions}

Đánh dấu một lớp là module. Nếu thiếu decorator này, lớp sẽ không được
module registry nhận diện.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Định nghĩa Module](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Đánh dấu một lớp có thể được resolve bởi DI. Container có thể khởi tạo lớp này;
các tham số constructor của nó sẽ được resolve như các dependency.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` đã bao hàm sẵn `@Injectable()`. Hãy dùng `@Injectable()` cho
các helper không phải service (repository, mapper, tiện ích nội bộ).

→ [Providers](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Đánh dấu một lớp là một Netron RPC service.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Định danh đầy đủ có dạng `name@version`. Giá trị `name` phải khớp với
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — chỉ gồm chữ cái Latinh, chữ số và
dấu chấm (dấu chấm dùng để phân tách namespace). Giá trị `version` phải là
semver hợp lệ nếu được cung cấp.

`@Service` đã bao hàm sẵn `@Injectable()`.

→ [Netron Services](../netron/services.md)

### Các cú pháp viết tắt cho Scope {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` và `Transient` cũng được re-export từ entry chính;
`Scoped` và `Request` nằm trong `/decorators`.

→ [Scopes](../di/scopes.md)

### `@Global()` {#global}

Đánh dấu một module là toàn cục (global) — các thành phần được export của nó sẽ khả dụng
với mọi module trong ứng dụng mà không cần import tường minh.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Chỉ dùng khi thật sự cần thiết. Chủ yếu dành cho hạ tầng của framework.

## Cấp phương thức — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Công khai một phương thức (hoặc thuộc tính) qua Netron. Đối tượng options có thể
chứa `auth`, `transports`, `readonly`, `holds`, và các slot chỉ lưu metadata
(`rateLimit`, `cache`, `audit`, `prefetch`). Các phương thức không có `@Public` vẫn
hiển thị trong tiến trình nhưng không thể gọi qua RPC.

> **Các trường được thực thi so với các trường chỉ lưu metadata:** Ở runtime, Netron thực thi `auth`,
> `transports`, `readonly`, và `holds` (`holds: true` loại trừ thời gian chờ long-poll
> khỏi cửa sổ đo độ trễ HTTP). Các trường `rateLimit`, `cache`, `audit`, và
> `prefetch` chỉ ghi lại Reflect metadata — Titan/Netron **không** tự động
> thực thi giới hạn tần suất (rate limiting), caching phản hồi, auditing, hay prefetching từ các
> trường này. Hãy sử dụng `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache`, hoặc middleware của Netron khi bạn cần thực thi ở runtime.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` mang tính chất **tự nguyện đăng ký (opt-in)**. Mặc định là nội bộ — các phương thức
chỉ dùng trong nội bộ tiến trình không nên âm thầm trở thành phương thức có thể gọi qua RPC
nếu không có quyết định rõ ràng.

Danh sách `transports` của một thành viên sẽ thu hẹp danh sách của chính service; nó không thể mở rộng
thêm. Nếu bỏ qua nghĩa là không giới hạn và `[]` sẽ từ chối mọi transport từ xa. Quy tắc tương tự
áp dụng cho cả phương thức lẫn thuộc tính, cả HTTP và persistent transport. Xem
[ranh giới transport](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` và một `@Auth(...)` tách biệt có thể kết hợp với nhau theo bất kỳ
thứ tự decorator nào; các tùy chọn transport không bao giờ xóa bỏ các yêu cầu xác thực/phân quyền.

### `@Auth(config)` {#authconfig}

Cấu hình xác thực và phân quyền cho một phương thức. Sử dụng
cùng với `@Public()` để tách biệt trách nhiệm rõ ràng hơn. Cấu trúc
của `AuthConfig`:

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

Policy framework (xem `BuiltInPolicies` trong
`@omnitron-dev/titan/netron/auth`) cung cấp sẵn các hàm tái sử dụng như
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission`, và các policy tương tự.

→ [Xác thực Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Ghi lại Reflect rate-limit metadata (`method:rateLimit`) trên một phương thức bằng
`RateLimitConfig` từ `@omnitron-dev/titan/netron/auth`:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` không có thuộc tính `limit` ở cấp cao nhất — giới hạn được cấu hình thông qua
`defaultTier` và `tiers` (mỗi `RateLimitTier` yêu cầu `name: string`).

> **Chỉ lưu metadata:** `@RateLimit` từ `@omnitron-dev/titan/decorators` chỉ
> gắn Reflect metadata; Netron **không** tự động thực thi nó trong quá trình
> điều phối (dispatch). Để thực thi giới hạn tần suất ở runtime, hãy dùng `TransportRequestLimiter` trên
> transport, middleware rate-limit HTTP của Netron, hoặc decorator bọc `@RateLimit`
> được export từ `@omnitron-dev/titan-ratelimit` (nhận `windowMs`
> thay vì `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Ghi lại Reflect cache metadata (`method:cache`) trên một phương thức:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Chỉ lưu metadata:** `@Cache` từ `@omnitron-dev/titan/decorators` **không**
> bọc hoặc cache bản thân lời gọi phương thức — nó chỉ lưu metadata cho các
> interceptor hoặc công cụ tùy chỉnh. Để caching thực sự, hãy inject `CacheService` từ
> `@omnitron-dev/titan-cache` hoặc dùng `@Memoize()` để memoise trong bộ nhớ theo từng instance.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` và `@Contract(contract)` {#validateschema-options-and-contractcontract}

Xác thực dữ liệu đầu vào (và tùy chọn cả đầu ra) dựa trên các Zod schema.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` là một decorator cấp **phương thức**. Nó nhận vào đối tượng tùy chọn `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`)
gồm các Zod schema — không phải một schema đơn lẻ, và không phải decorator cấp tham số.

Các export validation khác từ `@omnitron-dev/titan/decorators`: `ValidateInput`,
`ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`
(decorator cấp lớp), `contract` (builder), và `Contracts` (namespace chứa các
mẫu contract như `Contracts.crud(...)`).

→ [Validation](../validation/overview.md)

## Cấp phương thức — tiện ích {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoisation kết quả phương thức theo từng instance, sử dụng khóa là `JSON.stringify`
của các tham số. Chỉ lưu trong bộ nhớ; tồn tại cùng vòng đời với instance.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Thử lại phương thức khi thất bại với khoảng trễ **cố định** giữa các
lần thử. `attempts` mặc định là 3, `delay` mặc định là 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Để dùng exponential backoff và lọc theo điều kiện (predicate) trực tiếp dưới dạng decorator, hãy dùng
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` từ
`@omnitron-dev/titan/decorators`, hoặc kết hợp `computeBackoff` từ
`@omnitron-dev/titan/utils` với vòng lặp retry của riêng bạn. Xem
[Phục hồi / Thử lại](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Đánh dấu phương thức là đã lỗi thời (deprecated) và **ghi log cảnh báo ở mỗi lần gọi** (thông qua
`logger` / `_logger` / `log` của instance, hoặc dùng console warning dự phòng).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Các interceptor tiện ích bổ sung ở cấp phương thức (cùng với `TimeoutError`) được export từ
`@omnitron-dev/titan/decorators`. Khác với các decorator RPC chỉ lưu metadata, những decorator này
bọc trực tiếp `descriptor.value` ở runtime.

## Cấp tham số {#parameter-level}

### `@Inject(token)` {#injecttoken}

Chỉ định DI token cho tham số này. Bắt buộc đối với symbol
token và multi-token; tùy chọn đối với class token (tự động nhận diện
từ metadata của constructor).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Đánh dấu dependency là tùy chọn. Nếu không có provider nào được đăng ký,
tham số sẽ nhận giá trị `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Inject toàn bộ các provider được đăng ký với một multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Inject có điều kiện `token` khi `condition(context)` đúng, nếu không sẽ dùng
giá trị dự phòng `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Inject từ các nguồn cấu hình. `@Value` resolve thông qua một
cây cấu hình; `@InjectEnv` đọc từ `process.env`; `@InjectConfig` đọc
thông qua `ConfigService` (xem [Cấu hình](../configuration/overview.md)).

## Cấp thuộc tính {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Decorator cấp thuộc tính** (không phải decorator tham số constructor) dùng để định nghĩa một
lazy getter trên thuộc tính của lớp và resolve dependency ở lần truy cập đầu tiên.
Được dùng để phá vỡ các vòng phụ thuộc (circular dependencies).

→ [Circular Dependencies](../di/circular-dependencies.md)

## Các decorator vòng đời {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Đánh dấu các phương thức sẽ chạy trong các pha vòng đời `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Tương đương với việc implement các interface `OnInit` / `OnDestroy`. Xem
[Các decorator vòng đời](./lifecycle.md).

## Thứ tự của decorator {#decorator-order}

Phân biệt **decorator chỉ lưu metadata** với **interceptor bọc (wrapping interceptor)**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache`, và `@Validate` chỉ gọi
  `Reflect.defineMetadata(...)`. Xếp chồng chúng theo bất kỳ thứ tự nào cũng tạo ra
  metadata hoàn toàn giống nhau; thứ tự thực thi khi gọi được quyết định bởi request pipeline của Netron,
  không phải theo thứ tự khai báo.
- Các interceptor bọc được xây dựng bằng `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) bọc lấy
  `descriptor.value`, do đó lớp bọc ngoài cùng chạy đầu tiên khi đi vào và chạy sau cùng khi
  trả về.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Xem [Method Traits](./method-traits.md) để biết hướng dẫn về cách xếp chồng decorator.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gắn `@Public` cho phương thức private.** Phương thức private
  không được thiết kế để gọi từ bên ngoài; việc cho phép gọi qua RPC
  sẽ tạo ra rủi ro bảo mật.
- **Kỳ vọng `@RateLimit` hoặc `@Cache` từ `@omnitron-dev/titan/decorators`
  sẽ thực thi giới hạn hoặc caching ở runtime.** Chúng chỉ ghi Reflect metadata; hãy dùng
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` và
  `@omnitron-dev/titan-cache` để thực thi ở runtime.
- **Dùng `@Memoize` cho caching dùng chung giữa các instance.** Memoisation chỉ có hiệu lực
  trên từng instance. Để chia sẻ cache giữa nhiều lời gọi và nhiều instance, hãy inject
  `CacheService` từ `@omnitron-dev/titan-cache`.
- **Gắn decorator lên constructor.** Các decorator trên constructor không có
  tác dụng trong Titan — framework chỉ đọc các decorator ở cấp lớp,
  không đọc ở cấp constructor. Hãy chuyển metadata lên cấp lớp.
