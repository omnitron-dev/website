---
sidebar_position: 1
id: "zh/tutorial/index"
slug: "/zh/docs/tutorial"
title: "概览"
description: "6 步教程 — 从空文件夹到已部署的应用。"
locale: "zh"
canonicalId: "tutorial/index"
canonicalSha256: "729ec50eb8b004e8"
---

# 教程 — 从零到部署 {#tutorial-from-zero-to-deployed}

在[首次 HTTP 调用](../getting-started/quickstart.md#inside-the-call)的基础上继续构建。每一步都会增加一个新层级，并在进入下一步之前提供验证检查。整个工作区请使用相同的 Omnitron SDK 发行版本。本教程示例基于 0.4.39 版本。

完成全部步骤后，你将拥有：
- 一个带有认证与数据库的 Titan 后端。
- 一个 React + Prism + netron-react 前端。
- 涵盖单元测试、集成测试和端到端（E2E）测试的测试体系。
- 一套单机 Docker Compose 部署方案。

## 步骤概览 {#the-steps}

| 步骤 | 构建内容 | 预计用时 |
| ---- | -------- | -------- |
| [1. 初始化脚手架](./01-scaffold.md) | 从空 Monorepo 到首个可返回问候语的 Titan 应用 | 10 分钟 |
| [2. 服务](./02-service.md) | 由真实数据库支撑的强类型 RPC 服务 | 20 分钟 |
| [3. 认证](./03-auth.md) | JWT 登录、会话管理以及基于角色的方法访问控制 | 25 分钟 |
| [4. 前端](./04-frontend.md) | 调用你的服务的 React + Prism + netron-react 界面 | 30 分钟 |
| [5. 测试](./05-tests.md) | 单元 / 模块 / 集成 / E2E 测试覆盖 | 25 分钟 |
| [6. 部署](./06-deploy.md) | 将 Docker Compose 技术栈部署到服务器 | 30 分钟 |

总计：从零开始约需 2.5 小时。

## 约定 {#conventions}

- 每一步都从工作区根目录开始。按示例创建所需文件的父目录，并替换形如 `<like this>` 的占位符。
- 每一步都承接上一步结束时的状态。
- 最终代码位于你的 Monorepo 中的 `apps/api/` 和 `apps/web/` 目录下。

## 前置条件 {#prerequisites}

- [服务与守护进程所需的 Node.js](../getting-started/installation.md#prerequisites)
- 已配置[项目包源路由](../getting-started/package-registry.md#pnpm)的 pnpm 12
- 用于本地 PostgreSQL 和部署步骤的 Docker
- 用于第 2 步和第 3 步中 SQL 文件的 `psql` 客户端
- 代码编辑器（TypeScript 开发推荐使用 VS Code）

## 前置知识假设 {#what-this-tutorial-assumes-you-know}

- 达到“曾上线过实际应用”水平的 TypeScript 能力。
- 达到“熟悉 `useState + useEffect`”水平的 React 能力。
- 了解基础 SQL。
- 掌握基本 Git 操作。

你**不需要**事先掌握：

- 依赖注入（DI）经验（我们会在需要时逐步介绍）。
- RPC 框架知识（Netron 会在使用中自然呈现其机制）。
- 装饰器（TypeScript 层面用法，通过示例即可掌握）。

## 学成之后 {#when-youre-done}

你将掌握如何：
- 定义 Titan 服务并通过 Netron 暴露接口。
- 高效使用 DI 容器。
- 接入认证与行级安全性（RLS）。
- 构建具有端到端类型的 React UI。
- 在各个层级编写测试。
- 将应用发布到生产环境。

之后，你可以通过[参考文档](../intro.md)进一步深入学习——其中涵盖了每个模块、每个 API 和各类实战方案。
