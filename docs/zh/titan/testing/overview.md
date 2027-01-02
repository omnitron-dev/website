---
sidebar_position: 1
id: "zh/titan/testing/overview"
slug: "/zh/docs/titan/testing/overview"
title: "测试"
description: "单元测试、集成测试与端到端测试——可扩展的测试模式。"
locale: "zh"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# 测试 {#testing}

Titan 的测试体系分为三个层级，每个层级各有其明确的目标：

| 层级 | 测试内容 | 速度 |
| ---- | -------- | ---- |
| 单元测试 | 使用模拟依赖测试单个类 | <1 ms / 次 |
| 集成测试 | 通过容器使用真实伪实现测试多个类 | 10 ms / 次 |
| 端到端测试 | 通过真实传输层和真实后端测试整个应用 | 100 ms / 次 |

遵循测试金字塔模型：编写大量的单元测试、较少的集成测试以及更少的端到端测试。

本页是测试指南的入口，详细信息请参阅：

- [依赖注入覆写](./di-overrides.md) — 通过容器进行模拟（Mock）的模式。
- [集成测试](./integration.md) — 启动部分应用，使用真实的 ConfigModule 和 LoggerModule，其余组件均使用伪实现。

## 单元测试模式 {#the-unit-test-pattern}

`@Service` 本质上就是一个普通的类，像测试普通类那样测试它即可：

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

无需容器，无需应用实例，也无需 Netron。只需关注该类及其依赖项。

这是测试**业务逻辑**的最佳层级。它们以微秒级速度运行，你可以轻松编写数千个这样的测试。

## 何时使用容器 {#when-to-use-the-container}

在以下情况下，应使用容器（以及真实的 `Application`）：

- 测试**装配关系**——该模块是否真正导出了正确的提供者（Provider）？
- 测试**生命周期**——`onInit` 是否在数据库连接之后执行？
- 测试**装饰器**——来自 `@omnitron-dev/titan-cache` 的 `@Cacheable` 在命中缓存时是否真正短路返回？

上述所有场景的详细说明，请参阅[依赖注入覆写](./di-overrides.md)和[集成测试](./integration.md)。

## 何时进行端到端测试 {#when-to-go-end-to-end}

端到端测试会启动一个真实的 `Application`，绑定真实的传输层，并使用第二个 `Netron` 实例作为客户端来驱动请求。请适度使用它们——端到端测试能够捕捉单元测试遗漏的通信格式和传输层缺陷，但运行速度较慢。

（来自 `@omnitron-dev/netron-browser` 的 `NetronClient` 是*浏览器端*客户端。它虽然也能对接同一个服务端，但 Node 测试并不需要它，否则还会引入额外的依赖。）

基本模式如下：

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

在着手调试之前，有两个细节值得了解：

- **`transportServers.get('http')!.port`** 是实际绑定的端口——当配置 `port: 0` 时，该值即为操作系统分配的端口。服务端实例也有一个 `address` 属性，但它是一个**保存主机地址的字符串**，而不是 `net.Server` 风格的 `address()` 方法；将其当作函数调用会抛出异常。
- **注册顺序至关重要。**`app.start()` 会启动 Netron，因此在它之后注册的传输层永远不会被绑定，且 `netron.start()` 会报错 `Netron already started`。

## 合理的测试比例 {#the-right-ratio}

一个典型的 Titan 服务最终通常会包含以下比例的测试：

- **80% 单元测试**——快速、专注、仅测试业务逻辑。
- **15% 集成测试**——验证装配关系、生命周期与模块组合。
- **5% 端到端测试**——覆盖通过网络传输的核心正常路径。

如果你发现自己为同一个服务编写了大量集成测试，说明该服务承担了过多职责，应当对其进行拆分。

[集成测试](./integration.md)会使用伪造的基础设施启动真实的 `Application`，并通过容器来调用和测试服务。
