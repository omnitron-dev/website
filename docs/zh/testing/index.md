---
sidebar_position: 1
id: "zh/testing/index"
slug: "/zh/docs/testing"
title: "概览"
description: "如何测试基于该技术栈构建的应用——单元测试、集成测试、跨运行时测试与端到端测试。"
locale: "zh"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# 测试 {#testing}

这是一份基于该技术栈进行测试的实用指南，涵盖四个层级——从单个类的单元测试，到通过真实 Netron 客户端驱动真实 React 应用的端到端（E2E）测试。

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

| 层级 | 测试内容 | 工具 | 速度 | 适用场景 |
| ----- | ---- | ---- | ----- | ---- |
| **单元** | 单个类 / 函数 | Vitest | μs–ms | 纯逻辑 |
| **模块** | DI 依赖图 + Mock | Vitest + `Container` / `createTestModule` | ms | 服务交互 |
| **集成** | 真实应用、内存基础设施 | Vitest + Titan 测试工具 | 数十毫秒 | 跨模块流程 |
| **E2E** | 真实守护进程、真实客户端 | Vitest / Playwright | 秒级 | 完整系统 |

## 工具链 {#tooling}

| 包 | 作用 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | 测试运行器。原生支持 ESM 和 TypeScript，运行迅速。 |
| [`@omnitron-dev/testing`](./testing-package.md) | 跨运行时辅助函数 + 异步原语 + Titan 专用测试粘合工具 |
| [`@playwright/test`](https://playwright.dev/) | 端到端浏览器自动化工具，用于 Web 应用测试。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | 为调用 Netron 的 React 组件提供 `TestNetronProvider` |
| 测试夹具数据库 | 带有真实应用迁移的专用 PostgreSQL 数据库；绝不使用正在运行的守护进程数据库 |

Omnitron 的 SQL 集成测试套件会在测试 PostgreSQL 服务器上为每个套件创建一个独立数据库，并在测试完成后将其删除。`pnpm test:ci` 负责管理完整工作区运行期间的测试服务。如果缺少测试服务器，测试会被标记为跳过并附带原因；这并不代表 SQL 行为已通过验证。

## 目录结构 {#what-lives-where}

- **单元测试与模块测试**紧邻源码存放：`src/foo.ts` +
  `src/__tests__/foo.test.ts`。
- **集成测试**存放在 `<package>/test/` 或 `<app>/test/` 中。
- **E2E 测试**存放在 `<app>/e2e/` 中（约定使用 Playwright）。
- **性能与负载**测试存放在 `<package>/benchmark/` 中。

## 四篇专题指南 {#the-four-pages}

| 页面 | 涵盖内容 |
| ---- | -------------- |
| [测试包参考](./testing-package.md) | `@omnitron-dev/testing` API — 异步辅助函数、运行时适配器、Mock 原语 |
| [集成测试模式](./integration.md) | `createTestModule` + `createApplication()`、内存数据库、模拟时钟、数据库清理 |
| [跨运行时测试](./cross-runtime.md) | 同一套测试源码运行在 Node + Bun + Deno 上 |
| [React 组件测试](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、错误边界 |

此外还有按模块划分的测试参考文档：
[Titan / 测试 / 模块](../titan/testing/modules.md) —
涵盖了该页面所列各模块的 Mock 配方。

## 快速参考 — 各层级示例 {#quick-reference--one-test-per-level}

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

没有 DI、没有异步操作、没有 Mock —— 只有函数及其断言。

### 模块测试 {#module}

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

使用真实的 DI 容器；依赖项则通过覆盖机制替换为 Mock。

### 集成测试 {#integration}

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

使用真实的 `Application`、真实的 DI 和真实的跨模块流程 —— 仅将最外层的集成（邮件发送器）替换为伪造实现。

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

使用真实的守护进程、真实的 React 应用和真实的浏览器。这是最慢的一层，请按需适度运行。

## 按模块 Mock {#per-module-mocking}

对于 17 个独立的 Titan 模块中的每一个，成本最低的 Mock 方案都可以在
[Titan / 测试 / 模块](../titan/testing/modules.md) 中找到。
以下是一些快速链接：

| 模块 | 模式 |
| ------ | ------- |
| `ConfigModule` | 使用 `useValue` 提供包含 `get: () => ...` 的 ConfigService |
| `LoggerModule` | 使用来自 `@omnitron-dev/titan/module/logger` 的 `createNullLogger()` |
| `TitanDatabaseModule` | 内存 SQLite 或基于事务回滚的 Postgres |
| `TitanCacheModule` | 仅内存 L1 缓存 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 使用 `useValue` 提供返回预设声明的 JWT 服务 |
| `TitanMetricsModule` | `'memory'` 存储；通过 `recordTyped` spy 进行断言 |
| `TitanHealthModule` | 返回 `'healthy'` 的单个健康检查指标 |

每个模块都在其文档页面上附带了“最小 Mock”代码片段。

## 最佳实践 {#best-practices}

- **在能够证明行为的最低层级进行测试。** 对于相同的断言，单元测试优于模块测试，
  模块测试优于集成测试 —— 速度可相差 1000 倍。
- **每个行为意图对应一个断言。** 单个测试中包含多个 `expect` 是可以的；
  但在同一个测试中混合多个行为意图会让失败原因难以阅读。
- **模块测试中使用真实的 DI。** Mock 容器会掩盖线上环境才会暴露的装配错误。
- **集成测试中使用真实的 Application。** Mock 生命周期会掩盖初始化顺序错误。
- **数据库测试使用事务回滚。** 速度更快且相互隔离，无需编写清理样板代码。
- **在测试用的 `Application.create` 中设置 `disableGracefulShutdown: true`**，
  以跳过信号处理器的注册。
- **并行运行测试。** Vitest 默认启用并行执行 —— 请保持测试彼此独立
  （不共享模块状态，不共享数据库行）。

## 反模式 {#anti-patterns}

- **Mock 框架本身。** Mock `Application` 或 `Container` 意味着你并没有在测试自己的代码 ——
  你只是在测试 Mock。
- **通过休眠等待异步操作。** 请使用 Vitest 模拟定时器或 `await someEvent` ——
  `await delay(100)` 是制造不稳定测试的温床。
- **只做端到端测试。** E2E 测试能捕获集成缺陷，但会拖慢开发反馈循环。
  请尽可能将断言下沉到金字塔底层。
- **将测试文件放在 `dist/` 旁。** 测试应当直接基于源码运行；
  编译后的测试容易与源码产生偏差。

## 另请参阅 {#see-also}

- [测试包参考](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / 测试](../titan/testing/overview.md) — 框架级指南
- [Titan / 测试 / 模块](../titan/testing/modules.md) — 按模块划分的 Mock 配方
- [Netron React 测试](../frontend/netron/testing.md) — `TestNetronProvider`
