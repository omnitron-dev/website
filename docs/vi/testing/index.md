---
sidebar_position: 1
id: "vi/testing/index"
slug: "/vi/docs/testing"
title: "Tổng quan"
description: "Cách kiểm thử các ứng dụng xây dựng trên stack này — đơn vị (unit), tích hợp (integration), đa runtime và E2E."
locale: "vi"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# Kiểm thử {#testing}

Hướng dẫn thực tế về kiểm thử trên stack này. Bao gồm bốn cấp độ — từ
unit test cho một class đơn lẻ đến kiểm thử E2E điều khiển một ứng dụng
React thật thông qua client Netron thật.

## Kim tự tháp {#the-pyramid}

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
| **Integration** | Ứng dụng thật, hạ tầng in-memory | Vitest + tiện ích kiểm thử Titan | Hàng chục ms | Luồng xuyên module |
| **E2E** | Daemon thật, client thật | Vitest / Playwright | Vài giây | Toàn bộ hệ thống |

## Công cụ {#tooling}

| Gói | Vai trò |
| --- | ------- |
| [`vitest`](https://vitest.dev/) | Trình chạy test. Hỗ trợ ESM nguyên bản, TypeScript, tốc độ cao. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helper đa runtime + các thành phần bất đồng bộ cơ bản + lớp kết nối kiểm thử riêng cho Titan |
| [`@playwright/test`](https://playwright.dev/) | Tự động hóa trình duyệt cho E2E. Được dùng bởi webapp. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` cho các React component gọi Netron |
| Cơ sở dữ liệu test-fixture | Các cơ sở dữ liệu PostgreSQL riêng biệt với migration thật của ứng dụng; tuyệt đối không dùng cơ sở dữ liệu của daemon đang chạy |

Các bộ kiểm thử tích hợp SQL của Omnitron tạo một cơ sở dữ liệu cho mỗi bộ trên
máy chủ PostgreSQL dùng để kiểm thử và xóa nó sau khi hoàn tất. `pnpm test:ci`
quản lý các dịch vụ kiểm thử cho toàn bộ lần chạy workspace. Nếu thiếu máy chủ
kiểm thử, hệ thống sẽ báo bỏ qua (skip) kèm lý do; điều này không đồng nghĩa
hành vi SQL đã đạt.

## Vị trí các tệp kiểm thử {#what-lives-where}

- **Unit + module test** nằm ngay cạnh mã nguồn: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Integration test** nằm trong `<package>/test/` hoặc `<app>/test/`.
- **E2E test** nằm trong `<app>/e2e/` (mặc định dùng Playwright).
- Kiểm thử **hiệu năng + tải** nằm trong `<package>/benchmark/`.

## Bốn trang tài liệu chính {#the-four-pages}

| Trang | Nội dung bao phủ |
| ----- | ---------------- |
| [Tham chiếu gói testing](./testing-package.md) | API của `@omnitron-dev/testing` — các helper bất đồng bộ, adapter runtime, công cụ mock cơ bản |
| [Các mẫu kiểm thử tích hợp](./integration.md) | `createTestModule`, `Application.create()`, DB in-memory, đồng hồ giả (fake clock), dọn dẹp cơ sở dữ liệu |
| [Kiểm thử đa runtime](./cross-runtime.md) | Chạy cùng một mã nguồn kiểm thử trên Node + Bun + Deno |
| [Kiểm thử React component](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Cùng với tài liệu tham chiếu kiểm thử theo từng module:
[Titan / Kiểm thử / Các module](../titan/testing/modules.md) —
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

Không DI, không async, không mock — chỉ có hàm thuần túy và các kỳ vọng
đầu ra.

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

### Tích hợp (Integration) {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = new Application({
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    await app.start();

    try {
      const users  = app.container.resolve(UsersService);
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

`Application` thật, DI thật, luồng xuyên module thật — chỉ phần tích hợp
ngoài cùng (mailer) được giả lập. (`app.resolve()` chạy đồng bộ; hãy dùng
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

Daemon thật, ứng dụng React thật, trình duyệt thật. Tầng chậm nhất; chỉ chạy
khi thực sự cần.

## Mock theo từng module {#per-module-mocking}

Đối với mỗi module trong số 17 module Titan độc lập, cách nhanh nhất để tạo mock
nằm trong [Titan / Kiểm thử / Các module](../titan/testing/modules.md).
Một vài liên kết nhanh:

| Module | Mẫu thiết kế |
| ------ | ------------ |
| `ConfigModule` | `useValue` ConfigService với `get: () => ...` |
| `LoggerModule` | `createNullLogger()` từ `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory hoặc Postgres dùng rollback transaction |
| `TitanCacheModule` | Chỉ dùng bộ nhớ đệm L1 in-memory |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT service trả về các claim định sẵn |
| `TitanMetricsModule` | Lưu trữ `'memory'`; kiểm chứng qua spy `recordTyped` |
| `TitanHealthModule` | Một indicator trả về `'healthy'` |

Mỗi module đều cung cấp đoạn mã "Smallest mock" ngay trên trang tài liệu của nó.

## Thực hành tốt nhất {#best-practices}

- **Kiểm thử ở cấp độ thấp nhất có thể chứng minh được hành vi.** Với cùng một
  phép kiểm chứng, unit test tốt hơn module test, và module test tốt hơn
  integration test — với tốc độ nhanh hơn gấp 1000 lần.
- **Một mục tiêu kiểm chứng cho mỗi ý định hành vi.** Có thể dùng nhiều `expect`,
  nhưng gộp nhiều ý định vào một bài test sẽ khiến thông báo lỗi khó đọc.
- **Dùng DI thật cho module test.** Việc mock container sẽ che khuất các lỗi
  đấu nối (wiring) mà môi trường production chắc chắn sẽ gặp.
- **Dùng Application thật cho integration test.** Việc mock vòng đời
  (lifecycle) sẽ che khuất các lỗi thứ tự khởi tạo.
- **Dùng rollback transaction cho DB test.** Nhanh hơn, cô lập tốt hơn và không
  cần mã nguồn dọn dẹp rườm rà.
- **`processHandlers: false`** (có thể kết hợp với `disableGracefulShutdown: true`) khi gọi `Application.create` trong test
  để bỏ qua việc cài đặt trình xử lý tín hiệu `SIGINT`/`SIGTERM`.
- **Chạy test song song.** Vitest bật tính năng này mặc định — hãy giữ các bài
  test độc lập với nhau (không dùng chung trạng thái module, không dùng chung
  dòng dữ liệu DB).

## Các phản mẫu cần tránh {#anti-patterns}

- **Mock framework.** Mock `Application` hoặc `Container` đồng nghĩa với việc
  bạn không kiểm thử mã nguồn của mình — mà đang kiểm thử bản mock.
- **Dùng sleep để chờ bất đồng bộ.** Hãy dùng fake timer của Vitest hoặc
  `await someEvent` — `await delay(100)` là nguyên nhân hàng đầu gây test
  chập chờn (flaky).
- **Chỉ viết test E2E.** E2E bắt được lỗi tích hợp nhưng làm chậm vòng lặp
  phát triển. Hãy đẩy các phép kiểm chứng xuống các tầng thấp hơn của kim tự tháp.
- **Chạy tệp test trong `dist/`.** Test nên được chạy trực tiếp từ mã nguồn;
  các bản test đã biên dịch dễ bị lệch pha với mã nguồn gốc.

## Xem thêm {#see-also}

- [Tham chiếu gói testing](./testing-package.md) — API của `@omnitron-dev/testing`
- [Titan / Kiểm thử](../titan/testing/overview.md) — hướng dẫn ở cấp độ framework
- [Titan / Kiểm thử / Các module](../titan/testing/modules.md) — công thức mock theo từng module
- [Kiểm thử Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
