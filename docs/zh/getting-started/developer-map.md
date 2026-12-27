---
id: "zh/getting-started/developer-map"
slug: "/zh/docs/getting-started/developer-map"
title: "开发者路线图"
description: "从具体开发任务直达对应指南、API 参考与验证步骤的路线指引。"
locale: "zh"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# 开发者路线图 {#developer-map}

请选择你当前正在进行的任务。每条路径都会将实战指南与应用程序变得更复杂时所需的参考文档关联起来。

## 构建后端 {#build-a-backend}

| 任务 | 指南 | 验证 |
| --- | --- | --- |
| 配置包访问权限 | [包注册表配置](./package-registry.md) | 读取包元数据并检查归档主机 |
| 启动服务 | [快速开始](./quickstart.md) · [生命周期](../titan/application/lifecycle.md) | 编译、发起一次 RPC 调用并正常停止 |
| 组织依赖关系 | [模块系统](../titan/modules-system/defining-modules.md) · [依赖注入](../titan/di/overview.md) | 解析依赖图并测试覆盖配置 |
| 存储数据 | [数据库](../titan/modules/database.mdx) | 运行迁移并测试事务回滚 |
| 认证调用 | [令牌签发](../auth/token-issuance.md) · [RPC 认证](../titan/netron/authentication.md) | 测试缺失、过期以及权限不足的凭据 |
| 隔离租户 | [上下文守卫](../titan/modules/rls.md) · [数据库](../titan/modules/database.mdx) | 尝试执行跨租户读取与写入操作 |
| 协调任务 | [锁](../titan/modules/lock.mdx) · [调度器](../titan/modules/scheduler.mdx) | 测试锁丢失、任务重叠与关闭行为 |
| 从依赖故障中恢复 | [弹性容错](../titan/resilience/overview.md) | 演练超时、资源耗尽与恢复流程 |

## 构建界面 {#build-an-interface}

| 任务 | 指南 | 验证 |
| --- | --- | --- |
| 从任意 UI 调用 RPC | [浏览器客户端](../frontend/netron/browser.md) | 连接、调用、处理类型化错误并断开连接 |
| 在 React 中查询数据 | [React 绑定](../frontend/netron/react.md) · [缓存](../frontend/netron/caching.md) | 加载中、空状态、错误、变更操作与缓存失效 |
| 编排页面视图 | [Prism 组件](../frontend/prism/components.md) · [布局](../frontend/prism/layouts.md) | 键盘导航与窄视口适配 |
| 采集用户输入 | [表单](../frontend/prism/forms.md) | 客户端校验与服务端拒绝处理 |
| 持久化偏好设置 | [状态管理](../frontend/prism/state.md) · [主题](../frontend/prism/theme.md) | 水合（Hydration）与持久化状态迁移 |
| 调用 REST 接口 | [HTTP 客户端](../frontend/prism/http.md) | 请求取消与显式重试策略 |
| 定制组件源码 | [Prism CLI](../frontend/prism/cli.md) | 检查复制的代码与注册表差异 |
| 验证无障碍访问 | [无障碍访问](../frontend/prism/accessibility.md) | 焦点管理、标签、双主题与页面缩放 |

## 测试与运维 {#test-and-operate}

| 任务 | 指南 | 验证 |
| --- | --- | --- |
| 测试模块 | [测试](../testing/index.md) · [测试辅助工具](../testing/testing-package.md) | 等待清理完成；隔离状态与存储 |
| 监管应用运行 | [运维概述](../omnitron/overview.md) · [配置](../omnitron/configuration.md) | 健康检查、重启与关闭行为 |
| 发布版本 | [发布生命周期](../omnitron/releases.md) | 构建、门禁检查、部署、签注与回滚演练 |
| 诊断部署问题 | [CLI](../omnitron/cli.md) · [可观测性](../omnitron/observability.md) | 检查实际运行时及其诊断结果 |
| 生产环境准备 | [生产就绪](../deployment/production-readiness.md) | 演练故障与恢复流程 |

## 创建项目与自动化工作流 {#projects-and-automation}

| 任务 | 指南 | 验证 |
| --- | --- | --- |
| 选择启动模板 | [项目与技术栈](../omnitron/projects.md#choose-a-project) | 运行生成的服务、数据库操作或 Xec 任务 |
| 连接智能体团队 | [Agent Studio](../omnitron/studio.md#team-room) | 分配有边界的任务并在项目房间中检查其结果 |
| 响应主机事件 | [事件流](../omnitron/flows.md#disk-space) | 在激活前预览正常、低空间及恢复读数 |
| 检查中断的运行 | [流水线](../omnitron/automation.md) | 在恢复执行前对比步骤结果与远程回执 |

## 查找精确的 API {#find-the-exact-api}

使用[包索引](../reference/packages.md)选择依赖项，并通过[API 索引](../reference/api-index.mdx)查找导出项或导入路径。[模块导览](../titan/modules/module-map.mdx)说明了模块的组合方式，[术语表](../reference/glossary.md)用于明确相关术语。

标记为 **Design RFC** 的页面描述了尚需额外实现的应用架构。在采用 RFC 中的代码形态之前，请先阅读已发布模块的参考文档。
