---
sidebar_position: 4
id: "vi/titan/di/tokens"
slug: "/vi/docs/titan/di/tokens"
title: "Các token"
description: "Class, symbol, multi-, lazy, async, optional, config, stream — họ các token."
locale: "vi"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# Các token {#tokens}

Token là khóa mà container dùng để tra cứu provider. Nexus cung cấp một hệ thống phong phú các hàm khởi tạo token cho nhiều trường hợp sử dụng khác nhau.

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

Mỗi token đều triển khai giao diện sau:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Thuộc tính phantom `type?: T` mang thông tin kiểu giá trị để kiểm tra tại thời điểm biên dịch (compile-time); tại runtime, các token được khớp bằng phép so sánh tham chiếu (định danh = symbol `id`).

## Các loại token {#token-kinds}

### Class token — chính class đó {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Khi bạn có một class cụ thể, chính class đó **là** token. Đây là dạng chuẩn mực (idiomatic) dành cho các class service.

### Symbol token — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Tham số `name` vừa là nhãn phục vụ debug **vừa** là khóa của registry: `createToken` lưu bộ nhớ đệm (cache) theo tên trong một registry toàn cục của tiến trình (process-global), vì vậy hai lần gọi `createToken('Logger')` (không kèm metadata) sẽ trả về **cùng một** thực thể token. Tại runtime, các token vẫn được khớp theo định danh `symbol` — registry chỉ đảm bảo định danh đó được dùng chung cho một tên nhất định.

Dùng cho: các interface, gói cấu hình (configuration bundle), kiểu dữ liệu bên thứ ba.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Hãy sử dụng `resolveAll(token)` (hoặc `@InjectAll(token)` từ `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` chỉ trả về provider đầu tiên. Dùng cho: đăng ký plugin, chuỗi middleware, các validator. Xem [Multi-injection (Inject nhiều provider)](./multi-injection.md).

### Optional token — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` dùng để phân biệt các token này tại runtime.

### Lazy token — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Đánh dấu token ở trạng thái lazy (`isLazy: true`); kết hợp cùng `container.resolveLazy(AUTH)` để trì hoãn việc khởi tạo cho đến lần sử dụng đầu tiên. Hữu ích để phá vỡ các đồ thị import vòng. Xem [Phụ thuộc vòng (Circular Dependencies)](./circular-dependencies.md).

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

Một token có định kiểu dành riêng cho các gói cấu hình. Module `@omnitron-dev/titan/module/config` sử dụng loại token này ở bên trong.

### Stream token — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Một token dành cho các giá trị dạng luồng (async iterable). Được dùng trong các mô hình nâng cao nơi provider phát ra dữ liệu liên tục.

### Scoped token — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Gắn sẵn một scope mặc định vào token; các provider đăng ký với token này sẽ kế thừa scope đó trừ khi được ghi đè một cách tường minh.

## Helper chuyển đổi Class → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Hữu ích khi bạn cần truyền token qua lại (ghi log, thông báo lỗi) mà không cần suy xuất lại từ class.

## Inject token {#injecting-tokens}

Bên trong một class, hãy dùng `@Inject(TOKEN)` cho các token không phải là class:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

Class token không cần `@Inject` — Titan sử dụng metadata của constructor do TypeScript phát sinh. Các token dựa trên symbol luôn cần `@Inject` vì TypeScript không thể phát sinh metadata cho chúng.

## Tính duy nhất của token {#token-uniqueness}

Tại runtime, các token được khớp theo định danh `symbol`, và `createToken` hậu thuẫn định danh đó bằng một registry toàn cục của tiến trình được đánh khóa theo tên: hai lần gọi `createToken('Logger')` (không kèm metadata) sẽ trả về **cùng một** token. Việc truyền metadata sẽ bỏ qua bộ nhớ đệm và tạo ra một token mới không được lưu cache.

Để code rõ ràng, bạn vẫn nên khai báo token dùng chung một lần trong một module dùng chung và import ở mọi nơi thay vì dựa vào registry theo tên để đồng bộ các token được tạo độc lập.

## Quy ước đặt tên token {#token-naming-conventions}

| Quy ước           | Ví dụ                                    |
| ----------------- | ---------------------------------------- |
| `SCREAMING_SNAKE` | `LOGGER`, `API_KEY`, `DB_POOL`           |
| Tên mô tả         | `'Logger'`, `'DatabasePool'`             |
| Hậu tố `_TOKEN`   | `LOGGER_TOKEN` (các module hệ sinh thái) |
| Hậu tố `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS`        |

Các module trong hệ sinh thái (`titan-cache`, `titan-redis`, v.v.) sử dụng nhất quán hậu tố `_TOKEN` cho các token được export của chúng.

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng token dạng chuỗi hoặc symbol thuần túy.** Mặc dù `ServiceIdentifier<T>` chấp nhận `string` và `symbol` thô ở cả compile-time lẫn runtime, chuỗi thuần túy không mang kiểu giá trị phantom và dễ dẫn đến lỗi trùng lặp ngầm do gõ sai chính tả. Hãy ưu tiên `createToken<T>(name)` để có định danh được định kiểu rõ ràng.
- **Khai báo token ngay trong file triển khai (implementation).** Một nơi tiêu thụ cần inject `LOGGER` không nên phải import toàn bộ phần triển khai chỉ để lấy token. Hãy đặt token trong một file riêng (hoặc một file barrel `*.tokens.ts`) mà phần triển khai cũng import từ đó.
- **Tạo lại token tại nơi sử dụng.** Mặc dù `createToken` đồng bộ hóa các tên thuần túy thông qua registry toàn cục, việc tạo lại token tại mỗi điểm gọi rất dễ gây lỗi (chỉ một lỗi gõ nhầm, hoặc truyền thêm bất kỳ tham số metadata nào, cũng sẽ phá vỡ định danh). Luôn import cùng một thực thể token.
