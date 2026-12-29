---
sidebar_position: 4
id: "ja/frontend/netron/transports"
slug: "/ja/docs/frontend/netron/transports"
title: "トランスポート"
description: "Netron のトランスポートを選択し、呼び出しの有効期間を制限して、接続の復旧を監視します。"
locale: "ja"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# トランスポート {#transports}

呼び出し先の URL でサービスが公開しているトランスポートを選択します。ゲートウェイでは、あるパスで HTTP RPC を提供し、別のパスで WebSocket アップグレードを提供することができます。

| クライアント | 用途 | トランスポート選択 |
| --- | --- | --- |
| `createClient` / `NetronClient` | 単一バックエンド向けのフレームワーク非依存 RPC | デフォルトでは `http`、または明示的に `websocket` |
| `HttpClient` | 認証またはカスタムミドルウェアを伴う HTTP RPC | HTTP |
| `WebSocketClient` | バイナリ RPC、サーバー主導タスク、および再接続イベント | WebSocket |
| `createMultiBackendClient` | 個別のエンドポイントとポリシーを持つ複数のバックエンド | バックエンドごとに `http` または `websocket` を設定 |
| `NetronReactClient` | React のクエリ、ミューテーション、およびイベント購読 | `http`、`websocket`、または React 固有の `auto` |

## HTTP {#http}

絶対ベース URL を指定します。ブラウザーのクライアントは `/netron/invoke` を末尾に付与し、JSON POST を送信します。HTTP の `connect()` はクライアントをローカルで初期化します。サービスに到達可能かどうかを確認するには、許可された読み取り操作またはレディネスプローブを呼び出してください。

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

`signal` はローカルの制御状態であり、ワイヤペイロードの一部には決してなりません。キャンセルされると `signal.reason` で reject されます。呼び出しのデッドラインは **`PRE_REQUEST` ミドルウェアの前** に開始され（ミドルウェアは `ctx.request.timeout` を短縮できますが、タイマーをリセットしたり延長したりすることはできません）、`PRE_REQUEST`、WebSocket ディスカバリ、トランスポートの試行、バックオフ、レスポンスボディのデコード、および `POST_RESPONSE` ミドルウェアをカバーします。デッドライン前にヘッダーが到着したレスポンスであっても、ボディの読み取り中にタイムアウトする可能性があります。`HttpClient` で `disconnect()` を呼び出すか、`WebSocketClient` をクローズまたは切断すると、進行中およびキューに入っているすべての呼び出しが中止され、代替の接続上で再開されることはありません。キャンセルおよびデッドラインの期限切れでは、ネットワークリトライや認証のリフレッシュはトリガーされません。呼び出し元を中止しても、サーバーによってすでに受け入れられた操作はロールバックされません。

ネットワークリトライには、クライアントの `http.retry: true` と呼び出しの `idempotent: true` の**両方**が必要です。後者のオプションは、その操作に関する呼び出し側の表明であり、べき等性キーやサーバー側の重複排除を保証するものではありません。接続に失敗して応答が返らなかったというだけの理由で、書き込み操作にこのオプションを設定しないでください。書き込みをリトライする必要がある場合は、サーバー側でリプレイセマンティクスを持つドメイン操作 ID を使用してください。ダイレクト HTTP クライアントは、メソッド名からこの性質を推論しません。

固定の RPC エンドポイントに対しては、`createClient` で `http.redirect` を使用するか、`HttpClient` に `redirect: 'error'` を直接渡してください。これにより、別のアドレスへリクエストをリプレイする前に Fetch がリダイレクトを reject します。これにより、公開ボディやカスタム認証情報ヘッダーが保護されます。複数のバックエンドを使用する場合は、このポリシーを必要とするバックエンドに `http.redirect` を設定してください。このオプションを省略すると、デフォルトの Fetch のリダイレクト動作が維持されます。

サービスクエリフックは、クエリのキャンセルシグナルを転送します。コンポーネントがアンマウントされても、ミューテーションは自動的にキャンセルされません。サーバー側の結果がすでにコミットされている可能性があるためです。

### HTTP ワイヤフォーマット {#http-wire-format}

ダイレクトブラウザートランスポートは、`/netron/invoke` に JSON を POST します。

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

成功した応答には、同じ `id`、`success: true`、および `data` が含まれます。失敗した呼び出しには、`success: false` と構造化された `error` が含まれます。Titan は RPC の受け入れ前に HTTP トランスポートエラーでリクエストを拒否する場合もあります。クライアントは、その拒否と成功した RPC エンベロープを区別します。一致しない ID、不正な形式のエンベロープ、または RPC 成功を含む HTTP 失敗は reject されます。アプリケーションのペイロードには依然として独自のランタイムスキーマが必要であり、TypeScript の戻り値型ではネットワーク経由で受信したバイト列を検証できません。

## WebSocket {#websocket}

バイナリ Netron WebSocket リスナーの URL を指定します。呼び出しを発行する前に `connect()` を await してください。これにより Netron ハンドシェイクを待機します。接続イベント、サービスディスカバリ、またはサーバー主導タスクハンドラーを使用する場合は、ダイレクトクライアントを使用してください。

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

サービスディスカバリは、接続されたサーバー上でサービスのワイヤ定義 ID を解決します。これはオプトイン機能です。信頼されたエンドポイントに対してのみ有効にしてください。あるいは、既知の `serviceDefinitions` マップを指定することもできます。サービスコントラクトで必要な場合は、`socket.onTask(name, handler)` で名前付きのサーバー主導タスクを登録してください。`discoverServices()` は並行するルックアップを自動 `invoke()` ディスカバリと統合しますが、`clearDiscoveredDefinitions()` および再接続によって保留中のルックアップは破棄されます（遅延した応答は `ConnectionError` で reject されます）。呼び出しで古い定義エラーが発生した場合、`WebSocketClient` はキャッシュされた `defId` をクリアし、**`options.idempotent === true` の場合にのみ**同じ呼び出し内で自動再ディスカバリとリトライを実行します。べき等でない呼び出しでは、キャッシュされた定義を無効化してそのまま再スローします。

Netron ハンドシェイクが完了した後にのみ、`isConnected()` が `true` になり、`'connect'` が送出されます。ソケットリスナーは現在のソケットインスタンスに厳密にバインドされるため、破棄またはクローズされたソケットからのコールバックやタスク応答は無視されます。

### 再接続の動作 {#reconnect-behaviour}

自動再接続はデフォルトで有効になっています。基本リトライ間隔は 1,000 ms で、デフォルトの試行回数上限は `Infinity` です。通常のリトライではジッター付きの指数バックオフが使用され、デフォルトの基本間隔では最大 30 秒に制限されます。クローズコード 1012 で通知されるサーバー再起動では、1〜3 秒のジッター付き初回遅延が適用されます。`reconnecting` イベントは実際の遅延を公開します。有限の試行回数上限に達すると、状態は `failed` になり、`reconnect-failed` が送出されます。明示的に `disconnect()` を呼び出すと、再接続ループが終了します。

ソケットがクローズされると、保留中の呼び出しは reject されます。中断された書き込みについては、再送信する前に記録された結果を確認してください。イベントについては、再接続後に React 購読マネージャーが購読済みの名前を再登録します。停止中に見逃したイベントは、サービスのカーソルまたは新しいスナップショットを使用して復旧してください。

ダイレクトクライアントクラスは、`@omnitron-dev/netron-browser/client/http` および `@omnitron-dev/netron-browser/client/websocket` から個別にインポートすることもできます。

### マルチタブ WebSocket リーダー選出 {#multi-tab-leader-election}

開いている複数のタブ間でブラウザープロファイルごとに 1 つの共有 WebSocket を維持するには、`@omnitron-dev/netron-browser` の `createLeaderElection` を使用します（`createWebLocksAdapter` と `createBroadcastChannelAdapter`、またはテスト時に注入可能な `ILeaderLock` / `ILeaderChannel` アダプターによって実装されており、Web Locks と BroadcastChannel のどちらも存在しない場合は `LeaderElectionUnavailableError` をスローします）。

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

リーダータブが閉じられるか `dispose()` を呼び出すと、ブラウザーは Web Lock を解放し、待機中の次のタブを自動的に昇格させます。

## React トランスポートの選択 {#react-transport-selection}

HTTP ゲートウェイの背後にある React アプリケーションを含め、HTTP のみの API には `transport: 'http'` を使用してください。WebSocket のみのサービスには `'websocket'` を使用してください。

`NetronReactClient` のデフォルトは `'auto'` です。ブラウザーの `window` がない場合は HTTP を選択します。ブラウザーでは最初に WebSocket を開き、ハンドシェイクを待機してから、同じ設定 URL で HTTP を初期化します。呼び出しは接続済みの WebSocket を優先し、ソケットがダウンしている間は初期化済みの HTTP クライアントを使用できます。最初の WebSocket 接続に失敗した場合、`connect()` は HTTP の初期化前に reject されます。このモードでは、WebSocket アップグレードと HTTP RPC パスの両方を提供する絶対 HTTP(S) ベース URL を指定してください。エンドポイントが別々の場合は、各バックエンドを明示的に設定してください。

## 接続状態とメトリクス {#connection-state-and-metrics}

ダイレクトブラウザークライアントは `getState()` と `getMetrics()` を公開しています。接続状態は `disconnected`、`connecting`、`connected`、`reconnecting`、および `failed` です。`NetronProvider` 内の React コンポーネントは、`useNetronConnection()` から `state`、`error`、および `reconnect` を読み取ることができます。

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

これらのカウンターはこのクライアントに属します。`avgLatency` はオプションであり、ミリ秒単位で測定されます。個別の読み取りでキャッシュや重複排除が必要な場合は、クエリキャッシュまたは [fluent HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)を使用してください。

## 関連項目 {#see-also}

- [HTTP および WebSocket クライアント](./browser.md)
- [認証および Cookie トランスポート](./auth.md)
- [React サブスクリプション](./react.md)
- [マルチバックエンドルーティング](./multi-backend.md)
