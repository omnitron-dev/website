---
sidebar_position: 1
id: "ja/titan/resilience/overview"
slug: "/ja/docs/titan/resilience/overview"
title: "レジリエンス"
description: "部分障害への防御 — リトライ、サーキットブレーカー、タイムアウト、バックオフ。"
locale: "ja"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# レジリエンス {#resilience}

Titan は、`@omnitron-dev/titan/utils` に小規模なレジリエンスプリミティブのセットを提供しています。これらはデコレーターではなく**関数とクラス**であり、サービスメソッド内の呼び出し境界で組み合わせて使用するように設計されています。

| プリミティブ    | 機能                                                  | ページ                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 試行間の遅延時間を計算します                          | [リトライ](./retry.md) で共有     |
| `retry()`       | 失敗した操作を再試行します                            | [リトライ](./retry.md)          |
| `CircuitBreaker` クラス | 障害発生後にバックエンドへの呼び出しを停止します | [サーキットブレーカー](./circuit-breaker.md) |
| `withTimeout()` | 時間がかかりすぎる呼び出しを中断します（デッドライン競争には `raceWithDeadline` を使用） | [タイムアウト](./timeout.md) |
| `FailureTracker` | ログスパムを抑制するための連続失敗ストリーク状態マシン（`first` / `continuing` / `persistent` / `suppress` / `recovery`） | ソース: `utils/failure-tracker.ts` |
| `PeriodicProbe` | ライフサイクルが制限された定期的なバックグラウンドヘルス・状態プローブ | ソース: `utils/periodic-probe.ts` |
| `ResilientHandle` | 不安定な外部リソースへの自己修復型キャッシュハンドル（致命的エラー時に自動再生成） | ソース: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` も 2 つのメソッドデコレーターをエクスポートしています。シンプルな固定遅延リトライ用の `@Retry` と、エラー分類器を備えた指数バックオフ用の `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` です。組み合わせ可能なリトライ + サーキットブレーカー + タイムアウトのチェーンには、`@omnitron-dev/titan/utils` のプリミティブを使用してください。

## それぞれの使い分け {#when-you-need-each}

- **リトライ** — ネットワークエラー、503、タイムアウトなどの一時的な障害向けです。分類には `isOperationalError(e)` を使用してください。
- **サーキットブレーカー** — 障害が発生している依存先へのリトライが問題を悪化させる場合に使用します。回路を開いて（オープン状態にして）、クールダウンさせます。
- **タイムアウト** — あらゆる外部呼び出し向けです。タイムアウトのない呼び出しは永遠にハングし、リクエストスロットを占有し続ける可能性があります。
- **FailureTracker** — 定期的なバックグラウンド処理が繰り返し失敗する可能性があり、ログスパムを防ぐために構造化された連続状態遷移（`first`、`continuing`、`persistent`、`suppress`、`recovery`）が必要な場合に使用します。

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

- 最も外側にタイムアウト — リトライを行ってもデッドラインを延長してはなりません。
- 次にサーキットブレーカー — オープン状態であれば、即座に失敗させます（リトライしません）。
- リトライ — 一時的な障害時に再試行します。

プリミティブは（以下の例のように）直接組み合わせてください。なお、`ResilientHandle` はリトライ + ブレーカー + タイムアウトのバンドル**ではありません**。これは単一の外部リソース（Redis クライアント、esbuild サイドカー、gRPC チャネルなど）向けの自己修復型キャッシュであり、呼び出しが致命的エラーをスローした際に `factory` を通じてインスタンスを再生成します。API の詳細は `utils/resilience.ts` を参照してください。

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

## 関連記事 {#read-on}

- [リトライ](./retry.md) — バックオフ戦略、`retry()` 関数、`@Retry` デコレーター。
- [サーキットブレーカー](./circuit-breaker.md) — `CircuitBreaker` クラスのセマンティクス。
- [タイムアウト](./timeout.md) — `withTimeout()`、アボートシグナル。
