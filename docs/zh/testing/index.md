---
sidebar_position: 1
id: "zh/testing/index"
slug: "/zh/docs/testing"
title: "概述"
description: "如何测试基于本技术栈构建的应用——涵盖单元测试、集成测试、跨运行时测试与 E2E 测试。"
locale: "zh"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# 测试 {#testing}

这是一份面向本技术栈的实用测试指南，涵盖四个层级——从单个类的单元测试，到通过真实 Netron 客户端驱动真实 React 应用的 E2E 测试。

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
| **单元测试** | 单个类 / 函数 | Vitest | 微秒–毫秒级 | 纯逻辑 |
| **模块测试** | DI 依赖图 + Mock | Vitest + `Application.create({ overrides })` | 毫秒级 | 服务间交互 |
| **集成测试** | 真实应用、内存基础设施 | Vitest + Titan 测试工具 | 数十毫秒级 | 跨模块流程 |
| **E2E 测试** | 真实守护进程、真实客户端 | Vitest / Playwright | 秒级 | 完整系统 |

## 工具链 {#tooling}

| 包名 | 职责 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | 测试运行器。原生支持 ESM 与 TypeScript，执行迅速。 |
| [`@omnitron-dev/testing`](./testing-package.md) | 跨运行时辅助工具 + 异步原语 + Titan 专用测试胶水代码 |
| [`@playwright/test`](https://playwright.dev/) | E2E 浏览器自动化工具，用于 Web 应用测试。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | 为调用 Netron 的 React 组件提供 `TestNetronProvider` |
| 测试夹具数据库 | 带有真实应用迁移脚本的专用 PostgreSQL 数据库；切勿使用运行中的守护进程数据库 |

Omnitron SQL 集成测试套件会在测试 PostgreSQL 服务器上为每个套件创建一个数据库，并在测试完成后将其删除。`pnpm test:ci` 负责管理整个工作区测试运行期间的测试服务。如果缺少测试服务器，系统会报告为跳过（skip）并说明原因；这并不代表 SQL 行为已通过验证。

## 目录结构约定 {#what-lives-where}

- **单元测试 + 模块测试**紧邻源码存放：`src/foo.ts` 与
  `src/__tests__/foo.test.ts`。
- **集成测试**存放在 `<package>/test/` 或 `<app>/test/`。
- **E2E 测试**存放在 `<app>/e2e/`（按惯例使用 Playwright）。
- **性能 + 负载测试**存放在 `<package>/benchmark/`。

## 四个核心页面 {#the-four-pages}

| 页面 | 涵盖内容 |
| ---- | -------------- |
| [测试包参考](./testing-package.md) | `@omnitron-dev/testing` API——异步辅助函数、运行时适配器、Mock 原语 |
| [集成测试模式](./integration.md) | `Application.create({ overrides })`、内存数据库、模拟时钟、事务回滚 |
| [跨运行时测试](./cross-runtime.md) | 同一套测试源码在 Node + Bun + Deno 上运行 |
| [React 组件测试](./react.md) | `TestNetronProvider`、`createMockService`、Suspense 与错误边界 |

此外还有按模块划分的测试参考：
[Titan / 测试 / 模块](../titan/testing/modules.md)——
提供该页面所涵盖各模块的 Mock 配方。

## 快速参考——各层级示例测试 {#quick-reference--one-test-per-level}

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

无 DI、无异步、无 Mock——只有函数及其断言期望。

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

真实的 `Application`、真实的 DI、真实的跨模块流程——仅最外层的集成（邮件发送器）使用假实现（fake）。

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

## 按模块进行 Mock {#per-module-mocking}

针对全部 14 个 Titan 模块，最轻量级的 Mock 方法均收录于 [Titan / 测试 / 模块](../titan/testing/modules.md)。
部分快速链接如下：

| 模块 | 模式 |
| ------ | ------- |
| `ConfigModule` | 使用 `useValue` 注入带有 `get: () => ...` 的 ConfigService |
| `LoggerModule` | 来自 `@omnitron-dev/titan/module/logger` 的 `createNullLogger()` |
| `TitanDatabaseModule` | 内存 SQLite 或基于事务回滚的 Postgres |
| `TitanCacheModule` | 仅限内存的 L1 缓存 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 使用 `useValue` 注入返回预设声明（claims）的 JWT 服务 |
| `TitanMetricsModule` | `'memory'` 存储；通过 `recordTyped` spy 进行断言 |
| `TitanHealthModule` | 返回 `'healthy'` 的单个健康指示器 |

每个模块在其对应页面中都附有“最小化 Mock”代码片段。

## 最佳实践 {#best-practices}

- **在能够验证行为的最低层级进行测试。** 对于同一项断言，单元测试优于模块测试，模块测试优于集成测试——速度可相差千倍。
- **每个测试只验证一个行为意图。** 可以有多个 `expect` 断言，但在单个测试中混杂多个意图会让失败原因难以排查。
- **模块测试使用真实的 DI。** Mock 容器会掩盖线上环境才会暴露的依赖装配 Bug。
- **集成测试使用真实的 Application。** Mock 生命周期会掩盖执行顺序方面的 Bug。
- **数据库测试采用事务回滚。** 速度更快且天然隔离，无需编写繁琐的清理样板代码。
- **在测试的 `Application.create` 中设置 `disableGracefulShutdown: true`**，以跳过信号处理器的注册。
- **并行运行测试。** Vitest 默认开启并行——请保持测试彼此独立（不要共享模块状态，也不要共享数据库行）。

## 反模式 {#anti-patterns}

- **Mock 框架本身。** Mock `Application` 或 `Container` 意味着你测试的不是自己的代码——而是在测试 Mock 本身。
- **使用休眠（sleep）等待异步操作。** 请使用 Vitest 模拟定时器（fake timers）或 `await someEvent`——`await delay(100)` 是导致测试不稳定的根源。
- **只写端到端测试。** E2E 测试虽然能捕获集成 Bug，但会拖慢开发反馈循环。请尽量将断言下沉到测试金字塔的更低层级。
- **将测试文件放在 `dist/` 旁边。** 测试应当直接基于源码运行；编译后的测试文件容易与源码脱节。

## 另请参阅 {#see-also}

- [测试包参考](./testing-package.md)——`@omnitron-dev/testing` API
- [Titan / 测试](../titan/testing/overview.md)——框架级测试指南
- [Titan / 测试 / 模块](../titan/testing/modules.md)——各模块 Mock 配方
- [Netron React 测试](../frontend/netron/testing.md)——`TestNetronProvider`
