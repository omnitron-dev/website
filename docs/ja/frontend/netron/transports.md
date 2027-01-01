---
sidebar_position: 4
id: "ja/frontend/netron/transports"
slug: "/ja/docs/frontend/netron/transports"
title: "トランスポート"
description: "Netron トランスポートを選択し、呼び出しのライフタイムに制限を設定して、接続の復旧を監視します。"
locale: "ja"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# トランスポート {#transports}

呼び出し先の URL でサービスが公開しているトランスポートを選択します。ゲートウェイでは、あるパスで HTTP RPC を提供し、別のパスで WebSocket アップグレードを提供する構成も可能です。

| クライアント | 用途 | トランスポートの選択 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 単一バックエンドに対するフレームワーク非依存の RPC | デフォルトは `http`、または明示的に `websocket` を指定 |
| `HttpClient` | 認証やカスタムミドルウェアを伴う HTTP RPC | HTTP |
| `WebSocketClient` | バイナリ RPC、サーバー主導タスク、再接続イベント | WebSocket |
| `createMultiBackendClient` | 個別のエンドポイントとポリシーを持つ複数のバックエンド | バックエンドごとに `http` または `websocket` を設定 |
| `NetronReactClient` | React のクエリ、ミューテーション、イベント購読 | `http`、`websocket`、または React 専用の `auto` |

## HTTP {#http}

絶対ベース URL を指定します。ブラウザーのクライアントは `/netron/invoke` を末尾に付加し、JSON の POST リクエストを送信します。HTTP の `connect()` はクライアントをローカルで初期化します。サービスに到達可能かどうかを確認するには、許可されている読み取り処理またはレディネスプローブを呼び出します。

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

`signal` はローカルの制御状態であり、ワイヤーペイロードの一部にはなりません。キャンセルされると `signal.reason` で拒否されます。呼び出しの期限（デッドライン）は **`PRE_REQUEST` ミドルウェアの前**に開始され（ミドルウェアは `ctx.request.timeout` を短縮できますが、タイマーをリセットしたり延長したりはできません）、`PRE_REQUEST`、WebSocket ディスカバリー、トランスポートの試行、バックオフ、レスポンスボディのデコード、`POST_RESPONSE` ミドルウェアまでを網羅します。期限前にヘッダーが到着したレスポンスであっても、ボディの読み取り中にタイムアウトすることがあります。`HttpClient` で `disconnect()` を呼び出すか、`WebSocketClient` をクローズ／切断すると、実行中およびキューに入っているすべての呼び出しが中断され、代替接続で再開されることはありません。キャンセルおよび期限切れでは、ネットワークリトライや認証リフレッシュはトリガーされません。呼び出し元を中断しても、サーバー側で既に受け付けられた操作はロールバックされません。

ネットワークリトライを行うには、クライアントの `http.retry: true` と呼び出し側の `idempotent: true` の**両方**が必要です。2 つ目のオプションは操作に対する呼び出し元の表明であり、べき等性キーやサーバー側の重複排除を保証するものではありません。接続失敗によって応答が返らなかったという理由だけで、書き込み操作にこのオプションを設定しないでください。書き込み操作をリトライする必要がある場合は、サーバー側でリプレイセマンティクスを持つドメイン操作 ID を使用してください。ダイレクト HTTP クライアントは、メソッド名からこの性質を推測することはありません。

固定の RPC エンドポイントには、`createClient` で `http.redirect` を使用するか、`HttpClient` に `redirect: 'error'` を直接渡してください。これにより、リクエストを別のアドレスでリプレイする前に Fetch がリダイレクトを拒否します。これは公開ボディやカスタム認証ヘッダーの保護に役立ちます。複数のバックエンドを使用する場合は、このポリシーを必要とするバックエンドに `http.redirect` を設定してください。このオプションを省略すると、デフォルトの Fetch リダイレクト動作が維持されます。

サービスクエリフックはクエリのキャンセルシグナルを転送します。コンポーネントがアンマウントされてもミューテーションは自動的にキャンセルされません。サーバー側の結果が既にコミットされている可能性があるためです。

### HTTP ワイヤーフォーマット {#http-wire-format}

ダイレクトブラウザートランスポートは `/netron/invoke` に JSON を POST します。

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功した応答には、同じ `id`、`success: true`、および `data` が含まれます。失敗した呼び出しには `success: false` と構造化された `error` が含まれます。また、Titan または上流のゲートウェイは、RPC の受け付け前に相関 ID のない HTTP `429`/`503` 拒否応答（`id`/`data`/`result` を持たない `{ success: false, error: { code, message, details? } }`、または `id`/`success`/`data`/`result` を持たない Titan のフラットな `error: true`）でリクエストを拒否する場合があり、その際 `Retry-After` は `HttpRefusalError.retryAfterMs` として保持されます。ID の不一致、混在または不正な形式のエンベロープ、あるいは RPC 成功を含む HTTP 失敗応答は `InvalidResponseError` として拒否されます。アプリケーションのペイロードには独自のランタイムスキーマが必要です。TypeScript の戻り値型だけでは、ネットワーク経由で受信したバイト列を検証することはできません。

## WebSocket {#websocket}

バイナリ Netron WebSocket リスナーの URL を指定します。呼び出しを発行する前に `connect()` を待機（await）してください。これにより Netron ハンドシェイクの完了を待ちます。接続イベント、サービスディスカバリー、またはサーバー主導のタスクハンドラーを使用する場合は、ダイレクトクライアントを使用してください。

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

サービスディスカバリーは、接続されたサーバー上でサービスのワイヤー定義 ID を解決します。これはオプトイン機能であるため、信頼できるエンドポイントに対してのみ有効にしてください。あるいは、既知の `serviceDefinitions` マップを指定することもできます。サービスコントラクトで必要な場合は、`socket.onTask(name, handler)` で名前付きのサーバー主導タスクを登録してください。`discoverServices()` は並行するルックアップを自動 `invoke()` ディスカバリーと統合（コアレス）し、`clearDiscoveredDefinitions()` や再接続は保留中のルックアップを破棄します（遅延して届いた応答は `ConnectionError` で拒否されます）。呼び出しで古い定義エラーが発生した場合、`WebSocketClient` はキャッシュされた `defId` をクリアし、**`options.idempotent === true` の場合に限り**、同じ呼び出し内で自動的に再ディスカバリーとリトライを実行します。べき等でない呼び出しでは、キャッシュされた定義を無効化してエラーを再スローします。

Netron ハンドシェイクが完了した後にのみ、`isConnected()` が `true` になり、`'connect'` イベントが発行されます。ソケットリスナーは現在のソケットインスタンスに厳密にバインドされているため、破棄またはクローズされたソケットからのコールバックやタスク応答は無視されます。

ピアツーピアの WebSocket 接続では、`WebSocketPeer.connect()` はデフォルトで `netronHandshake: true` を有効にします（`connectTimeout` 内にテキストまたは小さなバイナリ UTF-8 の `{ type: 'id' }` / `{ type: 'client-id' }` グリーティングを処理します。生の `WebSocketConnection` ではデフォルトの `netronHandshake` が `false` であり、再接続前に `CLOSING` 状態のソケットをクローズし、キープアライブ pong を `keepAlivePingId` で厳密に照合します）。`WebSocketPeer` は `set`、`get`、`call`、`query_interface`、`invalidate_cache` を Titan の位置配列ワイヤーフォーマットで送信し、`subscribe`/`unsubscribe`/着信 `emit` タスクを共有の `RemoteSubscriptions` に委譲し、`invalidateDefinitionCache(pattern)` または切断時に定義キャッシュとディスカバリーサービスのエントリ／エイリアスの両方を破棄します。

### 再接続の動作 {#reconnect-behaviour}

自動再接続はデフォルトで有効になっています。基本リトライ間隔は 1,000 ms、デフォルトの試行回数上限は `Infinity` です。通常のリトライではジッター付きの指数バックオフが使用され、デフォルトの基本値では上限 30 秒となります。クローズコード 1012 で通知されるサーバー再起動の場合、初回は 1〜3 秒のジッター付き遅延が適用されます。`reconnecting` イベントで実際の遅延時間が公開されます。有限の試行回数上限に達すると状態が `failed` になり、`reconnect-failed` が発行されます。明示的に `disconnect()` を呼び出すと再接続ループは終了します。

ソケットがクローズされると、保留中の呼び出しは拒否されます。中断された書き込みについては、再送信する前に記録された結果を確認してください。イベントについては、React サブスクリプションマネージャーが再接続後に購読済みのイベント名を再登録します。停止中に見逃したイベントは、サービスのカーソルまたは新しいスナップショットを使用して復旧してください。

ダイレクトクライアントクラスは、`@omnitron-dev/netron-browser/client/http` および `@omnitron-dev/netron-browser/client/websocket` から個別にインポートすることもできます。

### マルチタブ WebSocket リーダー選出 {#multi-tab-leader-election}

開いている複数のタブ間でブラウザープロファイルごとに 1 つの共有 WebSocket を維持するには、`@omnitron-dev/netron-browser` の `createLeaderElection` を使用します（`createWebLocksAdapter` と `createBroadcastChannelAdapter` によって支えられており、テストでは `ILeaderLock` / `ILeaderChannel` アダプターを注入可能です。Web Locks と BroadcastChannel のいずれも存在しない場合は `LeaderElectionUnavailableError` をスローしますが、`fallback: 'single-tab'` をオプトインすると、ローカルのマイクロタスク自己配信を用いて `mode: 'single-tab'` で動作します）。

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

ハンドルは `mode`（`'coordinated' | 'single-tab'`）と `leaderStatus`（`LeaderStatus`: `'unknown' | 'alive' | 'stale'`）を公開し、死活監視によって Web Lock の所有権が奪われないよう、独立したハートビート制御チャネルを使用します。`pagehide` またはドキュメントの `freeze` 時に、タブは Web Lock を解放し（キューに入っている `ILeaderLock.acquire(..., signal)` を中断し）、非表示または凍結中は `broadcast`/配信を一時停止して、`pageshow`/`resume` で再参加します。リーダータブが閉じられるか `dispose()` を呼び出すと、ブラウザーは Web Lock を解放し、待機中の次のタブを自動的に昇格させます。

## React でのトランスポート選択 {#react-transport-selection}

HTTP ゲートウェイの背後にある React アプリケーションなど、HTTP のみの API には `transport: 'http'` を使用します。WebSocket のみのサービスには `'websocket'` を使用します。

`NetronReactClient` のデフォルトは `'auto'` です。ブラウザーの `window` がない場合は HTTP を選択します。ブラウザー内では最初に WebSocket を開き、ハンドシェイクを待ってから、同じ設定済み URL で HTTP を初期化します。呼び出しは接続済みの WebSocket を優先し、ソケットがダウンしている間は初期化済みの HTTP クライアントを使用できます。初回の WebSocket 接続に失敗した場合、HTTP の初期化前に `connect()` が拒否されます。このモードを使用するには、WebSocket アップグレードと HTTP RPC パスの両方を処理する絶対 HTTP(S) ベース URL を指定してください。エンドポイントが分かれている場合は、各バックエンドを明示的に設定してください。

## 接続状態とメトリクス {#connection-state-and-metrics}

ダイレクトブラウザークライアントは `getState()` と `getMetrics()` を公開しています。接続状態には `disconnected`、`connecting`、`connected`、`reconnecting`、`failed` があります。`NetronProvider` 内の React コンポーネントは、`useNetronConnection()` から `state`、`error`、`reconnect` を読み取ることができます。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

これらのカウンターはこのクライアントに属します。`avgLatency` はオプションであり、ミリ秒単位で計測されます。個別の読み取りにキャッシュや重複排除が必要な場合は、クエリキャッシュまたは[流暢な HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)を使用してください。

## 関連項目 {#see-also}

- [HTTP および WebSocket クライアント](./browser.md)
- [認証と Cookie トランスポート](./auth.md)
- [React サブスクリプション](./react.md)
- [マルチバックエンドルーティング](./multi-backend.md)
