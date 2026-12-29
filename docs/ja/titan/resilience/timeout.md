---
sidebar_position: 4
id: "ja/titan/resilience/timeout"
slug: "/ja/docs/titan/resilience/timeout"
title: "タイムアウト"
description: "境界のある呼び出し — すべての外部依存先には期限が必要です。"
locale: "ja"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# タイムアウト {#timeout}

外部依存先へのすべての呼び出しにはタイムアウトを設定すべきです。タイムアウトのない呼び出しは永久にハングする可能性があり、リクエストスロットやコネクション、ワーカースレッドを占有し続けてしまいます。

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

`TimeoutOptions` は `{ timeout: number; errorMessage?: string }` です（`utils/resilience.ts` を参照）。タイムアウトが発生すると、`withTimeout` は `name` が `'TimeoutError'` である `Error` で reject します（判定には `isTimeoutError(e)` を使用してください）。内部の期限タイマーは、入力の Promise が resolve または reject されると即座にクリアされるため、高速な呼び出しで不要なタイマーが残り続けることはありません。

背後の処理は自動的には**キャンセルされません**。下記の「キャンセル」を参照してください。

## `@Timeout` — デコレーター {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` は `Timeout` メソッドインターセプターをエクスポートしています。

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

メソッド本体をタイムアウトでラップします。`withTimeout` と同様、背後の処理自体はキャンセルしません。

## キャンセル {#cancellation}

背後の処理をキャンセルしないタイムアウトは、単に結果を*無視*するだけです。処理自体はリソースを保持したまま実行され続けます。協調的なキャンセルを行うには、`AbortSignal` を渡してください。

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

Abort をサポートしていないライブラリの場合、処理はバックグラウンドで完了するまで実行され続けます。それでもメソッド自体はタイムアウトエラーを返します。

## タイムアウト値の選び方 {#choosing-a-timeout}

タイムアウト値は、想定される正常系での最悪のレイテンシに余裕を加えた長さにする必要があります。

| 操作                           | 妥当な目安 |
| ------------------------------ | ---------- |
| キャッシュ参照                 | 100 ms     |
| クラスター内 RPC               | 1〜5 秒    |
| 外部 HTTP API                  | 5〜30 秒   |
| 長時間実行されるアップストリーム | 60 秒以上  |

短すぎると、正常な低速パスでも誤ってタイムアウトが発生します。
長すぎると、依存先がハングした際にリソースが枯渇します。

まず計測を行い、p99.9 × 2 の値をタイムアウトとして選択してください。

## カスケードタイムアウト {#cascading-timeouts}

呼び出しチェーン（自サービス → A → B → C）全体のタイムアウトは、チェーン上の*最小値*になります。内側の C のタイムアウトが 30 秒で自サービスのタイムアウトが 10 秒の場合、ユーザーには 10 秒でタイムアウトが返りますが、C はバックグラウンドでまだ動き続けます。

推奨パターン：期限（デッドライン）を下流へ伝播させてください。内側のタイムアウトは外側のタイムアウトよりある程度の余裕を持って短く設定します。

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

- **外部呼び出しにタイムアウトがない** — 分散システムにおける最も一般的な本番障害の原因です。
- **どこでも同じタイムアウト値を使う** — キャッシュ参照に 30 秒のタイムアウトは無意味であり、長時間のアップロードに 5 秒のタイムアウトは破綻します。操作の性質に合わせて設定してください。
- **タイムアウトはあるがキャンセルがない** — フレームワークは処理を返しても、背後の処理は実行され続け、リソースが蓄積します。アボートシグナルを使用してください。
- **`TimeoutError` をキャッチして処理を続行する** — タイムアウトした処理がバックグラウンドでそのまま完了する可能性があります。例外をキャッチして別経路を進むと、両方のパスが実行されて重複した副作用を引き起こすおそれがあります。

→ [レジリエンス概要](./overview.md) に戻る
