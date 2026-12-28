---
sidebar_position: 3
id: "vi/titan/validation/error-handling"
slug: "/vi/docs/titan/validation/error-handling"
title: "Xử lý lỗi xác thực"
description: "Những gì phía client nhận được khi xác thực thất bại — và cách định hình nó."
locale: "vi"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Xử lý lỗi xác thực {#validation-error-handling}

Khi quá trình xác thực thất bại, framework sẽ ném ra một `ValidationError`. Phía client nhận được đúng lớp lỗi đó với cùng payload qua mạng. Trang này trình bày những gì có bên trong đối tượng lỗi và cách tùy chỉnh cấu trúc trả về cho client.

## Cấu trúc lỗi mặc định {#default-error-shape}

Lớp `ValidationError` chuẩn (từ `@omnitron-dev/titan/errors`) kế thừa `TitanError`, do đó nó mang theo `code` / `httpStatus` / `details` giống như bất kỳ lỗi nào khác. Các vấn đề xác thực nằm trong `details.errors`, và vị trí của mỗi vấn đề là một **`path` dạng chuỗi phân tách bằng dấu chấm**:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> Lớp `ValidationError` gọn nhẹ từ `@omnitron-dev/titan/validation` (được `ValidationEngine` sử dụng) có sự khác biệt: ở đó, `code` là chuỗi `'VALIDATION_ERROR'` và `statusCode` là `422`, đồng thời phương thức `toJSON()` của nó trả về `{ code, message, errors }`. Cả hai đều công khai các vấn đề dưới dạng một mảng `errors`, chứ không phải `fields`.

Mã trạng thái `422` tuân theo quy ước REST cho trường hợp "đúng cú pháp nhưng sai về mặt ngữ nghĩa". Đối với các yêu cầu hoàn toàn không thể phân tích cú pháp (msgpack sai định dạng, dịch vụ không xác định), framework sử dụng mã `400`.

## Ở phía client {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

Lỗi được bảo toàn nguyên vẹn khi truyền qua mạng — Netron tuần tự hóa (serialise) `TitanError` và khôi phục (rehydrate) lại thành đúng lớp đó (hệ thống phân cấp lớp được chia sẻ qua `@omnitron-dev/netron-protocol`), vì vậy `code`, `httpStatus` và `details` vẫn giữ nguyên vẹn.

:::caution{title="Bẫy lớp lỗi kép trong cùng tiến trình (in-process)"}
Khi bắt lỗi xác thực **trực tiếp trong cùng tiến trình** (ngoài quá trình giải tuần tự hóa qua mạng của Netron), `ValidationEngine`, `@Validate` và `@Contract` ném ra lớp `ValidationError` gọn nhẹ từ `@omnitron-dev/titan/validation` — **chứ không phải** lớp con của `TitanError` từ `@omnitron-dev/titan/errors`. Việc kiểm tra `e instanceof ValidationError` với lớp từ `/errors` sẽ trả về `false` khi chạy trong cùng tiến trình; hãy import đúng lớp `ValidationError` tương ứng từ `@omnitron-dev/titan/validation` hoặc kiểm tra `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Lỗi trường có cấu trúc {#structured-field-errors}

Mỗi phần tử trong `validationErrors` (được phản ánh tại `details.errors`):

| Trường     | Kiểu       | Ý nghĩa                                                              |
| ---------- | ---------- | -------------------------------------------------------------------- |
| `path`     | `string`   | Đường dẫn phân tách bằng dấu chấm tới trường lỗi (`'address.zip'`)   |
| `message`  | `string`   | Thông báo dễ đọc cho người dùng (từ Zod hoặc được ghi đè)            |
| `code`     | `string`   | Mã vấn đề của Zod (`invalid_format`, `too_small`)                    |
| `expected` | `unknown?` | Giá trị kỳ vọng (khi có)                                             |
| `received` | `unknown?` | Giá trị thực tế nhận được (khi có)                                   |

`path` được tạo bằng cách nối đường dẫn vấn đề của Zod bằng dấu `.` — vì vậy các trường lồng nhau sẽ có dạng như `'address.zip'`. Các biểu mẫu ở frontend có thể sử dụng trực tiếp giá trị này:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Tùy chỉnh thông báo lỗi {#customising-messages}

Thông báo cho từng trường thông qua Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Hoặc trên toàn cục thông qua một error map tùy chỉnh:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## Chuyển đổi sang định dạng phía client {#translating-to-client-formats}

Lớp `ValidationError` chuẩn có các phương thức trợ giúp cho các định dạng phổ biến và truy vấn theo từng trường:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` cũng là những lựa chọn phù hợp để đưa vào phần thân phản hồi API.)

## Lỗi xác thực so với lỗi nghiệp vụ (domain) {#validation-vs-domain-errors}

Có hai loại lỗi rất dễ bị nhầm lẫn:

- **`ValidationError`** — dữ liệu đầu vào không khớp với schema. Mã trạng thái 422. Client cần sửa lại dữ liệu đầu vào.
- **Lỗi xung đột / nghiệp vụ (domain error)** — dữ liệu đầu vào khớp với schema nhưng không thể áp dụng được (email đã được sử dụng, đơn hàng đã được giao). Mã trạng thái 409, được ném ra thông qua `Errors.conflict(...)` (một `TitanError` với `ErrorCode.CONFLICT`) hoặc một `DomainError`. Client nên thử lại với dữ liệu đầu vào khác hoặc hiển thị thông báo nghiệp vụ.

Hãy sử dụng đúng loại lỗi. Việc ném `ValidationError` cho trường hợp "email đã được sử dụng" đồng nghĩa với việc báo cho client rằng "email của bạn sai định dạng", điều này không chính xác.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Các anti-pattern cần tránh {#anti-patterns}

- **Bắt `ValidationError` rồi ném lại dưới dạng `Error`.** Làm mất đi chi tiết có cấu trúc; phía client chỉ nhận được lỗi 500 mơ hồ.
- **Tự xác thực thủ công trong phần thân phương thức.** Làm mất đi lợi thế hiệu năng của trình xác thực được biên dịch trước và gây trùng lặp schema. Hãy sử dụng `@Validate` hoặc `@Contract`.
- **Trả về lỗi xác thực như một giá trị thành công.** Một phản hồi 200 kèm theo mảng `errors` buộc client phải kiểm tra cả mã trạng thái HTTP lẫn phần thân phản hồi. Hãy ném lỗi ra; để framework tự phát tín hiệu thất bại.

→ Quay lại [Tổng quan về Xác thực](./overview.md).

## Các yêu cầu tải lên HTTP bị từ chối {#rejected-http-uploads}

Lớp truyền tải Node HTTP gốc trả về mã `413` tương ứng trước khi gọi dịch vụ khi độ dài khai báo hoặc phần thân đang truyền trực tuyến (streamed body) vượt quá `maxRequestSize`. Nó loại bỏ phần dữ liệu đầu vào còn lại mà không giữ lại các đoạn dữ liệu (chunk). Việc đóng socket ngay lập tức sau khi gửi từ chối có thể làm ngắt kết nối một quá trình tải lên vẫn đang diễn ra, khiến client gặp lỗi `EPIPE` hoặc `ECONNRESET` thay vì nhận được kết quả HTTP. Do đó, lớp truyền tải cho phép cả chiều phản hồi và chiều yêu cầu hoàn tất trước khi thực hiện đóng kết nối theo yêu cầu.

Các lượt tải lên bị từ chối vẫn chịu giới hạn bởi `requestTimeout`; nếu việc thực thi yêu cầu thông thường đã tắt rõ ràng thời gian chờ này, giá trị mặc định 30 giây thông thường vẫn giới hạn thời gian xử lý hủy bỏ phần thân bị từ chối. Một client không bao giờ hoàn tất việc tải lên không thể giữ cho yêu cầu bị từ chối đó tồn tại vô thời hạn. Giới hạn tiếp nhận và quy trình xác thực dịch vụ vẫn độc lập với nhau.
