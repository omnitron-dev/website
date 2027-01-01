---
sidebar_position: 1
id: "ja/titan/resilience/overview"
slug: "/ja/docs/titan/resilience/overview"
title: "レジリエンス"
description: "部分障害への防御 — リトライ、サーキットブレーカー、タイムアウト、バックオフ。"
locale: "ja"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# レジリエンス {#resilience}

Titan は `@omnitron-dev/titan/utils` に小規模なレジリエンスプリミティブ一式を備えています。これらはデコレーターではなく**関数とクラス**であり、サービスメソッド内の呼び出し境界で組み合わせて使用するように設計されています。

| プリミティブ | 役割 | ページ |
| --- | --- | --- |
| `computeBackoff` | 試行間の遅延時間を計算する | [リトライ](./retry.md) で共有 |
| `retry()` | 失敗した操作を再試行する | [リトライ](./retry.md) |
| `CircuitBreaker` クラス | 障害発生後にバックエンドの呼び出しを停止する | [サーキットブレーカー](./circuit-breaker.md) |
| `withTimeout()` | 時間がかかりすぎている呼び出しを中断する | [タイムアウト](./timeout.md) |
| `FailureTracker` | ログスパム抑制のための連続失敗ストリーク状態マシン（`first` / `continuing` / `persistent` / `suppress` / `recovery`） | ソース: `utils/failure-tracker.ts` |
| `PeriodicProbe` | ライフサイクルが制限されたスケジュール済みバックグラウンドヘルス / 状態プローブ | ソース: `utils/periodic-probe.ts` |
| `ResilientHandle` | 不安定な外部リソースへの自己修復型キャッシュハンドル（致命的エラー時に自動再作成） | ソース: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` からは 2 つのメソッドデコレーターもエクスポートされています。シンプルな固定遅延リトライ用の `@Retry` と、エラー分類器を備えた指数バックオフ用の `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` です。組み合わせ可能なリトライ + サーキットブレーカー + タイムアウトのチェーンを構築する場合は、`@omnitron-dev/titan/utils` のプリミティブを使用してください。

> **その他の `@omnitron-dev/titan/utils` のエクスポート:** レジリエンスプリミティブ以外にも、同じサブパスから `LRUCache`、`WheelTimer` / `HierarchicalWheelTimer` / `createCacheWheelTimer`、`dependencyBatches` / `DependencyGraphError`、`getAvailablePort` / `isPortAvailable` / `waitForPort`、`safeJsonParse*` / `tryJsonParse` / `safeJsonStringify*`、`isProcessAlive`、および `fallbackLog` がエクスポートされています。

## 使い分けの目安 {#when-you-need-each}

- **リトライ** — ネットワークエラー、503 エラー、タイムアウトなどの一時的な障害向けです。分類には `isOperationalError(e)` を使用してください。
- **サーキットブレーカー** — 障害が発生している依存関係へのリトライによって問題が悪化する場合に使用します。サーキットを開き（オープン状態にし）、冷却期間を設けます。
- **タイムアウト** — あらゆる外部呼び出しに使用します。タイムアウトのない呼び出しは永久にハングし、リクエストスロットを占有し続ける可能性があります。
- **FailureTracker** — 定期的なバックグラウンド操作が繰り返し失敗する可能性があり、ログスパムを防ぐために構造化された連続失敗遷移（`first`、`continuing`、`persistent`、`suppress`、`recovery`）が必要な場合に使用します。

これらは組み合わせて使用できます。典型的な「アウトバウンド呼び出し」のパターンは次のとおりです。

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- タイムアウトを最も外側に配置します — リトライを行ってもデッドラインを延長すべきではありません。
- 次にサーキットブレーカーを配置します — オープン状態の場合は、リトライを行わず即座に失敗させます（フェイルファスト）。
- リトライ — 一時的な障害が発生した場合に再試行します。

以下の例のように、プリミティブを直接組み合わせて使用してください。なお、`ResilientHandle` はリトライ + ブレーカー + タイムアウトのバンドルでは**ありません**。これは単一の外部リソース（Redis クアント、esbuild サイドカー、gRPC チャネルなど）向けの自己修復型キャッシュであり、呼び出し時に致命的エラーがスローされると `factory` を介してインスタンスを再作成します。API については `utils/resilience.ts` を参照してください。

## 最小限の例 {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## 関連ドキュメント {#read-on}

- [リトライ](./retry.md) — バックオフ戦略、`retry()` 関数、`@Retry` デコレーター。
- [サーキットブレーカー](./circuit-breaker.md) — `CircuitBreaker` クラスのセマンティクス。
- [タイムアウト](./timeout.md) — `withTimeout()`、アボートシグナル。
