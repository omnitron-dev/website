---
sidebar_position: 4
id: "ja/titan/resilience/timeout"
slug: "/ja/docs/titan/resilience/timeout"
title: "タイムアウト"
description: "境界のある呼び出し — すべての外部依存関係には期限が必要です。"
locale: "ja"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# タイムアウト {#timeout}

外部依存関係へのすべての呼び出しにはタイムアウトを設定すべきです。タイムアウトのない呼び出しは永久にハングする可能性があり、リクエストスロット、接続、ワーカースレッドを占有し続けます。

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

`TimeoutOptions` は `{ timeout: number; errorMessage?: string }` です（`utils/resilience.ts` を参照）。タイムアウトすると、`withTimeout` は `name` が `'TimeoutError'` の `Error` で reject します（確認には `isTimeoutError(e)` を使用してください）。

基になる処理は自動的にはキャンセル**されません** — 下記の「キャンセル」を参照してください。

## `@Timeout` — デコレーター {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` は `Timeout` メソッドインターセプターをエクスポートしています：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

メソッド本体をタイムアウトでラップします。`withTimeout` と同様に、基になる処理はキャンセルしません。

## キャンセル {#cancellation}

基になる処理をキャンセルしないタイムアウトは、単に結果を*無視*するだけです — 処理は実行され続け、リソースを保持し続けます。協調的なキャンセルには、`AbortSignal` を渡してください：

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

中断（abort）をサポートしていないライブラリの場合、処理はバックグラウンドで完了まで実行されます。それでもメソッドはタイムアウトエラーを返します。

## タイムアウトの選択 {#choosing-a-timeout}

タイムアウトは、想定される最悪の正常なレイテンシーに余裕を加えた時間より長くする必要があります：

| 操作 | 妥当な範囲 |
| ------------------------------------------ | ----------------- |
| キャッシュ参照 | 100 ms |
| クラスター内 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 長時間実行アップストリーム | 60 s+ |

短すぎる場合 → 正常な低速パスで誤ったタイムアウトが発生します。
長すぎる場合 → 依存関係がハングした際にリソースが枯渇します。

まず計測し、p99.9 × 2 の値をタイムアウトとして選択してください。

## カスケードタイムアウト {#cascading-timeouts}

チェーン（自身のサービス → A → B → C）全体のタイムアウトは、チェーンに沿った*最小値*になります。内側の C のタイムアウトが 30 s で、自身のサービスのタイムアウトが 10 s の場合、ユーザーには 10 s が見え、バックグラウンドでは C がまだ実行され続けることになります。

パターン：期限（deadline）を下流へ伝播させてください。内側のタイムアウトは、外側のタイムアウトよりある程度の余裕を持って短く設定します。

## タイムアウトの検出 {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## アンチパターン {#anti-patterns}

- **外部送信呼び出しにタイムアウトがない。** 分散システムにおける最も一般的な本番バグです。
- **どこでも同じタイムアウトを使う。** キャッシュ参照に 30 s のタイムアウトは無意味であり、長時間のアップロードに 5 s のタイムアウトは破綻します。操作に合わせて調整してください。
- **タイムアウトはあるがキャンセルがない。** フレームワークは制御を返しますが、処理は実行され続けます。リソースが蓄積します。Abort シグナルを使用してください。
- **`TimeoutError` をキャッチして処理を続行する。** タイムアウトした処理はバックグラウンドでまだ完了する可能性があります。キャッチすると両方のパスが実行され、重複した副作用が生じる恐れがあります。

→ [レジリエンス概要](./overview.md) に戻る。
