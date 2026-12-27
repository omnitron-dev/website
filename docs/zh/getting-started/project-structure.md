---
sidebar_position: 3
id: "zh/getting-started/project-structure"
slug: "/zh/docs/getting-started/project-structure"
title: "项目结构"
description: "在项目工作区中组织 Titan 应用及其服务契约、客户端和测试。"
locale: "zh"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# 项目结构 {#project-structure}

这是基于 Titan 的项目的参考目录布局。Omnitron monorepo 本身也采用这种结构；使用方项目无需采用 monorepo 即可遵循相同的约定。

## 单应用布局 {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — 导入其余模块的根模块
  - `main.ts` — Application.create 与启动
- `tsconfig.json`
- `package.json`
:::

## Monorepo 布局 {#monorepo-layout}

对于多服务项目，可参考 Omnitron monorepo 的结构：

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — 通过 HTTP/WS 暴露的 Titan 服务
  - `worker/` — 仅通过 TCP 暴露的 Titan 服务
  - `web/` — React 前端（Prism + netron-react）
- `packages/`
  - `shared-types/` — 所有应用共享的服务接口
  - `shared-modules/` — 可复用的 Titan 模块
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### 共享服务类型 {#sharing-service-types}

服务接口应放在共享包中，以便服务端实现和客户端的 `queryInterface<T>()` 调用都能引用同一份类型定义：

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

服务端类实现该契约；客户端则以它作为类型参数来调用 `queryInterface<UsersContract>()`。

## 配置 {#configuration}

Titan 的 `ConfigModule` 支持从文件、环境变量以及经过 schema 校验的覆盖配置中任意组合读取配置。一个典型的项目结构如下：

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — 适用于所有环境的默认配置
  - `development.yaml` — 本地开发环境覆盖配置
  - `production.yaml` — 生产环境覆盖配置
- `src/`
  - `app.module.ts` — 根模块与配置注册
:::

有关配置来源、校验和优先级，请参阅 [ConfigModule](../titan/modules/config.mdx)。

## 约定 {#conventions}

- **按限界上下文划分模块。** 按业务领域（而非技术分层）组织服务、仓储和 schema。
- **将契约放在共享包中。** 保持 `*.contract.ts` 文件不包含运行时导入，以免浏览器构建产物引入服务端代码。
- **每个应用一个 `main.ts`。** 根文件负责引导 `Application.create`；它应当是唯一在导入时产生副作用的入口文件。
