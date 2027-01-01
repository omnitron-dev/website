---
sidebar_position: 9
id: "zh-tw/titan/di/devtools"
slug: "/zh-tw/docs/titan/di/devtools"
title: "開發者工具"
description: "在執行時期檢查容器 — 相依性圖、效能與狀態快照。"
locale: "zh-tw"
canonicalId: "titan/di/devtools"
canonicalSha256: "6e492726af153a58"
---

# 容器內省 {#container-introspection}

> **歷史沿革。** 過去在 `src/nexus/devtools.ts` 中曾有一個實驗性的
> `DevToolsServer` / `DevToolsPlugin` 除錯器（具備專屬的傳輸協定）。由於沒有任何使用者，該功能已被**移除**（NX-5）；`NEXUS_FEATURES.DEVTOOLS` 為 `false`，也不存在 `@omnitron-dev/titan/nexus/devtools` 子路徑。目前保留下來並由本頁記錄的功能，是相依性圖匯出以及生命週期觀察者系統，兩者皆由主要的 `@omnitron-dev/titan/nexus` 匯出入口（barrel）提供。

你仍然可以在執行時期對運作中的容器進行內省（introspect）：查看已註冊的提供者、彼此的相依關係、解析耗時，以及記憶體內的相依性圖結構。

## 你可以檢查的兩項內容 {#two-things-you-can-inspect}

1. **相依性圖** — `Container.exportGraph()` 會回傳提供者／相依性圖，並可轉譯為 DOT、Mermaid 或 JSON 格式。
2. **生命週期事件** — 觀察者系統會揭露解析計時、記憶體變化與稽核追蹤紀錄。

## 相依性圖 — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

容器直接公開了 `exportGraph(options?)` 方法。它會走訪容器中的註冊項目，並回傳穩定的 `DependencyGraph`（定義於 `src/nexus/dependency-graph.ts`）：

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

`omnitron inspect <app> --graph` 指令背後也是使用相同的匯出機制。nexus 匯出入口同時提供了三種格式化工具（`exportToDot` / `exportToMermaid` / `exportToJson`），因此你可以使用 Graphviz、Mermaid 繪製圖表，或將 JSON 透過管線傳遞至任何地方。

## 觀察者 {#observers}

開發者工具建立在 Nexus 的生命週期觀察系統之上。`nexus/lifecycle.ts` 內建了三種觀察者：

| 觀察者 | 用途 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver` | 稽核每一個提供者生命週期事件 |
| `MemoryObserver` | 追蹤各提供者的記憶體成長 |
| `PerformanceObserver` | 追蹤解析計時 |

使用 `container.on(event, hook)` / `container.off(event, hook)`（或 `container.addLifecycleHook(...)`），直接將解析掛鉤附加至運作中的 `Container`：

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

> **`LifecycleManager` 為獨立運作：** 在 `v0.4.46` 中，每個 `Container` 皆擁有私有的 `LifecycleManager`，且不會公開 `getLifecycleManager()` 或 `addObserver()`。若單獨建立 `new LifecycleManager()` 並搭配 `AuditObserver` / `MemoryObserver` / `PerformanceObserver`，除非你主動將 `container.on(...)` 的事件轉發給它，否則它**不會**自動接收來自現有 `Container` 的事件。

解析事件包含 `BeforeResolve`（`'resolve:before'`）、`AfterResolve`（`'resolve:after'`）與 `ResolveFailed`（`'resolve:failed'`）— 如需容器、執行個體、模組、快取、作用域與中介軟體等完整事件列表，請參閱 `src/nexus/lifecycle.ts` 中的 `LifecycleEvent` 映射表。

## 正式環境建議 {#production-guidance}

僅在以下情況啟用觀察者：

- 正在診斷特定問題（啟動緩慢、疑似記憶體洩漏、不明原因的解析行為）。
- 運行於受控環境且具備額外資源餘裕。
- 僅於有限期間內啟用，隨後即關閉。

觀察者會為每次解析增加額外工作並保留事件資料，因此其額外負擔並非零。在長時間運行的正式環境行程上掛載詳細的觀察者，將會緩慢累積記憶體用量 — 請僅在有限的時間區間內附加，使用完畢後隨即移除。

## 反模式 {#anti-patterns}

- **在正式環境預設持續開啟詳細的觀察者。** 這是診斷工具，而非執行時期的必要元件。
- **使用內省資料來驅動執行時期決策。** 相依性圖與觀察者資料是給*人類進行診斷*用的，而非讓程式碼讀取。如果你的應用程式需要在執行時期了解自己的 DI 圖，那你很可能是以更糟糕的方式重新發明了組態設定。

→ 返回 [DI 概觀](./overview.md)。
