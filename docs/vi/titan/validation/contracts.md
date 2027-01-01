---
sidebar_position: 2
id: "vi/titan/validation/contracts"
slug: "/vi/docs/titan/validation/contracts"
title: "Hợp đồng (Contracts)"
description: "Hợp đồng phương thức — gắn kết schema đầu vào + đầu ra thành một khai báo duy nhất."
locale: "vi"
canonicalId: "titan/validation/contracts"
canonicalSha256: "f54ad809f9515db2"
---

# Hợp đồng (Contracts) {#contracts}

Một `Contract` đóng gói các schema đầu vào/đầu ra theo từng phương thức (cùng với metadata tùy chọn) cho toàn bộ một service. `@Contract` áp dụng nó lên **class** của service, ánh xạ mỗi tên phương thức với `{ input, output, … }` tương ứng của phương thức đó.

## Cấu trúc cơ bản {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="Thứ tự decorator rất quan trọng trên WebSocket / TCP / Unix"}
TypeScript thực thi các class decorator từ dưới lên trên, và `@Contract` chỉ gộp vào metadata `'netron:service'` khi `'netron:service'` đã tồn tại. Việc đặt `@Contract(...)` **bên dưới** `@Service(...)` sẽ khiến `@Service` ghi đè `'netron:service'` với `contract: undefined`: HTTP sẽ fallback về `'validation:contract'`, nhưng WebSocket, TCP và Unix (`RemotePeer`) chỉ đọc `stub.definition.meta` và sẽ âm thầm bỏ qua bước validation. Luôn đặt `@Contract(...)` **bên trên** `@Service(...)` hoặc truyền vào `@Service({ name, version, contract })`.
:::

Mỗi `MethodContract` có thể khai báo `input`, `output`, `errors` (một `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`), và phần mở rộng `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Việc thực thi kiểm tra ở runtime được chia qua hai tầng trong `v0.4.46`:

1. **Tự động kiểm tra đầu vào Netron RPC (`validateMethodInput`).** Trên mọi lời gọi RPC đến qua HTTP, WebSocket, TCP và Unix, Netron sẽ parse tham số đầu tiên theo schema `input` của phương thức trước khi gọi handler. Nếu thất bại, hệ thống ném ra `TitanError` với `ErrorCode.INVALID_ARGUMENT` (mã trạng thái `400`, chỉ bao gồm `details.fields` khi `NODE_ENV === 'development'`). Netron **không** tự động chạy kiểm tra `output` hoặc `stream`.
2. **Thực thi đầy đủ qua `ValidationMiddleware` (`applyToInstance` / `wrapService`).** Việc bọc một instance của service bằng `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (hoặc `wrapService(instance, UsersContract)`) từ `@omnitron-dev/titan/validation` sẽ thực thi kiểm tra cho `input`, `output` và từng chunk `stream` (còn `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` thực thi các decorator `@Validate` ở cấp phương thức), ném ra `ValidationError` (mã trạng thái `422`) khi thất bại.
3. **Phơi bày metadata phía server.** `@Contract` lưu trữ contract trong `validation:contract` và gộp nó vào `netron:service` phục vụ điều phối phía server cũng như sinh HTTP OpenAPI. Vì các schema Zod không thể tuần tự hóa bằng msgpack, `publicServiceMetadata` chủ động loại bỏ `contract` trước khi gửi các định nghĩa service qua kết nối nhị phân Netron.

## Tại sao dùng contract thay vì chỉ dùng schema {#why-contracts-not-just-schemas}

Decorator ở cấp phương thức `@Validate(mc)` ghi nhận metadata cho `ValidationMiddleware` ngay tại một phương thức. Một `@Contract` ở cấp class bổ sung thêm:

- **Tự động kiểm tra đầu vào Netron RPC.** Được gắn trực tiếp vào luồng điều phối HTTP, WebSocket, TCP và Unix mà không cần bọc instance thủ công.
- **Một đối tượng contract duy nhất cho toàn bộ service.** Định nghĩa `input`/`output` của mọi phương thức trong một bản đồ (map) duy nhất, import và tái sử dụng lại nó ở phía client.
- **Tùy chọn kiểm tra đầu ra với `ValidationMiddleware`.** Khi được bọc qua `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (hoặc `wrapService(instance, contract)`), giúp phát hiện lỗi kiểu "Tôi đã trả về `undefined` khi đã cam kết trả về một `User`" trước khi giá trị rời khỏi service.
- **Metadata cho OpenAPI & introspection phía server.** Được lưu trên định nghĩa service phía server (bị loại bỏ khỏi các định nghĩa Netron nhị phân trên đường truyền vì schema Zod không thể tuần tự hóa bằng msgpack).
- **Quản lý phiên bản (Versioning).** Một contract mang metadata bao gồm `version`, song hành cùng phiên bản của service.
- **Schema lỗi theo từng mã trạng thái.** Bản đồ `errors` của `MethodContract` gắn kết một schema Zod với mỗi mã trạng thái HTTP mà phương thức có thể trả về.

## Quản lý phiên bản {#versioning}

`version` của một contract nằm trong metadata của nó, độc lập với phiên bản của service:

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

## Tính tương thích khi triển khai response (`checkResponseCompatibility`) {#response-rollout-compatibility}

Trước khi triển khai (roll out) hoặc hoàn tác (roll back) một thay đổi schema response giữa các reader và provider được triển khai độc lập, hãy kiểm tra thứ tự triển khai bằng `checkResponseCompatibility({ current, next })` từ `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`):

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

Mỗi mẫu dữ liệu được sao chép qua `structuredClone` trước khi kiểm tra để các schema không thể làm biến đổi fixture; một schema từ chối chính các mẫu thuộc phiên bản của nó sẽ ném lỗi ngay lập tức. Hãy sử dụng `result.rollout` và `result.rollback` trong các cổng phát hành (release gate) để xác nhận liệu reader hay provider phải được triển khai trước, hay một thay đổi bị `blocked` và đòi hỏi quá trình mở rộng nhiều bước.

## Các mẫu contract dựng sẵn {#predefined-contract-templates}

Namespace `Contracts` đi kèm sẵn các cấu trúc dựng sẵn:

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

Để tạo một contract tùy biến hoàn toàn, còn có `contractBuilder()` theo phong cách fluent: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schema lỗi theo từng mã trạng thái {#per-status-error-schemas}

Một `MethodContract` có thể khai báo payload lỗi cho từng mã trạng thái (trường `errors` là `Record<number, ZodSchema>` — mã trạng thái HTTP → schema của payload):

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

Các schema này là *hợp đồng định kiểu cho các lỗi bạn phát ra*, không phải một bộ chặn (interceptor) tự động. Hãy ném một lỗi đã được kiểm tra theo contract bằng `ContractError.create(contract, method, status, payload)` — nó sẽ tra cứu schema cho cặp phương thức+trạng thái đó và parse `payload` theo schema, nhờ vậy một payload lỗi sai định dạng sẽ thất bại ngay tại nguồn:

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

Kiểu tĩnh của `payload` được suy luận từ contract thông qua `ContractTypes.Errors`, do đó một mã trạng thái không nằm trong danh sách hoặc một payload không khớp schema sẽ gây lỗi ngay ở bước biên dịch.

## Khi nào dùng `@Validate` so với `@Contract` {#when-to-use-validate-vs-contract}

Cả hai decorator đều mang **cùng cấu trúc `MethodContract`** — `@Validate` nhận một `MethodContract` còn `@Contract` nhận một map chứa các contract đó. Tuy nhiên trong `v0.4.46`, chỉ **`@Contract`** ở cấp class được tự động thực thi bởi luồng điều phối Netron RPC (chỉ dành cho `input`); **`@Validate`** ở cấp phương thức, `@ValidateInput`, `@ValidateOutput`, cũng như các kiểm tra `output`/`stream` yêu cầu bọc bằng `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).

| Dùng `@Validate(mc)` (phương thức) khi …             | Dùng `@Contract(c)` (class) khi …                      |
| --------------------------------------------------- | ------------------------------------------------------ |
| Bạn bọc service bằng `ValidationMiddleware`         | Bạn muốn tự động kiểm tra đầu vào Netron RPC           |
| Bạn muốn chú thích trực tiếp trên một phương thức   | Bạn muốn một contract bao phủ nhiều phương thức        |
| Schema mang tính cục bộ cho phương thức đó          | Bạn muốn một contract duy nhất tái sử dụng, có version |
| Bạn cũng cần kiểm tra `output` hoặc `stream`        | Bạn muốn có metadata HTTP OpenAPI phía server          |

`@Validate` là decorator cấp phương thức cho từng phương thức riêng lẻ; `@Contract` là decorator cấp class cho toàn bộ service. Khi `ValidationMiddleware` chạy và cả hai đều có mặt, `@Validate` ở cấp phương thức sẽ được ưu tiên cho phương thức đó (middleware kiểm tra `validation:method` trước contract của class). Các alias tiện lợi `@ValidateInput(schema)` và `@ValidateOutput(schema)` bọc `@Validate` cho các trường hợp chỉ kiểm tra đầu vào / chỉ kiểm tra đầu ra.

## Kiểm tra đầu ra {#output-validation}

Khi một `MethodContract` khai báo `output` **và** service được bọc bằng `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (hoặc `wrapService(instance, contract)`), giá trị trả về sẽ được kiểm tra (cả ở môi trường dev lẫn prod; bản thân luồng điều phối Netron RPC chỉ kiểm tra `input`). Chi phí này nhỏ nhưng khác không (~1µs cho mỗi đối tượng). Không có trường bật/tắt theo môi trường tích hợp sẵn trên contract; hãy tự kiểm soát nếu cần (ví dụ: bỏ qua `output` ngoài môi trường dev, hoặc thông qua `options`) nếu việc đo hiệu năng (profiling) cho thấy điều đó đáng kể. Kiểm tra đầu ra giúp bắt sớm các lỗi mà nếu bỏ qua sẽ lọt ra ngoài thành các response không tương thích định dạng truyền tải.

## Các mẫu nên tránh (Anti-patterns) {#anti-patterns}

- **Khai báo schema trực tiếp (inline) tại mọi phương thức.** Hãy định nghĩa các schema một lần (trong tệp `schemas.ts`) rồi import vào. Schema inline dễ dẫn đến sự sai lệch (drift) giữa server và client.
- **Kiểm tra đầu ra cho mọi phương thức.** Hãy dành schema đầu ra cho các phương thức `@Public`. Các phương thức nội bộ đã được kiểm tra kiểu bởi TypeScript; kiểm tra ở runtime tại đó chỉ tốn chi phí phụ trội mà không mang lại lợi ích.
