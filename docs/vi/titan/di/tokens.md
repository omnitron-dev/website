---
sidebar_position: 4
id: "vi/titan/di/tokens"
slug: "/vi/docs/titan/di/tokens"
title: "Các Token"
description: "Class, symbol, multi-, lazy, async, optional, config, stream — hệ thống các loại token."
locale: "vi"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Các Token {#tokens}

Token là khóa mà container sử dụng để tra cứu provider. Nexus cung cấp một hệ thống phong phú các hàm khởi tạo token cho nhiều trường hợp sử dụng khác nhau.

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

Thuộc tính phantom `type?: T` mang kiểu giá trị để kiểm tra tại thời điểm biên dịch; tại runtime, các token được đối chiếu bằng so sánh tham chiếu (danh tính = symbol `id`).

## Các loại token {#token-kinds}

### Class token — chính là class đó {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Khi bạn có một class cụ thể, bản thân class đó **chính là** token. Đây là cách dùng chuẩn mực cho các service class.

### Symbol token — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Tên đóng vai trò vừa là nhãn gỡ lỗi **vừa** là khóa đăng ký: `createToken` lưu bộ nhớ đệm theo tên trong một registry toàn cục của tiến trình, do đó hai lần gọi `createToken('Logger')` (không có metadata) sẽ trả về **cùng một** thể hiện token. Token vẫn được đối chiếu theo danh tính `symbol` tại runtime — registry chỉ đảm bảo rằng danh tính đó được dùng chung cho một tên nhất định.

Dùng cho: các interface, các gói cấu hình, các kiểu dữ liệu của bên thứ ba.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Hãy sử dụng `resolveAll(token)` (hoặc `@InjectAll(token)` từ `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` chỉ trả về provider đầu tiên. Dùng cho: đăng ký plugin, chuỗi middleware, các validator. Xem [Multi-injection](./multi-injection.md).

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

Một token định kiểu dành riêng cho các gói cấu hình, mang theo metadata tùy chọn `validate` và `defaults` cho các consumer đọc định nghĩa config token.

### Stream token — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Một token dùng cho các giá trị truyền phát liên tục (async iterable). Được sử dụng trong các mẫu thiết kế nâng cao khi provider liên tục trả về dữ liệu.

### Scoped token — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Gắn thêm trường metadata `scope` vào token để làm tài liệu và kiểm tra (`RegistrationService` không tự động áp đặt `token.scope` — hãy thiết lập `scope` trên định nghĩa provider, `@Injectable({ scope })`, hoặc các tùy chọn đăng ký để áp đặt vòng đời scope).

## Hàm trợ giúp Class → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Hữu ích khi bạn cần truyền token qua lại (log, thông báo lỗi) mà không cần suy xuất lại nó từ class.

## Inject các token {#injecting-tokens}

Trong một class, sử dụng `@Inject(TOKEN)` cho các token không phải là class:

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

Các class token không cần `@Inject` — Titan sử dụng metadata của constructor do TypeScript phát sinh. Các token dựa trên symbol luôn cần `@Inject` vì TypeScript không thể phát sinh metadata cho chúng.

## Tính duy nhất của token {#token-uniqueness}

Token được đối chiếu bằng danh tính `symbol` tại runtime, và `createToken` hỗ trợ danh tính đó bằng một registry toàn cục của tiến trình được lập chỉ mục theo tên: hai lần gọi `createToken('Logger')` (không có metadata) trả về **cùng một** token. Việc truyền metadata sẽ bỏ qua bộ nhớ đệm và tạo ra một token mới không được lưu cache.

Để rõ ràng, bạn vẫn nên khai báo một token dùng chung một lần duy nhất trong một module chung và import nó ở mọi nơi thay vì dựa vào registry theo tên để hợp nhất các token được tạo độc lập.

## Quy ước đặt tên token {#token-naming-conventions}

| Quy ước             | Ví dụ                                    |
| ------------------- | ---------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`           |
| Tên mang tính mô tả | `'Logger'`, `'DatabasePool'`             |
| Hậu tố `_TOKEN`     | `LOGGER_TOKEN` (các module hệ sinh thái) |
| Hậu tố `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`        |

Các module trong hệ sinh thái (`titan-cache`, `titan-redis`, v.v.) sử dụng nhất quán hậu tố `_TOKEN` cho các token được export của chúng.

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng chuỗi hoặc symbol trần làm token.** Mặc dù `ServiceIdentifier<T>` chấp nhận các token `string` và `symbol` thuần tại thời điểm biên dịch và runtime, chuỗi trần không mang kiểu giá trị phantom và dễ gây ra lỗi trùng lặp âm thầm do gõ nhầm. Hãy ưu tiên dùng `createToken<T>(name)` để có danh tính định kiểu rõ ràng.
- **Khai báo token ngay trong tệp triển khai.** Một consumer inject `LOGGER` không nên phải import tệp triển khai chỉ để lấy token. Hãy đặt các token vào một tệp riêng (hoặc một tệp barrel `*.tokens.ts`) để tệp triển khai cũng import từ đó.
- **Tạo lại token tại các nơi sử dụng.** Mặc dù `createToken` hợp nhất các tên trần thông qua registry toàn cục của nó, việc tạo lại token tại mỗi nơi gọi rất dễ gây lỗi (chỉ một lỗi gõ nhầm, hoặc bất kỳ tham số metadata nào, cũng sẽ làm mất tính đồng nhất danh tính). Luôn import cùng một thể hiện token.
