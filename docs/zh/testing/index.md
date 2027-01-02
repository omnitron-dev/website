---
sidebar_position: 1
id: "zh/testing/index"
slug: "/zh/docs/testing"
title: "概览"
description: "如何测试基于该技术栈构建的应用——涵盖单元测试、集成测试、跨运行时测试和 E2E 测试。"
locale: "zh"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# 测试 {#testing}

这是一份基于该技术栈进行测试的实用指南，涵盖四个测试层级——从针对单个类的单元测试，到通过真实 Netron 客户端驱动真实 React 应用的 E2E 测试。

## 测试金字塔 {#the-pyramid}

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

| 层级 | 测试对象 | 工具 | 速度 | 适用场景 |
| ----- | ---- | ---- | ----- | ---- |
| **单元（Unit）** | 单个类 / 函数 | Vitest | 微秒–毫秒级 | 纯逻辑 |
| **模块（Module）** | DI 依赖图 + Mock | Vitest + `Container` / `createTestModule` | 毫秒级 | 服务间交互 |
| **集成（Integration）** | 真实应用 + 内存基础设施 | Vitest + Titan 测试工具 | 数十毫秒 | 跨模块流程 |
| **E2E** | 真实守护进程 + 真实客户端 | Vitest / Playwright | 秒级 | 完整系统 |

## 工具链 {#tooling}

| 包 / 资源 | 职责 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | 测试运行器。原生支持 ESM 和 TypeScript，执行迅速。 |
| [`@omnitron-dev/testing`](./testing-package.md) | 跨运行时辅助工具 + 异步原语 + Titan 专用测试胶水代码 |
| [`@playwright/test`](https://playwright.dev/) | E2E 浏览器自动化测试工具，用于 Web 应用。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | 为调用 Netron 的 React 组件提供 `TestNetronProvider` |
| 测试夹具数据库 | 带有真实应用迁移的专用 PostgreSQL 数据库；切勿使用正在运行的守护进程数据库 |

Omnitron SQL 集成测试套件会在测试 PostgreSQL 服务器上为每个套件创建一个独立数据库，并在完成后将其删除。`pnpm test:ci` 负责管理整个工作区运行期间的测试服务。如果缺少测试服务器，测试会被报告为跳过并附带原因，但这并不代表 SQL 行为已通过验证。

## 测试文件位置 {#what-lives-where}

- **单元测试与模块测试**紧邻源码存放：`src/foo.ts` 对应 `src/__tests__/foo.test.ts`。
- **集成测试**存放在 `<package>/test/` 或 `<app>/test/`。
- **E2E 测试**存放在 `<app>/e2e/`（按惯例使用 Playwright）。
- **性能与负载测试**存放在 `<package>/benchmark/`。

## 核心文档导航 {#the-four-pages}

| 文档页面 | 涵盖内容 |
| ---- | -------------- |
| [Testing 包参考](./testing-package.md) | `@omnitron-dev/testing` API——异步辅助函数、运行时适配器、Mock 原语 |
| [集成测试模式](./integration.md) | `createTestModule`、`Application.create()`、内存数据库、模拟时钟、数据库清理 |
| [跨运行时测试](./cross-runtime.md) | 在 Node、Bun 和 Deno 上运行同一套测试源码 |
| [React 组件测试](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、错误边界 |

此外，还可参阅按模块划分的测试参考：[Titan / 测试 / 模块](../titan/testing/modules.md)——包含该页面所覆盖模块的 Mock 配方。

## 快速参考——各层级测试示例 {#quick-reference--one-test-per-level}

### 单元测试 {#unit}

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

无需 DI、无需异步、无需 Mock——只需直接调用函数并验证预期结果。

### 模块测试 {#module}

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

DI 容器是真实的，依赖项则通过覆盖（override）机制替换为 Mock。

### 集成测试 {#integration}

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

真实的 `Application`、真实的 DI、真实的跨模块流程——仅对最外层的集成（邮件发送器）进行模拟。（`app.resolve()` 是同步的；对于异步工厂提供者，请使用 `await app.resolveAsync()`。）

### E2E 测试 {#e2e}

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

真实的守护进程、真实的 React 应用、真实的浏览器。这是最慢的层级，请适度运行。

## 按模块进行 Mock {#per-module-mocking}

对于 17 个独立的 Titan 模块，获取最轻量 Mock 方案的路径请参阅 [Titan / 测试 / 模块](../titan/testing/modules.md)。以下是一些快速链接：

| 模块 | Mock 模式 |
| ------ | ------- |
| `ConfigModule` | 使用 `useValue` 提供带有 `get: () => ...` 的 ConfigService |
| `LoggerModule` | 来自 `@omnitron-dev/titan/module/logger` 的 `createNullLogger()` |
| `TitanDatabaseModule` | 内存 SQLite 或基于事务回滚的 Postgres |
| `TitanCacheModule` | 仅限内存中的 L1 缓存 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 使用 `useValue` 提供返回预设声明（claims）的 JWT 服务 |
| `TitanMetricsModule` | `'memory'` 存储；通过 `recordTyped` spy 进行断言 |
| `TitanHealthModule` | 提供一个返回 `'healthy'` 的健康检查指示器 |

每个模块在其对应页面上都附带了“最小 Mock”代码片段。

## 最佳实践 {#best-practices}

- **在能够证明行为的最低层级进行测试。** 对于相同的断言，单元测试优于模块测试，模块测试优于集成测试——前者的速度可达后者的 1000 倍。
- **每个行为意图对应一个测试焦点。** 单个测试中可以包含多个 `expect`，但混杂多个测试意图会让失败信息难以排查。
- **模块测试中使用真实的 DI。** Mock 容器会掩盖生产环境中才会暴露的装配（wiring）错误。
- **集成测试中使用真实的 Application。** Mock 生命周期会掩盖初始化或关闭顺序上的错误。
- **数据库测试采用事务回滚。** 速度更快且相互隔离，无需编写繁琐的清理样板代码。
- 在测试的 `Application.create` 中设置 **`processHandlers: false`**（可选同时配置 `disableGracefulShutdown: true`），以跳过 `SIGINT`/`SIGTERM` 信号处理器的注册。
- **并行运行测试。** Vitest 默认开启并行——请保持测试彼此独立（不共享模块状态，不共享数据库行）。

## 反模式 {#anti-patterns}

- **Mock 框架本身。** Mock `Application` 或 `Container` 意味着你测试的不是自己的代码，而是在测试 Mock。
- **通过休眠等待异步操作。** 请使用 Vitest 模拟定时器（fake timers）或 `await someEvent`——`await delay(100)` 是测试不稳定的根源。
- **只写端到端测试。** E2E 测试虽然能捕获集成问题，但会拖慢开发反馈循环。请尽量将断言下沉到金字塔底层。
- **将测试文件放在 `dist/` 旁边。** 测试应当直接基于源码运行；编译后的测试容易与源码产生偏差。

## 延伸阅读 {#see-also}

- [Testing 包参考](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / 测试](../titan/testing/overview.md) — 框架级测试指南
- [Titan / 测试 / 模块](../titan/testing/modules.md) — 按模块划分的 Mock 配方
- [Netron React 测试](../frontend/netron/testing.md) — `TestNetronProvider`
