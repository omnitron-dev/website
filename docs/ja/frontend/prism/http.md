---
id: "ja/frontend/prism/http"
slug: "/ja/docs/frontend/prism/http"
title: "HTTP クライアント"
description: "型付きの REST リクエスト、キャンセル処理、インターセプター、明示的なリトライ。"
locale: "ja"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# HTTP クライアント {#http-client}

`@omnitron-dev/prism/http` は、一般的な HTTP API 向けに `createHttpClient` と共有の `http` インスタンスを提供します。これは Netron RPC クライアントとは独立しています。REST エンドポイントやダウンロードにはこちらを使用し、名前付き RPC サービスには[Prism の Netron バインディング](./index.md#netron-integration--omnitron-devprismnetron)を使用してください。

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

結果は `HttpResponse<T>` であり、`data`、`status`、`statusText`、`headers`（小文字キーに正規化）、および元の `config` を持ちます。ジェネリック型は期待されるペイロードを表しますが、実行時に JSON を検証するわけではありません。信頼できないペイロードはアプリケーション境界で検証してください。

リクエストの `data` は常に `JSON.stringify` でシリアライズされます。`FormData`、`Blob`、`URLSearchParams`、および生の文字列ボディはそのままでは渡されません（マルチパートアップロードやバイナリのリクエストボディにはネイティブの `fetch` を使用してください）。`Content-Type: application/json` の自動チェックでは小文字の `headers['content-type']` が検証されます。`responseType` が `'json'` の場合、読み取り不能または非 JSON のレスポンスボディは、HTTP ステータスを保持した `HttpError` で拒否されるようになりました（暗黙的に `data: null` を返したり、2xx レスポンスを再試行したりすることはありません）。

## リクエストのインターフェース {#request-surface}

| メソッド | 引数 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL と省略可能なリクエスト設定 |
| `post`, `put`, `patch` | URL、ボディ、および省略可能なリクエスト設定 |
| `request` | 完全な `HttpRequestConfig` |
| `extend` | マージされた設定を持つ別のクライアントを作成 |
| `getConfig` | 現在のクライアント設定を読み取り |

`createHttpClient` は `baseUrl`、`headers`、`timeout`（デフォルト `30_000` ms）、`retry`、`withCredentials`（デフォルト `false`、`credentials: 'same-origin'` にマッピング）、および初期の `requestInterceptors`、`responseInterceptors`、`errorInterceptors` を受け取ります。リクエストごとの設定（`HttpRequestConfig`）では、クエリパラメーター用の `params`、`headers`、`responseType`（`json`、`text`、`blob`、または `arraybuffer`）、`rawResponse`（レスポンスのパースをスキップ）、および `tags`（呼び出し元のメタデータ）を追加できます。`withCredentials: true` でオリジンをまたぐ場合は、サーバー側の CORS および CSRF ポリシーを適切に設定してください。`extend()` は親の現在のインターセプターをスナップショットし、`headers` を浅くマージします（ネストされた `retry` オプションのディープマージは行いません）。

## 破棄時の処理キャンセル {#cancel-work-on-disposal}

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

`HttpError` は実行時クラスではなく TypeScript インターフェースであり（キャッチした値は `err instanceof Error && err.name === 'HttpError'` で絞り込んでください）、省略可能な `status`、`statusText`、`data`、`headers`、`cancelled`、`timeout` フィールドに加えて、リクエストの `config` を公開します。`signal` と `timeout` はどちらも、レスポンスボディの読み取り中およびリトライのバックオフ待機中も有効のまま維持されます。ネットワーク障害には HTTP ステータスが含まれない場合があります。これらのプロパティを読み取る前に、キャッチした値の型を絞り込んでください。

## インターセプターとリトライ {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor`、および `addErrorInterceptor` は削除用関数を返します。長期間有効なインターセプターは一度だけ登録し、一時的なものはその所有者が破棄される際に削除してください。リクエストインターセプターはリトライ試行のたびに再実行されます。エラーインターセプターはリトライ回数を使い切った後にのみ実行され、常に再スローします（リカバリー用のレスポンスで置き換えることはできません）。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

リトライ設定では `maxRetries`（デフォルト `0`）、`retryDelay`（デフォルトは指数バックオフ `Math.min(1000 * 2 ** attempt, 30_000)` ms）、および `retryCondition(error, attempt)` を指定できます。リトライが有効な場合、デフォルトの `retryCondition` はネットワークエラー、`5xx`、および `429` に対して**安全な HTTP メソッド（`GET`、`HEAD`、`OPTIONS`）のみ**をリトライします（キャンセル済みまたはタイムアウトしたリクエスト、2xx のボディパース失敗、レスポンスインターセプターの失敗はリトライしません）。書き込み系メソッド（`POST`、`PUT`、`PATCH`、`DELETE`）を安全に再実行するには、呼び出し元による明示的な `retryCondition` とサーバー側のべき等性サポートが必要です。デフォルトのリクエスト `timeout` は `30_000` ms です。

このクライアントが提供するのはトランスポート機構であり、React キャッシュではありません。Netron サーバーの状態管理には[Netron クエリフック](../netron/react.md)を使用するか、REST API のキャッシュと無効化については利用側アプリケーションで管理してください。
