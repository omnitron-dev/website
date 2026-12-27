---
id: "zh/foundations/composition"
slug: "/zh/docs/foundations/composition"
title: "组合与构建边界"
description: "优先选用小巧的基础原语，再有意识地添加传输层、用户界面和基础设施。"
locale: "zh"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# 组合与构建边界 {#composition-and-build-boundaries}

按职责选择程序包。共享的领域策略应当无需服务端容器即可运行；浏览器组件不应导入数据库或 JWT 代码。将应用目录、业务不变量和数据所有权保留在应用层内，仅在需要的边界处添加框架适配器。

| 需求 | 最小相关接口面 | 按需添加 |
| --- | --- | --- |
| 角色与权限决策 | `@omnitron-dev/access` | 平台预设、会话验证器、资源适配器 |
| 浏览器 RPC | `@omnitron-dev/netron-browser/client` | React 绑定与开发者工具 |
| React 界面原语 | `@omnitron-dev/prism/ui` | 地图、编辑器、知识图谱及其 CSS 入口点 |
| 服务进程与 DI | `@omnitron-dev/titan/application` | 身份认证、数据库、缓存及其他模块 |
| 对象字节存储 | `@omnitron-dev/titan-storage` | 应用元数据、配额、所有权与共享 |
| 进程监管 | `@omnitron-dev/omnitron` | 部署、遥测与运维工作流 |

## 保持策略的可移植性 {#keep-policy-portable}

将角色定义和权限目录放在共享的应用包中。服务端用它来强制执行校验，UI 用它来控制界面交互呈现，令牌签发方和验证方也使用相同的权限展开逻辑。将等级（rank）与继承（inheritance）分离开，避免互不相关的能力被绑定成单一的层级阶梯。[访问策略指南](../auth/access-policy.md)中提供了可运行的原语。

适配器负责将已认证的上下文和领域状态转换为该策略。它们掌管租户隔离、事务边界、缓存失效以及失败行为。一次失败的查询绝不能意外地产生无限制的权限集合。不要把应用的服务名称或模式（schema）设为框架默认值。

## 将高开销特性隔离在导入边界之后 {#keep-expensive-features-behind-an-import-boundary}

从 `/ui` 导入 Prism UI 原语。在需要使用地图、研究编辑器或知识图谱的地方，从其各自的公共入口点加载，并显式导入对应的样式表。[Prism 指南](../frontend/prism/index.md)和 [API 索引](../reference/api-index.mdx)列出了受支持的路径。

对共享契约使用 `import type`。避免使用同时重新导出浏览器策略和 Node 适配器的共享桶文件（barrel）：求值该桶文件可能会将服务端代码拉入浏览器构建产物中。包清单中的 `exports` 才是受支持的边界；源码目录并不会自动成为公共导入路径。

## 验证构建产物 {#verify-the-artifact}

类型检查可以证明类型兼容性。同时还应构建实际的浏览器和服务端入口点，检查其包含的模块，并在消费端测试打包后的程序包。分别测量独立测试夹具与完整应用分块（chunk）的体积。为小型原语设定回归预算并实际确认 tree shaking 效果，而不要想当然地认为 `sideEffects: false` 就能保证每个消费端的打包体积。

在框架开发期间使用工作区依赖（workspace dependencies）。对于在发布到包注册表之前的消费端而言，包含内容摘要和锁文件（lockfile）的已签入包归档文件可以在不同机器之间移植。本地绝对符号链接只是开发时的权宜之计，而不是可复现的发布依赖。
