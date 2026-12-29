---
sidebar_position: 4
id: "vi/testing/cross-runtime"
slug: "/vi/docs/testing/cross-runtime"
title: "Kiểm thử đa runtime"
description: "Một mã nguồn kiểm thử duy nhất chạy nguyên vẹn trên Node, Bun và Deno."
locale: "vi"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# Kiểm thử đa runtime {#cross-runtime-testing}

Các gói tiện ích của nền tảng (`common`, `cuid`, `eventemitter`,
`msgpack`) và bản thân Titan đều hướng đến ba runtime:

| Runtime | Trình chạy kiểm thử |
| ------- | ------------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (tương thích Vitest) |
| Deno 2.x | `Deno.test` |

Cùng một mã nguồn kiểm thử sẽ chạy được trên cả ba khi viết thông qua
runtime adapter của `@omnitron-dev/testing`.

## Tại sao cần quan tâm {#why-bother}

| Lý do | Khi nào |
| ----- | ------- |
| **Phát hiện sự khác biệt giữa các runtime** về tính năng TS (decorator, top-level await, phân giải ESM) | Tác giả thư viện |
| **Kiểm chứng các luồng tối ưu hiệu năng riêng cho Bun** mà không giả định chỉ có Node | Mã nguồn nhạy cảm về hiệu năng |
| **Chạy trên mô hình phân quyền của Deno** để làm lộ các truy cập tệp/mạng ngầm định | Mã nguồn nhạy cảm về bảo mật |

Đối với mã nguồn ứng dụng (chẳng hạn một ứng dụng Titan chỉ chạy trên Node), một
runtime duy nhất là đủ. Đối với các **thư viện** được sử dụng bởi cả ba runtime,
lớp kiểm thử đa runtime chính là lưới an toàn.

## Bộ chuyển đổi (Adapter) {#the-adapter}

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

`RUNTIME` có giá trị là một trong `'node' | 'bun' | 'deno'` — hữu ích cho những
assertion hiếm hoi đặc thù theo runtime:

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

Một bài kiểm thử vượt qua trên cả ba runtime là bài kiểm thử có tính khả chuyển (portable).

## Các lỗi thường gặp {#common-pitfalls}

### Phân giải ESM {#esm-resolution}

Node + Bun + Deno đều hỗ trợ ESM, nhưng có những khác biệt tinh tế:

| Tính năng | Node | Bun | Deno |
| --------- | :--: | :-: | :--: |
| Tiền tố `node:` | bắt buộc | tùy chọn | bắt buộc |
| Tiền tố `npm:` | n/a | n/a | bắt buộc cho npm |
| TypeScript trực tiếp | cần cờ | có | có |
| Top-level await | có | có | có |

Luôn sử dụng tiền tố `node:` khi import các mô-đun dựng sẵn:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Tránh dùng `'path'` không tiền tố — chạy được trên Node + Bun, nhưng lỗi trên Deno.

### Truy cập hệ thống tệp {#file-system-access}

Deno yêu cầu tường minh `--allow-read` / `--allow-write`. Các bài kiểm thử
động chạm đến hệ thống tệp (FS) cần:

```bash
deno test --allow-read --allow-write test/...
```

Hoặc giới hạn phạm vi:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun không có cơ chế tương đương — chúng luôn cho phép theo mặc định.

### Tiến trình / Biến môi trường {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno cần `--allow-env` để đọc `process.env`.

### Các API hiệu năng {#performance-apis}

`performance.now()` hoạt động trên cả ba; `process.hrtime` chỉ có trên
Node. Hãy dùng `performance` để đo thời gian đa runtime:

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

Web Crypto là lựa chọn phổ quát trên mọi runtime.

## Bỏ qua có điều kiện {#conditional-skips}

Runtime adapter của Deno export `t.test` dưới dạng một hàm thuần túy không có
các phương thức `.skip` hay `.skipIf`. Để giữ cho bộ kiểm thử khả chuyển trên
Node, Bun và Deno, hãy bảo vệ các bài kiểm thử đặc thù theo runtime bằng `RUNTIME`
trước khi đăng ký hoặc bên trong thân hàm kiểm thử:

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

Hãy ghi chú **tại sao** một runtime bị loại trừ trong bình luận. Những lần bỏ qua không có giải thích sẽ sớm bị lỗi thời.

## Cấu hình cấp độ bộ kiểm thử {#suite-level-configuration}

### Vitest {#vitest}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals:     true,             // required by `loadRuntimeAdapter()` on Node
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

## Đo chuẩn (Benchmark) giữa các runtime {#benchmarks-across-runtimes}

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

Hãy so sánh theo bách phân vị (percentile) thay vì một lần chạy đơn lẻ hay giá trị trung bình (mean):
chỉ một độ trễ lập lịch cũng làm lệch giá trị trung bình nhưng không làm dịch chuyển trung vị (median),
và trên một máy đang tải nặng, đó là sự khác biệt giữa việc đo mã nguồn và đo
máy chủ. Chạy cả ba runtime và so sánh — Bun thường thắng ở các tác vụ JS thuần;
Node thắng ở độ chín muồi của hệ sinh thái; Deno thắng ở thời gian khởi động.

## Nơi chính nền tảng sử dụng cơ chế này {#where-the-platform-itself-uses-this}

Các gói tiện ích (`common`, `cuid`, `eventemitter`, `msgpack`) chạy các bộ
kiểm thử đa runtime thông qua `test/*.spec.ts` (và
`test/runtime/{bun,deno}-all.test.ts` trong `common` và `eventemitter`) xuyên suốt các
ma trận CI.

Titan + Omnitron chỉ nhắm đến Node (Bun + Deno hoạt động tốt cho phần
runtime; riêng daemon giả định mô hình child_process của Node).

## Thực hành tốt nhất {#best-practices}

- **Mặc định đa runtime** cho các gói thư viện.
- **Chỉ dùng Node** cho mã nguồn ứng dụng trừ khi ứng dụng chủ đích
  hướng tới Bun/Deno.
- **Dùng tiền tố `node:`** cho các mô-đun dựng sẵn ở mọi nơi.
- **Ưu tiên chuẩn Web** (Web Crypto, `fetch`, `performance`,
  `URL`) thay cho các API đặc thù của Node khi cả hai cùng tồn tại.
- **Ghi chú lý do bỏ qua** với `// skipIf bun: reason`.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- Kiểm tra **`process.platform === 'darwin'`** trong các bài kiểm thử lẽ ra
  phải khả chuyển. Hãy đẩy logic đặc thù nền tảng vào mô-đun cần kiểm thử,
  sau đó khẳng định (assert) hành vi một cách tổng quát.
- **Dùng API chỉ có trên Bun trong bài kiểm thử đa runtime** mà không có điều kiện bảo vệ —
  gây lỗi ngầm trên Node.
- **`__dirname` / `__filename`.** Thay thế bằng
  `fileURLToPath(import.meta.url)`.

## Xem thêm {#see-also}

- [Tổng quan về kiểm thử](./index.md)
- [Gói testing](./testing-package.md) — API của adapter
- [Tài liệu Bun](https://bun.sh/docs/cli/test)
- [Tài liệu kiểm thử Deno](https://docs.deno.com/runtime/manual/basics/testing/)
