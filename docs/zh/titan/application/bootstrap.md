---
sidebar_position: 1
id: "zh/titan/application/bootstrap"
slug: "/zh/docs/titan/application/bootstrap"
title: "启动引导"
description: "Application.create 与 start 的实际运行机制。"
locale: "zh"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# 启动引导 {#bootstrap}

启动引导是从“我定义了一个类”到“我运行起了一个服务”之间的桥梁。按以下顺序分为三个步骤。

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

两个重载签名：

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

> **`createApp` 并非 `Application.create`。** 包根目录和
> `@omnitron-dev/titan/application` 导出的都是同一个对构造函数
> （`new Application(options)`）的轻量级同步封装 `createApp`。它**不会**
> 注册主模块、核心模块，也不会执行自动发现——这些操作会在异步工厂方法
> `Application.create` 内部执行（或在 `start()` 期间延迟执行）。如果您希望
> 预先完成所有装配工作，请使用 `Application.create({ modules: [...] })`。

`create` 内部执行的操作：

1. **应用实例** — `new Application(options)` 创建实例，并初始化其容器、
   生命周期状态机、模块注册表以及停机协调器。
2. **主模块注册** — 如果您将某个模块类作为第一个参数传入，该模块会被注册。
3. **核心模块** — 除非设置了 `disableCoreModules: true`，否则会注册
   `ConfigModule` 和 `LoggerModule`。
4. **自动发现** — 如果设置了 `autoDiscovery: true` 或 `scanPaths`，会从
   文件系统中自动发现模块（默认关闭）。
5. **附加模块** — 随后注册 `options.modules` 中的所有模块；通过令牌导入
   `options.imports` 中的所有项。
6. **根级提供者** — 如果设置了 `options.providers`，系统会创建一个合成
   根模块来包装它们，并将每个提供者注册到容器中。
7. **急切单例初始化** — 运行 `container.eagerlyInitialize()`，以便在
   生命周期钩子触发时能够解析跨模块依赖。

`create` 返回后，容器已完成全部装配，但**尚未触发任何生命周期钩子**。
此时应用处于 `Created` 状态。

## 第 2 步 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

按顺序执行的操作：

1. **状态转换** — `Created → Starting`。生命周期状态机接管控制权。
2. **`onInit` 阶段（提供者）** — 每个实现了 `OnInit`（或带有 `@PostConstruct`
   方法）的提供者都会按**依赖顺序**运行。
3. **`onStart` 阶段（模块与应用程序钩子）** — 每个已注册且实现了
   `onStart(app)` 的 `@Module` 类会按模块依赖顺序运行，随后执行
   `app.onStart()` 回调。（Nexus DI **不会**在单个 `@Injectable()` /
   `@Service()` 提供者上调用 `onStart()`——请参阅[生命周期](./lifecycle.md)。）
4. **状态转换** — `Starting → Started`。

`start` 解析完成后，提供者已运行 `onInit`，模块已运行 `onStart`。此时应用已处于**运行就绪**状态。

> **实现说明。** 上述各阶段是框架保证的*契约*，并非 `_doStart` 内部
> 调用顺序的字面 1:1 映射。在实践中，Nexus 容器会在 `Application.create`
> 内部运行的急切单例初始化期间触发大多数提供者的 `onInit` / `@PostConstruct`
> 钩子（并在 `start` 末尾执行一次最终的 `container.initialize()` 扫描），
> 而模块的 `onStart` 钩子则在 `start` 期间运行。您可以依赖的保证是：
> 提供者的 `onInit` 一定在其自身的 `onStart` 之前完成，且两者均遵循依赖顺序。
> 请勿依赖互不相关的提供者之间各个阶段在绝对墙钟时间上的交错顺序。

任何阶段发生故障都会中止启动流程，通过调用 `onStop`（按逆序）回滚已进入
`onStart` 的模块，释放容器资源，将状态转换为 `Failed`，并抛出原始错误。

## 第 3 步 — 运行中 {#step-3--running}

在 `start` 与 `stop` 之间，应用程序本身几乎不执行任何操作。内核保持等待状态，
监听以下事件：

- `stop()` 调用。
- 绑定的操作系统信号（`SIGTERM`、`SIGINT`、`SIGHUP`）。
- 未捕获的异常或未处理的 Promise 拒绝（可配置）。

当其中任意一项触发时，内核会将状态转换为 `Stopping` 并运行停机协调器
（请参阅[停机关闭](./shutdown.md)）。

## 实用变体 {#useful-variants}

### `createAndStartApp` — 合并执行两步调用 {#createandstartapp--when-you-want-both-calls-together}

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

该函数会调用 `createApp(...)`，通过 `app.use()` 注册列表中的所有模块，然后
等待 `app.start()` 完成。当您不需要中间的 `Created` 状态时可以使用此函数。

### `titan()` — 最简入口 {#titan--the-simplest-entry-point}

`@omnitron-dev/titan/application` 中的 Simple API（即
`@omnitron-dev/titan/application` 的默认导出；包根目录
`@omnitron-dev/titan` 没有默认导出）封装了所有启动步骤：

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

智能默认配置：开发环境使用美观日志格式，生产环境使用 JSON 日志格式，启用优雅停机，
并设置好扫描路径。适用于原型开发和小型应用；对于生产环境技术栈，建议显式使用
`Application.create`，以便清晰掌握各项配置。

## 启动诊断 {#bootstrap-diagnostics}

设置 `debug: true` 或 `logging: { level: 'debug' }` 即可在结构化日志中
查看每个阶段。通过观察 `phase` 和 `provider` 字段，可以追踪生命周期的执行顺序。

## 反模式 {#anti-patterns}

- **重复调用 `start`。** 在首次成功启动后再次调用属于空操作（no-op），但依赖
  幂等性可能会掩盖潜在缺陷。
- **在构造函数中记录日志。** 构造函数在容器解析阶段运行，此时 `LoggerModule`
  尚未完全启动。请改用 `onInit` 或 `onStart`。
- **在构造函数中建立连接。** 构造函数应当保持轻量。请在 `onStart` 中开启
  高开销资源。
- **捕获 `start` 错误后继续运行。** 失败的 `start` 会使应用处于 `Failed`
  状态。应当重新抛出错误，交由进程管理器重启进程。
