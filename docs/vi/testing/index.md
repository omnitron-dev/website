---
sidebar_position: 1
id: "vi/testing/index"
slug: "/vi/docs/testing"
title: "Tổng quan"
description: "Cách kiểm thử ứng dụng xây dựng trên stack này — unit, tích hợp, đa runtime, E2E."
locale: "vi"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Kiểm thử {#testing}

Hướng dẫn thực tế về kiểm thử trên stack này. Bao gồm bốn cấp độ — từ unit test cho một class đơn lẻ đến E2E test điều khiển một ứng dụng React thực thông qua Netron client thực.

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

| Cấp độ | Đối tượng | Công cụ | Tốc độ | Khi nào dùng |
| ------ | --------- | ------- | ------ | ------------ |
| **Unit** | Một class / hàm đơn lẻ | Vitest | μs–ms | Logic thuần |
| **Module** | Đồ thị DI + mock | Vitest + `Application.create({ overrides })` | ms | Tương tác giữa các service |
| **Integration** | Ứng dụng thực, hạ tầng in-memory | Vitest + tiện ích kiểm thử Titan | Hàng chục ms | Luồng xuyên suốt nhiều module |
| **E2E** | Daemon thực, client thực | Vitest / Playwright | Hàng giây | Toàn bộ hệ thống |

## Công cụ {#tooling}

| Gói | Vai trò |
| --- | ------- |
| [`vitest`](https://vitest.dev/) | Test runner. Hỗ trợ ESM nguyên bản, TypeScript, tốc độ cao. |
| [`@omnitron-dev/testing`](./testing-package.md) | Các helper đa runtime + primitive bất đồng bộ + phần kết nối kiểm thử dành riêng cho Titan |
| [`@playwright/test`](https://playwright.dev/) | Tự động hóa trình duyệt E2E. Được dùng bởi webapp. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` cho các React component gọi Netron |
| Cơ sở dữ liệu test-fixture | Các cơ sở dữ liệu PostgreSQL riêng biệt với migration thực tế của ứng dụng; tuyệt đối không dùng cơ sở dữ liệu của daemon đang chạy |

Các bộ kiểm thử tích hợp SQL của Omnitron tạo một cơ sở dữ liệu cho mỗi bộ trên máy chủ PostgreSQL kiểm thử và xóa bỏ sau khi hoàn tất. `pnpm test:ci` quản lý các dịch vụ kiểm thử cho toàn bộ lần chạy workspace. Nếu thiếu máy chủ kiểm thử, hệ thống sẽ báo bỏ qua kèm lý do; điều đó không phải là bằng chứng cho thấy hành vi SQL đã đạt.

## Cấu trúc thư mục kiểm thử {#what-lives-where}

- **Unit + module test** nằm ngay cạnh mã nguồn: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Integration test** nằm trong `<package>/test/` hoặc `<app>/test/`.
- **E2E test** nằm trong `<app>/e2e/` (theo quy ước của Playwright).
- **Kiểm thử hiệu năng + tải** nằm trong `<package>/benchmark/`.

## Bốn trang tài liệu chính {#the-four-pages}

| Trang | Nội dung bao gồm |
| ----- | ---------------- |
| [Tham chiếu gói kiểm thử](./testing-package.md) | API `@omnitron-dev/testing` — helper bất đồng bộ, runtime adapter, mock primitive |
| [Các mẫu kiểm thử tích hợp](./integration.md) | `Application.create({ overrides })`, DB in-memory, fake clock, transaction rollback |
| [Kiểm thử đa runtime](./cross-runtime.md) | Cùng một mã nguồn test chạy trên Node + Bun + Deno |
| [Kiểm thử React component](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Cùng với tài liệu tham chiếu kiểm thử theo từng module:
[Titan / Testing / Modules](../titan/testing/modules.md) —
các công thức mock cho những module được đề cập trên trang đó.

## Tham chiếu nhanh — một test cho mỗi cấp độ {#quick-reference--one-test-per-level}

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

Không DI, không bất đồng bộ, không mock — chỉ có các hàm và kỳ vọng của chúng.

### Module {#module}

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

DI container là thật; các dependency được mock thông qua cơ chế override.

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
      modules:   [AppModule],
      overrides: [{ provide: MAILER_TOKEN, useClass: FakeMailer }],
      disableGracefulShutdown: true,
    });
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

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

`Application` thực, DI thực, luồng xuyên module thực — chỉ phần tích hợp ngoài cùng (mailer) được giả lập.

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

Daemon thực, ứng dụng React thực, trình duyệt thực. Đây là tầng chậm nhất; hãy chạy một cách tiết chế.

## Mock theo từng module {#per-module-mocking}

Đối với mỗi module trong 14 module của Titan, cách nhanh và gọn nhất để tạo mock nằm ở [Titan / Testing / Modules](../titan/testing/modules.md). Một số liên kết nhanh:

| Module | Mẫu triển khai |
| ------ | -------------- |
| `ConfigModule` | `useValue` cho ConfigService với `get: () => ...` |
| `LoggerModule` | `createNullLogger()` từ `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory hoặc Postgres dùng transaction-rollback |
| `TitanCacheModule` | In-memory chỉ dùng L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` cho JWT service trả về các claim định sẵn |
| `TitanMetricsModule` | Lưu trữ `'memory'`; kiểm chứng qua spy `recordTyped` |
| `TitanHealthModule` | Một indicator trả về `'healthy'` |

Mỗi module đều đi kèm đoạn mã "Smallest mock" trên trang của mình.

## Thực hành tốt nhất {#best-practices}

- **Kiểm thử ở cấp độ thấp nhất đủ để chứng minh hành vi.** Với cùng một khẳng định, unit test tốt hơn module test và module test tốt hơn integration test — với tốc độ nhanh hơn gấp 1000×.
- **Một khẳng định hành vi cho mỗi test.** Có thể dùng nhiều `expect`, nhưng gộp nhiều mục đích hành vi vào một test sẽ khiến lỗi khó đọc.
- **Dùng DI thực cho module test.** Mock container sẽ che giấu các lỗi kết nối mà môi trường production sẽ gặp phải.
- **Dùng Application thực cho integration test.** Mock vòng đời ứng dụng sẽ che giấu các lỗi về thứ tự thực thi.
- **Dùng transaction-rollback cho DB test.** Nhanh hơn và được cô lập hoàn toàn, không cần mã dọn dẹp rườm rà.
- **Đặt `disableGracefulShutdown: true`** trên `Application.create` trong test để bỏ qua việc cài đặt signal handler.
- **Chạy test song song.** Vitest mặc định làm điều này — hãy giữ các test độc lập với nhau (không dùng chung trạng thái module, không dùng chung dòng dữ liệu DB).

## Các mẫu cần tránh {#anti-patterns}

- **Mock framework.** Mock `Application` hoặc `Container` nghĩa là bạn không kiểm thử mã của mình — bạn đang kiểm thử bản mock.
- **Dùng sleep cho bất đồng bộ.** Hãy dùng fake timer của Vitest hoặc `await someEvent` — `await delay(100)` là nguồn cơn gây test chập chờn.
- **Chỉ viết End-to-end.** E2E bắt được lỗi tích hợp nhưng làm chậm vòng lặp phát triển. Hãy đẩy các khẳng định xuống các tầng thấp hơn của kim tự tháp.
- **Để file test cạnh `dist/`.** Test nên được chạy từ mã nguồn; test đã biên dịch dễ bị lệch pha so với mã nguồn.

## Xem thêm {#see-also}

- [Tham chiếu gói kiểm thử](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Testing](../titan/testing/overview.md) — hướng dẫn ở cấp độ framework
- [Titan / Testing / Modules](../titan/testing/modules.md) — các công thức mock theo từng module
- [Kiểm thử Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
