---
sidebar_position: 1
id: "vi/titan/decorators/index"
slug: "/vi/docs/titan/decorators"
title: "Các Decorator"
description: "Tất cả các decorator được Titan cung cấp — chức năng, thời điểm sử dụng và đường dẫn import tương ứng."
locale: "vi"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Các Decorator {#decorators}

Các decorator của Titan được cung cấp từ hai đường dẫn:

| Đường dẫn import                       | Phạm vi                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Bộ cốt lõi: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Bộ đầy đủ: tất cả các decorator trên cộng thêm `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Trong code hằng ngày, hãy import bộ cốt lõi từ entry point chính. Chỉ sử dụng subpath `/decorators` khi bạn cần các decorator mở rộng.

## Cấp lớp (Class-level) {#class-level}

### `@Module(options)` {#moduleoptions}

Đánh dấu một lớp là module. Nếu không có decorator này, lớp sẽ không được registry của module nhận diện.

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

Đánh dấu một lớp có thể được resolve thông qua DI. Container có thể khởi tạo nó; các tham số trong constructor của lớp sẽ được resolve như các dependency.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` đã bao hàm `@Injectable()`. Hãy dùng `@Injectable()` cho các lớp hỗ trợ không phải service (như repository, mapper, tiện ích nội bộ).

→ [Các Provider](../di/providers.md)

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

Định danh đầy đủ có dạng `name@version`. Phần tên phải khớp với biểu thức `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — chỉ bao gồm chữ cái Latinh, chữ số và dấu chấm (dấu chấm dùng để phân tách namespace). Nếu cung cấp phiên bản, phiên bản đó phải là chuỗi semver hợp lệ.

`@Service` đã bao hàm `@Injectable()`.

→ [Các Netron Service](../netron/services.md)

### Các viết tắt cho Scope {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` và `Transient` cũng được re-export từ entry point chính; `Scoped` và `Request` nằm trong `/decorators`.

→ [Các Scope](../di/scopes.md)

### `@Global()` {#global}

Đánh dấu một module là toàn cục — các thành phần mà nó export sẽ khả dụng cho mọi module trong ứng dụng mà không cần import tường minh.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Hãy sử dụng một cách tiết chế. Chỉ dành riêng cho hạ tầng của framework.

## Cấp phương thức — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Công khai một phương thức (hoặc thuộc tính) qua Netron. Đối tượng options có thể chứa cấu hình `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports`, `readonly`. Các phương thức không có `@Public` vẫn khả dụng trong nội bộ tiến trình nhưng không thể gọi qua RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` hoạt động theo cơ chế **chọn tham gia (opt-in)**. Mặc định là nội bộ — các phương thức hoạt động bình thường bên trong tiến trình không nên âm thầm trở thành có thể gọi qua RPC nếu không có quyết định rõ ràng.

Danh sách `transports` của một thành viên sẽ thu hẹp danh sách của chính service đó; nó không thể mở rộng thêm. Nếu bỏ qua nghĩa là không giới hạn và `[]` sẽ từ chối mọi transport từ xa. Quy tắc tương tự áp dụng cho cả phương thức lẫn thuộc tính, cả transport HTTP lẫn persistent. Xem [ranh giới transport](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` và một `@Auth(...)` tách biệt có thể kết hợp theo bất kỳ thứ tự decorator nào; các tùy chọn transport không bao giờ xóa bỏ yêu cầu phân quyền.

### `@Auth(config)` {#authconfig}

Cấu hình xác thực và phân quyền cho một phương thức. Sử dụng cùng với `@Public()` để tách biệt rạch ròi các mối quan tâm. Cấu trúc của `AuthConfig`:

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

Policy framework (xem `BuiltInPolicies` trong `@omnitron-dev/titan/netron/auth`) cung cấp các policy tái sử dụng được như `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` và các hàm tương tự.

→ [Xác thực Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Cấu hình giới hạn tốc độ (rate limiting). Cấu trúc cơ bản:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Cấu trúc nâng cao (dựa theo tier):

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

Định nghĩa `RateLimitConfig` thực tế nằm trong `@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Decorator này GHI LẠI giới hạn: nó ghi metadata để tầng phân quyền của Netron đọc. Một decorator thứ hai cùng tên, được export từ `@omnitron-dev/titan-ratelimit`, sẽ BỌC (wrap) phương thức và tự thực thi việc giới hạn. Chúng được phân biệt bằng đường dẫn import và các tùy chọn — bên này dùng `window`, bên kia dùng `windowMs` — nên một stack trộn lẫn cả hai vẫn biên dịch được nhưng sẽ hoạt động khác với những gì code thể hiện.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Lưu cache kết quả của phương thức. Cấu trúc:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` và `@Contract(contract)` {#validateschema-options-and-contractcontract}

Kiểm tra tính hợp lệ của dữ liệu đầu vào (và tùy chọn cả đầu ra) dựa trên các Zod schema.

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

`@Validate` là một decorator ở cấp **phương thức**. Nó nhận vào một đối tượng options `MethodContract` (`{ input?, output?, errors?, stream?, options? }`) chứa các Zod schema — không phải một schema đơn lẻ, và cũng không phải decorator cấp tham số.

Các decorator kiểm tra hợp lệ khác: `ValidateInput`, `ValidateOutput`, `NoValidation`, `Contracts` (cấp lớp), `contract` (builder).

→ [Kiểm tra tính hợp lệ (Validation)](../validation/overview.md)

## Cấp phương thức — tiện ích {#method-level--utilities}

### `@Memoize()` {#memoize}

Lưu trữ tạm kết quả phương thức theo từng instance, sử dụng khóa là chuỗi `JSON.stringify` của các đối số. Chỉ lưu trong bộ nhớ; tồn tại cùng vòng đời của instance.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Thử lại phương thức khi gặp lỗi với khoảng thời gian chờ **cố định** giữa các lần thử. `attempts` mặc định là 3, `delay` mặc định là 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Để sử dụng exponential backoff và cơ chế quyết định dựa trên bộ phân loại lỗi, hãy dùng hàm hỗ trợ `computeBackoff` trong `@omnitron-dev/titan/utils` cùng với vòng lặp retry của riêng bạn. Xem [Khả năng phục hồi / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Đánh dấu phương thức là đã lỗi thời (deprecated). Chỉ mang tính chất metadata; framework không tự ghi log cảnh báo.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Các interceptor tiện ích bổ sung trong `@omnitron-dev/titan/decorators/utility.ts`. Ít được sử dụng hơn; hãy xem mã nguồn để biết chữ ký (signature) hiện tại.

## Cấp tham số (Parameter-level) {#parameter-level}

### `@Inject(token)` {#injecttoken}

Chỉ định DI token cho tham số này. Bắt buộc đối với symbol token và multi-token; tùy chọn đối với class token (được tự động nhận diện từ metadata của constructor).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Đánh dấu dependency là tùy chọn. Nếu không có provider nào được đăng ký, tham số sẽ nhận giá trị `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Inject tất cả các provider được đăng ký tương ứng với một multi-token.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Inject giá trị từ các nguồn cấu hình. `@Value` resolve thông qua cây cấu hình; `@InjectEnv` đọc từ `process.env`; `@InjectConfig` đọc thông qua `ConfigService` (xem [Cấu hình](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Inject một token được resolve một cách lười biếng (lazy) ở lần sử dụng đầu tiên. Dùng để phá vỡ các dependency vòng lặp (circular dependencies).

→ [Circular Dependencies](../di/circular-dependencies.md)

## Các decorator vòng đời (Lifecycle) {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Đánh dấu các phương thức chạy trong giai đoạn vòng đời `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Tương đương với việc triển khai interface `OnInit` / `OnDestroy`. Xem [Các Decorator vòng đời](./lifecycle.md).

## Thứ tự decorator {#decorator-order}

Khi xếp chồng nhiều decorator, thứ tự khai báo tính từ **ngoài vào trong** (outermost-first); quá trình thực thi tại thời điểm gọi diễn ra từ **trong ra ngoài** (inside-out):

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Xem [Method Traits](./method-traits.md) để biết hướng dẫn về cách xếp chồng decorator.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gắn `@Public` cho phương thức private.** Các phương thức private không được thiết kế để gọi từ bên ngoài; việc cho phép gọi chúng qua RPC là một rủi ro bảo mật.
- **Cấu hình inline so với dùng decorator.** `@Public({ auth: …, rateLimit: …, cache: … })` tương đương với việc xếp chồng `@Public() @Auth(…) @RateLimit(…) @Cache(…)`. Hãy chọn một phong cách nhất quán cho toàn bộ dự án.
- **Dùng `@Memoize` để cache dùng chung giữa các instance.** Memoisation chỉ có phạm vi theo từng instance. Để chia sẻ cache giữa các lời gọi và client, hãy dùng `@Cache`.
- **Gắn decorator lên constructor.** Decorator đặt trên constructor không có tác dụng gì trong Titan — framework chỉ đọc decorator ở cấp lớp, không đọc ở cấp constructor. Hãy chuyển metadata đó lên cấp lớp.
