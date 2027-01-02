---
sidebar_position: 1
id: "zh/titan/application/bootstrap"
slug: "/zh/docs/titan/application/bootstrap"
title: "引导启动"
description: "Application.create 与 start 的实际运行方式。"
locale: "zh"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# 引导启动 {#bootstrap}

引导启动是从“我有一个类”到“我有一个正在运行的服务”之间的桥梁。整个过程按顺序分为以下三个步骤。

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

## 第一步 — `Application.create(...)` {#step-1--applicationcreate}

两种重载形式：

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

> **`createApp` 并非 `Application.create`。** 包根目录与
> `@omnitron-dev/titan/application` 均导出同一个针对构造函数的轻量同步包装函数 `createApp`（`new Application(options)`）。它**不会**注册主模块、核心模块或执行自动发现——这些操作发生在异步工厂方法 `Application.create` 内部（或在 `start()` 期间延迟执行）。
> 当你希望预先完成全部装配时，请使用 `Application.create({ modules: [...] })`。

`create` 内部执行的步骤：

1. **应用实例** — `new Application(options)` 会构建应用实例，并初始化其容器、生命周期状态机、模块注册表以及停机协调器。
2. **主模块注册** — 如果你将一个模块类作为第一个参数传入，则会注册该模块。
3. **核心服务** — 除非设置了 `disableCoreModules: true`，否则会自动注册 `ConfigModule`、`LoggerModule` **以及**一个 `Netron` 单例实例（`NETRON_TOKEN`，通过 `config.netron` 进行配置）。
4. **自动发现** — 如果设置了 `autoDiscovery: true` 或 `scanPaths`，则会从文件系统中自动发现模块（默认关闭）。
5. **附加模块** — 接下来会注册 `options.modules` 中的所有模块；`options.imports` 中的所有项则会按令牌（token）导入。
6. **根级提供者** — 如果设置了 `options.providers`，每个 `[token, providerDef]` 元组都会直接注册到容器中（不带 `{ override: true }`，因此若与已有模块令牌冲突，将抛出 `DuplicateRegistrationError`）。
7. **急切单例初始化** — 运行 `container.eagerlyInitialize()` 并解析急切单例（在此处即执行它们的 `@PostConstruct` / `onInit()` 钩子——如果某个急切提供者的 `onInit()` 抛出异常，`Application.create()` 本身就会在到达 `app.start()` 之前拒绝并返回错误）。

`create` 返回后，容器已完成装配，急切提供者也已完成初始化，而模块的 `onStart` 钩子尚未触发。此时应用状态为 `Created`。

## 第二步 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

按顺序执行以下步骤：

1. **状态转换** — `Created → Starting`。由生命周期状态机接管控制。
2. **`onInit` 阶段（提供者）** — 急切单例提供者已经在 `Application.create()` 调用 `eagerlyInitialize()` 时，按**依赖顺序**执行了快速失败（fail-fast）的 `onInit` / `@PostConstruct`；在 `start()` 末尾，`container.initialize()` 会通过 `Promise.all` 并发清扫任何剩余未初始化的钩子（捕获并记录钩子错误，但不会中止启动）。
3. **`onStart` 阶段（模块与应用钩子）** — 每个已注册且实现了 `onStart(app)` 的 `@Module` 类会按模块依赖顺序执行，随后运行 `app.onStart()` 回调。（Nexus DI **不会**对单个 `@Injectable()` / `@Service()` 提供者调用 `onStart()` —— 参见[生命周期](./lifecycle.md)。）
4. **状态转换** — `Starting → Started`。

`start` 解析完成后，提供者已运行 `onInit`，模块也已运行 `onStart`。此时应用已**正式上线运行**。

> **实现说明。** 快速失败且按依赖顺序执行的提供者 `onInit` / `@PostConstruct` 发生在 `Application.create()` 的 `eagerlyInitialize()` 阶段，而位于 `start()` 尾部的 `container.initialize()` 清扫操作则会通过 `Promise.all` 并发调用所有剩余未初始化的钩子，并在不中止启动的情况下记录错误。模块的 `onStart(app)` 钩子在 `start()` 期间按依赖顺序依次执行。你可以依赖的保证是：在任何模块的 `onStart` 运行之前，急切单例都会先按依赖顺序完成 `onInit`。请勿依赖不相关提供者各阶段在挂钟时间上的绝对交错顺序。

任意阶段发生失败都会中止启动，通过调用 `onStop` 对已到达 `onStart` 阶段的模块进行（逆序）回滚，释放容器，将状态转换为 `Failed`，并以原始错误拒绝 Promise。

## 第三步 — 运行中 {#step-3--running}

在 `start` 与 `stop` 之间，应用自身几乎不执行任何操作。内核保持等待并监听以下事件：

- 调用 `stop()`。
- 已绑定的操作系统信号（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- 未捕获的异常或未处理的 Promise 拒绝（可配置）。

当上述任一事件触发时，内核会转换至 `Stopping` 状态并运行停机协调器（参见[停机](./shutdown.md)）。

## 常用变体 {#useful-variants}

### `createAndStartApp` — 一步完成创建与启动 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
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

该函数会调用 `createApp(...)`，通过 `app.use()` 注册列表中的每个 `IModule` 实例，然后等待 `app.start()` 完成。此处应传入已实例化的 `IModule` 对象（而非类构造函数）；对于使用 `@Module` 装饰的类或动态模块（`forRoot()`），请先使用 `Application.create({ modules: [AppModule] })`，再调用 `await app.start()`。当你已有 `IModule` 实例且不需要中间的 `Created` 状态时，可以使用 `createAndStartApp`。

### `titan()` — 最简洁的入口点 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` 中的简易 API（即 `@omnitron-dev/titan/application` 的默认导出；包根目录 `@omnitron-dev/titan` 没有默认导出）封装了整个流程：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

智能默认配置：开发环境采用格式化日志，生产环境输出 JSON 日志，启用优雅停机，并自动配置扫描路径。适用于原型开发和小型应用；对于生产环境技术栈，请显式使用 `Application.create`，以便使配置清晰可见。

## 引导诊断 {#bootstrap-diagnostics}

设置 `debug: true` 或 `logging: { level: 'debug' }` 可在结构化日志中查看各个阶段。关注 `phase` 和 `provider` 字段即可追踪生命周期的执行顺序。

## 反模式 {#anti-patterns}

- **重复调用 `start`。** 一旦 `app.state === 'started'`，再次调用 `app.start()` 会抛出 `Conflict`（`409` — `'Application is already started or starting'`）；仅当应用仍处于 `Starting` 状态时，并发调用才会合并到正在进行的启动 Promise 上。
- **在构造函数中记录日志。** 构造函数在容器解析期间执行，此时 `LoggerModule` 尚未完全启动。请改用 `onInit` 或 `onStart`。
- **在构造函数中打开连接。** 构造函数应当保持轻量。请在 `onStart` 中打开开销较大的资源。
- **捕获 `start` 错误后继续运行。** `start` 失败会使应用停留在 `Failed` 状态。应重新抛出异常，让进程守护器重启进程。
