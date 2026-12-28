---
id: "ja/frontend/prism/http"
slug: "/ja/docs/frontend/prism/http"
title: "HTTP クライアント"
description: "型付きの REST リクエスト、キャンセル処理、インターセプター、および明示的なリトライ。"
locale: "ja"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# HTTP クライアント {#http-client}

`@omnitron-dev/prism/http` は、通常の HTTP API 向けに `createHttpClient` と共有の `http` インスタンスを提供します。これは Netron RPC クライアントとは別の機能です。REST エンドポイントやダウンロードにはこちらを使用し、名前付き RPC サービスには [Prism の Netron バインディング](./index.md#netron-integration--omnitron-devprismnetron) を使用してください。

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

結果は `HttpResponse<T>` となり、`data`、`status`、`statusText`、`headers`、および元の `config` を持ちます。ジェネリクスは期待されるペイロードの型を表すものであり、実行時に JSON を検証するわけではありません。信頼できないペイロードはアプリケーションの境界で検証してください。

## リクエストの API {#request-surface}

| メソッド | 引数 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL および任意のリクエスト設定 |
| `post`, `put`, `patch` | URL、ボディ、および任意のリクエスト設定 |
| `request` | 完全な `HttpRequestConfig` |
| `extend` | マージされた設定で別のクライアントを作成します |
| `getConfig` | 現在のクライアント設定を読み取ります |

クエリパラメーターには `params`、リクエストごとのヘッダーには `headers`、`json`・`text`・`blob`・`arraybuffer` の指定には `responseType` を使用します。`withCredentials` は Cookie 認証情報を制御します。認証情報がオリジンをまたぐ場合は、サーバー側の CORS および CSRF ポリシーもあわせて設定してください。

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

`HttpError` は、任意の `status`、`data`、`headers`、`cancelled`、および `timeout` フィールドに加えて、リクエストの `config` を公開します。ネットワーク障害では HTTP ステータスが存在しない場合があります。これらのプロパティを読み取る前に、キャッチした値を型で絞り込んでください。

## インターセプターとリトライ {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor`、および `addErrorInterceptor` は解除用の関数を返します。長期的なインターセプターは一度だけ登録し、一時的なものは所有者が破棄される際に解除してください。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

リトライ設定では、`maxRetries`（デフォルトは `0`）、`retryDelay`（デフォルトは指数バックオフ `Math.min(1000 * 2 ** attempt, 30_000)` ms）、および `retryCondition(error, attempt)`（デフォルトではネットワークエラー、`5xx`、`429` をリトライし、キャンセルまたはタイムアウトしたリクエストは決してリトライしません）を受け付けます。デフォルトのリクエスト `timeout` は `30_000` ms です。リトライポリシーは操作に応じて明示的に設定してください。決済や作成のリクエストを再実行すると、副作用が重複する可能性があります。そのようなリクエストを安全にリトライするには、べき等キーとサーバー側のサポートが必要です。

このクライアントが提供するのはトランスポート機構であり、React キャッシュではありません。Netron のサーバーステートには [Netron クエリフック](../netron/react.md) を使用するか、REST API のキャッシュと無効化は利用側のアプリケーションで管理してください。
