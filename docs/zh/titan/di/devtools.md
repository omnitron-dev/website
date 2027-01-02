---
sidebar_position: 9
id: "zh/titan/di/devtools"
slug: "/zh/docs/titan/di/devtools"
title: "开发者工具"
description: "在运行时检查容器——依赖图、性能、状态快照。"
locale: "zh"
canonicalId: "titan/di/devtools"
canonicalSha256: "221148b13507aad1"
---

# 容器内省 {#container-introspection}

> **历史背景：** 此前在 `src/nexus/devtools.ts` 中曾有一个实验性的 `DevToolsServer` / `DevToolsPlugin` 调试器（配有独立的线协议）。由于没有任何消费者，它已被**移除**（NX-5）；`NEXUS_FEATURES.DEVTOOLS` 为 `false`。不存在 `@omnitron-dev/titan/nexus/devtools` 子路径。保留下来并由本页文档介绍的是依赖图导出功能以及生命周期观察器系统，这两者均从主 `@omnitron-dev/titan/nexus` 桶文件导出。

你仍然可以在运行时对容器进行内省：查看已注册的提供者、各提供者之间的依赖关系、解析耗时以及内存中的依赖图结构。

## 可以检查的两项内容 {#two-things-you-can-inspect}

1. **依赖图** — `Container.exportGraph()` 返回提供者/依赖图，可渲染为 DOT、Mermaid 或 JSON 格式。
2. **生命周期事件** — 观察器系统会呈现解析耗时、内存情况以及审计跟踪记录。

## 依赖图 — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

容器直接暴露了 `exportGraph(options?)` 方法。它会遍历容器的注册信息，并返回一个稳定的 `DependencyGraph`（定义于 `src/nexus/dependency-graph.ts`）：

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

`omnitron inspect <app> --graph` 命令底层使用的也是同样的导出逻辑。三个格式化器（`exportToDot` / `exportToMermaid` / `exportToJson`）均从 nexus 桶文件导出，因此你可以使用 Graphviz、Mermaid 渲染依赖图，或将 JSON 通过管道传递给其他任意工具。

## 观察器 {#observers}

开发者工具基于 Nexus 的生命周期观察系统构建。`nexus/lifecycle.ts` 中内置了三个观察器：

| 观察器 | 用途 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver` | 审计每个提供者的生命周期事件 |
| `MemoryObserver` | 跟踪每个提供者的内存增长 |
| `PerformanceObserver` | 跟踪解析耗时 |

使用 `container.on(event, hook)` / `container.off(event, hook)` 直接在运行中的 `Container` 上挂载解析钩子：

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

> **`LifecycleManager` 是独立组件：** 在 `v0.4.51` 中，每个 `Container` 拥有一个私有的 `LifecycleManager`，且不对外暴露 `getLifecycleManager()` 或 `addObserver()`。直接构造独立的 `new LifecycleManager()` 并配合 `AuditObserver` / `MemoryObserver` / `PerformanceObserver` 使用时，除非你通过 `container.on(...)` 手动将事件转发给它，否则它**不会**自动接收来自现有 `Container` 的事件。

解析事件包括 `BeforeResolve`（`'resolve:before'`）、`AfterResolve`（`'resolve:after'`）以及 `ResolveFailed`（`'resolve:failed'`）——如需查看容器、实例、模块、缓存、作用域及中间件事件的完整列表，请参阅 `src/nexus/lifecycle.ts` 中的 `LifecycleEvent` 映射表。

## 生产环境指南 {#production-guidance}

仅在以下情况启用观察器：

- 正在诊断特定问题（启动缓慢、疑似内存泄漏、异常解析行为）。
- 运行在具有充足资源余量的受控环境中。
- 仅在有限的时间窗口内开启，用完即关。

观察器会在每次解析时增加额外开销并保留事件数据，因此性能开销并非为零。长期运行的生产进程如果一直挂载详细观察器，会缓慢累积内存占用——请在有限的时间窗口内挂载它们，随后及时移除。

## 反模式 {#anti-patterns}

- **在生产环境中默认保持详细观察器开启。** 它们是诊断工具，而非运行时必需组件。
- **使用内省数据来驱动运行时决策。** 依赖图和观察器数据是供*开发人员诊断*使用的，而不是供业务代码读取的。如果你的应用在运行时需要感知自身的 DI 依赖图，通常说明你以一种更糟糕的方式重新发明了配置系统。

→ 返回 [DI 概览](./overview.md)。
