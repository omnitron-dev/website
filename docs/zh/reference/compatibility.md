---
id: "zh/reference/compatibility"
slug: "/zh/docs/reference/compatibility"
title: "兼容性与状态"
description: "运行时要求、包边界、版本控制，以及已实现 API 与设计提案之间的区别。"
locale: "zh"
canonicalId: "reference/compatibility"
canonicalSha256: "5618657cde939645"
---

# 兼容性与状态 {#compatibility-and-status}

[API 索引](./api-index.mdx)记录了公共导出项的 Git 快照。请将其中显示的提交记录与你所使用的构建版本进行核对。如果是通过包注册表安装的，请查阅随包发布的声明文件以及对应确切包版本的标签。[发行说明](../community/changelog.md)提供了已发布功能及其对应指南的链接。

| 范围 | 要求或边界 |
| --- | --- |
| Titan | Node.js 22 或更高版本（可选 Bun `>=1.2.0`），ESM |
| Lumen、`titan-lumen`、`netron-react` 与 `testing` | Node.js 22.12 或更高版本（`>=22.12.0`） |
| Omnitron CLI 与守护进程 | 22.x 系列需 Node.js 22.14+，23.x 系列需 23.6+，或 24+（参见[安装要求](../getting-started/installation.md#prerequisites)） |
| 存储作业日志（`openStorageJournal`） | POSIX 主机，以及支持 `enableDefensive` 和 `StatementSync.prototype.iterate` 的 Node.js `node:sqlite`（已测基线：Node.js 24.13.0） |
| 源码工作区 | pnpm 12.31.0；请使用根目录 `packageManager` 字段中指定的版本 |
| TypeScript 应用 | 传统装饰器与装饰器元数据；参见[快速开始](../getting-started/quickstart.md) |
| 浏览器 RPC | `netron-browser`；基于 HTTP 与 WebSocket，独立于 UI 框架 |
| React 集成 | `netron-react` 与 Prism；请查阅它们的 `peerDependencies` 以了解 React 及 UI 依赖 |
| 其他运行时 | [跨运行时测试](../testing/cross-runtime.md)覆盖了部分包；但并不代表守护进程支持 Bun 或 Deno |
| 守护进程 IPC | Unix 套接字；在采用守护进程前，请先验证你的操作系统与部署目标 |
| 基础设施配置 | 基于容器的基础设施需使用 Docker；[裸机部署](../deployment/bare-metal.md)有单独的要求 |
| 文档站点 | 独立的 Lumen 使用方，拥有自己的清单文件与 TypeScript 版本；针对未发布源码请使用规范 SDK 桥接，针对已发布包请使用注册表锁定 |

## 已实现 API 与设计提案的区别 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) 与[事件流](../omnitron/flows.md)包含自 0.4.15 起可用的工作流（当前版本：`0.4.48`）。标记为 **Design proposal** 或 **Design RFC** 的页面描述了额外的保障机制或应用级行为。[授权章节](../auth/index.md)包含此类设计；它并非一个用于安装完整权限系统的开关。

守护进程定义了 `admin`、`operator` 和 `viewer` 三种操作员角色。访问控制会依据每个方法显式声明的角色列表进行校验。控制平面凭证使用单独的服务身份。关于权限边界，请参阅[认证与 RBAC](../omnitron/auth-rbac.md)；应用程序则自行定义其终端用户角色。

## 版本控制 {#versioning}

Omnitron 目前处于 1.0 之前的版本阶段。次版本号发布可能会更改公共契约。
升级前请执行以下操作：

1. 阅读[更新日志](../community/changelog.md)及相关的迁移指南。
2. 提交包锁定文件（lockfile），并基于该确切的依赖图进行构建。
3. 针对目标契约同时编译服务端与客户端。
4. 实际测试一次真实的 RPC 调用、认证流程以及你的恢复流程。
5. 保留上一个版本的应用程序构建产物以及数据库恢复方案。

共享类型可以在编译期间捕获不兼容的代码，但它无法阻止已部署的旧版客户端调用新版服务端。针对这种情况，请提前规划向后兼容性或协调一致的滚动发布策略。

## 报告兼容性问题 {#reporting-a-compatibility-problem}

请在提交的 [issue](https://github.com/omnitron-dev/omni/issues) 中附上包版本、Node.js 版本、操作系统、传输方式、编译器配置以及最小复现示例。
