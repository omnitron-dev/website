---
sidebar_position: 3
id: "vi/utilities/cuid"
slug: "/vi/docs/utilities/cuid"
title: "Thư viện tạo ID duy nhất cuid"
description: "ID duy nhất thân thiện với URL và chống xung đột cho các hệ thống phân tán."
locale: "vi"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Trình tạo định danh duy nhất nhanh chóng, chống xung đột. Thân thiện với URL,
không để lộ cấu trúc và không theo thứ tự, phù hợp cho các hệ thống phân tán cần
tạo ID không cần điều phối.

Đã xác minh dựa trên mã nguồn `packages/cuid/src/`.

## Giao diện API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — tạo một ID (mặc định 16 ký tự).
- `isCuid(id)` — kiểm tra tính hợp lệ với chi phí thấp (ký tự đầu `a-z`, phần còn lại `[a-z0-9]`, độ dài 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — trả về một closure
  tạo ID với độ dài, fingerprint hoặc giá trị khởi tạo bộ đếm tùy chỉnh.

## Thuộc tính {#properties}

| Thuộc tính | Giá trị |
| ---------- | ------- |
| Độ dài | 16 ký tự (mặc định; có thể cấu hình qua `createOptimizedCuid`) |
| Bảng chữ cái | `[a-z0-9]` (thân thiện với URL, không phân biệt hoa thường) |
| Tạo hạt giống theo thời gian | Có — `Date.now()` cùng bộ đếm theo tiến trình được đưa vào hàm băm, nhưng đầu ra là chuỗi băm SHA3-512, **không** phải tiền tố thời gian nguyên văn |
| Chống xung đột | Giá trị băm của thời gian + salt theo từng lần gọi + bộ đếm tăng đơn điệu + fingerprint theo tiến trình |
| Có thể dự đoán | Không — đầu ra là chuỗi băm có salt |
| Tốc độ | ~3 triệu ID/giây trên các CPU hiện đại |

## Định dạng {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Ký tự đầu tiên là một chữ cái ngẫu nhiên trong khoảng `a–z`; phần còn lại là chuỗi
băm SHA3-512 hệ cơ số 36 (base36) của dấu thời gian, salt theo từng lần gọi, bộ đếm tăng đơn điệu và
fingerprint theo tiến trình. **Không** có chuỗi con thời gian hay bộ đếm nguyên văn nào để bạn
phân tích ngược lại — các ID hoàn toàn không có thứ tự.

## Khi nào nên dùng cuid {#when-to-use-cuid}

- **Khóa chính phân tán** — tạo ở phía client, gửi lên
  server, không cần khứ hồi điều phối.
- **ID công khai** — đủ ngắn gọn cho URL, đủ mờ đục
  để không làm lộ thông tin về thứ tự hay quy mô.
- **Định danh mờ đục, không cần điều phối** — tạo ở bất cứ đâu
  mà không cần bộ cấp phát tập trung và không làm lộ số lượng bản ghi hoặc
  thứ tự chèn dữ liệu.

## Khi nào KHÔNG nên dùng cuid {#when-not-to-use-cuid}

- **Tính ngẫu nhiên mật mã** — cuid có khả năng chống xung đột nhưng
  không ngẫu nhiên về mặt mật mã học. Đối với token phiên làm việc hoặc khóa API,
  hãy dùng `crypto.randomBytes`.
- **Khóa có thể sắp xếp theo thời gian theo thứ tự từ điển** — đầu ra là chuỗi băm có salt,
  không phải tiền tố thời gian có thể sắp xếp. Việc sắp xếp theo cuid **không** cho ra
  thứ tự thời gian. Hãy dùng cơ chế snowflake hoặc ULID nếu bạn cần điều đó.
- **ID dạng số** — cuid là một chuỗi ký tự. Nếu bạn cần khóa chính
  dạng số nguyên, hãy dùng cơ chế kiểu snowflake.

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

### Khóa chống trùng lặp (Idempotency key) {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Client tạo một khóa và thử lại với cùng khóa đó khi gặp lỗi mạng —
server sẽ loại bỏ các yêu cầu trùng lặp.

### Giá trị mặc định trong cơ sở dữ liệu {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Hầu hết các repository đều đặt mặc định cột ID là cuid; bạn hầu như không bao giờ
phải tự tạo chúng thủ công khi chèn dữ liệu.

## Hiệu năng {#performance}

| Kịch bản | Thông lượng |
| -------- | ----------- |
| Đơn luồng trên CPU hiện đại | ~3 triệu ID/giây |
| Trong vòng lặp nóng (không có I/O) | ~5 triệu+ ID/giây |
| Liên tiến trình (bộ đếm theo tiến trình được đặt lại) | Tuyến tính, không tranh chấp tài nguyên |

Từ góc nhìn của bên gọi, trình tạo không lưu trạng thái (stateless) — không có
tranh chấp khóa (lock contention) giữa các lần gọi.

## Nơi sử dụng trong hệ thống {#where-its-used-in-the-stack}

- **`titan-database`** — mặc định cho khóa chính của repository.
- **Omnitron** — ID yêu cầu nội bộ, ID tiến trình, ID lượt chạy.
- **`titan-pm`** — ID nhóm worker.
- **`titan-events`** — ID thông điệp.

## Xem thêm {#see-also}

- [common](./common.md) — tiện ích cùng nhóm (predicate, promise, …)
- [titan-database](../titan/modules/database.mdx) — trường hợp sử dụng chính cho cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  giải pháp thay thế an toàn mật mã khi khả năng chống xung đột là chưa đủ
