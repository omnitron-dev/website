---
sidebar_position: 2
id: "vi/titan/validation/contracts"
slug: "/vi/docs/titan/validation/contracts"
title: "Hợp đồng"
description: "Hợp đồng phương thức — ràng buộc schema đầu vào và đầu ra trong một khai báo duy nhất."
locale: "vi"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Hợp đồng {#contracts}

Một `Contract` gom các schema đầu vào/đầu ra theo từng phương thức (cùng với metadata tùy chọn) cho toàn bộ một service. `@Contract` áp dụng hợp đồng này cho **class** của service, ánh xạ từng tên phương thức tới `{ input, output, … }` tương ứng của nó.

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

Mỗi `MethodContract` có thể khai báo `input`, `output`, `errors` (một `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`), và phần mở rộng `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Điều gì xảy ra khi hợp đồng được áp dụng — `ValidationMiddleware` sẽ bọc từng phương thức có hợp đồng khai báo `input` hoặc `output` (`src/validation/validation-middleware.ts`):

1. **Xác thực đầu vào.** Đối số đầu tiên được parse theo `input` của phương thức trước khi phần thân phương thức chạy. Nếu thất bại sẽ ném ra `ValidationError` (status 422).
2. **Xác thực đầu ra.** Giá trị trả về được parse theo `output` sau khi phần thân phương thức chạy. Nếu thất bại sẽ ném ra chính `ValidationError` đó — quá trình xác thực đầu ra chạy qua cùng đường dẫn `validateAsync` giống như đầu vào. Đối với phương thức `stream`, mỗi phần tử được yield đều được xác thực theo `output`.
3. **Phơi bày metadata.** Decorator lưu hợp đồng vào reflection metadata (`validation:contract`) và hợp nhất nó vào metadata `netron:service` của service, nhờ đó các client (và Omnitron console) có thể truy vấn cấu trúc của nó.

## Tại sao dùng hợp đồng thay vì chỉ dùng schema {#why-contracts-not-just-schemas}

Decorator cấp phương thức `@Validate(mc)` xác thực từng phương thức ngay tại chỗ. Decorator cấp class `@Contract` bổ sung thêm:

- **Một đối tượng hợp đồng duy nhất cho toàn bộ service.** Định nghĩa `input`/`output` của mọi phương thức trong một bản đồ duy nhất, import và tái sử dụng nó ở phía client.
- **Xác thực đầu ra tại ranh giới.** Bắt các lỗi kiểu "tôi trả về `undefined` khi đã cam kết trả về `User`" trước khi giá trị rời khỏi service. (Chạy ở cả dev và prod — xem bên dưới.)
- **Truy vấn định dạng truyền tải.** Vì hợp đồng được lưu trong metadata của service, Omnitron console có thể hiển thị nó cho bất kỳ service nào đã đăng ký.
- **Quản lý phiên bản.** Hợp đồng mang theo metadata bao gồm `version`, song hành cùng phiên bản của service.
- **Schema lỗi theo từng mã trạng thái.** Trường `errors` của `MethodContract` gắn một Zod schema cho từng HTTP status mà phương thức có thể trả về.

## Quản lý phiên bản {#versioning}

Trường `version` của hợp đồng nằm trong metadata của nó, độc lập với phiên bản của service:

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

## Tính tương thích khi triển khai phản hồi (`checkResponseCompatibility`) {#response-rollout-compatibility}

Trước khi triển khai hoặc hoàn tác một thay đổi schema phản hồi giữa các reader và provider được triển khai độc lập, hãy kiểm tra thứ tự triển khai bằng `checkResponseCompatibility({ current, next })` từ `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`):

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Mỗi mẫu dữ liệu được sao chép qua `structuredClone` trước khi xác thực để các schema không thể làm biến đổi fixture; một schema từ chối chính các mẫu của phiên bản mình sẽ ném lỗi ngay lập tức. Hãy sử dụng `result.rollout` và `result.rollback` trong các cổng phát hành để xác nhận liệu reader hay provider phải triển khai trước, hoặc liệu một thay đổi có bị `blocked` và đòi hỏi quá trình mở rộng nhiều bước hay không.

## Các mẫu hợp đồng dựng sẵn {#predefined-contract-templates}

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

Đối với một hợp đồng tùy biến hoàn toàn, còn có fluent builder `contractBuilder()`: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schema lỗi theo từng mã trạng thái {#per-status-error-schemas}

Một `MethodContract` có thể khai báo payload lỗi cho từng mã trạng thái (trường `errors` là `Record<number, ZodSchema>` — HTTP status → schema payload):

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

Các schema này là *hợp đồng định kiểu cho những lỗi bạn phát ra*, không phải một interceptor tự động. Hãy ném lỗi đã được xác thực theo hợp đồng bằng `ContractError.create(contract, method, status, payload)` — phương thức này tra cứu schema cho cặp method+status đó và parse `payload` theo schema tương ứng, nhờ vậy một payload lỗi sai định dạng sẽ thất bại sớm ngay tại nguồn:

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

Kiểu tĩnh của `payload` được suy luận từ hợp đồng thông qua `ContractTypes.Errors`, vì vậy một mã trạng thái không nằm trong danh sách hoặc một payload không khớp schema sẽ gây lỗi ngay tại thời điểm biên dịch.

## Khi nào dùng `@Validate` và khi nào dùng `@Contract` {#when-to-use-validate-vs-contract}

Cả hai decorator đều mang **cùng một cấu trúc `MethodContract`** — `@Validate` nhận một `MethodContract` còn `@Contract` nhận một map gồm các `MethodContract`. Do đó lựa chọn không nằm ở *những tính năng xác thực nào* bạn nhận được (cả hai đều hỗ trợ `input`, `output`, `errors`, `stream`, `options`); mà nằm ở *nơi đặt schema* và việc bạn có muốn một đối tượng hợp đồng duy nhất có tên, có phiên bản và có thể introspect hay không.

| Dùng `@Validate(mc)` (phương thức) khi …             | Dùng `@Contract(c)` (class) khi …               |
| --------------------------------------------------- | ----------------------------------------------- |
| Bạn muốn chú thích một phương thức ngay tại chỗ     | Bạn muốn một hợp đồng bao phủ nhiều phương thức |
| Schema chỉ dùng cục bộ cho phương thức đó           | Bạn muốn một đối tượng hợp đồng duy nhất có thể tái sử dụng |
| Bạn không cần hợp đồng có tên/phiên bản             | Hợp đồng ổn định và đáng để quản lý phiên bản   |
| Phạm vi hợp đồng nhỏ / mang tính ad hoc             | Client/console cần introspect toàn bộ API       |

`@Validate` là method decorator cho từng phương thức; `@Contract` là class decorator cho toàn bộ service. Khi cả hai cùng xuất hiện, `@Validate` ở cấp phương thức sẽ được ưu tiên cho phương thức đó (middleware kiểm tra `validation:method` trước hợp đồng của class). Các alias tiện lợi `@ValidateInput(schema)` và `@ValidateOutput(schema)` bọc `@Validate` cho các trường hợp chỉ xác thực đầu vào / chỉ xác thực đầu ra.

## Xác thực đầu ra {#output-validation}

Khi một `MethodContract` khai báo `output`, giá trị trả về sẽ được xác thực (ở cả dev và prod). Chi phí này nhỏ nhưng khác không (~1µs cho mỗi đối tượng). Không có trường bật/tắt theo môi trường tích hợp sẵn trên hợp đồng; hãy tự kiểm soát nếu kết quả profiling cho thấy điều đó quan trọng (ví dụ: lược bỏ `output` ngoài môi trường dev, hoặc thông qua `options`). Xác thực đầu ra giúp bắt những lỗi vốn có thể bị phát hành thành các phản hồi không tương thích trên đường truyền.

## Các mẫu cần tránh {#anti-patterns}

- **Viết schema inline ở mọi phương thức.** Hãy định nghĩa schema một lần (trong tệp `schemas.ts`) rồi import vào. Schema inline dẫn đến sự lệch pha giữa server và client.
- **Xác thực đầu ra của mọi phương thức.** Hãy dành output schema cho các phương thức `@Public`. Các phương thức nội bộ đã được kiểm kiểu bởi TypeScript; việc xác thực tại runtime ở đó chỉ tạo thêm chi phí mà không mang lại lợi ích.
