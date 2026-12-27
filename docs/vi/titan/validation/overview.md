---
sidebar_position: 1
id: "vi/titan/validation/overview"
slug: "/vi/docs/titan/validation/overview"
title: "Xác thực"
description: "Xác thực đầu vào dựa trên schema tại ranh giới service."
locale: "vi"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Xác thực {#validation}

Nhiệm vụ của một service là có thể tin cậy vào dữ liệu đầu vào của nó. Để làm được điều đó, framework cần biết *cấu trúc* mà đầu vào phải tuân theo. Hệ thống xác thực của Titan sử dụng Zod schema tại ranh giới service — mang tính khai báo, nhanh chóng và an toàn kiểu.

## Những gì Titan xác thực {#what-titan-validates}

Theo mặc định, **chỉ xác thực những gì bạn yêu cầu**. Titan không tự động xác thực mọi tham số — làm vậy sẽ buộc mọi phương thức đều phải có schema ngay cả khi hệ thống kiểu đã đảm bảo cho bạn rồi.

Nơi việc xác thực mang lại giá trị:

| Ranh giới                                                | Xác thực |
| -------------------------------------------------------- | -------- |
| Phương thức `@Public` được gọi từ một Netron client      | Có       |
| Phương thức nội bộ được gọi từ `@Service` khác cùng tiến trình | Tùy chọn |
| Hàm hỗ trợ private bên trong một class                   | Không    |
| Các tham số của constructor                              | Không    |

Quy tắc chung: xác thực tại *ranh giới tin cậy*. Một phương thức `@Public` là ranh giới tin cậy chuẩn mực; bất cứ dữ liệu nào đi qua mạng đều không đáng tin cho đến khi được phân tích cú pháp dựa trên một schema.

## Ví dụ tối giản {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` xác thực **đối số đầu tiên** của phương thức dựa trên `input`. Các dạng viết tắt `@ValidateInput(schema, options?)` và `@ValidateOutput(schema, options?)` có sẵn cho các trường hợp phổ biến.

Phần thân của `create` chỉ chạy nếu đầu vào vượt qua bước xác thực. Nếu không, bên gọi sẽ nhận được một `ValidationError` có định kiểu kèm theo các thông báo lỗi ở cấp độ từng trường của schema.

## Cách xác thực vận hành {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Quá trình xác thực diễn ra **trước** phần thân phương thức, như một phần của quá trình điều phối lời gọi Netron:

1. Tầng truyền tải nhận các byte.
2. msgpack giải mã thành đối tượng đối số của lời gọi.
3. `@Validate({ input })` (hoặc `@Contract` ở cấp độ class) chạy schema đối với đối số đầu tiên của phương thức.
4. Khi thành công: giá trị đã được parse (và có thể đã được biến đổi) sẽ thay thế đầu vào thô. Phần thân phương thức chạy với giá trị đáng tin cậy đó.
5. Khi thất bại: một `ValidationError` được gửi trả lại cho client. Phần thân phương thức không chạy.

Schema được **biên dịch trước** tại thời điểm áp dụng decorator, chứ không phải trên mỗi lời gọi. Chi phí phụ trội cho việc xác thực trên mỗi lời gọi chỉ tính bằng micro-giây đối với các schema thông thường.

## Những gì bạn có thể biểu diễn {#what-you-can-express}

Zod cung cấp cho bạn đầy đủ bộ công cụ:

- Các kiểu nguyên thủy (`string`, `number`, `boolean`, `date`).
- Các kiểu tổng hợp (`object`, `array`, `tuple`, `union`, `intersection`).
- Các ràng buộc tinh chỉnh (`min`, `max`, `regex`, `email`, các hàm kiểm tra tùy chỉnh).
- Các phép biến đổi (`trim`, `toLowerCase`, các phép ánh xạ tùy chỉnh).
- Discriminated union (`z.discriminatedUnion`).
- Schema đệ quy (`z.lazy`).
- Branded type (`.brand<'UserId'>`).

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

Kiểu TypeScript `z.infer<typeof OrderSchema>` chính là kiểu mà phần thân phương thức của bạn nhìn thấy.

## Các tùy chọn kết quả xác thực {#validation-result-options}

Hành vi được kiểm soát thông qua `options` của contract (`ValidationOptions`). Trường `mode` quyết định cách xử lý các khóa không xác định:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Các `ValidationOptions` khác bao gồm `abortEarly`, `coerce`, `errorFormat` (`'simple' | 'detailed'`), `errorMap` và `cacheValidators`. Giá trị mặc định chính xác phụ thuộc vào schema (một `z.object` thông thường sẽ loại bỏ các khóa không xác định trừ khi áp dụng `.strict()`/`.passthrough()`); đối với các API production, hãy khai báo tường minh.

## Đọc tiếp {#read-on}

| Trang                                             | Khi nào nên đọc                                                |
| ------------------------------------------------- | -------------------------------------------------------------- |
| [Contract](./contracts.md)                        | Schema đầu vào + đầu ra theo từng phương thức dưới dạng contract |
| [Xử lý lỗi](./error-handling.md)                  | Những gì client nhìn thấy khi xác thực thất bại                |
