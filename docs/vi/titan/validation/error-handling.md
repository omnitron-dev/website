---
sidebar_position: 3
id: "vi/titan/validation/error-handling"
slug: "/vi/docs/titan/validation/error-handling"
title: "Xử lý lỗi xác thực"
description: "Những gì phía client nhìn thấy khi quá trình xác thực thất bại — và cách định hình phản hồi đó."
locale: "vi"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Xử lý lỗi xác thực {#validation-error-handling}

Lỗi xác thực sẽ có một trong hai cấu trúc sau, tùy thuộc vào tầng xử lý đã chạy:

- **Xác thực đầu vào `@Contract` tự động của Netron RPC (`validateMethodInput`)**
  ném ra một `TitanError` với `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'`, và `details.fields` **chỉ** được điền
  khi `NODE_ENV === 'development'` (thông tin chi tiết tối giản ở môi trường production
  giúp tránh rò rỉ schema).
- **`ValidationEngine` / `ValidationMiddleware` (bọc tường minh quanh `@Validate`
  hoặc `@Contract`)** ném ra `ValidationError` (mã trạng thái `422`) kèm theo lỗi có cấu trúc
  theo từng trường.

Trang này trình bày cả hai cấu trúc lỗi và cách tùy chỉnh thông báo
xác thực hiển thị cho phía client.

## Cấu trúc lỗi mặc định {#default-error-shape}

### Lỗi `@Contract` tự động của Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Khi bộ điều phối RPC tích hợp sẵn của Netron từ chối một tham số `input`
không hợp lệ của `@Contract`, phía client nhận được `TitanError` (`400`) thay vì `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `ValidationError` (`422`) từ `@omnitron-dev/titan/errors` và `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Lớp `ValidationError` chuẩn (từ `@omnitron-dev/titan/errors`)
kế thừa từ `TitanError`, vì vậy nó mang `code` / `httpStatus` / `details`
giống như mọi lỗi khác. Các vấn đề xác thực nằm trong `details.errors`, và
vị trí của từng vấn đề là một **`path` dạng chuỗi phân tách bằng dấu chấm**:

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

> Lớp `ValidationError` gọn nhẹ từ
> `@omnitron-dev/titan/validation` (được `ValidationEngine` sử dụng)
> có điểm khác biệt: ở đó, `code` là chuỗi `'VALIDATION_ERROR'` và
> `statusCode` là `422`, đồng thời phương thức `toJSON()` trả về `{ code, message,
> errors }`. Cả hai đều cung cấp danh sách vấn đề dưới mảng `errors`, không phải
> `fields`.

Mã trạng thái `422` tuân theo quy ước REST cho trường hợp "hợp lệ về mặt cú pháp nhưng
sai về mặt ngữ nghĩa". Đối với các yêu cầu không thể phân tích cú pháp (msgpack sai định dạng,
service không xác định), framework sử dụng mã `400`.

## Ở phía client {#on-the-client-side}

Hãy kiểm tra cả `ValidationError` (`422`, khi service của bạn ném ra `ValidationError`
chuẩn hoặc bọc bằng `ValidationMiddleware`) lẫn
`ErrorCode.INVALID_ARGUMENT` (`400`, khi bước kiểm tra đầu vào `@Contract` tự động của Netron
từ chối lời gọi):

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Khi một service ném ra `ValidationError` chuẩn từ
`@omnitron-dev/titan/errors` (hoặc `TitanError` từ bước kiểm tra `@Contract`
tự động của Netron), Netron tuần tự hóa `TitanError` và khôi phục lại thực thể lỗi trên
các peer nhị phân (cũng như ánh xạ sang HTTP status + phần thân JSON trên HTTP), bảo toàn
`code`, `httpStatus`, và `details`.

:::caution{title="Bẫy hai lớp khi bắt lỗi trong cùng tiến trình"}
Khi bắt lỗi xác thực **trong cùng tiến trình** từ `ValidationEngine` hoặc
`ValidationMiddleware` (bọc quanh `@Validate` / `@Contract`), đối tượng được ném ra
là lớp `ValidationError` gọn nhẹ từ `@omnitron-dev/titan/validation` —
**không phải** lớp con của `TitanError` từ `@omnitron-dev/titan/errors`. Phép kiểm tra
`e instanceof ValidationError` với lớp từ `/errors` sẽ trả về `false`
khi chạy trong cùng tiến trình; hãy import đúng lớp `ValidationError` từ
`@omnitron-dev/titan/validation` hoặc kiểm tra
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Lỗi trường có cấu trúc {#structured-field-errors}

Mỗi phần tử trong `validationErrors` (được phản chiếu tại `details.errors`):

| Trường     | Kiểu       | Ý nghĩa                                         |
| ---------- | ---------- | ----------------------------------------------- |
| `path`     | `string`   | Đường dẫn phân tách bằng dấu chấm tới trường lỗi (`'address.zip'`) |
| `message`  | `string`   | Thông báo dễ đọc cho người dùng (từ Zod hoặc giá trị ghi đè) |
| `code`     | `string`   | Mã vấn đề của Zod (`invalid_format`, `too_small`) |
| `expected` | `unknown?` | Giá trị kỳ vọng (khi có áp dụng)                |
| `received` | `unknown?` | Giá trị nhận được (khi có áp dụng)              |

`path` được tạo bằng cách nối mảng đường dẫn vấn đề của Zod với dấu `.` — vì vậy các trường
lồng nhau sẽ có dạng như `'address.zip'`. Biểu mẫu phía frontend có thể dùng trực tiếp giá trị này:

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

Thông báo theo từng trường thông qua Zod:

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

Lớp `ValidationError` chuẩn có các phương thức hỗ trợ cho những
định dạng phổ biến và truy vấn theo từng trường:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` cũng là các hàm phù hợp để
đưa vào phần thân phản hồi API.)

## Lỗi xác thực so với lỗi nghiệp vụ {#validation-vs-domain-errors}

Có hai loại lỗi rất dễ bị nhầm lẫn với nhau:

- **`ValidationError`** — dữ liệu đầu vào không khớp với schema. Trạng thái
  422. Client cần sửa lại dữ liệu đầu vào.
- **Lỗi xung đột / lỗi nghiệp vụ** — dữ liệu đầu vào khớp với schema nhưng
  không thể áp dụng được (email đã tồn tại, đơn hàng đã được giao).
  Trạng thái 409, được ném thông qua `Errors.conflict(...)` (một `TitanError` với
  `ErrorCode.CONFLICT`) hoặc một `DomainError`. Client cần thử lại với
  dữ liệu đầu vào khác hoặc hiển thị thông báo nghiệp vụ.

Hãy dùng đúng loại lỗi. Việc ném `ValidationError` cho trường hợp "email đã
được sử dụng" sẽ khiến client hiểu là "email của bạn sai định dạng", điều đó không chính xác.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Các phản mẫu cần tránh {#anti-patterns}

- **Bắt `ValidationError` rồi ném lại dưới dạng `Error`.** Việc này làm mất
  thông tin chi tiết có cấu trúc; client sẽ chỉ thấy một lỗi 500 mơ hồ.
- **Tự xác thực thủ công bên trong thân phương thức.** Làm mất đi
  lợi thế hiệu năng của trình xác thực được biên dịch sẵn và gây trùng lặp
  schema. Hãy dùng `@Validate` hoặc `@Contract`.
- **Trả về lỗi xác thực như giá trị thành công.** Một phản hồi 200
  kèm mảng `errors` buộc client phải kiểm tra cả HTTP status
  lẫn phần thân phản hồi. Hãy ném lỗi và để framework báo hiệu thất bại.

→ Quay lại [Tổng quan về xác thực](./overview.md).

## Tải lên HTTP bị từ chối {#rejected-http-uploads}

Tầng truyền tải Node HTTP gốc trả về mã `413` có liên kết tương quan trước khi gọi
service nếu độ dài khai báo hoặc luồng nội dung vượt quá
`maxRequestSize`. Nó loại bỏ phần dữ liệu đầu vào còn lại mà không giữ lại các chunk.
Việc đóng socket ngay lập tức sau khi gửi phản hồi từ chối có thể làm ngắt ngang quá trình tải lên
vẫn đang diễn ra, khiến client gặp lỗi `EPIPE` hoặc `ECONNRESET` thay vì nhận được
kết quả HTTP. Do đó, tầng truyền tải cho phép cả hai chiều phản hồi và yêu cầu
hoàn tất trước khi đóng kết nối theo yêu cầu.

Các lượt tải lên bị từ chối vẫn chịu giới hạn của `requestTimeout`; nếu quá trình thực thi
yêu cầu thông thường đã tắt tường minh timeout đó, giá trị mặc định thông thường là 30 giây
vẫn giới hạn thời gian dọn dẹp phần thân bị từ chối. Một client không bao giờ hoàn tất
quá trình tải lên sẽ không thể giữ yêu cầu bị từ chối đó tồn tại vô thời hạn. Giới hạn tiếp nhận
và xác thực cấp service vẫn độc lập với nhau.
