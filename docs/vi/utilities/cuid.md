---
sidebar_position: 3
id: "vi/utilities/cuid"
slug: "/vi/docs/utilities/cuid"
title: "Thư viện cuid"
description: "ID duy nhất chống xung đột, an toàn cho URL dành cho các hệ thống phân tán."
locale: "vi"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Trình tạo định danh duy nhất nhanh và chống xung đột. An toàn cho URL,
có thể sắp xếp đơn điệu, phù hợp cho các hệ thống phân tán nơi
cần tạo ID không phụ thuộc điều phối tập trung.

Đã được xác minh dựa trên `packages/cuid/src/`.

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
- `isCuid(id)` — kiểm tra tính hợp lệ nhanh (ký tự đầu `a-z`, phần còn lại `[a-z0-9]`, độ dài 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — trả về một closure
  tạo ID với độ dài, fingerprint hoặc hạt giống bộ đếm tùy chỉnh.

## Thuộc tính {#properties}

| Thuộc tính | Giá trị |
| -------- | ----- |
| Độ dài | 16 ký tự (mặc định; có thể cấu hình qua `createOptimizedCuid`) |
| Bảng chữ cái | `[a-z0-9]` (an toàn cho URL, không phân biệt hoa thường) |
| Gieo hạt theo thời gian | Có — `Date.now()` + bộ đếm theo từng tiến trình cung cấp đầu vào cho hàm băm, nhưng kết quả là mã băm SHA3-512, **không phải** tiền tố thời gian nguyên bản |
| Chống xung đột | Băm từ thời gian + salt theo từng lần gọi + bộ đếm đơn điệu + fingerprint theo từng tiến trình |
| Có thể dự đoán | Không — đầu ra băm có salt |
| Tốc độ | ~3 triệu ID/giây trên các CPU hiện đại |

## Định dạng {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Ký tự đầu tiên là một chữ cái ngẫu nhiên `a–z`; phần còn lại là mã băm SHA3-512
hệ cơ số 36 (base36) của dấu thời gian, salt theo từng lần gọi, bộ đếm đơn điệu và
fingerprint theo từng tiến trình. **Không có** chuỗi con thời gian hay bộ đếm nguyên bản
nào để bạn có thể phân tích ngược lại — khả năng sắp xếp chỉ mang tính xấp xỉ, không phải theo thứ tự từ điển.

## Khi nào nên dùng cuid {#when-to-use-cuid}

- **Khóa chính phân tán** — tạo ở phía client, gửi lên
  server, không cần vòng lặp điều phối.
- **ID công khai** — đủ ngắn cho URL, đủ mờ đục
  để không làm lộ thông tin thứ tự hoặc quy mô.
- **Định danh mờ đục, không cần điều phối** — tạo ở bất kỳ đâu
  mà không cần bộ cấp phát tập trung và không làm lộ số lượng bản ghi hoặc
  thứ tự chèn.

## Khi nào KHÔNG nên dùng cuid {#when-not-to-use-cuid}

- **Tính ngẫu nhiên mật mã** — cuid chống xung đột nhưng
  không có tính ngẫu nhiên mật mã. Đối với session token hoặc API key,
  hãy dùng `crypto.randomBytes`.
- **Khóa sắp xếp theo thứ tự từ điển của thời gian** — đầu ra là mã băm có salt,
  không phải tiền tố thời gian có thể sắp xếp. Sắp xếp theo cuid **không** cho ra
  thứ tự thời gian chính xác. Hãy dùng mô hình snowflake/ULID nếu bạn cần tính năng đó.
- **ID dạng số** — cuid là một chuỗi. Nếu bạn cần khóa chính
  kiểu số nguyên, hãy dùng mô hình kiểu snowflake.

## Ví dụ {#examples}

### Tạo ID cho thực thể {#generate-ids-for-entities}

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

### ID yêu cầu {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Khóa idempotency {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Client tạo một khóa và thử lại khi gặp lỗi mạng bằng chính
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

Hầu hết các repository đều đặt mặc định cột ID là cuid; bạn hầu như không bao giờ
phải tự tạo thủ công khi chèn dữ liệu.

## Hiệu năng {#performance}

| Kịch bản | Thông lượng |
| -------- | ---------- |
| CPU hiện đại đơn luồng | ~3 triệu ID/giây |
| Trong vòng lặp nóng (không I/O) | ~5 triệu+ ID/giây |
| Đa tiến trình (bộ đếm theo tiến trình được đặt lại) | tuyến tính, không tranh chấp |

Trình tạo là phi trạng thái (stateless) dưới góc nhìn của bên gọi — không có
tranh chấp khóa (lock contention) giữa các lần gọi.

## Nơi sử dụng trong stack {#where-its-used-in-the-stack}

- **`titan-database`** — mặc định cho khóa chính của repository.
- **Omnitron** — ID yêu cầu nội bộ, ID tiến trình, ID lượt chạy.
- **`titan-pm`** — ID worker pool.
- **`titan-events`** — ID thông điệp.

## Xem thêm {#see-also}

- [common](./common.md) — tiện ích cùng nhóm (predicates, promises, …)
- [titan-database](../titan/modules/database.mdx) — trường hợp sử dụng chính cho cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  lựa chọn thay thế chuẩn mật mã khi chỉ chống xung đột là chưa đủ
