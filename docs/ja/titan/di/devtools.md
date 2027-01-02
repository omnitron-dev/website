---
sidebar_position: 9
id: "ja/titan/di/devtools"
slug: "/ja/docs/titan/di/devtools"
title: "開発者ツール"
description: "実行時にコンテナを検査します — 依存関係グラフ、パフォーマンス、状態スナップショット。"
locale: "ja"
canonicalId: "titan/di/devtools"
canonicalSha256: "3496c1d349a115e6"
---

# コンテナのイントロスペクション {#container-introspection}

> **経緯:** 以前は実験的な `DevToolsServer` / `DevToolsPlugin` デバッガー（独自のワイヤプロトコルを使用）が `src/nexus/devtools.ts` に存在していましたが、利用者がゼロであったため**削除**されました（NX-5）。現在 `NEXUS_FEATURES.DEVTOOLS` は `false` であり、`@omnitron-dev/titan/nexus/devtools` サブパスは存在しません。残された機能（そしてこのページで解説する機能）は、依存関係グラフのエクスポートとライフサイクルオブザーバーシステムであり、どちらもメインの `@omnitron-dev/titan/nexus` バレルから提供されています。

それでも、実行中のコンテナをイントロスペクションすることは可能です。登録されているプロバイダー、依存関係の構造、解決にかかる時間、メモリ上のグラフの状態などを確認できます。

## 検査できる 2 つの対象 {#two-things-you-can-inspect}

1. **依存関係グラフ** — `Container.exportGraph()` は、DOT、Mermaid、または JSON としてレンダリング可能なプロバイダー／依存関係グラフを返します。
2. **ライフサイクルイベント** — オブザーバーシステムにより、解決のタイミング、メモリ使用量、および監査証跡を取得できます。

## 依存関係グラフ — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

コンテナは `exportGraph(options?)` を直接公開しています。このメソッドはコンテナの登録内容を走査し、安定した形式の `DependencyGraph`（`src/nexus/dependency-graph.ts` で定義）を返します。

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

この同じエクスポート機能が `omnitron inspect <app> --graph` の基盤となっています。3 つのフォーマッター（`exportToDot` / `exportToMermaid` / `exportToJson`）は nexus バレルからエクスポートされているため、Graphviz や Mermaid でグラフを描画したり、JSON を任意のパイプラインに渡したりできます。

## オブザーバー {#observers}

DevTools は Nexus のライフサイクル監視システムの上に構築されています。`nexus/lifecycle.ts` には 3 つの組み込みオブザーバーが用意されています。

| オブザーバー | 目的 |
| --- | --- |
| `AuditObserver` | すべてのプロバイダーライフサイクルイベントを監査する |
| `MemoryObserver` | プロバイダーごとのメモリ増加量を追跡する |
| `PerformanceObserver` | 解決のタイミングを追跡する |

稼働中の `Container` に直接解決フックをアタッチするには、`container.on(event, hook)` / `container.off(event, hook)` を使用します。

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

> **`LifecycleManager` はスタンドアロンです:** 各 `Container` はプライベートの `LifecycleManager` を所有しており、`v0.4.49` では `getLifecycleManager()` や `addObserver()` を公開していません。`AuditObserver` / `MemoryObserver` / `PerformanceObserver` を伴うスタンドアロンの `new LifecycleManager()` を構築しても、`container.on(...)` からイベントを転送しない限り、既存の `Container` からのイベントを自動的に受信することは**ありません**。

解決イベントには `BeforeResolve`（`'resolve:before'`）、`AfterResolve`（`'resolve:after'`）、および `ResolveFailed`（`'resolve:failed'`）があります。コンテナ、インスタンス、モジュール、キャッシュ、スコープ、ミドルウェアに関するすべてのイベントについては、`src/nexus/lifecycle.ts` の `LifecycleEvent` マップを参照してください。

## 本番環境でのガイダンス {#production-guidance}

オブザーバーは、次の場合にのみ有効にしてください。

- 特定の問題（起動の遅延、メモリリークの疑い、原因不明の解決エラーなど）を診断するとき。
- リソースに十分な余裕がある制御された環境で実行しているとき。
- 期間限定で有効化し、診断後に無効化するとき。

オブザーバーは解決ごとに処理を追加し、イベントデータを保持するため、オーバーヘッドはゼロではありません。詳細なオブザーバーをアタッチしたまま本番プロセスを長時間稼働させると、メモリが徐々に蓄積していきます。期間限定でアタッチし、その後は必ず解除してください。

## アンチパターン {#anti-patterns}

- **本番環境で詳細なオブザーバーをデフォルトで有効にしたままにすること。**
  これらは診断ツールであり、実行時の必須要件ではありません。
- **イントロスペクションデータを実行時の判断に使用すること。** グラフやオブザーバーのデータは*人間が診断するため*のものであり、コードが読み取るためのものではありません。アプリケーションが実行時に自身の DI グラフを把握する必要があるとしたら、設定の仕組みをより悪い形で再発明してしまっている可能性が高いでしょう。

→ [DI の概要](./overview.md) に戻る。
