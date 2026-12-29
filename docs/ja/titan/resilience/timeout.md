---
sidebar_position: 4
id: "ja/titan/resilience/timeout"
slug: "/ja/docs/titan/resilience/timeout"
title: "タイムアウト"
description: "時間制限のある呼び出し — すべての外部依存には期限が必要です。"
locale: "ja"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# タイムアウト {#timeout}

外部依存へのすべての呼び出しにはタイムアウトを設定するべきです。タイムアウトのない呼び出しは永遠にハングし、リクエストスロット、コネクション、ワーカースレッドを占有し続ける可能性があります。

## `withTimeout()` — 関数 {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` は `{ timeout: number; errorMessage?: string }` です（`utils/resilience.ts` を参照してください。一致するタイムアウトエラーを手動で構築するには `createTimeoutError(message)` を使用します）。タイムアウト時、`withTimeout` は `name` が `'TimeoutError'` の `Error` で reject します（`e instanceof Error && isTimeoutError(e)` で確認できます）。入力の Promise が resolve または reject されると内部の期限タイマーは直ちにクリアされるため、高速な呼び出しで保留中のタイマーが残ることはありません。

基盤となる操作は自動的にはキャンセル**されません**。下の「キャンセル」を参照してください。

## `@Timeout` — デコレーター {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` は `Timeout` メソッドインターセプターをエクスポートしています（デフォルトは `ms: 5_000` で、期限切れ時に `@omnitron-dev/titan/decorators` の `TimeoutError` クラスをスローします）。

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

メソッド本体をタイムアウトでラップします。`withTimeout` と同様に、基盤となる操作はキャンセルしません。

## キャンセル {#cancellation}

基盤となる操作をキャンセルしないタイムアウトは、単に結果を*無視する*だけです。操作は実行され続け、リソースを保持し続けます。協調的なキャンセルを行うには、`AbortSignal` を渡してください。

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

中断をサポートしていないライブラリの場合、操作はバックグラウンドで完了するまで実行されます。いずれにせよ、メソッドはタイムアウトエラーを返します。

## タイムアウト値の選び方 {#choosing-a-timeout}

タイムアウトは、想定される最悪の正常なレイテンシに余裕を加えた時間より長く設定する必要があります。

| 操作                                       | 妥当な範囲        |
| ------------------------------------------ | ----------------- |
| キャッシュ参照                             | 100 ms            |
| クラスター内 RPC                           | 1–5 s             |
| 外部 HTTP API                              | 5–30 s            |
| 長時間実行のアップストリーム               | 60 s 以上         |

短すぎる → 正常な低速パスで誤ったタイムアウトが発生します。
長すぎる → 依存先がハングした際にリソースが枯渇します。

まず計測し、p99.9 × 2 を目安にタイムアウトを選択してください。

## カスケードタイムアウト {#cascading-timeouts}

呼び出しチェーン（自身のサービス → A → B → C）全体のタイムアウトは、チェーン上の*最小値*になります。内側の C のタイムアウトが 30 s で自身のサービスのタイムアウトが 10 s の場合、ユーザーには 10 s で返りますが、C はバックグラウンドで実行され続けます。

推奨パターン: 期限を下流へ伝播させてください。内側のタイムアウトは、余裕を持って外側より短く設定します。

## タイムアウトの検出 {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## アンチパターン {#anti-patterns}

- **アウトバウンド呼び出しにタイムアウトを設定しない。** 分散システムの本番環境で最もよく見られるバグです。
- **どこでも同じタイムアウトを使う。** キャッシュ参照に 30 s のタイムアウトは無意味であり、長時間のアップロードに 5 s のタイムアウトは破綻します。操作に合わせて設定してください。
- **タイムアウトはあるがキャンセルがない。** フレームワークは処理を返しても操作は実行され続け、リソースが蓄積します。アボートシグナルを使用してください。
- **`TimeoutError` をキャッチして処理を続行する。** タイムアウトした操作はバックグラウンドでそのまま完了する可能性があります。例外をキャッチすると、両方のパスが実行されて重複した副作用が発生するおそれがあります。

→ [レジリエンスの概要](./overview.md) に戻る。
