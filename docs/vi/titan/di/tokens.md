---
sidebar_position: 4
id: "vi/titan/di/tokens"
slug: "/vi/docs/titan/di/tokens"
title: "Các Token"
description: "Class, symbol, multi-, lazy, async, optional, config, stream — họ các loại token."
locale: "vi"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Các Token {#tokens}

Token là khóa mà container sử dụng để tra cứu provider. Nexus cung cấp một họ hàm tạo token phong phú cho nhiều trường hợp sử dụng khác nhau.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Giao diện Token {#token-interface}

Mọi token đều triển khai:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Thuộc tính ảo `type?: T` mang kiểu giá trị để kiểm tra tại thời điểm biên dịch; các token được đối khớp theo tham chiếu tại runtime (định danh = `id` symbol).

## Các loại token {#token-kinds}

### Class token — chính class đó {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Khi bạn có một class cụ thể, chính class đó **là** token. Đây là cách dùng chuẩn mực cho các service class.

### Symbol token — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Tên vừa là nhãn gỡ lỗi **vừa** là khóa trong registry: `createToken` lưu vào bộ nhớ đệm theo tên trong một registry toàn cục theo tiến trình, vì vậy hai lần gọi `createToken('Logger')` (không có metadata) sẽ trả về **cùng một** thể hiện token. Các token vẫn được đối khớp theo định danh `symbol` tại runtime — registry chỉ đảm bảo rằng định danh đó được dùng chung cho một tên nhất định.

Dùng cho: các interface, gói cấu hình, kiểu dữ liệu từ bên thứ ba.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Dùng cho: đăng ký plugin, chuỗi middleware, các validator. Xem [Tiêm đa phụ thuộc (Multi-injection)](./multi-injection.md).

### Optional token — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` giúp phân biệt các token này tại runtime.

### Lazy token — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Đánh dấu token là lazy (`isLazy: true`); kết hợp với `container.resolveLazy(AUTH)` để trì hoãn việc khởi tạo cho đến lần sử dụng đầu tiên. Hữu ích để phá vỡ đồ thị import vòng. Xem [Phụ thuộc vòng (Circular Dependencies)](./circular-dependencies.md).

### Async token — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Config token — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Một token có kiểu dữ liệu dành riêng cho các gói cấu hình. Module `@omnitron-dev/titan/module/config` sử dụng loại token này ở bên trong.

### Stream token — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Một token cho các giá trị dạng luồng (async iterable). Được sử dụng trong các mẫu nâng cao nơi provider trả về dữ liệu liên tục.

### Scoped token — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Gắn sẵn một scope mặc định vào token; các provider được đăng ký với token này sẽ kế thừa scope đó trừ khi được ghi đè tường minh.

## Hàm hỗ trợ Class → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Hữu ích khi bạn cần truyền token đi khắp nơi (log, thông báo lỗi) mà không phải suy xuất lại từ class.

## Tiêm token {#injecting-tokens}

Trong một class, sử dụng `@Inject(TOKEN)` cho các token không phải dạng class:

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

Các class token không cần `@Inject` — Titan sử dụng metadata của constructor do TypeScript phát sinh. Các token dựa trên symbol luôn cần `@Inject` vì TypeScript không thể phát sinh metadata cho chúng.

## Tính duy nhất của token {#token-uniqueness}

Các token được đối khớp theo định danh `symbol` tại runtime, và `createToken` hỗ trợ định danh đó bằng một registry toàn cục theo tiến trình, đánh khóa theo tên: hai lần gọi `createToken('Logger')` (không có metadata) trả về **cùng một** token. Việc truyền metadata sẽ bỏ qua bộ nhớ đệm và tạo ra một token mới không được lưu cache.

Để rõ ràng, bạn vẫn nên khai báo một token dùng chung một lần trong một module chung và import nó ở mọi nơi thay vì dựa vào registry theo tên để đồng nhất các token được tạo độc lập.

## Quy ước đặt tên token {#token-naming-conventions}

| Quy ước             | Ví dụ                                |
| ------------------- | ------------------------------------ |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`       |
| Tên mô tả           | `'Logger'`, `'DatabasePool'`         |
| Hậu tố `_TOKEN`     | `LOGGER_TOKEN` (module hệ sinh thái) |
| Hậu tố `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`    |

Các module trong hệ sinh thái (`titan-cache`, `titan-redis`, v.v.) sử dụng nhất quán hậu tố `_TOKEN` cho các token được export của chúng.

## Các mẫu nên tránh (Anti-pattern) {#anti-patterns}

- **Token dạng chuỗi.** Một số framework DI chấp nhận `'logger'` làm token; Nexus thì không. Hãy sử dụng `createToken` để có định danh được định kiểu.
- **Khai báo token ngay trong tệp triển khai.** Một nơi tiêu thụ cần tiêm `LOGGER` không nên phải import tệp triển khai chỉ để lấy token. Hãy đặt các token trong một tệp riêng biệt (hoặc một tệp gom `*.tokens.ts`) mà phần triển khai cũng import từ đó.
- **Tạo lại token tại nơi sử dụng.** Mặc dù `createToken` đồng nhất các tên thuần túy thông qua registry toàn cục, việc tạo lại token ở mỗi điểm gọi rất dễ gây lỗi (một lỗi đánh máy hoặc bất kỳ tham số metadata nào cũng sẽ làm mất tính đồng nhất). Luôn import cùng một thể hiện token.
