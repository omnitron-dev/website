---
sidebar_position: 1
id: "vi/titan/validation/overview"
slug: "/vi/docs/titan/validation/overview"
title: "Xác thực"
description: "Xác thực đầu vào dựa trên schema tại ranh giới dịch vụ."
locale: "vi"
canonicalId: "titan/validation/overview"
canonicalSha256: "0e58df2772ad7829"
---

# Xác thực {#validation}

Nhiệm vụ của một dịch vụ là tin cậy các dữ liệu đầu vào của nó. Để làm được điều đó, framework cần biết *cấu trúc* mà các đầu vào phải tuân theo. Hệ thống xác thực của Titan sử dụng Zod schema tại ranh giới dịch vụ — khai báo trực quan, nhanh chóng và an toàn kiểu (type-safe).

## Những gì Titan xác thực {#what-titan-validates}

Theo mặc định, **chỉ những gì bạn yêu cầu**. Titan không tự động xác thực mọi tham số — điều đó sẽ buộc mọi phương thức phải có một schema ngay cả khi hệ thống kiểu (type system) đã đảm bảo cho bạn rồi.

Nơi việc xác thực mang lại hiệu quả:

| Ranh giới                                                | Xác thực |
| -------------------------------------------------------- | -------- |
| Phương thức `@Public` được gọi từ một Netron client      | Có       |
| Phương thức nội bộ được gọi từ một `@Service` khác cùng tiến trình | Tùy chọn |
| Hàm hỗ trợ riêng tư (private helper) bên trong một lớp   | Không    |
| Các tham số của hàm khởi tạo (constructor)               | Không    |

Quy tắc chung: hãy xác thực tại các *ranh giới tin cậy* (trust boundaries). Một phương thức `@Public` là ranh giới tin cậy điển hình; mọi dữ liệu đi qua mạng đều không đáng tin cậy cho đến khi nó được phân tích cú pháp (parse) đối chiếu với một schema.

## Ví dụ tối thiểu {#the-minimal-example}

Cơ chế điều phối Netron RPC tự động sẽ xác thực **các schema `input` được khai báo thông qua `@Contract(...)` ở cấp lớp** đặt **phía trên** `@Service(...)` (hoặc truyền dưới dạng `@Service({ name, version, contract })`):

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Khi quá trình xác thực đầu vào `@Contract` tự động thất bại trên một lời gọi Netron RPC, phần thân phương thức sẽ không chạy và Netron ném ra một `TitanError` với mã `INVALID_ARGUMENT` (`400`, chỉ kèm theo chi tiết trường khi `NODE_ENV === 'development'` để tránh lộ cấu trúc schema).

### `@Validate` ở cấp phương thức và `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Các decorator phương thức `@Validate({ input?, output?, options? })`, `@ValidateInput(schema, options?)`, và `@ValidateOutput(schema, options?)` ghi lại siêu dữ liệu (metadata) xác thực trên phương thức, nhưng **cơ chế điều phối Netron RPC không tự động gọi `ValidationMiddleware` trong `v0.4.49`**. Để thực thi `@Validate`, `@ValidateInput`, `@ValidateOutput`, hoặc xác thực `output` / `stream` của hợp đồng (sẽ ném ra `ValidationError`, mã trạng thái `422`), hãy khởi tạo `new ValidationMiddleware(new ValidationEngine())` từ `@omnitron-dev/titan/validation` và gọi `applyToInstance(instance)` / `wrapService(instance, contract)` (hoặc `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` cho các phương thức chỉ dùng `@Validate`):

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## Cách xác thực hoạt động {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Đối với cơ chế điều phối Netron RPC tự động:

1. Tầng truyền tải (transport) nhận các byte dữ liệu.
2. msgpack giải mã thành danh sách đối số của lời gọi.
3. Netron tra cứu mục `@Contract` ở cấp lớp cho phương thức (`validateMethodInput`) và phân tích đối số đầu tiên theo `contract.input`.
4. Khi thành công: giá trị đã được phân tích sẽ được truyền vào phần thân phương thức.
5. Khi thất bại: Netron ném ra `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`). Phần thân phương thức không chạy.

Nếu bạn cũng muốn các decorator `@Validate`, schema `output`, hoặc việc xác thực các chunk của `stream` được thực thi, hãy bọc dịch vụ bằng `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (hoặc `wrapService(instance, contract)` / `wrapMethod(...)`) — lớp bọc đó sẽ xác thực trước/sau khi phần thân phương thức chạy và ném ra `ValidationError` (`422`). `ValidationEngine` lưu đệm (cache) các trình xác thực đã biên dịch một cách vô điều kiện sau lần sử dụng đầu tiên.

## Những gì bạn có thể biểu diễn {#what-you-can-express}

Zod cung cấp cho bạn đầy đủ bộ công cụ:

- Các kiểu nguyên thủy (`string`, `number`, `boolean`, `date`).
- Các kiểu phức hợp (`object`, `array`, `tuple`, `union`, `intersection`).
- Các ràng buộc tinh chỉnh (`min`, `max`, `regex`, `email`, các hàm kiểm tra tùy chỉnh).
- Các phép biến đổi (`trim`, `toLowerCase`, các hàm ánh xạ tùy chỉnh).
- Các kiểu hợp có phân biệt (discriminated unions - `z.discriminatedUnion`).
- Các schema đệ quy (`z.lazy`).
- Các kiểu định danh (branded types - `.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

Kiểu TypeScript `z.infer<typeof OrderSchema>` chính là kiểu dữ liệu mà phần thân phương thức của bạn nhận được.

## Các tùy chọn kết quả xác thực {#validation-result-options}

Hành vi được kiểm soát bởi thuộc tính `options` (`ValidationOptions`) của hợp đồng. Trường `mode` quyết định cách xử lý các khóa không xác định (unknown keys):

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Các trường `ValidationOptions` đang hoạt động khác bao gồm `abortEarly`, `coerce`, và `errorFormat` (`'simple' | 'detailed'`). Trong `v0.4.49`, `cacheValidators`, `lazyCompilation`, và `errorMap` theo từng lời gọi có tồn tại trên định nghĩa kiểu nhưng không có tác dụng (no-op) khi chạy — các trình xác thực đã biên dịch được lưu đệm vô điều kiện, và các ánh xạ lỗi tùy chỉnh phải được đăng ký toàn cục bằng `z.setErrorMap(...)`. Giá trị mặc định chính xác cho khóa không xác định phụ thuộc vào schema (một `z.object` thông thường sẽ loại bỏ các khóa không xác định trừ khi áp dụng `.strict()` / `.passthrough()`); đối với các API production, hãy khai báo tường minh.

## Đọc tiếp {#read-on}

| Trang                                             | Khi nào nên đọc                                        |
| ------------------------------------------------- | ------------------------------------------------------ |
| [Hợp đồng](./contracts.md)                        | Schema input + output cho từng phương thức dưới dạng hợp đồng |
| [Xử lý lỗi](./error-handling.md)                  | Những gì client thấy khi xác thực thất bại             |
