---
sidebar_position: 9
id: "ja/titan/di/devtools"
slug: "/ja/docs/titan/di/devtools"
title: "開発ツール（DevTools）"
description: "依存関係グラフ、パフォーマンス、状態スナップショットなど、実行時のコンテナを検査します。"
locale: "ja"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# コンテナのイントロスペクション {#container-introspection}

> **経緯:** かつて `src/nexus/devtools.ts` には（独自のワイヤプロトコルを持つ）実験的な `DevToolsServer` / `DevToolsPlugin` デバッガが存在していました。利用者がゼロであったため**削除**され（NX-5）、`NEXUS_FEATURES.DEVTOOLS` は `false` になっています。`@omnitron-dev/titan/nexus/devtools` サブパスは存在しません。残存しており、本ページで解説しているのは、依存関係グラフのエクスポート機能とライフサイクルオブザーバーシステムであり、どちらもメインの `@omnitron-dev/titan/nexus` バレルから提供されています。

現在でも実行中のコンテナをイントロスペクションできます。どのプロバイダーが登録されているか、何が何に依存しているか、解決にどれくらい時間がかかっているか、メモリ上のグラフがどうなっているかを確認可能です。

## 検査できる2つの要素 {#two-things-you-can-inspect}

1. **依存関係グラフ** — `Container.exportGraph()` はプロバイダー／依存関係のグラフを返し、DOT、Mermaid、または JSON としてレンダリングできます。
2. **ライフサイクルイベント** — オブザーバーシステムによって、解決のタイミング、メモリ、監査証跡を取得できます。

## 依存関係グラフ — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

コンテナは `exportGraph(options?)` を直接公開しています。コンテナの登録情報を走査し、安定した `DependencyGraph`（`src/nexus/dependency-graph.ts` で定義）を返します。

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

`omnitron inspect <app> --graph` の内部でも同じエクスポートが使われています。3つのフォーマッター（`exportToDot` / `exportToMermaid` / `exportToJson`）が nexus バレルからエクスポートされているため、Graphviz や Mermaid でグラフを描画したり、JSON を任意のツールへパイプしたりできます。

## オブザーバー {#observers}

開発ツール（DevTools）は Nexus のライフサイクル監視システムの上に構築されています。`nexus/lifecycle.ts` には3つの組み込みオブザーバーが用意されています。

| オブザーバー | 用途 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver` | すべてのプロバイダーのライフサイクルイベントを監査します |
| `MemoryObserver` | プロバイダーごとのメモリ増加量を追跡します |
| `PerformanceObserver` | 解決のタイミングを追跡します |

`LifecycleManager` を通じてオブザーバーをアタッチします。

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

解決イベントには `BeforeResolve`（`'resolve:before'`）、`AfterResolve`（`'resolve:after'`）、`ResolveFailed`（`'resolve:failed'`）があります。コンテナ、インスタンス、モジュール、キャッシュ、スコープ、ミドルウェアの各イベントを含めた完全な `LifecycleEvent` マップについては、`src/nexus/lifecycle.ts` を参照してください。

## 本番環境での運用指針 {#production-guidance}

オブザーバーを有効にするのは、次の場合に限定してください。

- 特定の問題（起動の遅延、メモリリークの疑い、原因不明の解決など）を診断するとき。
- 十分なリソースの余裕がある制御された環境で実行するとき。
- 一定期間のみ有効にし、その後無効化するとき。

オブザーバーは解決ごとに追加の処理を行い、イベントデータを保持するため、オーバーヘッドがゼロではありません。詳細なオブザーバーをアタッチしたまま長時間稼働する本番プロセスでは、メモリが徐々に蓄積していくため、限定された期間だけアタッチし、その後解除してください。

## アンチパターン {#anti-patterns}

- **本番環境でデフォルトのまま詳細なオブザーバーを有効にし続けること。** これは診断用ツールであり、実行時の必須要件ではありません。
- **イントロスペクションデータを実行時の制御判断に使うこと。** グラフやオブザーバーのデータは*人間が診断するため*のものであり、コードが読み取って分岐するためのものではありません。アプリケーションが実行時に自身の DI グラフを知る必要があるとしたら、それは設定機構をより悪い形で再発明してしまっている可能性が高いです。

→ [DI の概要](./overview.md) に戻る。
