---
sidebar_position: 1
id: "zh/titan/migrations/index"
slug: "/zh/docs/titan/migrations"
title: "迁移指南"
description: "将现有服务迁移到 Titan —— 每次迁移一个关注点。"
locale: "zh"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# 迁移指南 {#migration-guides}

正从其他框架或自建 Node 技术栈迁移而来？这些指南涵盖了最常见的起点，并展示了对应功能在 Titan 中的实现方式。

所有指南共同的核心建议是：**每次只迁移一个关注点**。不要试图在一个 PR 中把整个代码库一次性切换到 Titan。可以从以下任一切入点开始：

- 新增功能模块 —— 按 Titan 风格编写该模块；其余代码保持原样。
- 单个既有关注点（认证、指标、定时调度） —— 仅替换这一部分，业务逻辑保持不动。
- 启动引导层 —— 将应用入口迁入 Titan 的 `Application.create`；把现有服务保留为 `@Injectable` 提供者。

## 指南 {#guides}

| 来源 | 保留与替换的内容 |
| --------------------------------------------- | -------------------------------------------------------------- |
| [从 NestJS 迁移](./from-nestjs.md) | 大多数概念可 1:1 映射；差异主要在于装饰器名称、用于 RPC 的 `Netron` 以及生命周期 |
| [从纯 Express / Fastify 迁移](./from-express.md) | 补充结构化能力：模块系统、DI 容器、生命周期与类型化 RPC |
| [从 prom-client 迁移](./from-prom-client.md) | 仅替换指标层——其余部分保持不变 |

## 适用于各类源栈的通用模式 {#common-patterns-regardless-of-source}

### 绞杀者模式 —— 逐模块迁移 {#strangler-fig--module-by-module}

最稳妥的迁移策略是**绞杀者（strangler fig）**模式：

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

在每一个检查点，应用都能正常启动、测试全部通过、生产环境持续在线。

### 启动时桥接 {#boot-time-bridging}

如果你的遗留应用拥有自己的启动引导逻辑，可以用 Titan 的 `Application.create({ providers: [...] })` 将其包装起来：

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

遗留代码可以继续运行；新的 Titan 模块可以通过 `@Inject` 注入其中的依赖；你可以按自己的节奏逐步迁移。

### 双向桥接 {#two-way-bridges}

Titan 服务可以调用遗留函数；遗留函数也可以通过容器调用 Titan 服务。利用这一点可以增量迁移，而无需复制逻辑。

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## 迁移期间的测试 {#testing-during-migration}

让新代码与遗留代码在同一套集成测试下运行。如果你可以在 DI 中替换实现，就可以按如下步骤推进：

1. 针对遗留实现运行测试 —— 全部通过。
2. 将 DI 绑定切换为 Titan 实现 —— 重新运行测试 —— 全部通过。
3. 删除遗留代码。

这样可以立即捕获行为偏差。

## 另请参阅 {#see-also}

- [最佳实践 / 组织服务结构](../best-practices/structuring-services.md) —— 了解 Titan 风格服务的最终形态
- [模块系统 / 定义模块](../modules-system/defining-modules.md) —— 新的组合单元
- [测试](../testing/overview.md) —— 如何验证迁移结果
