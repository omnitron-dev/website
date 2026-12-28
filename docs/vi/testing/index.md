---
sidebar_position: 1
id: "vi/testing/index"
slug: "/vi/docs/testing"
title: "Tổng quan"
description: "Cách kiểm thử các ứng dụng xây dựng trên nền tảng này — kiểm thử đơn vị, tích hợp, đa runtime và E2E."
locale: "vi"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# Kiểm thử {#testing}

Hướng dẫn thực tế về kiểm thử trên nền tảng này. Tài liệu bao gồm bốn cấp độ — từ kiểm thử đơn vị (unit test) cho một class đơn lẻ đến kiểm thử E2E điều khiển một ứng dụng React thực thông qua một Netron client thực.

## Kim tự tháp kiểm thử {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| Cấp độ | Đối tượng kiểm thử | Công cụ | Tốc độ | Khi nào sử dụng |
| ----- | ---- | ---- | ----- | ---- |
| **Đơn vị (Unit)** | Class / hàm đơn lẻ | Vitest | μs–ms | Logic thuần túy |
| **Module** | Đồ thị DI + các bản mock | Vitest + `Container` / `createTestModule` | ms | Tương tác giữa các service |
| **Tích hợp (Integration)** | Ứng dụng thực, hạ tầng in-memory | Vitest + các tiện ích kiểm thử của Titan | Hàng chục ms | Luồng xử lý liên module |
| **E2E** | Daemon thực, client thực | Vitest / Playwright | Giây | Toàn bộ hệ thống |

## Công cụ {#tooling}

| Gói | Vai trò |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | Trình chạy kiểm thử. Hỗ trợ ESM gốc, TypeScript, tốc độ nhanh. |
| [`@omnitron-dev/testing`](./testing-package.md) | Các hàm hỗ trợ đa runtime + các primitive bất đồng bộ + cầu nối kiểm thử dành riêng cho Titan |
| [`@playwright/test`](https://playwright.dev/) | Tự động hóa trình duyệt cho kiểm thử E2E. Được sử dụng bởi ứng dụng web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` dành cho các component React có gọi Netron |
| Cơ sở dữ liệu fixture kiểm thử | Cơ sở dữ liệu PostgreSQL chuyên dụng với các migration thực tế của ứng dụng; không bao giờ dùng chung cơ sở dữ liệu của daemon đang chạy |

Các bộ kiểm thử tích hợp SQL của Omnitron sẽ tạo một cơ sở dữ liệu riêng cho mỗi bộ trên máy chủ PostgreSQL kiểm thử và xóa nó sau khi hoàn tất. `pnpm test:ci` quản lý các dịch vụ kiểm thử cho toàn bộ lần chạy trên workspace. Nếu thiếu máy chủ kiểm thử, hệ thống sẽ báo cáo là bỏ qua (skip) kèm lý do; điều này không đồng nghĩa với việc hành vi SQL đã đạt yêu cầu.

## Vị trí lưu trữ mã kiểm thử {#what-lives-where}

- **Kiểm thử đơn vị + module** nằm ngay cạnh mã nguồn: `src/foo.ts` + `src/__tests__/foo.test.ts`.
- **Kiểm thử tích hợp** nằm trong `<package>/test/` hoặc `<app>/test/`.
- **Kiểm thử E2E** nằm trong `<app>/e2e/` (theo quy ước sử dụng Playwright).
- **Kiểm thử hiệu năng + chịu tải** nằm trong `<package>/benchmark/`.

## Bốn tài liệu chính {#the-four-pages}

| Trang | Nội dung bao quát |
| ---- | -------------- |
| [Tham chiếu gói kiểm thử](./testing-package.md) | API của `@omnitron-dev/testing` — các hàm hỗ trợ bất đồng bộ, runtime adapter, các mock primitive |
| [Các mẫu kiểm thử tích hợp](./integration.md) | `createTestModule` + `createApplication()`, cơ sở dữ liệu in-memory, fake clock, dọn dẹp cơ sở dữ liệu |
| [Kiểm thử đa runtime](./cross-runtime.md) | Cùng một mã nguồn kiểm thử chạy trên Node + Bun + Deno |
| [Kiểm thử React component](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, các error boundary |

Cùng với tài liệu tham khảo kiểm thử theo từng module:
[Titan / Kiểm thử / Các module](../titan/testing/modules.md) —
các công thức tạo mock cho những module được đề cập trên trang đó.

## Tham khảo nhanh — một bài kiểm thử cho mỗi cấp độ {#quick-reference--one-test-per-level}

### Kiểm thử đơn vị {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

Không cần DI, không bất đồng bộ, không mock — chỉ có các hàm và kỳ vọng đầu ra của chúng.

### Kiểm thử module {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container, Scope } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

DI container là thật; các dependency được mock thông qua cơ chế ghi đè (override).

### Kiểm thử tích hợp {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    // Application.create() has no `overrides` option — use createTestModule()
    // with `providers` overrides and build the Application from it.
    const mod = createTestModule({
      modules:   [new AppModule()],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
    });
    const app = await mod.createApplication();
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await mod.cleanup();
    }
  });
});
```

Sử dụng `Application` thực, DI thực, luồng liên module thực — chỉ phần tích hợp ở lớp ngoài cùng (mailer) được giả lập.

### Kiểm thử E2E {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Daemon thực, ứng dụng React thực, trình duyệt thực. Đây là tầng chậm nhất; chỉ nên chạy khi thực sự cần thiết.

## Tạo mock theo từng module {#per-module-mocking}

Đối với mỗi trong số 17 module Titan độc lập, cách tạo mock đơn giản và tiết kiệm nhất nằm trong [Titan / Kiểm thử / Các module](../titan/testing/modules.md).
Một số liên kết nhanh:

| Module | Mẫu áp dụng |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService với `get: () => ...` |
| `LoggerModule` | `createNullLogger()` từ `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory hoặc Postgres với transaction-rollback |
| `TitanCacheModule` | In-memory chỉ dùng L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT service trả về các claim dựng sẵn |
| `TitanMetricsModule` | Lưu trữ `'memory'`; kiểm chứng thông qua spy `recordTyped` |
| `TitanHealthModule` | Một indicator trả về `'healthy'` |

Mỗi module đều cung cấp một đoạn mã "Smallest mock" (Bản mock tối giản) trên trang riêng của nó.

## Thực hành tốt nhất {#best-practices}

- **Kiểm thử ở cấp độ thấp nhất có thể chứng minh hành vi.** Với cùng một khẳng định (assertion), kiểm thử đơn vị luôn tốt hơn kiểm thử module và tốt hơn kiểm thử tích hợp — với tốc độ nhanh gấp 1000×.
- **Một khẳng định hành vi cho mỗi bài kiểm thử.** Dùng nhiều `expect` là hoàn toàn bình thường; nhưng gộp nhiều mục đích kiểm thử vào một test sẽ khiến lỗi khó đọc hơn.
- **Dùng DI thật cho kiểm thử module.** Việc mock container sẽ che giấu các lỗi kết nối (wiring bug) mà môi trường production sẽ gặp phải.
- **Dùng `Application` thật cho kiểm thử tích hợp.** Việc mock vòng đời ứng dụng sẽ che giấu các lỗi về thứ tự khởi tạo/thực thi.
- **Dùng transaction-rollback cho kiểm thử cơ sở dữ liệu.** Nhanh hơn + cô lập tốt hơn. Không cần viết mã dọn dẹp dư thừa.
- **Bật `disableGracefulShutdown: true`** trong `Application.create` khi kiểm thử để bỏ qua việc cài đặt các trình xử lý tín hiệu (signal handler).
- **Chạy kiểm thử song song.** Vitest thực hiện điều này theo mặc định — hãy giữ cho các bài kiểm thử độc lập với nhau (không dùng chung trạng thái module, không dùng chung các dòng dữ liệu trong DB).

## Các lỗi cần tránh {#anti-patterns}

- **Mock cả framework.** Việc mock `Application` hoặc `Container` đồng nghĩa với việc bạn không kiểm thử mã của mình — mà đang kiểm thử bản mock đó.
- **Dùng sleep để chờ tác vụ bất đồng bộ.** Hãy dùng fake timer của Vitest hoặc `await someEvent` — `await delay(100)` là nguồn gốc gây ra các bài kiểm thử chập chờn (flaky test).
- **Chỉ viết kiểm thử E2E.** E2E giúp phát hiện lỗi tích hợp nhưng làm chậm vòng lặp phát triển. Hãy đẩy các assertion xuống các tầng thấp hơn của kim tự tháp.
- **Đặt tệp kiểm thử cạnh thư mục `dist/`.** Các bài kiểm thử nên chạy từ mã nguồn gốc; mã kiểm thử đã biên dịch dễ bị lệch pha so với mã nguồn.

## Xem thêm {#see-also}

- [Tham chiếu gói kiểm thử](./testing-package.md) — API của `@omnitron-dev/testing`
- [Titan / Kiểm thử](../titan/testing/overview.md) — hướng dẫn ở cấp độ framework
- [Titan / Kiểm thử / Các module](../titan/testing/modules.md) — các công thức tạo mock theo từng module
- [Kiểm thử Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
