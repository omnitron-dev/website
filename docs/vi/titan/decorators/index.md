---
sidebar_position: 1
id: "vi/titan/decorators/index"
slug: "/vi/docs/titan/decorators"
title: "Các Decorator"
description: "Mọi decorator mà Titan cung cấp — công dụng, thời điểm sử dụng và cách import."
locale: "vi"
canonicalId: "titan/decorators/index"
canonicalSha256: "cf2d63b2190b7d89"
---

# Các Decorator {#decorators}

Các decorator của Titan được cung cấp từ hai đường dẫn:

| Đường dẫn import | Phạm vi |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan` | Bộ lõi: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators` | Bộ đầy đủ: toàn bộ các decorator ở trên cùng với `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, và các hàm trợ giúp tạo decorator tùy chỉnh (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — lưu ý `CustomDecoratorConfig.hooks.onResolve` chưa được triển khai ở runtime trong `v0.4.46`) |

Với mã nguồn hằng ngày, hãy import bộ lõi từ entry point chính. Chỉ dùng
subpath `/decorators` khi bạn cần các decorator mở rộng.

## Cấp độ class {#class-level}

### `@Module(options)` {#moduleoptions}

Đánh dấu một class là một module. Nếu không có decorator này, class sẽ không
hiển thị trong module registry.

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

Đánh dấu một class có thể được giải quyết qua DI. Container có thể khởi tạo nó;
các tham số trong constructor của nó sẽ được giải quyết dưới dạng các dependency.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` đã ngầm định `@Injectable()`. Hãy dùng `@Injectable()` cho các lớp
hỗ trợ không phải service (repository, mapper, tiện ích nội bộ).

→ [Các Provider](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Đánh dấu một class là một Netron RPC service.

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

Định danh đầy đủ có dạng `name@version`. Tên phải khớp với
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — chỉ gồm chữ cái Latinh, chữ số và
dấu chấm (dấu chấm dùng để phân tách namespace). Nếu có truyền version, giá trị
đó phải là semver hợp lệ.

`@Service` ngầm định `@Injectable()`.

→ [Các Netron Service](../netron/services.md)

### Các decorator viết tắt cho scope {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` và `Transient` cũng được re-export từ entry point chính;
`Scoped` và `Request` nằm trong `/decorators`.

→ [Phạm vi (Scopes)](../di/scopes.md)

### `@Global()` {#global}

Đánh dấu một module là toàn cục — các thành phần export của nó sẽ khả dụng cho
mọi module trong ứng dụng mà không cần import tường minh.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Hãy sử dụng một cách tiết chế. Chỉ dành cho hạ tầng framework.

## Cấp độ phương thức — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Công khai một phương thức (hoặc thuộc tính) qua Netron. Đối tượng tùy chọn có thể
chứa `auth`, `transports`, `readonly`, `holds`, và các trường chỉ lưu metadata
(`rateLimit`, `cache`, `audit`, `prefetch`). Các phương thức không có `@Public`
vẫn dùng được nội bộ trong tiến trình nhưng không thể gọi qua RPC.

> **Các trường được thực thi vs. các trường chỉ lưu metadata:** Ở runtime, Netron
> thực thi `auth`, `transports`, `readonly`, và `holds` (`holds: true` loại trừ
> thời gian chờ long-poll khỏi cửa sổ độ trễ HTTP). Các trường `rateLimit`,
> `cache`, `audit`, và `prefetch` chỉ ghi nhận metadata cho Reflect — Titan/Netron
> **không** tự động thực thi giới hạn tốc độ, cache phản hồi, ghi nhật ký kiểm
> tra (audit), hay nạp trước (prefetch) từ các trường này. Hãy sử dụng
> `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache`, hoặc Netron middleware khi bạn cần thực thi ở runtime.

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

`@Public` là cơ chế **opt-in** (chủ động bật). Mặc định là nội bộ — các
phương thức chạy ổn trong nội bộ tiến trình không nên âm thầm trở thành RPC
nếu không có quyết định rõ ràng.

Danh sách `transports` của một thành viên sẽ thu hẹp danh sách của chính service
đó; nó không thể mở rộng thêm. Bỏ qua nghĩa là không giới hạn và `[]` sẽ từ chối
mọi transport từ xa. Quy tắc tương tự áp dụng cho cả phương thức và thuộc tính,
HTTP lẫn các persistent transport. Xem thêm tại
[giới hạn transport](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` và một `@Auth(...)` tách biệt có thể kết hợp với
nhau theo bất kỳ thứ tự decorator nào; các tùy chọn transport không bao giờ xóa
bỏ các yêu cầu phân quyền.

### `@Auth(config)` {#authconfig}

Cấu hình xác thực và phân quyền cho một phương thức. Sử dụng kèm với `@Public()`
để tách bạch trách nhiệm rõ ràng hơn. Cấu trúc của `AuthConfig`:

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

Framework chính sách (xem `BuiltInPolicies` trong
`@omnitron-dev/titan/netron/auth`) cung cấp các hàm tái sử dụng như
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission`, và các chính sách tương tự.

→ [Xác thực Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Ghi nhận metadata giới hạn tốc độ vào Reflect (`method:rateLimit`) trên một phương thức bằng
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

`RateLimitConfig` không có thuộc tính `limit` ở cấp cao nhất — các giới hạn được
cấu hình thông qua `defaultTier` và `tiers` (mỗi `RateLimitTier` yêu cầu `name: string`).

> **Chỉ lưu metadata:** `@RateLimit` từ `@omnitron-dev/titan/decorators` chỉ gắn
> metadata Reflect; Netron **không** tự động thực thi nó trong quá trình điều phối
> (dispatch). Để thực thi giới hạn tốc độ ở runtime, hãy dùng `TransportRequestLimiter`
> trên transport, Netron HTTP rate-limit middleware, hoặc decorator `@RateLimit` dạng
> bọc được export từ `@omnitron-dev/titan-ratelimit` (nhận `windowMs` thay vì `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Ghi nhận metadata cache vào Reflect (`method:cache`) trên một phương thức:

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
> tự bọc hay cache lời gọi phương thức — nó chỉ lưu metadata cho các interceptor
> hoặc công cụ tùy chỉnh. Để cache thực sự, hãy inject `CacheService` từ
> `@omnitron-dev/titan-cache` hoặc dùng `@Memoize()` để ghi nhớ theo từng instance
> trong bộ nhớ.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` và `@Contract(contract)` {#validateschema-options-and-contractcontract}

Gắn các schema Zod vào một class service (`@Contract`) hoặc từng phương thức
riêng lẻ (`@Validate`, `@ValidateInput`, `@ValidateOutput`):

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Điều phối RPC tự động vs. `ValidationMiddleware`:** Trong `v0.4.46`, quá trình
> điều phối RPC của Netron **chỉ** thực thi các schema `input` của `@Contract(...)`
> ở cấp độ class (ném ra `TitanError` `400 INVALID_ARGUMENT`). Hãy đặt `@Contract`
> **phía trên** `@Service` (hoặc truyền `contract` bên trong `@Service({ name, version, contract })`)
> để các transport WebSocket / TCP / Unix nhận được metadata hợp đồng. Các decorator
> cấp phương thức (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`,
> `@WithValidationOptions`) và các bước kiểm tra `output`/`stream` chỉ chạy khi được
> bọc thông qua `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
> `wrapService` / `wrapMethod`) từ `@omnitron-dev/titan/validation`.

`@Validate` là một decorator cấp **phương thức** nhận vào một đối tượng `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) — không phải một schema trần
và cũng không phải decorator cấp tham số. Các export kiểm tra hợp lệ khác từ
`@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `WithValidationOptions`, `Contract`, `contract`,
`contractBuilder`, và `Contracts` (namespace chứa các mẫu có sẵn như
`Contracts.crud(...)`).

→ [Kiểm tra hợp lệ (Validation)](../validation/overview.md)

## Cấp độ phương thức — tiện ích {#method-level--utilities}

### `@Memoize()` {#memoize}

Ghi nhớ (memoise) kết quả phương thức theo từng instance, sử dụng khóa là
`JSON.stringify` của các đối số. Chỉ lưu trong bộ nhớ; tồn tại cùng vòng đời
của instance đó.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Thử lại phương thức khi thất bại với khoảng trễ **cố định** giữa các lần thử.
`attempts` mặc định là 3, `delay` mặc định là 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Để dùng cơ chế lùi lũy thừa (exponential backoff) và lọc bằng hàm kiểm tra điều kiện
trực tiếp dưới dạng decorator, hãy sử dụng `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
từ `@omnitron-dev/titan/decorators`, hoặc kết hợp `computeBackoff` từ
`@omnitron-dev/titan/utils` với vòng lặp thử lại của riêng bạn. Xem
[Khả năng phục hồi / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Đánh dấu phương thức là đã lỗi thời (deprecated) và **ghi cảnh báo vào log ở mỗi
lần gọi** (thông qua `logger` / `_logger` / `log` của instance, hoặc fallback về
cảnh báo trên console).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Các interceptor tiện ích bổ sung cho phương thức (cùng với `TimeoutError`) được
export từ `@omnitron-dev/titan/decorators`. Khác với các decorator RPC chỉ lưu
metadata, những decorator này bọc trực tiếp `descriptor.value` ở runtime.

## Cấp độ tham số {#parameter-level}

### `@Inject(token)` {#injecttoken}

Chỉ định DI token cho tham số này. Bắt buộc đối với các symbol token và
multi-token; không bắt buộc với class token (được tự động nhận diện từ metadata
của constructor).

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

Inject tất cả các provider đã đăng ký ứng với một multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Inject `token` có điều kiện khi hàm kiểm tra không tham số
`condition(): boolean` trả về `true`, ngược lại sẽ fallback về `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Inject từ các nguồn cấu hình. `@Value` giải quyết giá trị thông qua cây cấu hình;
`@InjectEnv` đọc từ `process.env`; `@InjectConfig` đọc thông qua
`ConfigService` (xem [Cấu hình](../configuration/overview.md)).

## Cấp độ thuộc tính {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Property decorator** (không phải constructor parameter decorator) dùng để định
nghĩa một lazy getter trên thuộc tính của class và giải quyết dependency ở lần
truy cập đầu tiên. Được dùng để phá vỡ các phụ thuộc vòng.

→ [Phụ thuộc vòng (Circular Dependencies)](../di/circular-dependencies.md)

## Các decorator vòng đời {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Đánh dấu các phương thức sẽ chạy trong các pha vòng đời `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Tương đương với việc triển khai các interface `OnInit` / `OnDestroy`. Xem
[Các Decorator vòng đời](./lifecycle.md).

## Thứ tự decorator {#decorator-order}

Cần phân biệt giữa **metadata decorator** và **wrapping interceptor**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache`, và `@Validate` chỉ gọi
  `Reflect.defineMetadata(...)`. Việc xếp chồng các metadata decorator ở cấp phương
  thức theo bất kỳ thứ tự nào đều tạo ra metadata y hệt nhau; thứ tự thực thi khi
  gọi hàm được quyết định bởi request pipeline của Netron, chứ không phải thứ tự
  khai báo. (Đối với kiểm tra hợp lệ ở cấp class, hãy đặt `@Contract(...)` **phía trên**
  `@Service(...)` — hoặc truyền `contract` vào `@Service({ name, version, contract })` —
  vì các decorator cấp class được đánh giá từ dưới lên trên và `@Contract` sẽ gộp
  vào metadata `'netron:service'` hiện có.)
- Các wrapping interceptor được xây dựng bằng `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) sẽ bọc
  `descriptor.value`, do đó lớp bọc ngoài cùng sẽ chạy đầu tiên khi đi vào và chạy
  cuối cùng khi trả về.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Xem [Đặc tính phương thức (Method Traits)](./method-traits.md) để biết hướng dẫn xếp chồng.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gắn `@Public` cho các phương thức riêng tư (private).** Các phương thức
  private không được thiết kế để gọi từ bên ngoài; việc biến chúng thành có thể
  gọi qua RPC là một rủi ro bảo mật.
- **Kỳ vọng `@RateLimit` hoặc `@Cache` từ `@omnitron-dev/titan/decorators`
  tự thực thi giới hạn hoặc caching ở runtime.** Chúng chỉ ghi metadata Reflect;
  hãy sử dụng `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` và
  `@omnitron-dev/titan-cache` để thực thi ở runtime.
- **Dùng `@Memoize` để cache dùng chung giữa các instance.** Cơ chế memoisation
  chỉ có tác dụng trên từng instance. Để cache dùng chung qua các lời gọi và các
  instance, hãy inject `CacheService` từ `@omnitron-dev/titan-cache`.
- **Gắn decorator lên constructor.** Decorator đặt trên constructor không có tác
  dụng gì trong Titan — framework đọc các decorator ở cấp class, không đọc ở cấp
  constructor. Hãy chuyển metadata đó lên cấp class.
