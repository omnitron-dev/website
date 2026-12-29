---
sidebar_position: 3
id: "vi/utilities/cuid"
slug: "/vi/docs/utilities/cuid"
title: "Trình tạo ID cuid"
description: "Mã định danh duy nhất chống xung đột và an toàn với URL dành cho các hệ thống phân tán."
locale: "vi"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Trình tạo mã định danh duy nhất nhanh chóng, chống xung đột. An toàn với URL,
không để lộ cấu trúc (opaque) và không sắp xếp theo thứ tự, phù hợp cho các hệ thống phân tán cần
tạo ID mà không cần điều phối tập trung.

Đã được đối chiếu xác minh với `packages/cuid/src/`.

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
- `isCuid(id)` — kiểm tra tính hợp lệ nhanh (ký tự đầu tiên `a-z`, phần còn lại `[a-z0-9]`, độ dài 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — trả về một closure
  tạo ID với độ dài / fingerprint / giá trị khởi tạo bộ đếm tùy chỉnh. Giữ `length`
  trong khoảng `2..32` nếu các ID được tạo sẽ được kiểm tra bằng `isCuid()` (các giá trị
  lớn hơn `32` vượt quá độ dài tối đa của `isCuid()`).

## Thuộc tính {#properties}

| Thuộc tính | Giá trị |
| ---------- | ------- |
| Độ dài | 16 ký tự (mặc định; có thể cấu hình qua `createOptimizedCuid`) |
| Bảng chữ cái | `[a-z0-9]` (an toàn với URL, không phân biệt chữ hoa/thường) |
| Khởi tạo theo thời gian | Có — `Date.now()` + một bộ đếm theo từng tiến trình được đưa vào hàm băm, nhưng kết quả là một giá trị băm SHA3-512, **không phải** tiền tố thời gian nguyên bản |
| Chống xung đột | Hàm băm của thời gian + salt theo từng lần gọi + bộ đếm tăng dần đơn điệu + fingerprint theo từng tiến trình |
| Có thể dự đoán | Không — kết quả băm có salt |
| Tốc độ | ~3 triệu ID/giây trên các CPU hiện đại |

## Định dạng {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Ký tự đầu tiên là một chữ cái ngẫu nhiên `a–z`; phần còn lại là giá trị băm
SHA3-512 hệ cơ số 36 (base36) của dấu thời gian, salt theo từng lần gọi, một bộ đếm tăng dần đơn điệu và một
fingerprint theo từng tiến trình. **Không** có chuỗi con thời gian/bộ đếm nguyên bản nào bạn có thể
tách ngược ra được — các ID hoàn toàn không theo thứ tự.

## Khi nào nên dùng cuid {#when-to-use-cuid}

- **Khóa chính phân tán** — tạo ở phía client, gửi lên
  server mà không cần lượt trao đổi điều phối.
- **ID công khai** — đủ ngắn cho URL, đủ mờ (opaque)
  để không làm lộ thông tin về thứ tự hay quy mô.
- **Mã định danh không để lộ cấu trúc, không cần điều phối** — tạo ở bất kỳ đâu
  mà không cần bộ cấp phát trung tâm và không làm lộ số lượng bản ghi hay
  thứ tự chèn dữ liệu.

## Khi nào KHÔNG nên dùng cuid {#when-not-to-use-cuid}

- **Tính ngẫu nhiên mật mã** — cuid có khả năng chống xung đột nhưng
  không ngẫu nhiên ở mức mật mã học. Đối với token phiên / khóa API,
  hãy sử dụng `crypto.randomBytes`.
- **Khóa có thể sắp xếp theo thứ tự thời gian theo từ điển** — kết quả là một giá trị băm có salt,
  không phải tiền tố thời gian có thể sắp xếp. Việc sắp xếp theo cuid **không** cho ra
  thứ tự thời gian. Hãy dùng lược đồ snowflake/ULID nếu bạn cần tính năng đó.
- **ID dạng số** — cuid là một chuỗi. Nếu bạn cần khóa chính
  kiểu số nguyên, hãy dùng lược đồ dạng snowflake.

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

### Khóa bất biến (Idempotency key) {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Client tạo một khóa, thử lại khi gặp lỗi mạng bằng chính
khóa đó — server sẽ loại bỏ trùng lặp.

### Giá trị mặc định trong cơ sở dữ liệu {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Hầu hết các repository đều mặc định dùng cuid cho các cột ID; bạn hầu như không bao giờ
phải tạo chúng thủ công khi chèn dữ liệu.

## Hiệu năng {#performance}

| Kịch bản | Thông lượng |
| -------- | ----------- |
| CPU hiện đại đơn luồng | ~3 triệu ID/giây |
| Trong vòng lặp nóng (không có I/O) | ~5 triệu+ ID/giây |
| Liên tiến trình (bộ đếm theo tiến trình được đặt lại) | tuyến tính, không tranh chấp |

Trình tạo này không lưu trạng thái (stateless) dưới góc nhìn của bên gọi — không có
tranh chấp khóa (lock contention) giữa các lần gọi.

## Nơi được sử dụng trong stack {#where-its-used-in-the-stack}

- **`titan-database`** — mặc định cho khóa chính của repository.
- **Omnitron** — ID yêu cầu nội bộ, ID tiến trình, ID lượt chạy.
- **`titan-pm`** — ID của worker pool.
- **`titan-events`** — ID của thông điệp.

## Xem thêm {#see-also}

- [common](./common.md) — tiện ích cùng nhóm (predicate, promise, …)
- [titan-database](../titan/modules/database.mdx) — trường hợp sử dụng chính của cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  giải pháp thay thế mật mã học khi tính chống xung đột là chưa đủ
