---
id: "ja/frontend/prism/http"
slug: "/ja/docs/frontend/prism/http"
title: "HTTP クライアント"
description: "型付き REST リクエスト、キャンセル処理、インターセプター、および明示的なリトライ。"
locale: "ja"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# HTTP クライアント {#http-client}

`@omnitron-dev/prism/http` は、一般的な HTTP API 向けに `createHttpClient` と共有インスタンス `http` を提供します。これは Netron RPC クライアントとは独立しています。REST エンドポイントやダウンロードにはこちらを使用し、名前付き RPC サービスには [Prism の Netron バインディング](./index.md#netron-integration--omnitron-devprismnetron)を使用してください。

## リクエストの実行 {#make-a-request}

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

結果は `data`、`status`、`statusText`、`headers`、および元の `config` を持つ `HttpResponse<T>` です。ジェネリクスは期待されるペイロードを表しますが、実行時に JSON を検証するわけではありません。信頼できないペイロードはアプリケーション境界で検証してください。

## リクエストインターフェース {#request-surface}

| メソッド | 引数 |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL およびオプションのリクエスト設定 |
| `post`, `put`, `patch` | URL、ボディ、およびオプションのリクエスト設定 |
| `request` | 完全な `HttpRequestConfig` |
| `extend` | マージされた設定で別のクライアントを作成する |
| `getConfig` | 現在のクライアント設定を読み取る |

クエリパラメーターには `params`、リクエストごとのヘッダーには `headers`、レスポンス形式には `json`、`text`、`blob`、`arraybuffer` を指定する `responseType` を使用します。`withCredentials` は Cookie 認証情報を制御します。認証情報がオリジンを跨ぐ場合は、サーバー側の CORS および CSRF ポリシーも設定してください。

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

`HttpError` は、オプションの `status`、`data`、`headers`、`cancelled`、`timeout` フィールドに加えて、リクエストの `config` を公開します。ネットワーク障害では HTTP ステータスが存在しない場合があります。これらのプロパティを読み取る前に、捕捉した値の型を絞り込んでください。

## インターセプターとリトライ {#interceptors-and-retries}

`addRequestInterceptor`、`addResponseInterceptor`、および `addErrorInterceptor` は解除関数を返します。長期間保持するインターセプターは一度だけ登録し、一時的なものは所有者が破棄される際に解除してください。

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

リトライ設定では `maxRetries`、`retryDelay`、および `retryCondition(error, attempt)` を指定できます。リトライポリシーは操作に応じて明示的に設定してください。決済や作成リクエストを再送すると、副作用が重複する可能性があります。そのようなリクエストを安全にリトライするには、べき等性キーとサーバー側のサポートが必要です。

このクライアントはトランスポート機構を提供するものであり、React キャッシュではありません。Netron のサーバーステートには [Netron クエリフック](../netron/react.md)を使用し、REST API については利用側のアプリケーションでキャッシュと無効化を管理してください。
