---
sidebar_position: 2
id: "ja/titan/netron/transports"
slug: "/ja/docs/titan/netron/transports"
title: "トランスポート"
description: "HTTP、WebSocket、TCP、Unix — 選択方法と設定方法を解説します。"
locale: "ja"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# トランスポート {#transports}

トランスポートは Netron が通信に使用するワイヤプロトコルです。4 種類が組み込まれており、それぞれオプトインで利用できます。同じ `@Service` クラスに対して、バインドしたどのトランスポートからでも、同じ呼び出し規約、呼び出し認可、エラーマッピングで到達できます（HTTP ではさらに `MiddlewarePipeline` が実行されます）。

## 4 種類のトランスポート {#the-four-transports}

| トランスポート | 適した用途 | レイテンシ | スループット | ストリーミング |
| ---------- | --------------------------------------------------- | ------- | --------- | --------- |
| HTTP | ブラウザー、REST 連携、リバースプロキシ環境 | 中 | 低〜中 | 不可 |
| WebSocket | ブラウザーでのサブスクリプション、永続的なクライアントセッション | 低 | 高 | 可 |
| TCP | クラスター内のサービス間通信 | 最低 | 最高 | 可 |
| Unix | サイドカー、CLI ↔ デーモン、低オーバーヘッドのローカル IPC | 最低 | 最高 | 可 |

## トランスポートの設定 {#configuring-transports}

アプリケーションの `Netron` インスタンスに、**起動前**にトランスポートを登録します。`registerTransportServer` はサーバー設定を保存し、`app.start()` が登録されたリスナーを起動します。

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` は、トランスポートキー、サーバーラベル、および `options` オブジェクト（`{ host?, port?, path?, … }`）を受け取ります。起動したトランスポートのみがバインドされます。制限のない公開サービスは、バインドされた各トランスポート経由で到達可能です。リモート公開範囲を制限するには、サービス宣言またはメンバー宣言で指定します。

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

有効な公開範囲は、サービス側の制限とメンバー側の制限の積集合です。`transports` を省略すると制限は追加されず、`[]` を指定するとすべてのリモートトランスポートが拒否されます。`ws` は `websocket` に正規化されます。カスタムトランスポートでは、リスナーラベルではなく実装の `name` を使用します。無効な宣言は公開時に失敗します。制限を指定してもリスナーが起動されることはなく、認証や権限の代わりにもなりません。

サーバーが受信トランスポートを決定します。リクエストヘッダーや RPC 引数で別のトランスポート識別子を選択することはできません。HTTP 呼び出しとバッチ、永続的なメソッド呼び出し、プロパティ操作はすべて同じ境界を強制します。ディスカバリー、OpenAPI、および返されるネストされたサービスインターフェースには対応する公開範囲が表示され、既知のサービス名や定義 ID を呼び出してもバイパスできません。信頼されたプロセス内呼び出しはローカル操作のまま維持されます。

トランスポート制限によってインターフェースディスカバリーが拒否された場合、クライアントには未知のサービスと同じサービス未検出（service-not-found）レスポンスが返されます。サーバーはリクエストされたサービス、ピア ID、実際の受信トランスポートを含む警告をログに記録するため、運用担当者は呼び出し元にプライベートサービスの存在を明かすことなく、拒否されたルートと未公開のサービスを区別できます。

転送された定義には任意のトランスポート制限が含まれます。ゲートウェイがこれらを緩和することはできません。これらのフィールドを持たない古いパブリッシャーからの定義は、トランスポートによる制限を受けないままとなります。リモート転送には、明示的な[ゲートウェイ ACL](./authentication.md#forwarding-through-a-gateway)も必要です。

## 用途に応じた選択基準 {#when-to-choose-what}

### HTTP {#http}

次のような場合に HTTP を選択します。

- ブラウザーからサービスを直接呼び出す場合（ストリーミングや長寿命のセッションが必要な場合のみ WebSocket を使用します）。
- クライアントとサーバーの間にリバースプロキシ（NGINX、Cloud Load Balancer、K8s Ingress）がある場合。HTTP/1.1 は特別な設定なしでこれらを通過できます。
- curl でデバッグ可能なエンドポイントが必要な場合。

コスト：呼び出しごとの HTTP フレーミングのオーバーヘッド（約 50〜200 µs）が発生します。人が操作するトラフィックでは無視できますが、サービス間のホットパスでは大きくなります。Node.js では、`HttpNativeServer` は `AbortController` を `res.once('close', ...)` にバインドし（ボディの読み取り中にクライアントが切断した場合、ステータス `499` でレートリミッターを確定させます）、ボディのない `Request` インスタンスをクローンせずに再利用します。また、小さな HTTP `200` `application/json` `/netron/invoke` レスポンス（`<= 4096` 文字、`content-encoding` なし）は Web `ReadableStream` でラップせず、バックプレッシャーのドレイン処理付きで `ServerResponse` に直接書き込みます。

### WebSocket {#websocket}

次のような場合に WebSocket を選択します。

- サーバープッシュ（サブスクリプション、長寿命のイベント）が必要な場合。
- 永続的なセッション（接続ごとに 1 回認証をセットアップし、多数の呼び出しで再利用する）が必要な場合。
- ブラウザーからの呼び出しあたりのオーバーヘッドを低く抑えたい場合。

コスト：サーバー上の接続状態。WebSocket はステートフルであるため、Pod ごとの接続数上限が適用されます。

### TCP {#tcp}

次のような場合に TCP を選択します。

- プライベートネットワーク背後のクラスター内でのサーバー間通信を行う場合。
- 可能な限り低いレイテンシが必要な場合。
- リバースプロキシが不要な場合（TCP はほとんどの HTTP 専用プロキシを通過できません）。

コスト：ピアのペアごとに 1 本の永続的な TCP 接続が必要です。RPC 呼び出しはその接続上で多重化されるため、追加のコネクションプールは不要です。

### Unix ソケット {#unix-sockets}

次のような場合に Unix を選択します。

- 同一ホスト上の 2 つのプロセス間で通信する必要がある場合（サイドカーパターン、CLI ↔ デーモン）。
- ファイルシステムのパーミッションによる OS レベルのアクセス制御を行いたい場合。
- TCP/TLS のオーバーヘッドをゼロにしたい場合。

制限事項：同一ホスト内のみに限定されます。Omnitron CLI はローカルのスーパーバイザーとの通信に Unix ソケットを使用しています。

## トランスポートオプション — 共通 {#transport-options--common}

すべてのトランスポートは共通の `TransportOptions` ベース（`netron/transport/types.ts`）を拡張します。よく使用されるフィールドは次のとおりです。

| オプション | デフォルト | 効果 |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path` | — | リッスン先（サーバーの `options` で設定） |
| `host` | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP) | バインドするインターフェース |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | 受信パケットの絶対上限（デコード前にチェック） |
| `connectTimeout` | `10_000` | クライアントおよびサーバーでのトランスポート確立とピア挨拶（peer greeting）の期限 |
| `requestTimeout` | `5_000`（ベース）；`HttpNativeServer` では `30_000`（`0` で無効） | リクエストごとのタイムアウト |
| `streamTimeout` | `60_000`（`NetronOptions` 上） | アイドルストリームのタイムアウト（`NetronReadableStream` はトランスポートごとの `TransportOptions` ではなく `NetronOptions.streamTimeout` を読み取ります） |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | キープアライブ設定オブジェクト |
| `compression` | `false` | メッセージ圧縮を有効にする |

トランスポート固有のオプションはその上に重ねて設定します。

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（Nagle アルゴリズムを無効化）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例：`'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

統一された `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` オプションは**存在しません**。これらの名前は実在しないため、上記の実際のオプションを使用してください。

## HTTP と WebSocket 間でリクエストバジェットを共有する {#share-a-request-budget-across-http-and-websocket}

プロセスごとに 1 つのリミッターを作成し、同じクライアントを処理するリスナーに同じオブジェクトを渡します。クライアントキーは両方のトランスポート間で 1 つの固定ウィンドウを共有します。リミッターにはすべてのクライアントを対象とした固定ウィンドウもあります。各ウィンドウは最初に受け入れられたリクエストで開始され、`windowMs` 後にリセットされます。

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP はボディを読み取る前に 1 単位を予約します。N 回の呼び出しを含むバッチでは、最初のハンドラーが実行される前にさらに N−1 単位が必要です。バッチが残り許容数を超える場合でも、受信リクエスト自体はカウントされ、ハンドラーは 1 つも実行されません。WebSocket を開くとき、および呼び出しやタスクを開始するときは、それぞれ 1 単位を消費します。ウィンドウが満杯になった場合でも、すでに実行中（in-flight）のリクエストに対するレスポンスは完了できます。

デフォルトのキーはリモートソケットアドレスです。`trustProxy` は、通常のリクエストおよびアップグレード時に転送ヘッダーを上書きする信頼されたプロキシ経由でのみ到達可能なリスナーでのみ有効にしてください。上限に達した HTTP リクエストまたはアップグレードは `429` と秒単位の `Retry-After` を受け取ります（`HttpClient` はこれを `retryAfterMs` にパースし、2 回目のディスパッチは発行しません。共有の `RetryManager` デフォルトポリシーでは、書き込みをコミットした後にハンドラーが `429` を返す可能性があるため、HTTP `429` を自動リトライする前に `idempotent: true` が必要です）。クライアントごとのウィンドウとグローバルウィンドウの両方が同時に上限に達した場合、リミッターはどちらのバジェットも消費せずに拒否を `clientRefusals` に 1 回カウントし、`limit: maxRequests` を報告し、`retryAfter` が両方のウィンドウをカバーするように `resetAt = Math.max(client.resetAt, global.resetAt)` を計算します。

`requestLimiter.getStats()` を呼び出すと、`totals` 配下のライブの許可集計 `{ admitted, refunded, clientRefusals, globalRefusals }` を確認できます（作成時、または 4 つのカウンターすべてを `0` にリセットする最後の `destroy()` 以降に許可／返金されたコスト単位および拒否回数をカウントします）。確立された WebSocket 上では、呼び出し元は Netron のレート制限エラーを受け取ります。次のフレームを配信できないストリーム、または拒否が保留中のまま送信を続けるピアは、WebSocket コード 1013 でクローズされます。このクローズには上限付きの再接続バックオフで対処してください。オプションの `whitelist` に含まれるキーは、両方の上限をバイパスします。別個のデーモンプロセスはそれぞれ独立したウィンドウを維持します。トランスポートの許可後にもメソッド認可は引き続き適用されます。

## 接続上限とライフサイクル {#connection-limits-and-lifecycle}

`Netron` は、単一の接続マネージャーを通じて `maxTotalConnections`（デフォルト **100**）および `maxConnectionsPerPeer`（デフォルト **10**）を強制します。処理待ちの着信グリーティングも容量を占有します。アウトバウンドの HTTP ピアハンドルもカウントされますが、インバウンドの HTTP リクエストにはトランスポートミドルウェアの上限が適用されます。これらの設定が警告を出力するのみだった古いビルドからアップグレードする場合は、事前に実測したピーク時の同時接続数に基づいて上限を構成してください。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` は、実際の接続数、ピアごとの接続数、およびトランスポートの総バイト数を報告します。スロットは、リスニングサーバーを一度も起動しないクライアントを含め、切断時、ハンドシェイク拒否時、およびシャットダウン時に解放されます。

ピア ID はルーティング用の識別子であり、**認証ではありません**。着信グリーティングによって、すでに接続済みの識別子を置き換えることはできません。同時に接続する認証済みプリンシパルごとに個別の `Netron` インスタンスを使用するか、同じサーバー上でその識別子を再利用する前に古い接続を切断してください。ID は空白文字や制御文字を含まない 256 文字以内に制限されています。グリーティングは 4096 バイト以内に収まり、`connectTimeout` 以内に完了する必要があります。

Netron はピアのハンドシェイクとともに再接続も管理します。Netron が所有するソケットでは生のトランスポートによる再接続が無効化されており、競合する復旧ループを防いでいます。Netron を停止すると、保留中のハンドシェイクおよび再接続がキャンセルされ、遅延して届いた結果はクローズされます。

起動は、構成されたすべてのサーバートランスポートが利用可能になり、起動が完了したときにのみ成功します。いずれかのリスナーが失敗した場合、Netron は他のファクトリが完了するのを待ってから、`stop()` と同じクリーンアップパスを通じて、作成済みのすべてのリスナーと接続をクローズします。遅延したファクトリが失敗した起動の後にソケットを残すことはありません。WebSocket の準備完了は、ホスト解決や外部 HTTP サーバーを含め、ネイティブリスナーの待機を伴います。バインドエラーが発生した場合は、準備完了のアダプターを返すのではなく起動を拒否します。オプションまたは `ws://host:0` アドレスでポート `0` を指定すると、OS に空きポートを要求します（プロトコルのデフォルトポートが選択されることはありません）。並行して呼び出された `stop()` はそのライフサイクルに合流し、クリーンアップの実行中は新しい `start()` や `connect()` は拒否されます。構成は再試行のために保持されたままとなります。

クローズの失敗は正常な停止として扱われるのではなく、エラーとして報告されます。他のリソースは引き続き解放されますが、失敗したリスナーは `stop()` で再試行できるように登録されたまま残ります。不完全なクリーンアップによって残されたリスナーの上で、`start()` が準備完了を主張することはできません。再試行する前に、元の起動エラーとクリーンアップエラーを確認してください。

永続的な RPC 接続は切断されるまでリースされた状態を維持します。プールサイズ、アイドルクリーンアップ、およびプールハートビートのオプションは、`connectionManager` を通じて直接管理される未リースの予備接続に適用されます。これらによって追加の RPC ソケットが作成されたり、他の点ではアイドル状態の永続ピアが退去させられたりすることはありません。`ConnectionManager` は、チェックアウト、取得、エラー、またはクローズ時に古いヘルスプローブをキャンセルし、トランスポートのクローズを直列化し（`stop()` 内ですでにクローズ中の接続を待機します）、`connection:idle` の後にアイドル候補を再確認し、リスナーの例外を隔離します。`BaseConnection` は、デコード済みのバイナリパケットを再エンコードすることなく単一の `BinaryTransportAdapter` → `RemotePeer` リスナーへ直接渡す一方で、追加のリスナーが登録されている場合には順序付けられた `'packet'` / `'message'` イベントを引き続き配信します。トランスポートのキープアライブは自身の生存監視を管理します。

## TLS {#tls}

現在、Netron トランスポートは組み込みの TLS / `tls` オプションを公開していません。TLS はプロセスの前段にあるロードバランサー、Ingress、またはリバースプロキシで終端してください。HTTP と WebSocket はこれらを問題なく通過できます。ホスト間で TCP を使用する場合は、プライベートネットワークまたはトンネル経由で実行してください。

Unix ソケットにはトランスポート暗号化は不要であり、アクセス制御はファイルシステムのパーミッションによって行われます。

## 同一サービス・複数トランスポートで何が変わるか {#same-service-multiple-transports--what-changes}

サービスコード側では何も変わりません。同じディスパッチロジック、同じ呼び出し認可、同じエラーマッピングが適用されます（HTTP の場合は追加で `MiddlewarePipeline` が実行されます）。メソッド本体からはトランスポートの存在は見えません。

クライアント側にはいくつか違いがあります：

- **ブラウザー**は HTTP と WebSocket のみ使用できます。
- **ストリーミングメソッド**（`AsyncIterable<T>` を返すもの）には WS、TCP、または Unix が必要です。HTTP ではストリーミングできません。
- **WS の接続状態**は呼び出しをまたいで保持されます。初期クレデンシャルは各呼び出しの前に再検証されるため、失効やロールの変更は接続時点の状態に固定されません。HTTP はリクエストごとに認証を行います。

## トランスポートレジストリ {#the-transport-registry}

トランスポートはプラガブルです。**すべての `Netron` インスタンスは独自のレジストリを所有しており**（コンストラクタ内の `new TransportRegistry()`）、`tcp`、`ws`/`websocket`、および `unix` を自動登録します。独自のトランスポートを追加するには、トランスポートインターフェースを実装して**インスタンス上に**登録します：

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` は、先に名前が登録されていないと `NotFound` をスローするため、これら 2 つの呼び出しは順序どおりに行う必要があります。

カスタムトランスポートを提供する各 Netron インスタンスに、そのトランスポートを登録してください。インスタンスが自身のトランスポートレジストリを所有します。

## ランタイム間のトランスポート対応状況 {#cross-runtime-transport-availability}

| ランタイム | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| ブラウザー | ✓    | ✓         | —   | —    |

新規作成した `Netron` にはすでに `tcp`、`ws`/`websocket`、および `unix` が登録されています。**HTTP は自動登録されないため**、HTTP サーバーを起動する前にインスタンスへ登録してください：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

ブラウザー環境では、[Netron ブラウザー向けクライアント](../../frontend/netron/browser.md)を使用してください。

## HTTP エラーとデッドライン {#http-failures-and-deadlines}

Titan およびブラウザー向けクライアントは、同じ `netron-protocol` コントラクトを通じて HTTP エラーをデコードします。数値、10 進文字列、および共有シンボルコードは、ピア、直接接続、リクエストごとのヒントの各パスにおいてカテゴリを保持します。未知のアプリケーションシンボルは `details.errorCode` に保持され、HTTP エラーステータスがカテゴリになります。リクエストヘッダー、相関ヘッダー、およびトレースヘッダーはデコード後も維持されます。401/403 による拒否は、内部エラーやリトライ可能な障害に変換されてはなりません。

リクエストのデッドラインは、レスポンスヘッダーとボディの読み取りの両方をカバーします。HTTP サーバー上での実効的な呼び出しデッドラインは、`requestTimeout` と呼び出し元の `hints.timeout` のうち短い方の正の値になります（上限は `2_147_483_647` ms で、`requestTimeout: 0` とするとサーバー側の上限が無効になり、呼び出し元の正のヒントのみが引き続き適用されます）。逐次実行されるバッチ内の各項目はバッチ開始時点からデッドラインを計測し、タイムアウトした先行処理が巻き戻されている間も順序を維持します。ファストパスおよびミドルウェアによる呼び出しはいずれも、`getCurrentInvocationContext()` と `NetronMiddlewareContext` 上で `signal`（`AbortSignal`）および `deadline`（ローカルの `performance.now()` クロック）を公開し、ミドルウェア、ハンドラー、および非同期ジェネレーターの `yield` の前後でキャンセル状態を確認します。中断されたハンドラーは `finishing` で追跡されたままになるため、`HttpServer.drain()` はそれらの完了を（ドレインタイムアウトまで）待機します。Node 版の Netron HTTP クライアント（`HttpTransportClient`、`HttpConnection`、`HttpRemotePeer`）は、親呼び出しの `signal`/`deadline` を自動的に継承し、ワイヤ上には残りの相対的な `hints.timeout` のみを送信し、`/netron/invoke` への POST に対して `redirect: 'error'` を強制します。並行して実行される各リクエストは独自のキャンセルコントローラーを持っており、接続を閉じると保留中のすべてのリクエストがキャンセルされます。`connection.send()` を通じて送信された有効なリクエストは、トランスポートの障害やリモートでの拒否を呼び出し元に伝播します。タイムアウトは確認応答を受信できなかったことを意味するものであり、リモート側の変更が取り消されたことを意味するものではありません。

## アンチパターン {#anti-patterns}

- **デフォルトで 4 つすべてのトランスポートをバインドすること。** 開かれた各トランスポートはポートであり、攻撃対象領域（アタックサーフェス）となります。必要なものだけをバインドしてください。
- **サービス間通信のホットパスに HTTP を使用すること。** 呼び出しごとのフレーミングコストが支配的になります。クラスター内では TCP または WS を使用してください。
- **短命なクライアントに WebSocket を使用すること。** 接続して 1 回呼び出しを行って切断する短命なクライアントでは、接続確立のコストを毎回支払うことになります。HTTP の方がシンプルです。
- **パケット上限をデフォルトの 16 MiB のままにしておくこと。** `maxPacketSize`（および HTTP の `maxRequestSize`）をコントラクトで実際に必要なサイズまで引き下げてください。これにより、信頼できないピアを含むトランスポートでの意図しないメモリ増幅を防ぐことができます。
