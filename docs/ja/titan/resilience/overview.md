---
sidebar_position: 1
id: "ja/titan/resilience/overview"
slug: "/ja/docs/titan/resilience/overview"
title: "レジリエンス"
description: "部分的な障害への防御 — リトライ、サーキットブレーカー、タイムアウト、バックオフ。"
locale: "ja"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# レジリエンス {#resilience}

Titan は `@omnitron-dev/titan/utils` に小規模なレジリエンスプリミティブのセットを備えています。
これらはデコレーターではなく**関数とクラス**であり、呼び出し境界でサービスメソッドの内部に組み合わせて利用できるように設計されています。

| プリミティブ | 役割 | ページ |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 試行間の待機時間を計算します | [リトライ](./retry.md) で共有 |
| `retry()` | 失敗した操作を再試行します | [リトライ](./retry.md) |
| `CircuitBreaker` クラス | 失敗が続いた後にバックエンドの呼び出しを停止します | [サーキットブレーカー](./circuit-breaker.md) |
| `withTimeout()` | 時間がかかりすぎる呼び出しを中断します | [タイムアウト](./timeout.md) |
| `FailureTracker` | スライディングウィンドウによるエラー計測 | ソース: `utils/failure-tracker.ts` |
| `ResilientHandle` | 不安定な外部リソースに対する自己修復キャッシュハンドル（致命的エラー時に自動再生成） | ソース: `utils/resilience.ts` |

メソッドに対するシンプルな固定遅延リトライ向けに `@omnitron-dev/titan/decorators` の `@Retry` デコレーターも用意されていますが、意図的に最小限の機能（指数バックオフや分類器なし）に留められています。より高度なレジリエンスが必要な場合は、`utils/` のプリミティブを使用してください。

## 使い分けの指針 {#when-you-need-each}

- **リトライ** — ネットワークエラー、503 レスポンス、タイムアウトなどの一時的な障害に使用します。分類には `isOperationalError(e)` を使用してください。
- **サーキットブレーカー** — 障害が発生している依存先へのリトライがかえって問題を悪化させる場合に使用します。サーキットを Open にしてクールダウンさせます。
- **タイムアウト** — すべての外部呼び出しに使用します。タイムアウトのない呼び出しは永久にハングし、リクエストスロットを占有し続ける恐れがあります。
- **FailureTracker** — 独自のロジック（直近のエラー率に基づく動的スロットリングなど）でスライディングウィンドウによるエラー数計測が必要な場合に使用します。

これらは組み合わせて利用できます。典型的な「外部呼び出し」パターンは次のとおりです。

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

- 一番外側をタイムアウトにします — リトライを含めても期限を延長すべきではありません。
- 次がサーキットブレーカーです — Open の場合は（リトライを行わず）即座に失敗させます。
- 一番内側がリトライです — 一時的な障害に対して再試行します。

（以下の例のように）プリミティブを直接組み合わせてください。
なお、`ResilientHandle` はリトライ・ブレーカー・タイムアウトのバンドル**ではありません**。単一の外部リソース（Redis クライアント、esbuild サイドカー、gRPC チャネルなど）向けの自己修復キャッシュであり、呼び出しが致命的エラーをスローしたときに `factory` 経由でインスタンスを再生成します。API の詳細は `utils/resilience.ts` を参照してください。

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

## 関連ページ {#read-on}

- [リトライ](./retry.md) — バックオフ戦略、`retry()` 関数、`@Retry` デコレーター。
- [サーキットブレーカー](./circuit-breaker.md) — `CircuitBreaker` クラスのセマンティクス。
- [タイムアウト](./timeout.md) — `withTimeout()`、AbortSignal。
