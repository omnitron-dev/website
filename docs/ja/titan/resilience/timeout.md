---
sidebar_position: 4
id: "ja/titan/resilience/timeout"
slug: "/ja/docs/titan/resilience/timeout"
title: "タイムアウト"
description: "境界のある呼び出し — すべての外部依存関係には期限が必要です。"
locale: "ja"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# タイムアウト {#timeout}

外部依存関係へのすべての呼び出しにはタイムアウトを設定すべきです。タイムアウトのない呼び出しは永久にハングし、リクエストスロット、コネクション、ワーカースレッドを占有し続ける可能性があります。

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

`TimeoutOptions` は `{ timeout: number; errorMessage?: string }` です（`utils/resilience.ts` を参照してください。一致するタイムアウトエラーを手動で構築するには `createTimeoutError(operation, timeoutMs)` を使用します）。タイムアウトが発生すると、`withTimeout` は `name` が `'TimeoutError'` の `Error` で reject します（`e instanceof Error && isTimeoutError(e)` で確認できます）。内部の期限タイマーは、入力の Promise が resolve または reject されると即座にクリアされるため、高速な呼び出しで未処理のタイマーが残り続けることはありません。

基礎となる操作は**自動的にキャンセルされません** — 下記の「キャンセル」を参照してください。

## `@Timeout` — デコレーター {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` は `Timeout` メソッドインターセプターをエクスポートしています（デフォルトは `ms: 5_000` で、期限切れ時に `@omnitron-dev/titan/decorators` の `TimeoutError` クラスをスローします）。

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

メソッド本体をタイムアウトでラップします。`withTimeout` と同様に、基礎となる操作はキャンセルしません。

## キャンセル {#cancellation}

基礎となる操作をキャンセルしないタイムアウトは、単に結果を*無視*するだけです — 操作はリソースを保持したまま実行を続けます。協調的なキャンセルを行うには、`AbortSignal` を渡してください。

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

アボートをサポートしていないライブラリの場合、操作はバックグラウンドで完了するまで実行されます。いずれにせよ、メソッドはタイムアウトエラーを返します。

## タイムアウト値の選択 {#choosing-a-timeout}

タイムアウトは、想定される最悪の正常レイテンシにマージンを加えた値より長く設定する必要があります。

| 操作 | 妥当な範囲 |
| --- | --- |
| キャッシュルックアップ | 100 ms |
| クラスター内 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 長時間実行されるアップストリーム | 60 s+ |

短すぎると → 正常な低速パスで誤ったタイムアウトが多発します。
長すぎると → 依存先がハングした際にリソースが枯渇します。

まず計測を行い、p99.9 × 2 程度のタイムアウトを選択してください。

## カスケードタイムアウト {#cascading-timeouts}

チェーン（自サービス → A → B → C）全体のタイムアウトは、チェーン上の*最小値*になります。内側の C のタイムアウトが 30 秒で、自サービスのタイムアウトが 10 秒の場合、ユーザーには 10 秒で結果が返りますが、バックグラウンドでは C がまだ実行され続けます。

パターン：期限（デッドライン）を下流に伝播させます。内側のタイムアウトは、ある程度のマージンを持って外側より短く設定してください。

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
- **どこでも同じタイムアウトを使う。** キャッシュルックアップに 30 秒のタイムアウトは意味がなく、長時間のアップロードに 5 秒のタイムアウトでは破綻します。操作に合わせて調整してください。
- **タイムアウトは設定するがキャンセルしない。** フレームワークはエラーを返しますが、操作は実行され続けます。リソースが蓄積していくため、アボートシグナルを使用してください。
- **`TimeoutError` をキャッチして処理を続行する。** タイムアウトした操作はバックグラウンドで完了する可能性があります。エラーをキャッチして続行すると、両方のパスが実行されて重複した副作用が発生するおそれがあります。

→ [レジリエンス概要](./overview.md) に戻る。
