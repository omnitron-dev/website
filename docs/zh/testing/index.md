---
sidebar_position: 1
id: "zh/testing/index"
slug: "/zh/docs/testing"
title: "概述"
description: "如何测试基于该技术栈构建的应用——单元测试、集成测试、跨运行时测试与 E2E 测试。"
locale: "zh"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# 测试 {#testing}

基于该技术栈进行测试的实用指南。涵盖四个测试层级——从单个类的单元测试，到通过真实 Netron 客户端驱动真实 React 应用的 E2E 测试。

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
| **Unit（单元）** | 单个类 / 函数 | Vitest | μs–ms | 纯逻辑 |
| **Module（模块）** | DI 依赖图 + Mock | Vitest + `Container` / `createTestModule` | ms | 服务间交互 |
| **Integration（集成）** | 真实应用、内存基础设施 | Vitest + Titan 测试工具 | 数十 ms | 跨模块流程 |
| **E2E** | 真实守护进程、真实客户端 | Vitest / Playwright | 秒级 | 完整系统 |

## 工具链 {#tooling}

| 包 / 工具 | 作用 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | 测试运行器。原生支持 ESM、TypeScript，运行快速。 |
| [`@omnitron-dev/testing`](./testing-package.md) | 跨运行时辅助工具 + 异步原语 + Titan 专用测试粘合层 |
| [`@playwright/test`](https://playwright.dev/) | E2E 浏览器自动化测试，用于 Web 应用。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider`，用于调用 Netron 的 React 组件测试 |
| 测试夹具数据库 | 带有真实应用迁移的专用 PostgreSQL 数据库；绝不使用正在运行的守护进程数据库 |

Omnitron SQL 集成测试套件会在测试用 PostgreSQL 服务器上为每个套件创建一个独立数据库，并在完成后将其删除。`pnpm test:ci` 负责在完整工作区运行期间管理测试服务。如果缺少测试服务器，测试会被报告为带原因的跳过（skip），但这并不代表 SQL 行为已通过验证。

## 目录约定 {#what-lives-where}

- **单元测试 + 模块测试** 紧邻源码存放：`src/foo.ts` 对应 `src/__tests__/foo.test.ts`。
- **集成测试** 存放在 `<package>/test/` 或 `<app>/test/`。
- **E2E 测试** 存放在 `<app>/e2e/`（按约定使用 Playwright）。
- **性能与负载测试** 存放在 `<package>/benchmark/`。

## 四篇核心文档 {#the-four-pages}

| 页面 | 涵盖内容 |
| ---- | -------------- |
| [测试包参考](./testing-package.md) | `@omnitron-dev/testing` API —— 异步辅助工具、运行时适配器、Mock 原语 |
| [集成测试模式](./integration.md) | `createTestModule`、`Application.create()`、内存数据库、模拟时钟、数据库清理 |
| [跨运行时测试](./cross-runtime.md) | 在 Node + Bun + Deno 上运行同一套测试源码 |
| [React 组件测试](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、错误边界 |

此外还有按模块划分的测试参考：
[Titan / 测试 / 模块](../titan/testing/modules.md) ——
提供了该页面所涵盖模块的 Mock 配方。

## 快速参考 —— 各层级测试示例 {#quick-reference--one-test-per-level}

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

没有 DI、没有异步、没有 Mock —— 只有函数及其断言预期。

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

DI 容器是真实的；依赖项则通过覆盖（override）机制替换为 Mock。

### 集成测试 {#integration}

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

真实的 `Application`、真实的 DI、真实的跨模块流程 —— 只有最外层的外部集成（邮件发送器）被替换为替身。（`app.resolve()` 是同步的；对于异步工厂提供者，请使用 `await app.resolveAsync()`。）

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

真实的守护进程、真实的 React 应用、真实的浏览器。这是最慢的一层，应节制运行。

## 按模块 Mock {#per-module-mocking}

针对 17 个独立的 Titan 模块，成本最低的 Mock 方案均可在 [Titan / 测试 / 模块](../titan/testing/modules.md) 中找到。以下是部分快速索引：

| 模块 | 模式 |
| ------ | ------- |
| `ConfigModule` | 使用 `useValue` 提供包含 `get: () => ...` 的 ConfigService |
| `LoggerModule` | 来自 `@omnitron-dev/titan/module/logger` 的 `createNullLogger()` |
| `TitanDatabaseModule` | 内存 SQLite 或事务回滚的 Postgres |
| `TitanCacheModule` | 仅内存 L1 缓存 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 使用 `useValue` 提供返回预设声明（claims）的 JWT 服务 |
| `TitanMetricsModule` | `'memory'` 存储；通过 `recordTyped` spy 进行断言 |
| `TitanHealthModule` | 返回 `'healthy'` 的单个健康指示器 |

每个模块在其对应文档页面中都附带了“最小化 Mock”代码片段。

## 最佳实践 {#best-practices}

- **在能够证明行为的最低层级进行测试。** 对于相同的断言，单元测试优于模块测试，模块测试优于集成测试 —— 速度可提升 1000 倍。
- **每个行为意图对应一条测试断言。** 单个测试中包含多个 `expect` 没问题；但如果混杂多个意图，失败时将难以排查。
- **模块测试使用真实 DI。** Mock 容器会掩盖在生产环境中暴露出来的装配错误。
- **集成测试使用真实 Application。** Mock 生命周期会掩盖初始化顺序相关的缺陷。
- **数据库测试采用事务回滚。** 速度更快且相互隔离，无需编写繁琐的清理样板代码。
- 在测试用的 `Application.create` 中设置 **`processHandlers: false`**（可选配合 `disableGracefulShutdown: true`），以跳过 `SIGINT`/`SIGTERM` 信号处理器的注册。
- **并行运行测试。** Vitest 默认启用并行执行 —— 请保持测试相互独立（不要共享模块状态，也不要共享数据库行）。

## 反模式 {#anti-patterns}

- **Mock 框架本身。** Mock `Application` 或 `Container` 意味着你并没有在测试自己的代码 —— 你只是在测试 Mock。
- **通过休眠等待异步操作。** 请使用 Vitest 模拟定时器（fake timers）或 `await someEvent` —— `await delay(100)` 是制造不稳定测试（flaky test）的根源。
- **只写端到端测试。** E2E 能捕获集成缺陷，但会拖慢开发反馈循环。应尽量将断言下沉到测试金字塔的更底层。
- **将测试文件放在 `dist/` 目录旁。** 测试应当直接基于源码运行；编译后的测试容易与源码产生偏差。

## 另请参阅 {#see-also}

- [测试包参考](./testing-package.md) —— `@omnitron-dev/testing` API
- [Titan / 测试](../titan/testing/overview.md) —— 框架级测试指南
- [Titan / 测试 / 模块](../titan/testing/modules.md) —— 按模块划分的 Mock 配方
- [Netron React 测试](../frontend/netron/testing.md) —— `TestNetronProvider`
