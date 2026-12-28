---
sidebar_position: 4
id: "vi/testing/cross-runtime"
slug: "/vi/docs/testing/cross-runtime"
title: "Kiểm thử đa runtime"
description: "Một mã nguồn kiểm thử chạy nguyên vẹn không cần sửa đổi trên Node, Bun và Deno."
locale: "vi"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# Kiểm thử đa runtime {#cross-runtime-testing}

Các gói tiện ích của nền tảng (`common`, `cuid`, `eventemitter`, `msgpack`) và chính Titan nhắm đến ba runtime:

| Runtime | Trình chạy kiểm thử |
| ------- | ------------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (tương thích với vitest) |
| Deno 2.x | `Deno.test` |

Cùng một mã nguồn kiểm thử có thể chạy trên cả ba môi trường khi được viết thông qua bộ chuyển đổi runtime của `@omnitron-dev/testing`.

## Tại sao cần quan tâm {#why-bother}

| Lý do | Khi nào |
| ----- | ------- |
| **Phát hiện sự khác biệt giữa các runtime** về tính năng TS (decorator, top-level await, phân giải ESM) | Tác giả thư viện |
| **Xác thực các luồng tối ưu hiệu năng riêng cho Bun** mà không phụ thuộc vào các giả định chỉ có ở Node | Mã nguồn nhạy cảm về hiệu năng |
| **Chạy trên mô hình phân quyền của Deno** để phát hiện các truy cập tệp/mạng ngầm định | Mã nguồn nhạy cảm về bảo mật |

Đối với mã ứng dụng (một ứng dụng Titan chỉ chạy trên Node), một runtime là đủ. Đối với **các thư viện** được dùng chung trên cả ba môi trường, lớp kiểm thử đa runtime chính là lưới an toàn.

## Bộ chuyển đổi (adapter) {#the-adapter}

```typescript
import { loadRuntimeAdapter, RUNTIME } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();   // resolves to the right runtime's test() + expect()

t.test('basics', () => {
  t.expect(1 + 1).toBe(2);
});

t.test('async', async () => {
  const result = await Promise.resolve(42);
  t.expect(result).toBe(42);
});

t.test('isolation', () => {
  // Each test gets fresh state — same semantics across runtimes
});

t.describe('grouped', () => {
  t.beforeEach(() => { /* ... */ });
  t.test('child', () => { /* ... */ });
});
```

`RUNTIME` là một trong các giá trị `'node' | 'bun' | 'deno'` — hữu ích cho những trường hợp hiếm hoi cần khẳng định kiểm thử đặc thù theo runtime:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test('uses correct platform API', () => {
  if (RUNTIME === 'bun') {
    t.expect(Bun.version).toBeDefined();
  } else if (RUNTIME === 'node') {
    t.expect(process.versions.node).toBeDefined();
  }
});
```

## Chạy bộ kiểm thử {#running-the-suite}

Cùng một tệp, ba câu lệnh:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

Trong CI, chạy cả ba:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Một bài kiểm thử vượt qua trên cả ba runtime là bài kiểm thử có tính khả chuyển.

## Các cạm bẫy phổ biến {#common-pitfalls}

### Phân giải ESM {#esm-resolution}

Node + Bun + Deno đều hỗ trợ ESM, nhưng có những khác biệt tinh tế:

| Tính năng | Node | Bun | Deno |
| --------- | :--: | :-: | :--: |
| Tiền tố `node:` | bắt buộc | tùy chọn | bắt buộc |
| Tiền tố `npm:` | không áp dụng | không áp dụng | bắt buộc cho npm |
| Chạy TypeScript trực tiếp | cần cờ | có | có |
| Top-level await | có | có | có |

Hãy luôn dùng tiền tố `node:` khi import các mô-đun dựng sẵn:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Tránh dùng `'path'` không tiền tố — cách này chạy được trên Node + Bun nhưng sẽ lỗi trên Deno.

### Truy cập hệ thống tệp {#file-system-access}

Deno yêu cầu tường minh `--allow-read` / `--allow-write`. Các bài kiểm thử chạm vào hệ thống tệp cần:

```bash
deno test --allow-read --allow-write test/...
```

Hoặc giới hạn phạm vi:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun không có cơ chế tương đương — chúng luôn cho phép mặc định.

### Tiến trình / Môi trường {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno cần `--allow-env` để đọc `process.env`.

### Các API hiệu năng {#performance-apis}

`performance.now()` hoạt động trên cả ba; `process.hrtime` chỉ có ở Node. Hãy dùng `performance` để đo thời gian đa runtime:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Mã hóa (Crypto) {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto là hướng tiếp cận phổ quát.

## Bỏ qua có điều kiện {#conditional-skips}

Bộ chuyển đổi runtime Deno xuất `t.test` dưới dạng một hàm thuần túy không có các phương thức `.skip` hay `.skipIf`. Để giữ bộ kiểm thử khả chuyển trên Node, Bun và Deno, hãy bảo vệ các bài kiểm thử đặc thù theo runtime bằng `RUNTIME` trước khi đăng ký hoặc bên trong thân bài kiểm thử:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

// Portable across Node, Bun, and Deno:
if (RUNTIME !== 'deno') {
  t.test('uses Node/Bun-specific API', () => {
    // ... Node/Bun test
  });
}

if (RUNTIME === 'bun') {
  t.test('Bun-only feature', () => {
    // ... Bun-specific test
  });
}
```

Hãy ghi chú rõ **lý do** một runtime bị loại trừ trong bình luận. Các lệnh bỏ qua không có giải thích sẽ sớm trở nên lỗi thời.

## Cấu hình ở cấp bộ kiểm thử {#suite-level-configuration}

### Vitest {#vitest}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include:     ['**/*.test.ts'],
    pool:        'forks',
  },
});
```

### Bun {#bun}

```toml
# bunfig.toml
[test]
preload = ["./test/setup.ts"]
timeout = 10000
```

### Deno {#deno}

```jsonc
// deno.json
{
  "test": {
    "include": ["**/*.test.ts"]
  }
}
```

## Đo chuẩn hiệu năng trên các runtime {#benchmarks-across-runtimes}

```typescript
import { PerfTimer } from '@omnitron-dev/testing/performance';
import { RUNTIME } from '@omnitron-dev/testing';

const timer = new PerfTimer();

for (let i = 0; i < 10_000; i++) {
  timer.mark('v1:start');
  parseV1(input);
  timer.mark('v1:end');
  timer.measure('v1', 'v1:start', 'v1:end');

  timer.mark('v2:start');
  parseV2(input);
  timer.mark('v2:end');
  timer.measure('v2', 'v2:start', 'v2:end');
}

console.log(RUNTIME, {
  v1: timer.getPercentile('v1', 50),
  v2: timer.getPercentile('v2', 50),
});
```

Hãy so sánh theo phân vị thay vì một lần chạy đơn lẻ hoặc giá trị trung bình: một độ trễ lập lịch có thể làm lệch giá trị trung bình nhưng không làm dịch chuyển trung vị, và trên một máy đang chịu tải, đó chính là ranh giới giữa việc đo mã nguồn và đo hiệu năng máy chủ. Hãy chạy trên cả ba runtime và so sánh — Bun thường thắng ở các tác vụ JS thuần; Node thắng ở độ trưởng thành của hệ sinh thái; Deno thắng ở thời gian khởi động.

## Nơi chính nền tảng sử dụng cơ chế này {#where-the-platform-itself-uses-this}

Các gói tiện ích (`common`, `cuid`, `eventemitter`, `msgpack`) đều có bộ kiểm thử đa runtime — các tệp `test/cross/*.test.ts` được chạy trên cả ba ma trận CI.

Titan + Omnitron chỉ nhắm đến Node (Bun + Deno hoạt động được ở tầng runtime; tiến trình daemon giả định mô hình `child_process` của Node).

## Thực hành tốt nhất {#best-practices}

- **Mặc định hỗ trợ đa runtime** cho các gói thư viện.
- **Chỉ dùng Node** cho mã ứng dụng trừ khi ứng dụng chủ đích nhắm đến Bun/Deno.
- **Dùng tiền tố `node:`** cho các mô-đun dựng sẵn ở mọi nơi.
- **Ưu tiên chuẩn Web** (Web Crypto, `fetch`, `performance`, `URL`) thay cho các API đặc thù của Node khi cả hai đều tồn tại.
- **Ghi chú các trường hợp bỏ qua** bằng `// skipIf bun: reason`.

## Các phản mẫu (anti-pattern) {#anti-patterns}

- Kiểm tra **`process.platform === 'darwin'`** trong các bài kiểm thử vốn cần tính khả chuyển. Hãy đẩy logic đặc thù theo nền tảng xuống mô-đun đang được kiểm thử, sau đó khẳng định hành vi một cách tổng quát.
- **Dùng API chỉ có trên Bun trong các bài kiểm thử đa runtime** mà không có điều kiện bảo vệ bỏ qua — gây lỗi ngầm trên Node.
- **`__dirname` / `__filename`.** Thay thế bằng `fileURLToPath(import.meta.url)`.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói kiểm thử](./testing-package.md) — API bộ chuyển đổi
- [Tài liệu Bun](https://bun.sh/docs/cli/test)
- [Tài liệu kiểm thử Deno](https://docs.deno.com/runtime/manual/basics/testing/)
