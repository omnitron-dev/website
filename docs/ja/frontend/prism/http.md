---
id: "ja/frontend/prism/http"
slug: "/ja/docs/frontend/prism/http"
title: "HTTPクライアント"
description: "型付きRESTリクエスト、キャンセル処理、インターセプター、および明示的なリトライ機能。"
locale: "ja"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# HTTPクライアント {#http-client}

`@omnitron-dev/prism/http` は、通常の HTTP API 向けに `createHttpClient` と共有インスタンス `http` を提供します。これは Netron RPC クライアントとは独立しています。REST エンドポイントやダウンロードにはこれを使用し、名前付き RPC サービスには [Prism の Netron バインディング](./index.md#netron-integration--omnitron-devprismnetron) を使用してください。

## リクエストの送信 {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

結果は `HttpResponse<T>` となり、`data`、`status`、`statusText`、`headers`（キーは小文字に正規化されます）、および元の `config` を含みます。ジェネリクスは期待されるペイロードの型を表すものであり、実行時に JSON を検証するわけではありません。信頼できないペイロードはアプリケーション境界で検証してください。

リクエストの `data` は常に `JSON.stringify` でシリアライズされます。`FormData`、`Blob`、`URLSearchParams`、および生の文字列ボディはそのまま渡されません（マルチパートアップロードやバイナリのリクエストボディにはネイティブの `fetch` を使用してください）。自動の `Content-Type: application/json` チェックでは小文字の `headers['content-type']` が検査されます。`responseType` が `'json'` の場合、JSON ではないレスポンスボディは例外をスローせず、`data: null` として暗黙的に解決されます。

## リクエスト API {#request-surface}

| メソッド | 引数 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL とオプションのリクエスト設定 |
| `post`, `put`, `patch` | URL、ボディ、およびオプションのリクエスト設定 |
| `request` | 完全な `HttpRequestConfig` |
| `extend` | 設定をマージした別のクライアントを作成します |
| `getConfig` | 現在のクライアント設定を読み取ります |

`createHttpClient` は `baseUrl`、`headers`、`timeout`（デフォルトは `30_000` ミリ秒）、`retry`、`withCredentials`（デフォルトは `false` で、`credentials: 'same-origin'` にマッピングされます）、および初期の `requestInterceptors`、`responseInterceptors`、`errorInterceptors` を受け取ります。リクエスト単位の設定（`HttpRequestConfig`）では、クエリパラメーター用の `params`、`headers`、`responseType`（`json`、`text`、`blob`、または `arraybuffer`）、`rawResponse`（レスポンスのパースをスキップ）、および `tags`（呼び出し元メタデータ）を追加できます。`withCredentials: true` でオリジンを跨ぐ場合は、必ずサーバー側の CORS および CSRF ポリシーを設定してください。`extend()` は親クライアントの現在のインターセプターのスナップショットを取得し、`headers` をシャローマージします（ネストされた `retry` オプションのディープマージは行いません）。

## 破棄時の処理のキャンセル {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` は実行時クラスではなく TypeScript のインターフェースであり（キャッチした値は `err instanceof Error && err.name === 'HttpError'` で絞り込みます）、オプションの `status`、`statusText`、`data`、`headers`、`cancelled`、`timeout` フィールド、およびリクエストの `config` を公開します。ネットワーク障害では HTTP ステータスが存在しない場合があります。これらのプロパティを読み取る前に、キャッチした値の型を絞り込んでください。

## インターセプターとリトライ {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor`、および `addErrorInterceptor` は解除関数を返します。長期間使用するインターセプターは一度だけ登録し、一時的なものは所有者が破棄される際に解除してください。リクエストインターセプターはリトライの試行ごとに再実行されます。エラーインターセプターはすべてのリトライを使い切った後にのみ実行され、常にエラーを再スローします（リカバリー用のレスポンスで置き換えることはできません）。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

リトライ設定では、`maxRetries`（デフォルトは `0`）、`retryDelay`（デフォルトは指数バックオフ `Math.min(1000 * 2 ** attempt, 30_000)` ミリ秒）、および `retryCondition(error, attempt)`（デフォルトではネットワークエラー、`5xx`、`429` をリトライし、キャンセル済みまたはタイムアウトしたリクエストはリトライしません）を指定できます。デフォルトのリクエスト `timeout` は `30_000` ミリ秒です。リトライポリシーは操作に合わせて明示的に設定してください。決済や作成リクエストを再実行すると、副作用が重複する可能性があります。このようなリクエストを安全にリトライするには、べき等性キーとサーバー側のサポートが必要です。

このクライアントはトランスポート機構を提供するものであり、React のキャッシュではありません。Netron サーバーの状態管理には [Netron クエリフック](../netron/react.md) を使用するか、REST API のキャッシュと無効化については利用側のアプリケーションで管理してください。
