---
sidebar_position: 9
id: "ja/titan/di/devtools"
slug: "/ja/docs/titan/di/devtools"
title: "開発者ツール（DevTools）"
description: "実行時のコンテナを検査します — 依存関係グラフ、パフォーマンス、状態スナップショット。"
locale: "ja"
canonicalId: "titan/di/devtools"
canonicalSha256: "6e492726af153a58"
---

# コンテナのイントロスペクション {#container-introspection}

> **経緯:** かつて `src/nexus/devtools.ts` には、独自のワイヤープロトコルを備えた実験的な `DevToolsServer` / `DevToolsPlugin` デバッガーが存在していました。利用者がいなかったため**削除**され（NX-5）、`NEXUS_FEATURES.DEVTOOLS` は `false` になっています。`@omnitron-dev/titan/nexus/devtools` サブパスは存在しません。残された機能（本ページで解説する内容）は、依存関係グラフのエクスポートとライフサイクルオブザーバーシステムであり、どちらもメインの `@omnitron-dev/titan/nexus` バレルから提供されています。

現在でも、実行中のコンテナをイントロスペクションできます。どのプロバイダーが登録されているか、何が何に依存しているか、解決にどれくらいの時間がかかっているか、インメモリグラフがどのような構造になっているかを確認できます。

## 検査できる 2 つの要素 {#two-things-you-can-inspect}

1. **依存関係グラフ** — `Container.exportGraph()` はプロバイダー／依存関係グラフを返します。DOT、Mermaid、または JSON 形式でレンダリングできます。
2. **ライフサイクルイベント** — オブザーバーシステムにより、解決のタイミング、メモリ使用量、および監査証跡を確認できます。

## 依存関係グラフ — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

コンテナは `exportGraph(options?)` を直接公開しています。このメソッドはコンテナの登録内容を走査し、安定した `DependencyGraph`（`src/nexus/dependency-graph.ts` で定義）を返します。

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

`omnitron inspect <app> --graph` の内部でも同じエクスポート機能が使用されています。3 つのフォーマッター（`exportToDot` / `exportToMermaid` / `exportToJson`）は nexus バレルからエクスポートされているため、Graphviz や Mermaid でグラフをレンダリングしたり、JSON を任意のパイプラインに渡したりできます。

## オブザーバー {#observers}

DevTools は Nexus のライフサイクル監視システム上に構築されています。`nexus/lifecycle.ts` には 3 つの組み込みオブザーバーが用意されています。

| オブザーバー            | 目的                                                   |
| ----------------------- | ------------------------------------------------------ |
| `AuditObserver`         | すべてのプロバイダーのライフサイクルイベントを監査する |
| `MemoryObserver`        | プロバイダーごとのメモリ増加量を追跡する               |
| `PerformanceObserver`   | 解決にかかる時間を追跡する                             |

`container.on(event, hook)` / `container.off(event, hook)`（または `container.addLifecycleHook(...)`）を使用して、稼働中の `Container` に解決フックを直接アタッチします。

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

> **`LifecycleManager` はスタンドアロンです:** 各 `Container` はプライベートの `LifecycleManager` を所有しており、`v0.4.46` では `getLifecycleManager()` や `addObserver()` を公開していません。`AuditObserver` / `MemoryObserver` / `PerformanceObserver` を使ってスタンドアロンの `new LifecycleManager()` を構築しても、`container.on(...)` からイベントを転送しない限り、既存の `Container` からイベントを自動的に受け取ることは**ありません**。

解決イベントは `BeforeResolve`（`'resolve:before'`）、`AfterResolve`（`'resolve:after'`）、`ResolveFailed`（`'resolve:failed'`）です。コンテナ、インスタンス、モジュール、キャッシュ、スコープ、ミドルウェアの各イベントを含む完全な `LifecycleEvent` マップについては、`src/nexus/lifecycle.ts` を参照してください。

## 本番環境でのガイダンス {#production-guidance}

オブザーバーは以下の場合にのみ有効にしてください。

- 特定の問題（起動の遅延、メモリリークの疑い、原因不明の解決処理など）を診断する場合。
- 十分なリソースの余裕がある制御された環境で実行している場合。
- 期間限定で有効にし、その後無効にする場合。

オブザーバーは解決ごとに処理を追加し、イベントデータを保持するため、オーバーヘッドはゼロではありません。詳細なオブザーバーをアタッチしたまま長時間実行される本番プロセスでは、メモリが徐々に蓄積していきます。限定された期間のみアタッチし、その後削除してください。

## アンチパターン {#anti-patterns}

- **本番環境で詳細なオブザーバーをデフォルトで有効にしたままにする。**
  これは診断用のツールであり、ランタイムの必須要件ではありません。
- **イントロスペクションデータをランタイムの判断に使用する。** グラフやオブザーバーのデータは*人間が診断するため*のものであり、コードが読み取って分岐するためのものではありません。アプリケーションが実行時に自身の DI グラフを把握する必要がある場合、それは構成管理を悪化した形で再発明してしまっている可能性が高いです。

→ [DI の概要](./overview.md) に戻る。
