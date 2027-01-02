---
sidebar_position: 9
id: "zh-tw/titan/di/devtools"
slug: "/zh-tw/docs/titan/di/devtools"
title: "開發者工具"
description: "在執行時期檢視容器 — 依賴關係圖、效能與狀態快照。"
locale: "zh-tw"
canonicalId: "titan/di/devtools"
canonicalSha256: "3496c1d349a115e6"
---

# 容器內省 {#container-introspection}

> **歷史沿革。** 實驗性的 `DevToolsServer` / `DevToolsPlugin`
> 除錯器（具備專屬的傳輸協定）曾位於
> `src/nexus/devtools.ts`。由於完全沒有使用者，它已被**移除**
> （NX-5）；`NEXUS_FEATURES.DEVTOOLS` 為 `false`。目前沒有
> `@omnitron-dev/titan/nexus/devtools` 子路徑。保留下來並於本頁
> 說明的功能，是依賴關係圖匯出與生命週期觀察器系統，兩者皆從
> 主要的 `@omnitron-dev/titan/nexus` 匯出入口（barrel）提供。

您仍然可以對執行中的容器進行內省：查看已註冊的提供者（provider）、
各元件之間的依賴關係、解析所花費的時間，以及記憶體中圖表的結構。

## 兩項可檢視的內容 {#two-things-you-can-inspect}

1. **依賴關係圖** — `Container.exportGraph()` 會回傳提供者與依賴關係圖，
   可呈現為 DOT、Mermaid 或 JSON 格式。
2. **生命週期事件** — 觀察器系統會呈現解析耗時、記憶體使用情況與稽核追蹤記錄。

## 依賴關係圖 — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

容器直接公開了 `exportGraph(options?)` 方法。它會走訪容器中的註冊項目，
並回傳一個穩定的 `DependencyGraph`（定義於 `src/nexus/dependency-graph.ts`）：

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

`omnitron inspect <app> --graph` 同樣以此匯出功能為基礎。三個格式化器
（`exportToDot` / `exportToMermaid` / `exportToJson`）皆從 nexus 匯出入口
匯出，因此您可以使用 Graphviz、Mermaid 繪製圖表，或將 JSON 輸出至任何工具。

## 觀察器 {#observers}

DevTools 建置於 Nexus 的生命週期觀察系統之上。`nexus/lifecycle.ts` 內建了
三種觀察器：

| 觀察器                  | 用途                                                 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | 稽核每一個提供者生命週期事件                         |
| `MemoryObserver`        | 追蹤每個提供者的記憶體成長                           |
| `PerformanceObserver`   | 追蹤解析耗時                                         |

使用 `container.on(event, hook)` / `container.off(event, hook)`，
直接將解析掛鉤（hook）附加到執行中的 `Container`：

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

> **`LifecycleManager` 為獨立運作：** 每個 `Container` 皆擁有私有的
> `LifecycleManager`，且在 `v0.4.49` 中並未公開 `getLifecycleManager()` 或
> `addObserver()`。單獨建立搭配 `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` 的 `new LifecycleManager()`，並**不會**自動接收來自現有
> `Container` 的事件，除非您自行透過 `container.on(...)` 將事件轉送給它。

解析事件包含 `BeforeResolve`（`'resolve:before'`）、
`AfterResolve`（`'resolve:after'`）與 `ResolveFailed`（`'resolve:failed'`）—
如需完整的容器、執行個體、模組、快取、作用域（scope）與中介軟體事件，
請參閱 `src/nexus/lifecycle.ts` 中的 `LifecycleEvent` 對應表。

## 正式環境指引 {#production-guidance}

僅在以下情況啟用觀察器：

- 診斷特定問題（啟動緩慢、疑似記憶體洩漏、不明原因的解析異常）。
- 在具備額外資源餘裕的受控環境中執行。
- 僅在有限期間內啟用，之後即停用。

觀察器會在每次解析時增加額外工作並保留事件資料，因此其系統負荷並非為零。
長期執行的正式環境程序若附加了詳細觀察器，將會緩慢累積記憶體 —
請僅在有限的時間區間內附加觀察器，使用完畢後隨即移除。

## 反模式 {#anti-patterns}

- **在正式環境中預設保持詳細觀察器開啟。**
  這是診斷工具，而非執行時期的必要元件。
- **使用內省資料來驅動執行時期決策。** 依賴關係圖與觀察器資料是為了
  *供人類診斷*而設計，而非供程式碼讀取。如果您的應用程式在執行時期需要
  了解自身的 DI 圖表，那麼您很可能只是用更糟糕的方式重新實作了設定機制。

→ 返回 [DI 概觀](./overview.md)。
