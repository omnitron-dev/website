---
sidebar_position: 1
id: "zh/titan/application/bootstrap"
slug: "/zh/docs/titan/application/bootstrap"
title: "启动引导"
description: "Application.create 与 start 的实际运行机制。"
locale: "zh"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# 启动引导 {#bootstrap}

启动引导是从“我有一个类”走向“我有一个正在运行的服务”之间的桥梁。整个过程按顺序分为以下三个步骤。

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## 第 1 步 — `Application.create(...)` {#step-1--applicationcreate}

它提供两个重载：

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

相关辅助函数：

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` 并非 `Application.create`。** 从包根路径导出的
> `createApp` 只是对构造函数（`new Application(options)`）的一层薄同步封装。
> 它**不会**注册主模块、核心模块，也不会运行自动发现——这些工作都是在异步的
> `Application.create` 工厂方法中（或在 `start()` 期间按需延迟）执行的。
> 当你希望在启动前完成全部装配时，请使用
> `Application.create({ modules: [...] })`。（`@omnitron-dev/titan/application`
> 的 Simple API 中另有一个确实绑定到 `Application.create` 的
> `createApp`，但根桶导出的是同步版本。）

`create` 内部执行以下步骤：

1. **创建应用实例** — `new Application(options)` 会构建应用实例，并初始化其容器、生命周期状态机、模块注册表以及关闭协调器。
2. **注册主模块** — 如果你将一个模块类作为第一个参数传入，它将被注册。
3. **注册核心模块** — 除非设置了 `disableCoreModules: true`，否则会自动注册 `ConfigModule` 和 `LoggerModule`。
4. **自动发现** — 如果设置了 `autoDiscovery: true` 或配置了 `scanPaths`，则会从文件系统自动发现模块（默认关闭）。
5. **注册附加模块** — 接下来会注册 `options.modules` 中的所有模块；同时按令牌（token）导入 `options.imports` 中的内容。
6. **根级提供者** — 如果设置了 `options.providers`，系统会创建一个合成的根模块来包装它们，并将每个提供者注册到容器中。
7. **急切单例初始化** — 运行 `container.eagerlyInitialize()`，以确保在生命周期钩子触发时，跨模块依赖已经处于可解析状态。

当 `create` 返回时，容器已完成全部装配，但**尚未触发任何生命周期钩子**。此时应用状态为 `Created`。

## 第 2 步 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

按顺序发生以下过程：

1. **状态转换** — `Created → Starting`。由生命周期状态机接管流程。
2. **`onInit` 阶段** — 所有实现了 `OnInit`（或带有 `@PostConstruct` 方法）的提供者将按**依赖顺序**运行。
3. **`onStart` 阶段** — 所有实现了 `OnStart` 的提供者将按依赖顺序运行。大多数模块会在此阶段建立外部连接。
4. **状态转换** — `Starting → Started`。

当 `start` 解析完成后，所有提供者的 `onInit` 和 `onStart` 均已调用完毕。此时应用已处于**在线运行**状态。

> **实现说明。** 上述阶段是框架所保证的*行为契约*，并不完全等同于 `_doStart` 内部调用顺序的字面 1:1 映射。在实践中，Nexus 容器会在 `Application.create` 内部执行急切单例初始化期间触发大多数提供者的 `onInit` / `@PostConstruct` 钩子（并在 `start` 末尾执行一次最终的 `container.initialize()` 扫描），而模块的 `onStart` 钩子则在 `start` 期间运行。你可以依赖的保证是：每个提供者的 `onInit` 都会在其自身的 `onStart` 之前完成，且两者均遵守依赖顺序。请不要依赖彼此无关的提供者各阶段在绝对挂钟时间上的交错顺序。

任意阶段发生失败都会中止启动，通过调用 `onStop`（按逆序）回滚已进入 `onStart` 阶段的模块，销毁容器，将状态转换为 `Failed`，并带着原始错误拒绝（reject）Promise。

## 第 3 步 — 运行中 {#step-3--running}

在 `start` 和 `stop` 之间，应用本身几乎不执行任何额外操作。内核处于等待状态，监听以下事件：

- `stop()` 调用。
- 绑定的操作系统信号（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- 未捕获的异常或未处理的 Promise 拒绝（可配置）。

一旦其中任一事件触发，内核就会将状态转换为 `Stopping`，并运行关闭协调器（参见[关闭流程](./shutdown.md)）。

## 常用变体 {#useful-variants}

### `createAndStartApp` — 需要一次性完成创建与启动时 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

函数签名（摘自实际源码）：

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

该函数会先调用 `createApp(...)`，通过 `app.use()` 注册列表中的所有模块，然后等待 `app.start()` 完成。当你不需要停留在中间的 `Created` 状态时，可以使用它。

### `titan()` — 最简入口 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` 中的 Simple API（同时作为该包的默认导出重新导出）对所有步骤进行了封装：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

智能默认配置：开发环境使用美观格式化日志，生产环境使用 JSON 日志，默认启用优雅关闭，并已预设扫描路径。适用于原型验证和小型应用；对于生产环境技术栈，建议显式使用 `Application.create`，以便配置清晰可见。

## 启动引导诊断 {#bootstrap-diagnostics}

设置 `debug: true` 或 `logging: { level: 'debug' }` 即可在结构化日志中查看每个阶段。通过关注 `phase` 和 `provider` 字段可以追踪生命周期的执行顺序。

## 反模式 {#anti-patterns}

- **重复调用 `start`。** 在首次成功启动之后再次调用属于空操作，但依赖这种幂等性往往会掩盖潜在的 Bug。
- **在构造函数中记录日志。** 构造函数在容器解析阶段运行，此时 `LoggerModule` 尚未完全启动。请改用 `onInit` 或 `onStart`。
- **在构造函数中打开连接。** 构造函数应保持轻量。请将开销较大的资源放到 `onStart` 中打开。
- **捕获 `start` 错误并继续运行。** 失败的 `start` 会使应用处于 `Failed` 状态。应当重新抛出错误，交由进程守护器重启进程。
