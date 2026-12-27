---
sidebar_position: 9
id: "zh-tw/titan/di/devtools"
slug: "/zh-tw/docs/titan/di/devtools"
title: "開發者工具（DevTools）"
description: "在執行時期檢查容器 — 相依性圖表、效能與狀態快照。"
locale: "zh-tw"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# 容器內省 {#container-introspection}

> **歷史紀錄。** 過去在 `src/nexus/devtools.ts` 中曾存在一個實驗性的 `DevToolsServer` / `DevToolsPlugin` 除錯器（附帶專屬的傳輸協定）。由於沒有任何使用者，該功能已被**移除**（NX-5）；`NEXUS_FEATURES.DEVTOOLS` 為 `false`，也不再有 `@omnitron-dev/titan/nexus/devtools` 子路徑。保留下來且本頁所記錄的內容，是相依性圖表匯出功能以及生命週期觀察者系統，兩者皆從主要的 `@omnitron-dev/titan/nexus` 匯出進入點（barrel）提供。

你仍然可以在執行時期內省正在運作的容器：註冊了哪些提供者（provider）、什麼相依於什麼、解析花費了多少時間，以及記憶體中的圖表結構為何。

## 你可以檢查的兩項資訊 {#two-things-you-can-inspect}

1. **相依性圖表** — `Container.exportGraph()` 會回傳提供者／相依性圖表，並可呈現為 DOT、Mermaid 或 JSON 格式。
2. **生命週期事件** — 觀察者系統會揭露解析耗時、記憶體使用與稽核軌跡。

## 相依性圖表 — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

容器直接公開了 `exportGraph(options?)` 方法。它會遍歷容器中的註冊項目，並回傳一個穩定的 `DependencyGraph`（定義於 `src/nexus/dependency-graph.ts`）：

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

`omnitron inspect <app> --graph` 同樣是基於此匯出功能所實作。三種格式化工具（`exportToDot` / `exportToMermaid` / `exportToJson`）皆從 nexus 匯出進入點公開，因此你可以使用 Graphviz、Mermaid 來繪製圖表，或將 JSON 資料管線傳送至任何工具。

## 觀察者 {#observers}

DevTools 建立在 Nexus 的生命週期觀察系統之上。`nexus/lifecycle.ts` 內建了三個觀察者：

| 觀察者 | 用途 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver` | 稽核每一個提供者的生命週期事件 |
| `MemoryObserver` | 追蹤每個提供者的記憶體成長狀況 |
| `PerformanceObserver` | 追蹤解析耗時 |

透過 `LifecycleManager` 掛載觀察者：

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

解析事件包含 `BeforeResolve`（`'resolve:before'`）、`AfterResolve`（`'resolve:after'`）與 `ResolveFailed`（`'resolve:failed'`）——請參閱 `src/nexus/lifecycle.ts` 中完整的 `LifecycleEvent` 對應表，以了解容器、實體、模組、快取、作用域（scope）與中介軟體（middleware）等相關事件。

## 正式環境指引 {#production-guidance}

僅在以下情況啟用觀察者：

- 正在診斷特定問題（啟動緩慢、疑似記憶體洩漏、不明原因的解析問題）。
- 在具備額外資源餘裕的受控環境中執行。
- 僅啟用一段有限時間，隨後即停用。

觀察者會在每次解析時增加額外工作並保留事件資料，因此會帶來非零的效能開銷。在長時間執行的正式環境程序中若掛載了詳細的觀察者，記憶體將會緩慢累積——請只在有限的時間視窗內掛載，之後便將其移除。

## 反模式 {#anti-patterns}

- **在正式環境中預設開啟詳細觀察者。** 這些是診斷工具，而非執行時期的必要元件。
- **使用內省資料來驅動執行時期決策。** 圖表與觀察者資料是給*人類進行診斷*用的，而不是給程式碼讀取的。如果你的應用程式需要在執行時期了解自身的 DI 圖表，你可能已經用更糟糕的方式重新發明了組態設定。

→ 返回 [DI 概觀](./overview.md)。
