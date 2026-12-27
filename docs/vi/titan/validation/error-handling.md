---
sidebar_position: 3
id: "vi/titan/validation/error-handling"
slug: "/vi/docs/titan/validation/error-handling"
title: "Xử lý lỗi xác thực"
description: "Những gì client nhìn thấy khi xác thực thất bại — và cách định hình nó."
locale: "vi"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Xử lý lỗi xác thực {#validation-error-handling}

Khi quá trình xác thực thất bại, framework sẽ ném ra một `ValidationError`.
Client sẽ nhận được cùng một class với cùng payload qua mạng.
Trang này trình bày những gì có bên trong lỗi đó và cách tùy chỉnh
cấu trúc hiển thị cho client.

## Cấu trúc lỗi mặc định {#default-error-shape}

`ValidationError` chuẩn (từ `@omnitron-dev/titan/errors`)
kế thừa từ `TitanError`, vì vậy nó mang `code` / `httpStatus` / `details`
như mọi lỗi khác. Các vấn đề xác thực nằm trong `details.errors`, và
vị trí của mỗi vấn đề là một **`path` dạng chuỗi phân tách bằng dấu chấm**:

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

> `ValidationError` rút gọn từ
> `@omnitron-dev/titan/validation` (được `ValidationEngine` sử dụng)
> có đôi chút khác biệt: ở đó, `code` là chuỗi `'VALIDATION_ERROR'` và
> `statusCode` là `422`, đồng thời `toJSON()` phát ra `{ code, message,
> errors }`. Cả hai đều cung cấp các vấn đề dưới một mảng `errors`, chứ không phải
> `fields`.

Mã trạng thái `422` tuân theo quy ước REST cho trường hợp "hợp lệ về cú pháp nhưng
sai về ngữ nghĩa". Đối với các request không thể phân tích cú pháp hoàn toàn (msgpack sai định dạng,
service không xác định), framework sử dụng mã `400`.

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

Lỗi được bảo toàn xuyên suốt quá trình truyền qua mạng — Netron tuần tự hóa
`TitanError` và khôi phục lại đúng class đó (hệ thống phân cấp lỗi được
chia sẻ qua `@omnitron-dev/netron-protocol`), do đó `code`, `httpStatus`,
và `details` được giữ nguyên vẹn.

## Lỗi trường có cấu trúc {#structured-field-errors}

Mỗi phần tử trong `validationErrors` (được phản chiếu tại `details.errors`):

| Trường     | Kiểu       | Ý nghĩa                                                             |
| ---------- | ---------- | ------------------------------------------------------------------- |
| `path`     | `string`   | Đường dẫn phân tách bằng dấu chấm tới trường lỗi (`'address.zip'`)  |
| `message`  | `string`   | Thông báo dễ đọc cho người dùng (từ Zod hoặc giá trị ghi đè)        |
| `code`     | `string`   | Mã vấn đề của Zod (`invalid_format`, `too_small`)                   |
| `expected` | `unknown?` | Giá trị được kỳ vọng (khi có)                                       |
| `received` | `unknown?` | Giá trị đã nhận được (khi có)                                       |

`path` được tạo bằng cách nối đường dẫn vấn đề của Zod với dấu `.` — vì vậy các
trường lồng nhau có dạng như `'address.zip'`. Các form ở frontend có thể sử dụng trực tiếp giá trị này:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Tùy chỉnh thông báo {#customising-messages}

Thông báo cho từng trường thông qua Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Hoặc cấu hình toàn cục thông qua một error map tùy chỉnh:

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

## Chuyển đổi sang định dạng cho client {#translating-to-client-formats}

`ValidationError` chuẩn có các phương thức trợ giúp cho những định dạng
phổ biến và truy vấn theo từng trường:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` cũng là những phương thức phù hợp để
đưa vào body của API response.)

## Lỗi xác thực so với lỗi domain {#validation-vs-domain-errors}

Có hai loại lỗi rất dễ bị nhầm lẫn:

- **`ValidationError`** — dữ liệu đầu vào không khớp với schema. Mã trạng thái
  422. Client cần sửa lại dữ liệu đầu vào.
- **Lỗi xung đột / lỗi domain** — dữ liệu đầu vào khớp với schema nhưng
  không thể áp dụng (email đã được sử dụng, đơn hàng đã được giao).
  Mã trạng thái 409, được ném thông qua `Errors.conflict(...)` (một `TitanError` với
  `ErrorCode.CONFLICT`) hoặc một `DomainError`. Client nên thử lại với
  dữ liệu đầu vào khác hoặc hiển thị thông báo nghiệp vụ.

Hãy chọn đúng loại lỗi. Ném `ValidationError` cho trường hợp "email đã được
sử dụng" sẽ báo cho client rằng "email của bạn sai định dạng", điều này là không chính xác.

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

- **Bắt `ValidationError` rồi ném lại dưới dạng `Error`.** Việc này làm mất
  chi tiết có cấu trúc; client sẽ chỉ thấy một lỗi 500 mù mờ.
- **Tự xác thực thủ công trong phần thân phương thức.** Làm mất đi
  lợi thế hiệu năng của trình xác thực biên dịch trước và gây trùng lặp
  schema. Hãy dùng `@Validate` hoặc `@Contract`.
- **Trả về lỗi xác thực như giá trị thành công.** Một phản hồi 200
  kèm mảng `errors` buộc client phải kiểm tra cả mã trạng thái HTTP
  lẫn body. Hãy ném lỗi ra; để framework tự báo hiệu thất bại.

→ Quay lại [Tổng quan về xác thực](./overview.md).

## Các HTTP upload bị từ chối {#rejected-http-uploads}

HTTP transport gốc của Node trả về mã `413` tương ứng trước khi gọi
service khi độ dài được khai báo hoặc phần thân đang stream vượt quá
`maxRequestSize`. Nó loại bỏ phần dữ liệu đầu vào còn lại mà không giữ lại các chunk.
Việc đóng socket ngay lập tức sau khi gửi từ chối có thể làm đặt lại một luồng upload
vẫn đang truyền, khiến client gặp lỗi `EPIPE` hoặc `ECONNRESET` thay vì nhận được
kết quả HTTP. Do đó, transport cho phép cả hai chiều response và request
hoàn tất trước khi thực hiện đóng kết nối theo yêu cầu.

Các upload bị từ chối vẫn bị giới hạn bởi `requestTimeout`; nếu quá trình thực thi
request thông thường đã tắt rõ ràng timeout đó, giá trị mặc định 30 giây thông thường
vẫn giới hạn thời gian hủy bỏ phần thân bị từ chối. Một client không bao giờ hoàn tất
quá trình upload không thể giữ request bị từ chối đó tồn tại vô thời hạn. Giới hạn tiếp nhận
và quá trình xác thực của service vẫn độc lập với nhau.
