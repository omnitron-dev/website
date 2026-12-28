---
sidebar_position: 4
id: "ja/frontend/netron/transports"
slug: "/ja/docs/frontend/netron/transports"
title: "トランスポート"
description: "Netron のトランスポートを選択し、呼び出しの有効期間を制限して接続復旧を監視します。"
locale: "ja"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# トランスポート {#transports}

呼び出し先の URL でサービスが公開しているトランスポートを選択します。ゲートウェイは、あるパスで HTTP RPC を提供し、別のパスで WebSocket アップグレードを提供する場合があります。

| クライアント | 用途 | トランスポートの選択 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 単一バックエンドに対するフレームワーク非依存の RPC | デフォルトは `http`、または明示的に `websocket` を指定 |
| `HttpClient` | 認証やカスタムミドルウェアを伴う HTTP RPC | HTTP |
| `WebSocketClient` | バイナリ RPC、サーバー主導タスク、再接続イベント | WebSocket |
| `createMultiBackendClient` | 個別のエンドポイントとポリシーを持つ複数バックエンド | バックエンドごとに `http` または `websocket` を設定 |
| `NetronReactClient` | React クエリ、ミューテーション、イベントサブスクリプション | `http`、`websocket`、または React 固有の `auto` |

## HTTP {#http}

絶対ベース URL を指定します。ブラウザーのクライアントは `/netron/invoke` を末尾に付加して JSON POST を送信します。HTTP の `connect()` はクライアントをローカルで初期化するだけです。サービスへ到達可能かどうかを確認するには、許可された読み取り操作またはレディネスプローブを呼び出してください。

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

### 呼び出しの有効期間とリプレイ {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` はローカルの制御状態であり、ワイヤーペイロードには含まれません。キャンセル時は `signal.reason` で reject されます。デッドラインはトランスポートの試行、バックオフ、レスポンスボディのデコード、およびレスポンスミドルウェアを対象とします。デッドライン前にヘッダーが到着したレスポンスでも、ボディの読み取り中にタイムアウトする場合があります。キャンセルやデッドライン切れによって、ネットワークリトライや認証リフレッシュがトリガーされることはありません。呼び出し元を中断しても、サーバー側ですでに受け付けられた操作はロールバックされません。

ネットワークリトライを行うには、クライアント側の `http.retry: true` と呼び出し側の `idempotent: true` の**両方**が必要です。2 つ目のオプションはその操作に関する呼び出し側の表明であり、べき等性キーやサーバー側の重複排除保証ではありません。接続失敗で応答が返らなかったという理由だけで、書き込み操作にこのオプションを設定しないでください。書き込み操作のリトライが必要な場合は、サーバー側のリプレイセマンティクスを備えたドメイン操作 ID を使用してください。ダイレクト HTTP クライアントはメソッド名からこの性質を推論しません。

固定の RPC エンドポイントでは、`createClient` で `http.redirect` を使用するか、`HttpClient` に `redirect: 'error'` を直接渡してください。これにより Fetch は別のアドレスへリクエストを再送する前にリダイレクトを拒否します。これはパブリケーションのボディやカスタム認証ヘッダーを保護します。複数のバックエンドを使用する場合は、このポリシーが必要なバックエンドに `http.redirect` を設定してください。このオプションを省略すると、Fetch のデフォルトのリダイレクト動作が維持されます。

サービスのクエリフックはクエリのキャンセルシグナルを転送します。コンポーネントのアンマウントによってミューテーションが自動的にキャンセルされることはありません。サーバー側の結果がすでにコミットされている可能性があるためです。

### HTTP ワイヤーフォーマット {#http-wire-format}

ダイレクトブラウザートランスポートは `/netron/invoke` へ JSON を POST します。

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功した応答には、同じ `id`、`success: true`、および `data` が含まれます。失敗した呼び出しには `success: false` と構造化された `error` が含まれます。Titan は RPC の受付前に HTTP トランスポートエラーでリクエストを拒否することもあります。クライアントはその拒否と成功した RPC エンベロープを区別します。ID の不一致、不正な形式のエンベロープ、または RPC の成功を含む HTTP 失敗は拒否されます。アプリケーションのペイロードには依然として独自のランタイムスキーマが必要です。TypeScript の戻り値型だけでは、ネットワーク経由で受信したバイト列を検証することはできません。

## WebSocket {#websocket}

バイナリ Netron WebSocket リスナーの URL を指定します。呼び出しを発行する前に `connect()` を待機してください。これにより Netron ハンドシェイクの完了を待ちます。接続イベント、サービスディスカバリー、またはサーバー主導タスクハンドラーを使用する場合は、ダイレクトクライアントを使用してください。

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

サービスディスカバリーは、接続先サーバー上でサービスのワイヤー定義 ID を解決します。これはオプトイン機能であるため、信頼できるエンドポイントに対してのみ有効にしてください。あるいは、既知の `serviceDefinitions` マップを指定することもできます。サービスコントラクトで必要な場合は、`socket.onTask(name, handler)` で名前付きのサーバー主導タスクを登録してください。

### 再接続の挙動 {#reconnect-behaviour}

自動再接続はデフォルトで有効です。基本リトライ間隔は 1,000 ms で、デフォルトの試行回数上限は `Infinity` です。通常のリトライではジッター付きの指数バックオフが使用され、デフォルトの基本値では最大 30 秒に制限されます。クローズコード 1012 で通知されるサーバー再起動の場合は、初期遅延として 1〜3 秒のジッター付き遅延が適用されます。`reconnecting` イベントで実際の遅延時間を取得できます。有限の試行回数上限を使い切ると状態は `failed` になり、`reconnect-failed` が発火します。明示的に `disconnect()` を呼び出すと再接続ループは終了します。

ソケットが閉じられると、保留中の呼び出しは reject されます。中断された書き込みについては、再送信する前に記録された結果を確認してください。イベントについては、React サブスクリプションマネージャーが再接続後に購読済みの名前を再登録します。障害中に見逃したイベントは、サービスのカーソルまたは新しいスナップショットを使用して復旧してください。

ダイレクトクライアントクラスは、`@omnitron-dev/netron-browser/client/http` および `@omnitron-dev/netron-browser/client/websocket` から個別にインポートすることもできます。

### マルチタブ WebSocket リーダー選出 {#multi-tab-leader-election}

複数の開いたタブ間でブラウザープロファイルごとに 1 つの共有 WebSocket を維持するには、`@omnitron-dev/netron-browser` の `createLeaderElection` を使用します（`createWebLocksAdapter` と `createBroadcastChannelAdapter`、またはテスト時に注入可能な `ILeaderLock` / `ILeaderChannel` アダプターによって支えられており、Web Locks と BroadcastChannel のどちらも利用できない場合は `LeaderElectionUnavailableError` をスローします）。

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

リーダータブが閉じられるか `dispose()` を呼び出すと、ブラウザーは Web Lock を解放し、次に待機しているタブを自動的にリーダーへ昇格させます。

## React トランスポートの選択 {#react-transport-selection}

HTTP ゲートウェイの背後にある React アプリケーションを含め、HTTP 専用 API には `transport: 'http'` を使用します。WebSocket 専用サービスには `'websocket'` を使用してください。

`NetronReactClient` のデフォルトは `'auto'` です。ブラウザーの `window` がない場合は HTTP を選択します。ブラウザー上では最初に WebSocket を開き、ハンドシェイクを待ってから、同じ設定済み URL で HTTP を初期化します。呼び出しでは接続済みの WebSocket が優先され、ソケットがダウンしている間は初期化済みの HTTP クライアントを使用できます。最初の WebSocket 接続に失敗した場合、`connect()` は HTTP の初期化前に reject されます。このモードでは、WebSocket アップグレードと HTTP RPC パスの両方を提供する絶対 HTTP(S) ベース URL を指定してください。エンドポイントが分かれている場合は、各バックエンドを明示的に設定してください。

## 接続状態とメトリクス {#connection-state-and-metrics}

ダイレクトブラウザークライアントは `getState()` と `getMetrics()` を公開しています。接続状態は `disconnected`、`connecting`、`connected`、`reconnecting`、`failed` です。`NetronProvider` 内の React コンポーネントは、`useNetronConnection()` から `state`、`error`、`reconnect` を読み取ることができます。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

これらのカウンターはこのクライアントに属します。`avgLatency` はオプションであり、ミリ秒単位で計測されます。個別の読み取りにキャッシュや重複排除が必要な場合は、クエリキャッシュまたは[Fluent HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)を使用してください。

## 関連項目 {#see-also}

- [HTTP および WebSocket クライアント](./browser.md)
- [認証と Cookie トランスポート](./auth.md)
- [React サブスクリプション](./react.md)
- [マルチバックエンドルーティング](./multi-backend.md)
