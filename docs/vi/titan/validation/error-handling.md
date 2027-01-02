---
sidebar_position: 3
id: "vi/titan/validation/error-handling"
slug: "/vi/docs/titan/validation/error-handling"
title: "Xử lý lỗi xác thực"
description: "Những gì phía client nhận được khi quá trình xác thực thất bại — và cách định hình cấu trúc lỗi."
locale: "vi"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Xử lý lỗi xác thực {#validation-error-handling}

Lỗi xác thực mang một trong hai cấu trúc tùy thuộc vào tầng nào đã thực thi:

- **Xác thực đầu vào `@Contract` tự động của Netron RPC (`validateMethodInput`)**
  ném ra một `TitanError` với `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'`, và `details.fields` **chỉ** được điền
  khi `NODE_ENV === 'development'` (thông tin tối giản ở môi trường production
  giúp tránh làm lộ schema).
- **`ValidationEngine` / `ValidationMiddleware` (bọc tường minh quanh `@Validate`
  hoặc `@Contract`)** ném ra `ValidationError` (mã trạng thái `422`) kèm theo
  các lỗi có cấu trúc theo từng trường.

Trang này trình bày cả hai cấu trúc lỗi và cách tùy chỉnh thông báo xác thực
hiển thị cho phía client.

## Cấu trúc lỗi mặc định {#default-error-shape}

### Lỗi tự động từ `@Contract` của Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Khi bộ điều phối RPC tích hợp sẵn của Netron từ chối một tham số `input` của
`@Contract` không hợp lệ, phía client nhận về một `TitanError` (`400`) thay vì
`ValidationError` (`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `ValidationError` (`422`) từ `@omnitron-dev/titan/errors` và `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Lớp `ValidationError` chuẩn (từ `@omnitron-dev/titan/errors`) kế thừa từ
`TitanError`, vì vậy nó mang `code` / `httpStatus` / `details` giống như mọi
lỗi khác. Các vấn đề xác thực nằm trong `details.errors`, và vị trí của mỗi
vấn đề là một **`path` dạng chuỗi phân tách bằng dấu chấm**:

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

> Lớp `ValidationError` gọn nhẹ từ `@omnitron-dev/titan/validation` (được
> `ValidationEngine` sử dụng) có sự khác biệt: ở đó, `code` là chuỗi
> `'VALIDATION_ERROR'` và `statusCode` là `422`, đồng thời `toJSON()` xuất ra
> `{ code, message, errors }`. Cả hai đều cung cấp danh sách vấn đề dưới mảng
> `errors`, không phải `fields`.

Mã trạng thái `422` tuân theo quy ước REST cho trường hợp "hợp lệ về mặt cú
pháp nhưng sai về mặt ngữ nghĩa". Đối với các yêu cầu không thể phân tích cú
pháp (msgpack bị lỗi định dạng, service không xác định), framework sử dụng
mã `400`.

## Ở phía client {#on-the-client-side}

Hãy kiểm tra cả `ValidationError` (`422`, khi service của bạn ném ra
`ValidationError` chuẩn hoặc được bọc bởi `ValidationMiddleware`) lẫn
`ErrorCode.INVALID_ARGUMENT` (`400`, khi cơ chế kiểm tra đầu vào `@Contract`
tự động của Netron từ chối một lời gọi):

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

Khi một service ném ra `ValidationError` chuẩn từ `@omnitron-dev/titan/errors`
(hoặc `TitanError` từ cơ chế kiểm tra `@Contract` tự động của Netron), Netron
tuần tự hóa `TitanError` đó và khôi phục lại nó trên các peer nhị phân (cũng
như ánh xạ sang mã trạng thái HTTP + thân JSON trên HTTP), bảo toàn nguyên
vẹn `code`, `httpStatus` và `details`.

:::caution{title="Bẫy hai lớp trùng tên trong cùng tiến trình"}
Khi bắt lỗi xác thực **trong cùng tiến trình (in-process)** từ `ValidationEngine`
hoặc `ValidationMiddleware` (bọc quanh `@Validate` / `@Contract`), đối tượng
được ném ra là lớp `ValidationError` gọn nhẹ từ `@omnitron-dev/titan/validation` —
**không phải** lớp con của `TitanError` từ `@omnitron-dev/titan/errors`. Phép
kiểm tra `e instanceof ValidationError` với lớp từ `/errors` sẽ trả về `false`
trong cùng tiến trình; hãy import đúng `ValidationError` tương ứng từ
`@omnitron-dev/titan/validation` hoặc kiểm tra
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Lỗi trường có cấu trúc {#structured-field-errors}

Mỗi phần tử trong `validationErrors` (được phản chiếu tại `details.errors`):

| Trường     | Kiểu       | Ý nghĩa                                              |
| ---------- | ---------- | ---------------------------------------------------- |
| `path`     | `string`   | Đường dẫn phân tách bằng dấu chấm tới trường lỗi (`'address.zip'`) |
| `message`  | `string`   | Thông báo dễ đọc cho người dùng (từ Zod hoặc ghi đè) |
| `code`     | `string`   | Mã lỗi Zod (`invalid_format`, `too_small`)           |
| `expected` | `unknown?` | Giá trị kỳ vọng (khi áp dụng)                        |
| `received` | `unknown?` | Giá trị nhận được (khi áp dụng)                      |

`path` được tạo bằng cách nối các phần tử đường dẫn lỗi của Zod bằng `.` —
do đó các trường lồng nhau có dạng như `'address.zip'`. Biểu mẫu frontend có
thể sử dụng trực tiếp chuỗi này:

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

Thông báo theo từng trường thông qua Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Hoặc thiết lập toàn cục thông qua một error map tùy chỉnh:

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

Lớp `ValidationError` chuẩn có sẵn các phương thức trợ giúp cho những định
dạng phổ biến và truy vấn theo từng trường:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` cũng là những lựa chọn phù hợp để đưa
vào phần thân phản hồi API.)

## Lỗi xác thực và lỗi nghiệp vụ {#validation-vs-domain-errors}

Hai loại lỗi này rất dễ bị nhầm lẫn:

- **`ValidationError`** — dữ liệu đầu vào không khớp với schema. Mã trạng thái
  422. Phía client cần sửa lại dữ liệu đầu vào.
- **Lỗi xung đột / lỗi nghiệp vụ (domain error)** — dữ liệu đầu vào khớp với
  schema nhưng không thể áp dụng được (email đã được sử dụng, đơn hàng đã được
  giao). Mã trạng thái 409, được ném thông qua `Errors.conflict(...)` (một
  `TitanError` với `ErrorCode.CONFLICT`) hoặc một `DomainError`. Phía client nên
  thử lại với dữ liệu đầu vào khác hoặc hiển thị thông báo nghiệp vụ.

Hãy dùng đúng loại lỗi. Ném `ValidationError` cho trường hợp "email đã được sử
dụng" sẽ báo cho client rằng "email của bạn sai định dạng", điều này là không
chính xác.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Các mẫu cần tránh {#anti-patterns}

- **Bắt `ValidationError` rồi ném lại dưới dạng `Error`.** Làm mất toàn bộ
  chi tiết có cấu trúc; phía client chỉ thấy một lỗi 500 mơ hồ.
- **Tự xác thực thủ công bên trong thân phương thức.** Làm mất đi lợi thế hiệu
  năng của trình xác thực biên dịch sẵn và gây trùng lặp schema. Hãy sử dụng
  `@Validate` hoặc `@Contract`.
- **Trả về lỗi xác thực như giá trị thành công.** Một phản hồi 200 kèm mảng
  `errors` buộc phía client phải kiểm tra cả mã trạng thái HTTP lẫn thân phản
  hồi. Hãy ném lỗi và để framework tự báo hiệu thất bại.

→ Quay lại [Tổng quan về xác thực](./overview.md).

## Các lượt tải lên HTTP bị từ chối {#rejected-http-uploads}

Tầng truyền tải Node HTTP gốc sẽ trả về mã `413` có gắn định danh tương quan
trước khi gọi đến service nếu độ dài khai báo hoặc luồng nội dung vượt quá
`maxRequestSize`. Nó loại bỏ phần dữ liệu đầu vào còn lại mà không giữ lại
các chunk. Việc đóng socket ngay lập tức sau khi gửi phản hồi từ chối có thể
làm ngắt kết nối của một lượt tải lên vẫn đang truyền dở, khiến phía client
gặp lỗi `EPIPE` hoặc `ECONNRESET` thay vì nhận được kết quả HTTP. Vì vậy, tầng
truyền tải cho phép cả chiều phản hồi và chiều yêu cầu hoàn tất trước khi thực
hiện đóng kết nối theo yêu cầu.

Các lượt tải lên bị từ chối vẫn bị giới hạn bởi `requestTimeout`; nếu việc xử
lý yêu cầu thông thường đã tắt tường minh timeout đó, giá trị mặc định 30 giây
vẫn tiếp tục giới hạn quá trình dọn dẹp phần thân bị từ chối. Một client không
bao giờ hoàn tất việc tải lên sẽ không thể giữ yêu cầu bị từ chối đó tồn tại
vô thời hạn. Các giới hạn tiếp nhận (admission limits) và xác thực ở tầng
service vẫn hoạt động độc lập với nhau.
