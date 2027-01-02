---
sidebar_position: 4
id: "ja/frontend/netron/transports"
slug: "/ja/docs/frontend/netron/transports"
title: "トランスポート"
description: "Netron のトランスポートを選択し、呼び出しの有効期間を制限し、接続の回復を監視します。"
locale: "ja"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# トランスポート {#transports}

呼び出し先の URL でサービスが公開しているトランスポートを選択します。ゲートウェイは、あるパスで HTTP RPC を提供し、別のパスで WebSocket アップグレードを提供することができます。

| クライアント | 用途 | トランスポート選択 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 1 つのバックエンドへのフレームワーク非依存の RPC | デフォルトは `http`、または明示的に `websocket` |
| `HttpClient` | 認証またはカスタムミドルウェアを伴う HTTP RPC | HTTP |
| `WebSocketClient` | バイナリ RPC、サーバー主導のタスク、再接続イベント | WebSocket |
| `createMultiBackendClient` | 個別のエンドポイントとポリシーを持つ複数のバックエンド | バックエンドごとに `http` または `websocket` を設定 |
| `NetronReactClient` | React クエリ、ミューテーション、イベント購読 | `http`、`websocket`、または React 固有の `auto` |

## HTTP {#http}

絶対ベース URL を指定します。ブラウザー側クライアントは `/netron/invoke` を末尾に付与し、JSON POST を送信します。HTTP の `connect()` はクライアントをローカルで初期化します。サービスへ到達可能かを確認するには、許可された読み取り操作または Readiness プローブを呼び出してください。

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

`signal` はローカルの制御状態であり、ワイヤーペイロードには決して含まれません。キャンセル時は `signal.reason` でリジェクトされます。呼び出しの期限は **`PRE_REQUEST` ミドルウェアの前**に開始され（ミドルウェアは `ctx.request.timeout` を短縮できますが、タイマーをリセットまたは延長することはできません）、`PRE_REQUEST`、WebSocket ディスカバリー、トランスポート試行、バックオフ、レスポンスボディのデコード、および `POST_RESPONSE` ミドルウェアのすべてをカバーします。期限前にヘッダーが到着したレスポンスであっても、ボディの読み取り中にタイムアウトする場合があります。`HttpClient` で `disconnect()` を呼び出すか、`WebSocketClient` をクローズまたは切断すると、アクティブな呼び出しとキューに入っている呼び出しがすべて中断されるため、代替の接続上で再開されることはありません。キャンセルおよび期限切れでは、ネットワークリトライや認証リフレッシュはトリガーされません。呼び出し元で中断しても、すでにサーバーに受理された操作はロールバックされません。

ネットワークリトライには、クライアントの `http.retry: true` と呼び出しの `idempotent: true` の**両方**が必要です。2 つ目のオプションは操作に対する呼び出し元の表明であり、べき等キーやサーバー側の重複排除を保証するものではありません。接続失敗によって応答が返らなかったというだけの理由で、書き込み操作にこれを設定しないでください。書き込みをリトライする必要がある場合は、サーバー側のリプレイセマンティクスを備えたドメイン操作 ID を使用してください。ダイレクト HTTP クライアントは、メソッド名からこの性質を推論しません。

固定の RPC エンドポイントに対しては、`createClient` で `http.redirect` を使用するか、`HttpClient` に `redirect: 'error'` を直接渡してください。これにより Fetch は別のアドレスへリクエストを再送する前にリダイレクトを拒否します。これは公開ボディやカスタム認証ヘッダーを保護します。複数のバックエンドがある場合は、このポリシーを必要とするバックエンドに `http.redirect` を設定してください。このオプションを省略すると、デフォルトの Fetch のリダイレクト動作が維持されます。

サービスクエリフックはクエリのキャンセルシグナルを転送します。コンポーネントがアンマウントされても、ミューテーションは自動的にキャンセルされません。サーバー側の結果がすでにコミットされている可能性があるためです。

### HTTP ワイヤーフォーマット {#http-wire-format}

ダイレクトブラウザートランスポートは `/netron/invoke` に JSON を POST します。

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功時の応答には、同じ `id`、`success: true`、および `data` が含まれます。失敗した呼び出しには、`success: false` と構造化された `error` が含まれます。Titan またはアップストリームゲートウェイは、RPC 受け入れ前に相関のない HTTP `429`/`503` 拒否（`id`/`data`/`result` を持たない `{ success: false, error: { code, message, details? } }`、または `id`/`success`/`data`/`result` を持たない Titan のフラットな `error: true`）によってリクエストを拒否することもあり、その場合は `Retry-After` を `HttpRefusalError.retryAfterMs` として保持します。ID の不一致、混在・不正なエンベロープ、または RPC 成功を含む HTTP エラーは、`InvalidResponseError` でリジェクトされます。アプリケーションのペイロードには依然として独自のランタイムスキーマが必要です。TypeScript の戻り値型では、ネットワーク経由で受信したバイト列を検証することはできません。

## WebSocket {#websocket}

バイナリ Netron WebSocket リスナーの URL を使用します。呼び出しを発行する前に `connect()` を await してください。`connect()` は Netron ハンドシェイクの完了を待機します。接続イベント、サービスディスカバリー、またはサーバー主導のタスクハンドラーにはダイレクトクライアントを使用してください。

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

サービスディスカバリーは、接続先サーバー上のサービスのワイヤー定義 ID を解決します。これはオプトイン機能です。信頼できるエンドポイントに対してのみ有効にしてください。あるいは、既知の `serviceDefinitions` マップを指定することもできます。サービスコントラクトで必要な場合は、`socket.onTask(name, handler)` で名前付きのサーバー主導タスクを登録してください。`discoverServices()` は並行するルックアップを自動 `invoke()` ディスカバリーと統合し、`clearDiscoveryCache()` や再接続時には保留中のルックアップを破棄します（遅延した応答は `ConnectionError` でリジェクトされます）。呼び出しで古い定義（stale definition）エラーが発生した場合、`WebSocketClient` はキャッシュされた `defId` をクリアし、**`options.idempotent === true` の場合に限り**同じ呼び出し内で自動再ディスカバリーとリトライを実行します。べき等でない呼び出しでは、キャッシュされた定義を無効化してエラーを再スローします。

`isConnected()` が `true` になり、`'connect'` イベントが発行されるのは、Netron ハンドシェイクが完了した後のみです。ソケットリスナーは現在のソケットインスタンスに厳密に紐付けられているため、破棄またはクローズされたソケットからのコールバックやタスク応答は無視されます。

ピアツーピアの WebSocket 接続では、`WebSocketPeer.connect()` はデフォルトで `netronHandshake: true` を有効にします（`connectTimeout` 内のテキストまたは小さなバイナリ UTF-8 の `{ type: 'id' }` / `{ type: 'client-id' }` グリーティングを含みます。生の `WebSocketConnection` は `netronHandshake` のデフォルトが `false` であり、再接続前に `CLOSING` 状態のソケットをクローズし、keep-alive の pong を `keepAlivePingId` で厳密に照合します）。`WebSocketPeer` は `set`、`get`、`call`、`query_interface`、`invalidate_cache` を Titan の位置配列ワイヤーフォーマットで送信し、`subscribe` / `unsubscribe` / 受信 `emit` タスクを共有の `RemoteSubscriptions` に委譲し、`invalidateDefinitionCache(pattern)` または切断時に定義キャッシュとディスカバリーサービスエントリ／エイリアスの両方を削除します。

### 再接続の動作 {#reconnect-behaviour}

自動再接続はデフォルトで有効になっています。基本のリトライ間隔は 1,000 ms で、デフォルトの試行回数上限は `Infinity` です。通常のリトライではジッター付きの指数バックオフが使用され、デフォルトの基本値では上限が 30 秒に抑えられます。クローズコード 1012 によって通知されたサーバー再起動では、1〜3 秒の初期ジッター付き遅延が適用されます。`reconnecting` イベントで実際の遅延時間を確認できます。有限の上限回数に達すると状態が `failed` に設定され、`reconnect-failed` が発行されます。明示的に `disconnect()` を呼び出すと再接続ループは終了します。

クローズされたソケットは保留中の呼び出しをリジェクトします。中断された書き込みについては、再送信する前に記録された結果を確認してください。イベントについては、React サブスクリプションマネージャーが再接続後に購読済みのイベント名を再登録します。接続断の間に見逃したイベントは、サービスのカーソルまたは新しいスナップショットを使用して復元してください。

ダイレクトクライアントクラスは、`@omnitron-dev/netron-browser/client/http` および `@omnitron-dev/netron-browser/client/websocket` から個別にインポートすることもできます。

### マルチタブ WebSocket リーダー選出 {#multi-tab-leader-election}

開いている複数のタブ間でブラウザープロファイルごとに 1 つの共有 WebSocket を維持するには、`@omnitron-dev/netron-browser` の `createLeaderElection` を使用します（`createWebLocksAdapter` および `createBroadcastChannelAdapter`、またはテスト用の注入可能な `ILeaderLock` / `ILeaderChannel` アダプターによって支えられており、Web Locks と BroadcastChannel のどちらも利用できない場合は、`fallback: 'single-tab'` をオプトインしない限り `LeaderElectionUnavailableError` をスローします。オプトインした場合は、ローカルのマイクロタスクによる自己配信を行う `mode: 'single-tab'` で実行されます）。

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

このハンドルは `mode`（`'coordinated' | 'single-tab'`）と `leaderStatus`（`LeaderStatus`: `'unknown' | 'alive' | 'stale'`）を公開し、生存確認が Web Lock の所有権を奪うことのないよう専用のハートビート制御チャネルを使用します。`pagehide` またはドキュメントの `freeze` が発生すると、タブは Web Lock を解放し（キューに入っている `ILeaderLock.acquire(..., signal)` を中断し）、非表示または凍結されている間は `broadcast`/配信を一時停止して、`pageshow`/`resume` 時に再参加します。リーダータブが閉じられるか `dispose()` を呼び出すと、ブラウザーは Web Lock を解放し、待機中の次のタブを自動的に昇格させます。

## React トランスポートの選択 {#react-transport-selection}

HTTP ゲートウェイの背後にある React アプリケーションなど、HTTP のみの API には `transport: 'http'` を使用してください。WebSocket のみのサービスには `'websocket'` を使用してください。

`NetronReactClient` のデフォルトは `'auto'` です。ブラウザーの `window` がない場合は HTTP を選択します。ブラウザー上では最初に WebSocket を開き、ハンドシェイクを待ってから、同じ設定 URL で HTTP を初期化します。呼び出しは接続済みの WebSocket を優先し、ソケットが切断されている間は初期化済みの HTTP クライアントを使用できます。初期 WebSocket 接続に失敗した場合、`connect()` は HTTP の初期化前にリジェクトされます。このモードでは、WebSocket アップグレードと HTTP RPC パスの両方を提供する絶対 HTTP(S) ベース URL を指定してください。エンドポイントが分かれている場合は、各バックエンドを明示的に設定してください。

## 接続状態とメトリクス {#connection-state-and-metrics}

ダイレクトブラウザークライアントは `getState()` と `getMetrics()` を公開しています。接続状態は `disconnected`、`connecting`、`connected`、`reconnecting`、`failed` です。`NetronProvider` 内の React コンポーネントは、`useNetronConnection()` から `state`、`error`、`reconnect` を読み取ることができます。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

これらのカウンターはこのクライアントに属します。`avgLatency` はオプションであり、ミリ秒単位で測定されます。個別の読み取りでキャッシュや重複排除が必要な場合は、クエリキャッシュまたは [fluent HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) を使用してください。

## 関連項目 {#see-also}

- [HTTP および WebSocket クライアント](./browser.md)
- [認証と Cookie トランスポート](./auth.md)
- [React サブスクリプション](./react.md)
- [マルチバックエンドルーティング](./multi-backend.md)
