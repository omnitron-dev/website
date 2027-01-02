---
sidebar_position: 3
id: "vi/utilities/cuid"
slug: "/vi/docs/utilities/cuid"
title: "Mã định danh duy nhất cuid"
description: "Mã định danh duy nhất an toàn cho URL và chống xung đột dành cho các hệ thống phân tán."
locale: "vi"
canonicalId: "utilities/cuid"
canonicalSha256: "00246b8f431e4548"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Trình tạo mã định danh duy nhất nhanh và chống xung đột. An toàn cho URL,
khó đoán và không theo thứ tự, phù hợp cho các hệ thống phân tán nơi
cần tạo ID mà không cần điều phối tập trung.

Đã xác minh đối chiếu với `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — tạo một ID (mặc định 16 ký tự).
- `isCuid(id)` — kiểm tra tính hợp lệ chi phí thấp (ký tự đầu `a-z`, phần còn lại `[a-z0-9]`, độ dài 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — trả về một
  closure tạo các ID với độ dài / dấu vân tay (fingerprint) / giá trị đếm
  khởi tạo tùy chỉnh. Giữ `length` trong khoảng `2..32` nếu các ID được tạo
  sẽ được kiểm tra bằng `isCuid()` (các giá trị lớn hơn `32` vượt quá độ dài
  tối đa của `isCuid()`).

## Thuộc tính {#properties}

| Thuộc tính | Giá trị |
| -------- | ----- |
| Độ dài | 16 ký tự (mặc định; có thể cấu hình qua `createOptimizedCuid`) |
| Bảng chữ cái | `[a-z0-9]` (an toàn cho URL, không phân biệt chữ hoa/thường) |
| Khởi tạo theo thời gian | Có — `Date.now()` + bộ đếm theo từng tiến trình được đưa vào hàm băm, nhưng kết quả đầu ra là giá trị băm SHA3-512, **không phải** tiền tố thời gian nguyên văn |
| Chống xung đột | Giá trị băm của thời gian + salt theo từng lần gọi + bộ đếm đơn điệu tăng + dấu vân tay theo từng tiến trình |
| Có thể dự đoán | Không — đầu ra là giá trị băm có salt |
| Tốc độ | ~3 triệu ID/giây trên các CPU hiện đại |

## Định dạng {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Ký tự đầu tiên là một chữ cái ngẫu nhiên `a–z`; phần còn lại là giá trị băm
SHA3-512 dạng base36 của dấu thời gian, một salt theo từng lần gọi, một bộ đếm
đơn điệu tăng và một dấu vân tay theo từng tiến trình. **Không có** chuỗi con
thời gian/bộ đếm nguyên văn nào mà bạn có thể phân tích ngược lại — các ID hoàn
toàn không theo thứ tự.

## Khi nào nên dùng cuid {#when-to-use-cuid}

- **Khóa chính phân tán** — tạo trên client, gửi lên
  server, không cần khứ hồi mạng để điều phối.
- **ID hiển thị công khai** — đủ ngắn cho URL, đủ khó đoán
  để không làm lộ thứ tự hoặc thông tin về quy mô.
- **Mã định danh khó đoán, không cần điều phối** — tạo ở bất kỳ đâu
  mà không cần bộ cấp phát tập trung và không làm lộ số lượng bản ghi
  hoặc thứ tự chèn dữ liệu.

## Khi nào KHÔNG nên dùng cuid {#when-not-to-use-cuid}

- **Tính ngẫu nhiên mật mã** — cuid có khả năng chống xung đột nhưng
  không đạt độ ngẫu nhiên chuẩn mật mã. Đối với token phiên / khóa API,
  hãy sử dụng `crypto.randomBytes`.
- **Khóa có thể sắp xếp theo thời gian theo thứ tự từ điển** — đầu ra là giá trị băm có salt,
  không phải tiền tố thời gian có thể sắp xếp. Sắp xếp theo cuid **không** cho ra
  thứ tự thời gian. Hãy dùng cơ chế snowflake/ULID nếu bạn cần tính năng đó.
- **ID dạng số** — cuid là một chuỗi. Nếu bạn cần khóa chính
  kiểu số nguyên, hãy dùng cơ chế kiểu snowflake.

## Ví dụ {#examples}

### Tạo ID cho các thực thể {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### ID yêu cầu (Request ID) {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Khóa lũy đẳng (Idempotency key) {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Client tạo một khóa, thử lại bằng chính khóa đó khi gặp lỗi mạng —
server sẽ thực hiện khử trùng lặp.

### Giá trị mặc định trong cơ sở dữ liệu {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Hầu hết các repository đều đặt mặc định cột ID là cuid; bạn gần như
không bao giờ phải tạo chúng thủ công khi chèn dữ liệu.

## Hiệu năng {#performance}

| Kịch bản | Thông lượng |
| -------- | ---------- |
| CPU hiện đại đơn luồng | ~3 triệu ID/giây |
| Trong vòng lặp nóng (không có I/O) | ~5 triệu+ ID/giây |
| Xuyên tiến trình (bộ đếm theo tiến trình được đặt lại) | tuyến tính, không tranh chấp khóa |

Trình tạo hoàn toàn phi trạng thái dưới góc nhìn của bên gọi — không có
tranh chấp khóa giữa các lần gọi.

## Nơi sử dụng trong stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — mã định danh tương quan và yêu cầu
  phía client (thành phần sử dụng nội bộ của gói trong `v0.4.47`).
- **Mã ứng dụng** — các ID an toàn cho URL, dễ chia sẻ giữa người dùng (ngắn hơn
  UUID 36 ký tự). Các gói Titan/Omnitron phía server sử dụng `generateUuidV7()` từ
  `@omnitron-dev/titan/utils` hoặc UUID của `node:crypto` cho các bản ghi được lưu trữ
  và ID nội bộ thay vì phụ thuộc vào `@omnitron-dev/cuid`.

## Xem thêm {#see-also}

- [common](./common.md) — tiện ích cùng nhóm (các hàm vị từ, promise, …)
- [titan-database](../titan/modules/database.mdx) — trường hợp sử dụng chính cho cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  lựa chọn thay thế chuẩn mật mã khi khả năng chống xung đột là chưa đủ
