---
sidebar_position: 3
id: "vi/utilities/cuid"
slug: "/vi/docs/utilities/cuid"
title: "Tiện ích cuid"
description: "ID duy nhất an toàn cho URL và chống xung đột dành cho các hệ thống phân tán."
locale: "vi"
canonicalId: "utilities/cuid"
canonicalSha256: "5d5ac6c80178e777"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Trình tạo định danh duy nhất nhanh, chống xung đột. An toàn cho URL,
mờ đục và không sắp xếp theo thứ tự, phù hợp cho các hệ thống phân tán
nơi cần tạo ID mà không phải điều phối.

Đã được kiểm chứng dựa trên `packages/cuid/src/`.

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
- `isCuid(id)` — kiểm tra tính hợp lệ nhanh chóng (ký tự đầu `a-z`, phần còn lại `[a-z0-9]`, độ dài 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — trả về một closure
  tạo các ID với độ dài / fingerprint / giá trị khởi tạo bộ đếm tùy chỉnh. Giữ `length`
  trong khoảng `2..32` nếu các ID được tạo sẽ được kiểm tra bằng `isCuid()` (các giá trị
  lớn hơn `32` vượt quá độ dài tối đa của `isCuid()`).

## Thuộc tính {#properties}

| Thuộc tính | Giá trị |
| -------- | ----- |
| Độ dài | 16 ký tự (mặc định; có thể cấu hình qua `createOptimizedCuid`) |
| Bảng chữ cái | `[a-z0-9]` (an toàn cho URL, không phân biệt hoa thường) |
| Gieo mầm theo thời gian | Có — `Date.now()` + bộ đếm theo tiến trình cấp dữ liệu cho hàm băm, nhưng đầu ra là một chuỗi băm SHA3-512, **không phải** tiền tố thời gian theo nghĩa đen |
| Chống xung đột | Băm của thời gian + salt theo mỗi lần gọi + bộ đếm tăng đơn điệu + fingerprint theo tiến trình |
| Có thể dự đoán | Không — đầu ra băm có salt |
| Tốc độ | ~3M ID/giây trên các CPU hiện đại |

## Định dạng {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Ký tự đầu tiên là một chữ cái ngẫu nhiên trong khoảng `a–z`; phần còn lại là
chuỗi băm SHA3-512 dạng base36 của dấu thời gian, một salt theo mỗi lần gọi, một
bộ đếm tăng đơn điệu và một fingerprint theo tiến trình. **Không** có chuỗi con
thời gian/bộ đếm nguyên văn nào mà bạn có thể phân tích ngược ra được — các ID
hoàn toàn không được sắp xếp theo thứ tự.

## Khi nào nên dùng cuid {#when-to-use-cuid}

- **Khóa chính phân tán** — tạo ở phía client, gửi lên
  server, không cần vòng lặp điều phối.
- **ID công khai** — đủ ngắn cho URL, đủ mờ đục
  để không làm lộ thông tin về thứ tự hoặc quy mô.
- **Định danh mờ đục, không cần điều phối** — tạo ở bất kỳ đâu
  mà không cần bộ cấp phát trung tâm và không làm lộ số lượng bản ghi hay
  thứ tự chèn.

## Khi nào KHÔNG nên dùng cuid {#when-not-to-use-cuid}

- **Tính ngẫu nhiên mật mã** — cuid chống xung đột nhưng
  không có tính ngẫu nhiên mật mã. Đối với session token / API key,
  hãy sử dụng `crypto.randomBytes`.
- **Khóa có thể sắp xếp theo thứ tự thời gian từ điển** — đầu ra là chuỗi băm có salt,
  không phải tiền tố thời gian có thể sắp xếp. Sắp xếp theo cuid **không** cho ra
  thứ tự thời gian. Hãy dùng cơ chế snowflake/ULID nếu bạn cần điều đó.
- **ID dạng số** — cuid là một chuỗi. Nếu bạn cần khóa chính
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

### ID yêu cầu {#request-ids}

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
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` không phụ thuộc vào `@omnitron-dev/cuid` —
trình trợ giúp ID cơ sở dữ liệu tích hợp sẵn của nó là PostgreSQL `UUID_V7_DEFAULT` (`uuid_v7()`)
kết hợp với `generateUuidV7()` từ `@omnitron-dev/titan/utils`. Hãy tạo các giá trị
`cuid()` một cách tường minh trong mã ứng dụng khi bạn muốn có các định danh chuỗi ngắn,
an toàn cho URL.

## Hiệu năng {#performance}

| Kịch bản | Thông lượng |
| -------- | ---------- |
| CPU hiện đại đơn luồng | ~3M ID/giây |
| Trong vòng lặp nóng (không I/O) | ~5M+ ID/giây |
| Liên tiến trình (bộ đếm theo tiến trình được đặt lại) | tuyến tính, không tranh chấp |

Trình tạo này là phi trạng thái (stateless) dưới góc nhìn của bên gọi — không có
tranh chấp khóa (lock contention) giữa các lần gọi.

## Nơi sử dụng trong stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — các định danh tương quan và yêu cầu phía client
  (bên tiêu thụ nội bộ của gói trong phiên bản `v0.4.49`).
- **Mã ứng dụng** — các ID an toàn cho URL, dễ chia sẻ cho con người (ngắn hơn một
  UUID 36 ký tự). Các gói Titan/Omnitron phía server sử dụng `generateUuidV7()` từ
  `@omnitron-dev/titan/utils` hoặc UUID của `node:crypto` cho các bản ghi được lưu trữ và
  ID nội bộ thay vì phụ thuộc vào `@omnitron-dev/cuid`.

## Xem thêm {#see-also}

- [common](./common.md) — tiện ích đồng hành (các hàm kiểm tra điều kiện, promise, …)
- [titan-database](../titan/modules/database.mdx) — khóa chính cơ sở dữ liệu (sử dụng `UUID_V7_DEFAULT` / `generateUuidV7()`)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  lựa chọn thay thế mật mã học khi khả năng chống xung đột là chưa đủ
