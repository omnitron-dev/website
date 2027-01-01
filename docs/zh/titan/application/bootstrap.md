---
sidebar_position: 1
id: "zh/titan/application/bootstrap"
slug: "/zh/docs/titan/application/bootstrap"
title: "引导启动"
description: "Application.create + start 的实际运行机制。"
locale: "zh"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# 引导启动 {#bootstrap}

引导启动是从“我有一个类”到“我有一个正在运行的服务”之间的桥梁。按以下顺序分为三个步骤。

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

两个重载：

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

> **`createApp` 不是 `Application.create`。** 包根目录和
> `@omnitron-dev/titan/application` 均导出同一个对构造函数（`new Application(options)`）的轻量同步封装 `createApp`。
> 它**不会**注册主模块、核心模块或运行自动发现——这些操作发生在异步工厂 `Application.create` 内部（或在 `start()` 期间延迟执行）。
> 当你希望提前完成全部装配时，请使用 `Application.create({ modules: [...] })`。

`create` 内部执行的操作：

1. **Application 实例** — `new Application(options)` 构建应用实例，包括其容器、生命周期状态机、模块注册表以及关闭协调器。
2. **主模块注册** — 如果你传入了一个模块类作为第一个参数，则会将其注册。
3. **核心服务** — 除非设置了 `disableCoreModules: true`，否则将注册 `ConfigModule`、`LoggerModule` **以及**一个 `Netron` 单例实例（`NETRON_TOKEN`，根据 `config.netron` 配置）。
4. **自动发现** — 如果设置了 `autoDiscovery: true` 或 `scanPaths`，则会从文件系统中发现模块（默认关闭）。
5. **附加模块** — 接下来注册 `options.modules` 中的所有模块；`options.imports` 中的内容则按令牌导入。
6. **根级提供者** — 如果设置了 `options.providers`，则每个 `[token, providerDef]` 元组都会直接注册到容器中（不带 `{ override: true }`，因此与现有模块令牌冲突时会抛出 `DuplicateRegistrationError`）。
7. **急切单例初始化** — 运行 `container.eagerlyInitialize()` 并解析急切单例（此时会直接执行其 `@PostConstruct` / `onInit()` 钩子——如果某个急切提供者的 `onInit()` 抛出异常，`Application.create()` 本身就会在到达 `app.start()` 之前被拒绝）。

`create` 返回后，容器已完成装配，急切提供者也已初始化，而模块的 `onStart` 钩子尚未触发。此时状态为 `Created`。

## 第二步 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

按顺序执行的操作：

1. **状态转换** — `Created → Starting`。生命周期状态机开始接管。
2. **`onInit` 阶段（提供者）** — 每个实现了 `OnInit`（或带有 `@PostConstruct` 方法）的提供者都会按**依赖顺序**运行。
3. **`onStart` 阶段（模块与应用钩子）** — 每个已注册且实现了 `onStart(app)` 的 `@Module` 类都会按模块依赖顺序运行，随后执行 `app.onStart()` 回调。（Nexus DI **不会**对单个 `@Injectable()` / `@Service()` 提供者调用 `onStart()`——参见[生命周期](./lifecycle.md)。）
4. **状态转换** — `Starting → Started`。

`start` 解析完成后，提供者已运行 `onInit`，模块也已运行 `onStart`。应用此时处于**运行中**。

> **实现说明。** 上述阶段是框架所保证的*契约*，并非 `_doStart` 内部调用顺序的字面 1:1 映射。实际上，Nexus 容器会在 `Application.create` 内部运行的急切单例初始化期间（以及在 `start` 末尾执行的最终 `container.initialize()` 扫描中）触发大多数提供者的 `onInit` / `@PostConstruct` 钩子，而模块的 `onStart` 钩子则在 `start` 期间运行。你可以依赖的保证是：提供者的 `onInit` 会在其自身的 `onStart` 之前完成，并且两者都遵循依赖顺序。请不要依赖无关提供者各阶段之间的绝对挂钟时间交错顺序。

任何阶段的失败都会中止启动，通过调用 `onStop` 回滚已到达 `onStart` 的模块（按逆序），销毁容器，转换到 `Failed` 状态，并以原始错误拒绝。

## 第三步 — 运行 {#step-3--running}

在 `start` 和 `stop` 之间，应用本身几乎不执行任何操作。内核处于等待状态，监听以下事件：

- 调用 `stop()`。
- 绑定的操作系统信号（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- 未捕获的异常或未处理的 Promise 拒绝（可配置）。

当上述任一事件触发时，内核会转换到 `Stopping` 状态并运行关闭协调器（参见[关闭](./shutdown.md)）。

## 实用变体 {#useful-variants}

### `createAndStartApp` — 当你想合并两次调用时 {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

签名（来自实际源码）：

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

该函数会调用 `createApp(...)`，通过 `app.use()` 注册列表中的所有模块，然后等待 `app.start()`。当你不需要中间的 `Created` 状态时可使用它。

### `titan()` — 最简入口 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` 中的 Simple API（即 `@omnitron-dev/titan/application` 的默认导出；包根目录 `@omnitron-dev/titan` 没有默认导出）封装了所有内容：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

智能默认值：开发环境采用美化日志，生产环境采用 JSON 格式，启用优雅关闭，并已设置扫描路径。适用于原型与小型应用；对于生产技术栈，请显式使用 `Application.create`，以使配置清晰可见。

## 引导诊断 {#bootstrap-diagnostics}

设置 `debug: true` 或 `logging: { level: 'debug' }`，即可在结构化日志中查看各个阶段。查找 `phase` 和 `provider` 字段以追踪生命周期顺序。

## 反模式 {#anti-patterns}

- **调用两次 `start`。** 一旦 `app.state === 'started'`，第二次调用 `app.start()` 会抛出 `Conflict`（`409` — `'Application is already started or starting'`）；只有在应用仍处于 `Starting` 状态时的并发调用才会合并到正在进行的启动 Promise 上。
- **在构造函数中记录日志。** 构造函数在容器解析期间运行，早于 `LoggerModule` 完全启动。请改用 `onInit` 或 `onStart`。
- **在构造函数中打开连接。** 构造函数应当是轻量级的。请在 `onStart` 中打开开销较大的资源。
- **捕获 `start` 错误并继续执行。** 失败的 `start` 会使应用处于 `Failed` 状态。请重新抛出异常，让进程管理器重启进程。
