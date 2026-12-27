---
sidebar_position: 4
id: "ja/frontend/netron/transports"
slug: "/ja/docs/frontend/netron/transports"
title: "トランスポート"
description: "Netronのトランスポートを選択し、呼び出しのライフタイムを制限し、接続の復旧を監視します。"
locale: "ja"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# トランスポート {#transports}

呼び出すURLでサービスが公開しているトランスポートを選択します。ゲートウェイは、あるパスでHTTP RPCを提供し、別のパスでWebSocketアップグレードを提供できます。

| クライアント | 用途 | トランスポート選択 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 1つのバックエンドへのフレームワーク非依存のRPC | デフォルトで`http`、または明示的な`websocket` |
| `HttpClient` | 認証やカスタムミドルウェアを伴うHTTP RPC | HTTP |
| `WebSocketClient` | バイナリRPC、サーバー主導タスク、および再接続イベント | WebSocket |
| `createMultiBackendClient` | 個別のエンドポイントとポリシーを持つ複数のバックエンド | バックエンドごとに`http`または`websocket`を設定 |
| `NetronReactClient` | Reactのクエリ、ミューテーション、およびイベント購読 | `http`、`websocket`、またはReact固有の`auto` |

## HTTP {#http}

絶対ベースURLを指定します。ブラウザーのクライアントは`/netron/invoke`を付加し、JSON POSTを送信します。HTTPの`connect()`はクライアントをローカルで初期化します。サービスに到達可能かどうかを確認するには、許可された読み取り操作またはそのレディネスプローブを呼び出してください。

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### 呼び出しのライフタイムとリプレイ {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal`はローカルの制御状態であり、ワイヤーペイロードの一部にはなりません。キャンセルされると`signal.reason`でrejectされます。デッドラインは、トランスポートの試行、バックオフ、レスポンスボディのデコード、およびレスポンスミドルウェアを対象とします。デッドライン前にヘッダーが到着したレスポンスでも、ボディの読み取り中にタイムアウトする場合があります。キャンセルおよびデッドラインの期限切れは、ネットワークリトライや認証リフレッシュをトリガーしません。呼び出し元をアボートしても、すでにサーバーに受け入れられた操作はロールバックされません。

ネットワークリトライには、クライアントの`http.retry: true`と呼び出しの`idempotent: true`の**両方**が必要です。2つ目のオプションは操作に関する呼び出し側の表明であり、べき等性キーやサーバー側の重複排除保証ではありません。失敗した接続が応答を返さなかったという理由だけで、書き込み操作にこれを設定しないでください。書き込みをリトライする必要がある場合は、サーバー側のリプレイセマンティクスを備えたドメイン操作IDを使用してください。ダイレクトHTTPクライアントは、メソッド名からこのプロパティを推測しません。

固定のRPCエンドポイントには、`createClient`で`http.redirect`を使用するか、`HttpClient`に直接`redirect: 'error'`を渡します。
これにより、Fetchは別のアドレスへリクエストをリプレイする前にリダイレクトをrejectします。
これはパブリケーションボディおよびカスタム認証情報ヘッダーを保護します。複数のバックエンドを使用する場合は、このポリシーが必要なバックエンドに`http.redirect`を設定してください。このオプションを省略すると、デフォルトのFetchのリダイレクト動作が維持されます。

サービスクエリフックは、クエリのキャンセルシグナルを転送します。コンポーネントがアンマウントされても、ミューテーションは自動的にキャンセルされません。サーバー側の結果はすでにコミットされている可能性があるためです。

### HTTPワイヤーフォーマット {#http-wire-format}

ダイレクトブラウザートランスポートは、`/netron/invoke`にJSONをPOSTします。

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功した応答には、同じ`id`、`success: true`、および`data`が含まれます。
失敗した呼び出しには、`success: false`および構造化された`error`が含まれます。Titanは、RPCの受け付け前にHTTPトランスポートエラーでリクエストを拒否する場合もあります。クライアントは、その拒否と成功したRPCエンベロープを区別します。IDの不一致、不正な形式のエンベロープ、またはRPCの成功を含むHTTPエラーはrejectされます。アプリケーションペイロードには引き続き独自のランタイムスキーマが必要です。TypeScriptの戻り値型では、ネットワーク経由で受信したバイト列を検証できません。

## WebSocket {#websocket}

バイナリのNetron WebSocketリスナーのURLを使用します。呼び出しを発行する前に`connect()`をawaitしてください。これはNetronハンドシェイクを待機します。接続イベント、サービスディスカバリー、またはサーバー主導タスクハンドラーを使用する場合は、ダイレクトクライアントを使用します。

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

サービスディスカバリーは、接続されたサーバー上でサービスのワイヤー定義IDを解決します。これはオプトイン機能です。信頼できるエンドポイントに対してのみ有効にしてください。あるいは、既知の`serviceDefinitions`マップを指定します。サービスコントラクトで必要な場合は、`socket.onTask(name, handler)`で名前付きのサーバー主導タスクを登録してください。

### 再接続の動作 {#reconnect-behaviour}

自動再接続はデフォルトで有効です。基本リトライ間隔は1,000 msで、デフォルトの試行回数上限は`Infinity`です。通常のリトライではジッター付きの指数バックオフが使用され、デフォルトの基本値では上限は30秒です。クローズコード1012によって通知されるサーバー再起動の場合は、1〜3秒のジッター付き初期遅延が設定されます。`reconnecting`イベントは実際の遅延時間を公開します。有限の上限回数に達すると状態が`failed`になり、`reconnect-failed`が発行されます。明示的に`disconnect()`を呼び出すと、再接続ループが終了します。

ソケットが閉じられると、保留中の呼び出しはrejectされます。中断された書き込みについては、再送信する前に記録された結果を確認してください。イベントについては、Reactのサブスクリプションマネージャーが再接続後に購読済みの名前を再登録します。停止中に見逃したイベントは、サービスのカーソルまたは新しいスナップショットを使用して復旧してください。

## Reactにおけるトランスポート選択 {#react-transport-selection}

HTTPゲートウェイの背後にあるReactアプリケーションを含め、HTTP専用のAPIには`transport: 'http'`を使用します。WebSocket専用のサービスには`'websocket'`を使用します。

`NetronReactClient`のデフォルトは`'auto'`です。ブラウザーの`window`がない場合はHTTPを選択します。ブラウザーでは最初にWebSocketを開き、ハンドシェイクを待ってから、設定された同じURLでHTTPを初期化します。呼び出しは接続されたWebSocketを優先し、ソケットがダウンしている間は初期化済みのHTTPクライアントを使用できます。初回のWebSocket接続が失敗した場合、HTTPの初期化前に`connect()`がrejectされます。このモードでは、WebSocketアップグレードとHTTP RPCパスの両方を提供する絶対HTTP(S)ベースURLを指定してください。個別のエンドポイントを使用する場合は、各バックエンドを明示的に設定します。

## 接続状態とメトリクス {#connection-state-and-metrics}

ダイレクトブラウザークライアントは`getState()`および`getMetrics()`を公開しています。
接続状態は`disconnected`、`connecting`、`connected`、`reconnecting`、および`failed`です。`NetronProvider`内のReactコンポーネントは、`useNetronConnection()`から`state`、`error`、および`reconnect`を読み取れます。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

これらのカウンターはこのクライアントに属します。`avgLatency`はオプショナルであり、ミリ秒単位で測定されます。個別の読み取りにキャッシュや重複排除が必要な場合は、クエリキャッシュまたは[Fluent HTTPインターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)を使用してください。

## 関連項目 {#see-also}

- [HTTPおよびWebSocketクライアント](./browser.md)
- [認証とCookieトランスポート](./auth.md)
- [Reactサブスクリプション](./react.md)
- [マルチバックエンドルーティング](./multi-backend.md)
