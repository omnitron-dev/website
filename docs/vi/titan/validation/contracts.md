---
sidebar_position: 2
id: "vi/titan/validation/contracts"
slug: "/vi/docs/titan/validation/contracts"
title: "Hợp đồng"
description: "Hợp đồng phương thức — gắn kết schema đầu vào và đầu ra thành một khai báo duy nhất."
locale: "vi"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Hợp đồng {#contracts}

Một `Contract` đóng gói các schema đầu vào/đầu ra cho từng phương thức (cùng với metadata tùy chọn) của toàn bộ một dịch vụ. `@Contract` áp dụng hợp đồng đó lên **class** của dịch vụ, ánh xạ tên từng phương thức tới `{ input, output, … }` tương ứng.

## Cấu trúc cơ bản {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

Mỗi `MethodContract` có thể khai báo `input`, `output`, `errors` (kiểu `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`), và phần mở rộng `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Những gì diễn ra khi hợp đồng được áp dụng — `ValidationMiddleware` sẽ bọc từng phương thức mà hợp đồng của nó có khai báo `input` hoặc `output` (`src/validation/validation-middleware.ts`):

1. **Xác thực đầu vào.** Tham số đầu tiên được phân tích cú pháp theo `input` của phương thức trước khi thân phương thức chạy. Nếu thất bại sẽ ném ra `ValidationError` (mã trạng thái 422).
2. **Xác thực đầu ra.** Giá trị trả về được phân tích cú pháp theo `output` sau khi thân phương thức chạy xong. Nếu thất bại sẽ ném ra cùng một `ValidationError` — quá trình xác thực đầu ra đi qua đúng luồng `validateAsync` giống hệt đầu vào. Đối với phương thức `stream`, từng phần tử được yield sẽ được xác thực theo `output`.
3. **Công bố metadata.** Decorator lưu hợp đồng vào reflection metadata (`validation:contract`) và hợp nhất nó vào metadata `netron:service` của dịch vụ, giúp các client (và Omnitron console) có thể tự động tra cứu (introspect) được.

## Tại sao dùng hợp đồng thay vì chỉ dùng schema {#why-contracts-not-just-schemas}

Decorator `@Validate(mc)` ở cấp phương thức xác thực tại chỗ cho một phương thức. `@Contract` ở cấp class bổ sung thêm:

- **Một đối tượng hợp đồng duy nhất cho toàn bộ dịch vụ.** Định nghĩa `input`/`output` của mọi phương thức trong một ánh xạ duy nhất, import và tái sử dụng lại nó ở phía client.
- **Xác thực đầu ra tại ranh giới dịch vụ.** Phát hiện các lỗi kiểu "tôi đã trả về `undefined` trong khi cam kết trả về một `User`" trước khi giá trị rời khỏi dịch vụ. (Chạy giống nhau ở cả môi trường dev và prod — xem bên dưới.)
- **Tự động tra cứu định dạng truyền tải.** Vì hợp đồng được lưu trong metadata của dịch vụ, Omnitron console có thể hiển thị nó cho bất kỳ dịch vụ nào đã đăng ký.
- **Quản lý phiên bản.** Một hợp đồng mang theo metadata bao gồm `version`, song song với phiên bản của dịch vụ.
- **Schema lỗi theo từng mã trạng thái.** Trường `errors` của `MethodContract` gắn một Zod schema với từng mã trạng thái HTTP mà phương thức có thể trả về.

## Quản lý phiên bản {#versioning}

Thuộc tính `version` của hợp đồng nằm trong metadata của nó, độc lập với phiên bản của dịch vụ:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Các mẫu hợp đồng định nghĩa sẵn {#predefined-contract-templates}

Namespace `Contracts` cung cấp sẵn các cấu trúc thông dụng:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

Để tạo một hợp đồng tùy biến hoàn toàn, còn có `contractBuilder()` theo phong cách fluent:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schema lỗi theo từng mã trạng thái {#per-status-error-schemas}

Một `MethodContract` có thể khai báo payload lỗi cho từng mã trạng thái (trường `errors` có kiểu `Record<number, ZodSchema>` — mã trạng thái HTTP → schema payload):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

Các schema này là *hợp đồng định kiểu cho những lỗi bạn phát ra*, không phải một interceptor tự động. Hãy ném lỗi đã được xác thực theo hợp đồng bằng `ContractError.create(contract, method, status, payload)` — phương thức này tra cứu schema cho cặp phương thức+trạng thái đó và phân tích `payload` theo schema, nhờ vậy một payload lỗi sai định dạng sẽ thất bại ngay tại nguồn phát sinh:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

Kiểu tĩnh của `payload` được suy luận từ hợp đồng thông qua `ContractTypes.Errors`, nên một mã trạng thái chưa được liệt kê hoặc một payload không khớp schema sẽ báo lỗi ngay ở thời điểm biên dịch.

## Khi nào dùng `@Validate` và `@Contract` {#when-to-use-validate-vs-contract}

Cả hai decorator đều mang **cùng một cấu trúc `MethodContract`** — `@Validate` nhận một `MethodContract` và `@Contract` nhận một ánh xạ gồm nhiều `MethodContract`. Vì vậy sự lựa chọn không nằm ở *tính năng xác thực nào* bạn nhận được (cả hai đều hỗ trợ `input`, `output`, `errors`, `stream`, `options`); mà nằm ở *nơi đặt schema* và việc bạn có muốn một đối tượng hợp đồng duy nhất được đặt tên, quản lý phiên bản và có thể tra cứu hay không.

| Dùng `@Validate(mc)` (phương thức) khi …            | Dùng `@Contract(c)` (lớp) khi …                       |
| --------------------------------------------------- | ----------------------------------------------------- |
| Bạn muốn chú thích trực tiếp cho một phương thức    | Bạn muốn một hợp đồng bao phủ nhiều phương thức       |
| Schema chỉ dùng cục bộ cho phương thức đó           | Bạn muốn một đối tượng hợp đồng duy nhất để tái sử dụng |
| Bạn không cần hợp đồng có tên hoặc phiên bản        | Hợp đồng đã ổn định và đáng để quản lý phiên bản      |
| Bề mặt hợp đồng nhỏ hoặc mang tính tùy biến nhanh   | Client hoặc console cần tự động tra cứu toàn bộ API   |

`@Validate` là method decorator cho từng phương thức; `@Contract` là class decorator cho toàn bộ dịch vụ. Khi cả hai cùng hiện diện, `@Validate` ở cấp phương thức sẽ được ưu tiên cho phương thức đó (middleware kiểm tra `validation:method` trước hợp đồng của class). Các bí danh tiện lợi `@ValidateInput(schema)` và `@ValidateOutput(schema)` bọc lại `@Validate` cho các trường hợp chỉ xác thực đầu vào / chỉ xác thực đầu ra.

## Xác thực đầu ra {#output-validation}

Khi một `MethodContract` khai báo `output`, giá trị trả về sẽ được xác thực (giống nhau ở cả dev và prod). Chi phí này nhỏ nhưng khác không (~1µs cho mỗi đối tượng). Không có trường bật/tắt theo môi trường tích hợp sẵn trên hợp đồng; hãy tự kiểm soát điều đó (ví dụ bỏ qua `output` ngoài môi trường dev, hoặc thông qua `options`) nếu kết quả đo hiệu năng (profiling) cho thấy điều đó quan trọng. Xác thực đầu ra giúp bắt được các lỗi mà nếu không có nó sẽ lọt ra ngoài dưới dạng phản hồi không tương thích với định dạng truyền tải.

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Khai báo schema trực tiếp (inline) ở mọi phương thức.** Hãy định nghĩa schema một lần (trong tệp `schemas.ts`) rồi import vào. Schema inline dễ dẫn đến sự sai lệch giữa server và client.
- **Xác thực đầu ra của mọi phương thức.** Chỉ nên dành schema đầu ra cho các phương thức `@Public`. Các phương thức nội bộ đã được kiểm tra kiểu bởi TypeScript; việc xác thực tại runtime ở đó chỉ gây thêm chi phí mà không mang lại lợi ích.
