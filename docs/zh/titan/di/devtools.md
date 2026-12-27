---
sidebar_position: 9
id: "zh/titan/di/devtools"
slug: "/zh/docs/titan/di/devtools"
title: "开发工具"
description: "在运行时检查容器状态——依赖图、性能数据与状态快照。"
locale: "zh"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# 容器内省 {#container-introspection}

> **历史说明：** 此前在 `src/nexus/devtools.ts` 中曾存在一个实验性的 `DevToolsServer` / `DevToolsPlugin` 调试器（包含独立的传输协议）。由于没有任何调用方，它已被**移除**（NX-5）；`NEXUS_FEATURES.DEVTOOLS` 为 `false`，且不再存在 `@omnitron-dev/titan/nexus/devtools` 子路径。保留下来的部分——也是本页文档所介绍的内容——是依赖图导出功能以及生命周期观察器系统，这两者均从主 `@omnitron-dev/titan/nexus` 桶文件导出。

你仍然可以对运行中的容器进行内省：查看已注册的提供者、依赖关系、解析耗时以及内存中的依赖图结构。

## 可检查的两项内容 {#two-things-you-can-inspect}

1. **依赖图** —— `Container.exportGraph()` 会返回提供者/依赖关系图，可渲染为 DOT、Mermaid 或 JSON 格式。
2. **生命周期事件** —— 观察器系统会暴露解析耗时、内存情况以及审计追踪记录。

## 依赖图 —— `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

容器直接暴露了 `exportGraph(options?)` 方法。它会遍历容器的注册项并返回一个稳定的 `DependencyGraph`（定义于 `src/nexus/dependency-graph.ts`）：

```typescript
import { exportToMermaid, exportToDot, exportToJson } from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

console.log(exportToMermaid(graph));          // also: exportToDot, exportToJson
```

`omnitron inspect <app> --graph` 命令底层使用的也是同一套导出逻辑。三种格式化函数（`exportToDot` / `exportToMermaid` / `exportToJson`）均从 nexus 桶文件导出，因此你可以使用 Graphviz、Mermaid 进行渲染，或者将 JSON 数据通过管道输出到任意位置。

## 观察器 {#observers}

开发工具基于 Nexus 的生命周期观察系统构建。`nexus/lifecycle.ts` 中内置了三个观察器：

| 观察器                  | 用途                                                 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | 审计每一项提供者的生命周期事件                       |
| `MemoryObserver`        | 追踪每个提供者的内存增长情况                         |
| `PerformanceObserver`   | 追踪依赖解析耗时                                     |

通过 `LifecycleManager` 挂载观察器：

```typescript
import {
  LifecycleManager,
  AuditObserver,
  PerformanceObserver,
  type LifecycleEvent,
  type LifecycleEventData,
  type LifecycleObserver,
} from '@omnitron-dev/titan/nexus';

const manager = new LifecycleManager();
manager.addObserver(new AuditObserver());
manager.addObserver(new PerformanceObserver());

manager.on(LifecycleEvent.BeforeResolve, (data: LifecycleEventData) => {
  // …
});
```

解析相关事件包括 `BeforeResolve`（`'resolve:before'`）、`AfterResolve`（`'resolve:after'`）和 `ResolveFailed`（`'resolve:failed'`）——请参阅 `src/nexus/lifecycle.ts` 中完整的 `LifecycleEvent` 映射表，以了解容器、实例、模块、缓存、作用域及中间件事件。

## 生产环境使用建议 {#production-guidance}

仅在以下情况下启用观察器：

- 排查特定问题（启动缓慢、疑似内存泄漏、异常的依赖解析）。
- 运行在具有充足资源余量的受控环境中。
- 仅在有限时间窗口内启用，随后及时关闭。

观察器会在每次解析时增加额外开销并保留事件数据，因此其性能损耗并非为零。长期运行的生产进程如果一直挂载详细观察器，内存将会缓慢累积——请仅在受限时间窗口内挂载，使用完毕后及时移除。

## 反模式 {#anti-patterns}

- **在生产环境中默认开启详细观察器。** 它们是诊断工具，而非运行时必需组件。
- **使用内省数据来驱动运行时决策。** 依赖图和观察器数据是供*开发人员诊断问题*使用的，而不是供代码读取的。如果你的应用需要在运行时了解自身的 DI 依赖图，通常意味着你以更糟的方式重新发明了配置系统。

→ 返回 [依赖注入概述](./overview.md)。
