---
id: "ja/frontend/prism/http"
slug: "/ja/docs/frontend/prism/http"
title: "HTTP クライアント"
description: "型付き REST リクエスト、キャンセル、インターセプター、明示的なリトライ。"
locale: "ja"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# HTTP クライアント {#http-client}

`@omnitron-dev/prism/http` は、一般的な HTTP API 向けに `createHttpClient` と共有の `http` インスタンスを提供します。これは Netron RPC クライアントとは別のものです。REST エンドポイントやダウンロードにはこちらを使用し、名前付き RPC サービスには [Prism の Netron バインディング](./index.md#netron-integration--omnitron-devprismnetron)を使用してください。

## リクエストを送信する {#make-a-request}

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

戻り値は、`data`、`status`、`statusText`、`headers`（小文字のキーに正規化済み）、および元の `config` を持つ `HttpResponse<T>` です。ジェネリック型は期待されるペイロードの型を表すものであり、実行時に JSON を検証するものではありません。信頼できないペイロードはアプリケーション境界で検証してください。

リクエストの `data` は常に `JSON.stringify` でシリアライズされます。`FormData`、`Blob`、`URLSearchParams`、および生の文字列ボディはそのまま渡されません（マルチパートアップロードやバイナリのリクエストボディにはネイティブの `fetch` を使用してください）。`Content-Type: application/json` の自動チェックでは小文字の `headers['content-type']` が確認されます。`responseType` が `'json'` の場合、読み取れないレスポンスボディや JSON ではないレスポンスボディは、HTTP ステータスを保持した `HttpError` で reject されるようになりました（暗黙的に `data: null` を返したり、2xx レスポンスを再実行したりすることはありません）。

## リクエストインターフェース {#request-surface}

| メソッド | 引数 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL および任意のリクエスト設定 |
| `post`, `put`, `patch` | URL、ボディ、および任意のリクエスト設定 |
| `request` | 完全な `HttpRequestConfig` |
| `extend` | マージされた設定を持つ別のクライアントを作成 |
| `getConfig` | 現在のクライアント設定を読み取り |

`createHttpClient` は、`baseUrl`、`headers`、`timeout`（デフォルト `30_000` ms）、`retry`、`withCredentials`（デフォルト `false`、`credentials: 'same-origin'` にマッピング）、および初期の `requestInterceptors`、`responseInterceptors`、`errorInterceptors` を受け取ります。リクエスト単位の設定（`HttpRequestConfig`）では、クエリパラメーター用の `params`、`headers`、`responseType`（`json`、`text`、`blob`、または `arraybuffer`）、`rawResponse`（レスポンスのパースをスキップ）、および `tags`（呼び出し元メタデータ）を追加できます。`withCredentials: true` がオリジンをまたぐ場合は、常にサーバーの CORS および CSRF ポリシーを設定してください。`extend()` は親クライアントの現在のインターセプターのスナップショットを作成し、`headers` をシャローマージします（ネストされた `retry` オプションのディープマージは行いません）。

## 破棄時に処理をキャンセルする {#cancel-work-on-disposal}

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

`HttpError` は実行時のクラスではなく TypeScript のインターフェースであり（catch した値は `err instanceof Error && err.name === 'HttpError'` で型を絞り込んでください）、任意の `status`、`statusText`、`data`、`headers`、`cancelled`、`timeout` フィールドに加えて、リクエストの `config` を公開します。`timeout` は各試行ごとに適用され（`fetch` とレスポンスボディの読み取りを対象とし、リトライのバックオフ待機前にクリアされます）、一方で `signal` はレスポンスボディの読み取りおよびリトライのバックオフ待機を通じて有効なまま維持されます。ネットワーク障害では HTTP ステータスが存在しない場合があります。これらのプロパティを読み取る前に、catch した値の型を絞り込んでください。

## インターセプターとリトライ {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor`、および `addErrorInterceptor` は解除関数を返します。長期間有効なインターセプターは一度だけ登録し、一時的なものは所有者が破棄される際に解除してください。リクエストインターセプターはリトライの各試行で再実行されます。エラーインターセプターはすべてのリトライを使い切った後にのみ実行され、常にエラーを再スローします（リカバリー用のレスポンスを代わりに返すことはできません）。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

リトライ設定では、`maxRetries`（デフォルト `0`）、`retryDelay`（デフォルトは指数バックオフ `Math.min(1000 * 2 ** attempt, 30_000)` ms）、および `retryCondition(error, attempt)` を指定できます。リトライが有効な場合、デフォルトの `retryCondition` はネットワークエラー、`5xx`、および `429` の際に**安全な HTTP メソッド（`GET`、`HEAD`、`OPTIONS`）のみ**をリトライします（キャンセルされたリクエスト、タイムアウトしたリクエスト、2xx レスポンスのボディパース失敗、およびレスポンスインターセプターの失敗はリトライしません）。書き込み系メソッド（`POST`、`PUT`、`PATCH`、`DELETE`）を安全に再実行するには、呼び出し側で明示的な `retryCondition` を指定し、サーバー側でべき等性をサポートしている必要があります。デフォルトのリクエスト `timeout` は `30_000` ms です。

このクライアントが提供するのはトランスポート機構であり、React のキャッシュではありません。Netron サーバーの状態管理には [Netron クエリフック](../netron/react.md)を使用し、REST API のキャッシュと無効化は利用側のアプリケーションで管理してください。
