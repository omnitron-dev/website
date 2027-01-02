---
sidebar_position: 9
id: "zh/titan/di/devtools"
slug: "/zh/docs/titan/di/devtools"
title: "开发者工具"
description: "在运行时检查容器状态——依赖图、性能与状态快照。"
locale: "zh"
canonicalId: "titan/di/devtools"
canonicalSha256: "9a7bb485842587df"
---

# 容器内省 {#container-introspection}

> **历史背景。** 过去在 `src/nexus/devtools.ts` 中曾有一个实验性的 `DevToolsServer` / `DevToolsPlugin` 调试器（带有自定义的线协议）。由于它没有任何使用方，现已被**移除**（NX-5）；`NEXUS_FEATURES.DEVTOOLS` 为 `false`。当前并不存在 `@omnitron-dev/titan/nexus/devtools` 子路径。保留下来且本文档所介绍的功能，是依赖图导出以及生命周期观察器系统，这两者均从主入口 `@omnitron-dev/titan/nexus` 导出。

你仍然可以在运行时对容器进行内省：查看已注册的提供者、依赖关系、解析耗时以及内存中的依赖图结构。

## 可检查的两类信息 {#two-things-you-can-inspect}

1. **依赖图** —— `Container.exportGraph()` 返回提供者/依赖图，支持渲染为 DOT、Mermaid 或 JSON 格式。
2. **生命周期事件** —— 观察器系统会呈现解析耗时、内存占用以及审计追踪信息。

## 依赖图 —— `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

容器直接暴露了 `exportGraph(options?)` 方法。它会遍历容器的注册项并返回一个稳定的 `DependencyGraph`（定义于 `src/nexus/dependency-graph.ts`）：

```typescript
import {
  exportToMermaid,
  exportToDot,
  exportToJson,
  focusGraph,
} from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

// Optionally slice the graph around one provider ('ancestors' | 'descendants' | 'both'):
const focused = focusGraph(graph, 'OrdersService', 'both');

console.log(exportToMermaid(focused));        // also: exportToDot, exportToJson
```

`omnitron inspect <app> --graph` 命令底层使用的也是同一个导出接口。三个格式化工具函数（`exportToDot` / `exportToMermaid` / `exportToJson`）均从 nexus 主入口导出，因此你可以使用 Graphviz、Mermaid 来渲染依赖图，或将 JSON 管道传输至任何工具。

## 观察器 {#observers}

开发者工具构建在 Nexus 的生命周期观测系统之上。`nexus/lifecycle.ts` 中内置了三种观察器：

| 观察器 | 用途 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver` | 审计每一个提供者生命周期事件 |
| `MemoryObserver` | 追踪每个提供者的内存增长 |
| `PerformanceObserver` | 追踪解析耗时 |

你可以直接通过 `container.on(event, hook)` / `container.off(event, hook)`（或 `container.addLifecycleHook(...)`）在运行中的 `Container` 上挂载解析钩子：

```typescript
import {
  LifecycleEvent,
  type LifecycleEventData,
} from '@omnitron-dev/titan/nexus';

const onBeforeResolve = (data: LifecycleEventData) => {
  // inspect data.token / data.metadata / data.timestamp
};

container.on(LifecycleEvent.BeforeResolve, onBeforeResolve);
// Later:
container.off(LifecycleEvent.BeforeResolve, onBeforeResolve);
```

> **`LifecycleManager` 是独立组件：** 在 `v0.4.47` 中，每个 `Container` 内部持有一个私有的 `LifecycleManager`，并不会对外暴露 `getLifecycleManager()` 或 `addObserver()`。因此，通过 `new LifecycleManager()` 独立构造实例并配合 `AuditObserver` / `MemoryObserver` / `PerformanceObserver` 使用时，**不会**自动接收来自现有 `Container` 的事件，除非你通过 `container.on(...)` 手动将事件转发给它。

解析相关的事件包括 `BeforeResolve`（`'resolve:before'`）、`AfterResolve`（`'resolve:after'`）以及 `ResolveFailed`（`'resolve:failed'`）——完整的 `LifecycleEvent` 事件映射（涵盖容器、实例、模块、缓存、作用域与中间件事件）请参见 `src/nexus/lifecycle.ts`。

## 生产环境使用建议 {#production-guidance}

仅在满足以下条件时启用观察器：

- 正在诊断特定问题（启动缓慢、疑似内存泄漏、异常解析）。
- 运行在具有充足资源余量的受控环境中。
- 仅在有限的时间窗口内开启，排查完成后即关闭。

观察器会在每次解析时增加额外开销并保留事件数据，因此其性能损耗不可忽略。在长期运行的生产进程中挂载详细记录的观察器会导致内存缓慢累积——请仅在有限时间窗口内挂载，用完后及时移除。

## 反模式 {#anti-patterns}

- **在生产环境中默认开启详细观察器。** 它们是诊断工具，而非运行时必需组件。
- **使用内省数据来驱动运行时决策。** 依赖图和观察器数据是供*开发人员诊断*使用的，而不是供代码在运行时读取的。如果你的应用需要在运行时感知自身的 DI 依赖图，往往意味着你用更糟糕的方式重新发明了一套配置机制。

→ 返回 [DI 概览](./overview.md)。
