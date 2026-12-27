---
id: "zh/reference/compatibility"
slug: "/zh/docs/reference/compatibility"
title: "兼容性与状态"
description: "运行时要求、包边界、版本控制，以及已实现 API 与设计提案之间的区别。"
locale: "zh"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# 兼容性与状态 {#compatibility-and-status}

[API 索引](./api-index.mdx)记录了公开导出的 Git 快照。请将其中显示的提交记录与你所使用的构建版本进行核对。如果是通过包仓库安装的，请查阅随包附带的声明文件以及对应精确版本的标签。[发布说明](../community/changelog.md)中链接了已发布的功能及其对应指南。

| 界面 / 范围 | 要求或边界 |
| --- | --- |
| Titan | Node.js 22 或更高版本，ESM |
| Omnitron CLI 与守护进程 | 22.x 上的 Node.js 22.14+、23.x 上的 23.6+，或 24+（参见[安装要求](../getting-started/installation.md#prerequisites)） |
| 源码工作区 | pnpm 12.16.1；请使用根 `packageManager` 字段中指定的版本 |
| TypeScript 应用 | 旧版装饰器（legacy decorators）和装饰器元数据（decorator metadata）；请参阅[快速入门](../getting-started/quickstart.md) |
| 浏览器 RPC | `netron-browser`；支持 HTTP 和 WebSocket，独立于 UI 框架 |
| React 集成 | `netron-react` 和 Prism；有关 React 及 UI 依赖项，请参阅其 `peerDependencies` |
| 其他运行时 | [跨运行时测试](../testing/cross-runtime.md)涵盖了部分包；但并不代表在 Bun 或 Deno 上支持守护进程 |
| 守护进程 IPC | Unix 套接字；在采用守护进程之前，请先验证你的操作系统和部署目标 |
| 基础设施置备 | 基于容器的基础设施需要 Docker；[裸金属部署](../deployment/bare-metal.md)有单独的要求 |
| 文档站点 | 独立的 Lumen 使用方，拥有自己的清单和 TypeScript 版本；未发布的源码请使用规范的 SDK 桥接，已发布的包请使用包仓库锁文件 |

## 已实现 API 与设计提案 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) 和[事件流](../omnitron/flows.md)包含可在 0.4.15 中使用的工作流。标有 **设计提案**（Design proposal）或 **设计 RFC**（Design RFC）的页面描述了额外的保障或应用级行为。[授权章节](../auth/index.md)包含此类设计；它并非一个可一键安装完整权限系统的开关。

守护进程定义了 `admin`、`operator` 和 `viewer` 操作员角色。访问权限会针对每个方法显式声明的角色列表进行检查。控制平面凭据使用独立的服务身份。有关边界详情请参阅[认证与 RBAC](../omnitron/auth-rbac.md)；各应用需自行定义终端用户角色。

## 版本控制 {#versioning}

Omnitron 尚处于 1.0 之前的阶段，次要版本发布也可能会变更公开契约。
在升级之前：

1. 阅读[更新日志](../community/changelog.md)及相关迁移指南。
2. 提交包锁文件，并基于该精确的依赖图进行构建。
3. 针对目标契约同时编译服务端和客户端。
4. 执行真实的 RPC 调用、认证流程以及你的恢复步骤。
5. 保留上一个版本的应用构建产物和数据库恢复方案。

共享类型可以在编译期间捕获不兼容的代码，但它无法阻止已部署的旧版客户端调用新版服务端。
针对这种情况，请制定向后兼容方案或协调一致的滚动发布计划。

## 报告兼容性问题 {#reporting-a-compatibility-problem}

请在 [issue](https://github.com/omnitron-dev/omni/issues) 中附上包版本、Node.js 版本、操作系统、传输协议、编译器配置以及最小复现示例。
