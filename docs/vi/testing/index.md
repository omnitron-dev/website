---
sidebar_position: 1
id: "vi/testing/index"
slug: "/vi/docs/testing"
title: "Tổng quan"
description: "Cách kiểm thử ứng dụng xây dựng trên stack này — unit, integration, đa runtime, E2E."
locale: "vi"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# Kiểm thử {#testing}

Hướng dẫn thực tế về kiểm thử trên stack này. Bao gồm bốn
cấp độ — từ unit test của một class đơn lẻ đến E2E test
điều khiển một ứng dụng React thực thông qua Netron client thực.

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

| Cấp độ | Đối tượng | Công cụ | Tốc độ | Khi nào |
| ------ | --------- | ------- | ------ | ------- |
| **Unit** | Class / hàm đơn lẻ | Vitest | μs–ms | Logic thuần túy |
| **Module** | Đồ thị DI + mock | Vitest + `Container` / `createTestModule` | ms | Tương tác giữa các service |
| **Integration** | Ứng dụng thực, hạ tầng in-memory | Vitest + các tiện ích kiểm thử Titan | Hàng chục ms | Luồng liên module |
| **E2E** | Daemon thực, client thực | Vitest / Playwright | Giây | Toàn bộ hệ thống |

## Công cụ {#tooling}

| Package | Vai trò |
| ------- | ------- |
| [`vitest`](https://vitest.dev/) | Test runner. Hỗ trợ ESM nguyên bản, TypeScript, nhanh. |
| [`@omnitron-dev/testing`](./testing-package.md) | Trình trợ giúp đa runtime + các primitive bất đồng bộ + phần kết nối kiểm thử riêng cho Titan |
| [`@playwright/test`](https://playwright.dev/) | Tự động hóa trình duyệt cho E2E. Được sử dụng bởi ứng dụng web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` cho các component React gọi Netron |
| Cơ sở dữ liệu fixture kiểm thử | Cơ sở dữ liệu PostgreSQL chuyên dụng với các migration thực của ứng dụng; không bao giờ dùng cơ sở dữ liệu của daemon đang chạy |

Các bộ kiểm thử tích hợp SQL của Omnitron tạo một cơ sở dữ liệu cho mỗi suite trên máy chủ
PostgreSQL kiểm thử và xóa nó sau khi hoàn tất. `pnpm test:ci` quản lý các dịch vụ
kiểm thử cho toàn bộ lượt chạy workspace. Máy chủ kiểm thử bị thiếu sẽ được báo cáo là
skip kèm lý do; đó không phải bằng chứng cho thấy hành vi SQL đã đạt.

## Vị trí lưu trữ từng loại {#what-lives-where}

- **Unit + module test** nằm cạnh mã nguồn: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Integration test** nằm trong `<package>/test/` hoặc `<app>/test/`.
- **E2E test** nằm trong `<app>/e2e/` (theo quy ước Playwright).
- **Kiểm thử hiệu năng + chịu tải** nằm trong `<package>/benchmark/`.

## Bốn trang hướng dẫn {#the-four-pages}

| Trang | Nội dung chính |
| ----- | -------------- |
| [Tài liệu tham khảo package testing](./testing-package.md) | API của `@omnitron-dev/testing` — trình trợ giúp bất đồng bộ, adapter runtime, các primitive mock |
| [Các mẫu kiểm thử tích hợp](./integration.md) | `createTestModule`, `Application.create()`, DB in-memory, fake clock, dọn dẹp cơ sở dữ liệu |
| [Kiểm thử đa runtime](./cross-runtime.md) | Cùng một mã nguồn kiểm thử chạy trên Node + Bun + Deno |
| [Kiểm thử React component](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Cùng với tài liệu tham khảo kiểm thử theo từng module:
[Titan / Testing / Modules](../titan/testing/modules.md) —
các công thức mock cho những module được đề cập trên trang đó.

## Tham khảo nhanh — một test cho mỗi cấp độ {#quick-reference--one-test-per-level}

### Unit {#unit}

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

Không DI, không async, không mock — chỉ có các hàm và các
kỳ vọng của chúng.

### Module {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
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

DI container là thật; các dependency được mock thông qua cơ chế
ghi đè (override).

### Integration {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:                 [AppModule],
      providers:               [[MAILER_TOKEN, { useClass: FakeMailer }]],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    try {
      const users  = app.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

`Application` thật, DI thật, luồng liên module thật — chỉ phần
tích hợp ngoài cùng (mailer) được giả lập. (`app.resolve()` là đồng bộ; dùng
`await app.resolveAsync()` cho các async factory provider.)

### E2E {#e2e}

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

Daemon thật, ứng dụng React thật, trình duyệt thật. Lớp chậm nhất; chỉ chạy
khi cần thiết.

## Mock theo từng module {#per-module-mocking}

Đối với mỗi trong số 17 module Titan độc lập, cách tiết kiệm nhất để tạo mock
nằm ở [Titan / Testing / Modules](../titan/testing/modules.md).
Một số liên kết nhanh:

| Module | Mẫu |
| ------ | --- |
| `ConfigModule` | `useValue` ConfigService với `get: () => ...` |
| `LoggerModule` | `createNullLogger()` từ `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory hoặc Postgres với transaction-rollback |
| `TitanCacheModule` | In-memory chỉ dùng L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT service trả về các claim định sẵn |
| `TitanMetricsModule` | Lưu trữ `'memory'`; kiểm chứng qua spy `recordTyped` |
| `TitanHealthModule` | Một indicator trả về `'healthy'` |

Mỗi module đều cung cấp một đoạn mã "Smallest mock" trên trang của mình.

## Thực hành tốt nhất {#best-practices}

- **Kiểm thử ở cấp độ thấp nhất chứng minh được hành vi.** Một unit
  test tốt hơn module test, và module test tốt hơn integration test cho cùng
  một assertion — với tốc độ nhanh gấp 1000×.
- **Một assertion cho mỗi ý định hành vi.** Dùng nhiều `expect`
  thì ổn; nhưng nhiều ý định trong một test khiến lỗi khó đọc.
- **Dùng DI thật cho module test.** Mock container sẽ che giấu
  các lỗi kết nối (wiring) mà môi trường production sẽ gặp phải.
- **Dùng Application thật cho integration test.** Mock
  vòng đời (lifecycle) sẽ che giấu các lỗi về thứ tự thực thi.
- **Dùng transaction-rollback cho DB test.** Nhanh hơn và cô lập hơn. Không cần
  mã dọn dẹp rườm rà.
- **`processHandlers: false`** (tùy chọn kèm theo `disableGracefulShutdown: true`) trên `Application.create` của test
  để bỏ qua việc cài đặt signal handler `SIGINT`/`SIGTERM`.
- **Chạy test song song.** Vitest mặc định làm điều này — hãy giữ cho
  các test độc lập (không dùng chung trạng thái module, không dùng chung dòng DB).

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Mock chính framework.** Mock `Application` hoặc
  `Container` đồng nghĩa bạn không kiểm thử mã của mình — bạn đang
  kiểm thử bản mock.
- **Dùng sleep để chờ async.** Dùng fake timer của Vitest hoặc
  `await someEvent` — `await delay(100)` là nguồn gốc của test chập chờn (flaky).
- **Chỉ viết E2E.** E2E bắt được lỗi tích hợp nhưng làm chậm
  vòng lặp phát triển. Hãy đẩy các assertion xuống thấp hơn trong kim tự tháp.
- **Đặt file test cạnh `dist/`.** Test nên chạy từ
  mã nguồn; test đã biên dịch dễ bị lệch pha.

## Xem thêm {#see-also}

- [Tài liệu tham khảo package testing](./testing-package.md) — API của `@omnitron-dev/testing`
- [Titan / Testing](../titan/testing/overview.md) — hướng dẫn ở cấp độ framework
- [Titan / Testing / Modules](../titan/testing/modules.md) — công thức mock theo từng module
- [Kiểm thử Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
