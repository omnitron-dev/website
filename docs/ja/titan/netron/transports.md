---
sidebar_position: 2
id: "ja/titan/netron/transports"
slug: "/ja/docs/titan/netron/transports"
title: "トランスポート"
description: "HTTP、WebSocket、TCP、Unix — 選択方法と設定方法について説明します。"
locale: "ja"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# トランスポート {#transports}

トランスポートは Netron が通信に使用するワイヤープロトコルです。4 つのトランスポートが組み込まれており、それぞれオプトイン方式で利用できます。バインドしたどのトランスポート経由でも、同じ `@Service` クラスに、同じ呼び出し規約と同じミドルウェアスタックでアクセスできます。

## 4 つのトランスポート {#the-four-transports}

| トランスポート | 最適な用途                                            | レイテンシ | スループット | ストリーミング |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | ブラウザ、REST 連携、リバースプロキシ環境 | 中  | 低〜中    | なし        |
| WebSocket  | ブラウザのサブスクリプション、永続的なクライアントセッション   | 低     | 高       | あり       |
| TCP        | クラスター内のサービス間通信                 | 最低  | 最高    | あり       |
| Unix       | サイドカー、CLI ↔ デーモン、低オーバーヘッドなローカル IPC     | 最低  | 最高    | あり       |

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

`registerTransportServer(name, { name, options })` は、トランスポートキー、サーバーラベル、および `options` オブジェクト（`{ host?, port?, path?, … }`）を受け取ります。起動したトランスポートのみがバインドされます。制限のない公開サービスには、バインドされた各トランスポート経由でアクセスできます。サービス宣言またはメンバー宣言でリモート公開範囲を制限できます。

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

有効な公開範囲は、サービスとメンバーの制限の共通部分になります。`transports` を省略した場合は制限が追加されず、`[]` を指定するとすべてのリモートトランスポートが拒否されます。`ws` は `websocket` に正規化されます。カスタムトランスポートはリスナーラベルではなく、実装の `name` を使用します。無効な宣言は公開時に失敗します。制限はリスナーを起動したり、認証やパーミッションを置き換えたりするものではありません。

サーバーが受信トランスポートを決定します。リクエストヘッダーや RPC 引数で別のトランスポート ID を選択することはできません。HTTP 呼び出しおよびバッチ処理、永続的なメソッド呼び出し、プロパティ操作はすべて同じ境界を強制します。ディスカバリー、OpenAPI、および返却されるネストされたサービスインターフェースには対応する公開範囲が表示され、既知のサービス名や定義 ID を呼び出してもこの制限を回避することはできません。信頼されたインプロセス呼び出しは引き続きローカル操作として扱われます。

トランスポート制限によってインターフェースディスカバリーが拒否された場合、クライアントは不明なサービスの場合と同じ service-not-found レスポンスを受け取ります。サーバーは、リクエストされたサービス、ピア ID、および実際の受信トランスポートを含む警告をログに記録するため、運用者は呼び出し元にプライベートサービスの存在を明かすことなく、拒否されたルートと未公開のサービスを区別できます。

転送された定義にはオプションのトランスポート制限が含まれます。ゲートウェイがこれらの制限を緩和することはできません。これらのフィールドを持たない古いパブリッシャーからの定義は、トランスポートによる制限を受けないままとなります。リモート転送には明示的な[ゲートウェイ ACL](./authentication.md#forwarding-through-a-gateway)も必要です。

## トランスポートの選択基準 {#when-to-choose-what}

### HTTP {#http}

次のような場合に HTTP を選択します。

- ブラウザからサービスを直接呼び出す場合。（ストリーミングや長期セッションが必要な場合のみ WebSocket を使用してください。）
- クライアントとサーバーの間にリバースプロキシ（NGINX、Cloud Load Balancer、K8s Ingress）がある場合。HTTP/1.1 は特別な設定なしでこれらを通過できます。
- curl でデバッグ可能なエンドポイントが必要な場合。

コスト: 呼び出しごとの HTTP フレーミングオーバーヘッド（約 50〜200 µs）。人間が操作するトラフィックでは無視できるレベルですが、サービス間のホットパスでは大きな影響があります。Node.js では、`HttpNativeServer` が `res.once('close', ...)` に `AbortController` をバインドし（ボディの読み取り中にクライアントが切断した場合、ステータス `499` でレートリミッターを確定させます）、ボディのない `Request` インスタンスをクローンせずに再利用します。また、小さな HTTP `200` `application/json` `/netron/invoke` レスポンス（`<= 4096` 文字、`content-encoding` なし）を Web `ReadableStream` でラップする代わりに、バックプレッシャーのドレイン制御付きで `ServerResponse` に直接書き込みます。

### WebSocket {#websocket}

次のような場合に WebSocket を選択します。

- サーバープッシュ（サブスクリプション、長期的なイベント）が必要な場合。
- 永続的なセッション（接続ごとに 1 回認証をセットアップし、多数の呼び出しで再利用する）が必要な場合。
- ブラウザから低オーバーヘッドで呼び出しを行いたい場合。

コスト: サーバー上の接続状態。WebSocket はステートフルであるため、ポッドあたりの接続数制限が適用されます。

### TCP {#tcp}

次のような場合に TCP を選択します。

- プライベートネットワークの背後にあるクラスター内でのサーバー間通信。
- 可能な限り低いレイテンシが必要な場合。
- リバースプロキシが不要な場合（TCP はほとんどの HTTP 専用プロキシを通過できません）。

コスト: ピアペアごとに 1 本の永続的な TCP 接続。RPC 呼び出しはその接続上で多重化されるため、追加のコネクションプールは不要です。

### Unix ソケット {#unix-sockets}

次のような場合に Unix ソケットを選択します。

- 同一ホスト上の 2 つのプロセス間で通信する必要がある場合（サイドカーパターン、CLI ↔ デーモン）。
- ファイルシステムのパーミッションによる OS レベルのアクセス制御が必要な場合。
- TCP/TLS のオーバーヘッドをゼロにしたい場合。

制限事項: 同一ホスト内のみに限定されます。Omnitron CLI はローカルのスーパーバイザーとの通信に Unix ソケットを使用しています。

## トランスポートオプション — 共通 {#transport-options--common}

すべてのトランスポートは共通の `TransportOptions` ベース（`netron/transport/types.ts`）を継承しています。よく使用されるフィールドは次のとおりです。

| オプション              | デフォルト                | 効果                                          |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | リッスン先（サーバーの `options` で設定）  |
| `host`              | `'0.0.0.0'`（TCP/WS）、`'localhost'`（HTTP） | バインドするインターフェース             |
| `maxPacketSize`     | `16 * 1024 * 1024`（16 MiB） | 受信パケットの上限サイズ（デコード前にチェック） |
| `connectTimeout`    | `10_000`               | クライアントおよびサーバーにおけるトランスポート確立とピアグリーティングの期限 |
| `requestTimeout`    | `5_000`（ベース）、`HttpNativeServer` では `30_000`（`0` で無効化） | リクエストごとのタイムアウト |
| `streamTimeout`     | `30_000`               | アイドル状態のストリームのタイムアウト                             |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | キープアライブ設定オブジェクト            |
| `compression`       | `false`                | メッセージ圧縮の有効化                      |

その上にトランスポート固有のオプションが重ねられます。

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（Nagle アルゴリズムを無効化）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例: `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

統一された `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` オプションは**存在しません**。これらの名前は無効ですので、上記の正式なオプションを使用してください。

## HTTP と WebSocket 間でリクエストバジェットを共有する {#share-a-request-budget-across-http-and-websocket}

プロセスごとに 1 つのリミッターを作成し、同じクライアントにサービスを提供する各リスナーに同じオブジェクトを渡します。クライアントキーは両方のトランスポートにわたって 1 つの固定ウィンドウを持ちます。リミッターはまた、全クライアントを対象とした固定ウィンドウも持ちます。各ウィンドウは最初に受け入れられたリクエストで開始し、`windowMs` 経過後にリセットされます。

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

HTTP はボディを読み取る前に 1 ユニットを予約します。N 回の呼び出しを含むバッチでは、最初のハンドラーが実行される前にさらに N−1 ユニットが必要になります。バッチが残りの許容量を超える場合でも、受信リクエストはカウントされ、ハンドラーは一切実行されません。WebSocket を開く処理と、呼び出しまたはタスクの開始は、それぞれ 1 ユニットを消費します。ウィンドウが上限に達している場合でも、すでに実行中のリクエストに対するレスポンスは完了できます。

デフォルトのキーはリモートソケットアドレスです。`trustProxy` は、通常のリクエストやアップグレード時に転送ヘッダーを上書きする信頼されたプロキシ経由でのみ到達可能なリスナーでのみ有効にしてください。上限に達した HTTP リクエストまたはアップグレードには、`429` と秒単位の `Retry-After` が返されます（`HttpClient` はこれを `retryAfterMs` にパースし、2 回目のディスパッチは行いません。共有の `RetryManager` のデフォルトポリシーでは、ハンドラーが書き込みをコミットした後に `429` を返す可能性があるため、HTTP `429` を自動リトライする前に `idempotent: true` が必要です）。クライアントごとのウィンドウとグローバルウィンドウの両方が同時に枯渇した場合、リミッターはどちらのバジェットも消費せずに拒否を `clientRefusals` に 1 回カウントし、`limit: maxRequests` を報告して、`retryAfter` が両方のウィンドウをカバーするように `resetAt = Math.max(client.resetAt, global.resetAt)` を計算します。

ライブの許可総数を確認するには `requestLimiter.getStats()` を呼び出します。`totals` の下に `{ admitted, refunded, clientRefusals, globalRefusals }` が返されます（作成時またはすべての 4 つのカウンターを `0` にリセットする最後の `destroy()` 以降に許可・返還されたコストユニット数および拒否回数をカウントします）。確立された WebSocket 上では、呼び出し元に Netron のレート制限エラーが返されます。次のフレームを配信できないストリームや、拒否が保留中のまま送信を続けるピアは、WebSocket コード 1013 でクローズされます。このクローズには上限付きの再接続バックオフで対処してください。オプションの `whitelist` に含まれるキーは両方の上限をバイパスします。別々のデーモンプロセスは独立したウィンドウを維持します。トランスポートの許可後にもメソッドの認可が引き続き適用されます。

## 接続制限とライフサイクル {#connection-limits-and-lifecycle}

`Netron` は 1 つの接続マネージャーを通じて `maxTotalConnections`（デフォルト **100**）および `maxConnectionsPerPeer`（デフォルト **10**）を強制します。保留中の受信グリーティングも容量を消費します。送信側の HTTP ピアハンドルもカウントされますが、受信側の HTTP リクエストは各トランスポートミドルウェアの制限を使用します。これらの設定が警告のみを出力していた古いビルドからアップグレードする前に、実測されたピーク同時接続数に基づいて制限を設定してください。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` は実際の接続数、ピアごとのカウント、およびトランスポートのバイト総数を報告します。スロットは切断時、ハンドシェイク拒否時、およびシャットダウン時に解放され、リスニングサーバーを一度も起動しないクライアントの場合も含まれます。

ピア ID はルーティング用の識別子であり、**認証ではありません**。受信グリーティングで既存の接続済み識別子を置き換えることはできません。同時に認証されるプリンシパルごとに個別の `Netron` インスタンスを使用するか、同じサーバー上で識別子を再利用する前に古い接続を切断してください。ID は空白文字や制御文字を含まない 256 文字以内に制限されています。グリーティングは 4096 バイト以内に収まり、`connectTimeout` 以内に完了する必要があります。

Netron はピアハンドシェイクとともに再接続を所有・管理します。所有するソケットでは生のトランスポートレベルでの再接続が無効化され、リカバリーループの競合を防ぎます。Netron を停止すると、保留中のハンドシェイクと再接続がキャンセルされ、遅延して到着した結果はクローズされます。

起動は、設定されたすべてのサーバートランスポートが利用可能になり起動した場合にのみ成功します。いずれかのリスナーが失敗した場合、Netron は他のファクトリが完了するのを待ってから、`stop()` と同じクリーンアップパスを通じて作成済みのすべてのリスナーと接続をクローズします。遅れて完了したファクトリが失敗した起動の後にソケットを残すことはありません。WebSocket の準備完了待機は、ホスト解決や外部 HTTP サーバーを含むネイティブリスナーを待機します。バインドエラーが発生すると、準備完了のアダプターを返すのではなく起動が拒否されます。オプションまたは `ws://host:0` アドレスでのポート `0` の指定は OS に空きポートを要求するものであり、プロトコルのデフォルトポートを選択するものではありません。
同時に呼び出された `stop()` はそのライフサイクルに合流し、クリーンアップの実行中に新たな `start()` や `connect()` が呼ばれた場合は拒否されます。設定はリトライのために保持されます。

クローズの失敗は正常停止として扱われず、エラーとして報告されます。他のリソースは引き続き解放されますが、失敗したリスナーは `stop()` をリトライできるよう登録されたままになります。不完全なクリーンアップによって残されたリスナーに対して `start()` が準備完了を主張することはありません。リトライする前に、元の起動エラーおよびクリーンアップエラーを確認してください。

永続的な RPC 接続は切断されるまでリースされた状態を維持します。プールサイズ、アイドルクリーンアップ、およびプールハートビートのオプションは、`connectionManager` を通じて直接管理される未リースの予備接続に適用されるものであり、追加の RPC ソケットを作成したり、アイドル状態の永続ピアを強制退去させたりすることはありません。`ConnectionManager` はチェックアウト／取得／エラー／クローズ時に古いヘルスプローブをキャンセルし、トランスポートのクローズを直列化し（`stop()` 時にすでにクローズ中の接続を待機します）、`connection:idle` 後にアイドル候補を再チェックし、リスナーの例外を分離します。`BaseConnection` は、デコードされたバイナリパケットを単一の `BinaryTransportAdapter` → `RemotePeer` リスナーへ再エンコードせずに直接渡しつつ、追加のリスナーが登録されている場合には順序付けられた `'packet'` / `'message'` イベントを引き続き配信します。生存確認（Liveness）はトランスポートのキープアライブが担います。

## TLS {#tls}

Netron のトランスポートには、現在組み込みの TLS/`tls` オプションが用意されていません。TLS の終端は、プロセスの前段にあるロードバランサー、Ingress、またはリバースプロキシで行ってください。HTTP と WebSocket はこれらを問題なく通過します。ホスト間の TCP 通信については、プライベートネットワークまたはトンネル経由で実行してください。

Unix ソケットではトランスポート暗号化は不要であり、アクセス制御はファイルシステムのパーミッションで行われます。

## 同じサービス、複数のトランスポート — 何が変わるのか？ {#same-service-multiple-transports--what-changes}

サービスコード側では何も変わりません。ディスパッチロジックも、ミドルウェアスタックも、エラーマッピングも同じです。メソッド本体からはトランスポートの違いは意識されません。

クライアント側では、いくつか異なる点があります。

- **ブラウザ**では、HTTP と WebSocket のみが使用できます。
- **ストリーミングメソッド**（`AsyncIterable<T>` を返すもの）には WS、TCP、または Unix が必要です。HTTP ではストリーミングできません。
- **WS の接続状態**は呼び出しをまたいで維持されます。初期の認証情報は各呼び出しの前に再検証されるため、失効やロールの変更は接続時の状態に固定されません。HTTP ではリクエストごとに認証を行います。

## トランスポートレジストリ {#the-transport-registry}

トランスポートはプラガブルです。**すべての `Netron` インスタンスは独自のレジストリを所有しており**（コンストラクター内の `new TransportRegistry()`）、`tcp`、`ws`/`websocket`、`unix` を自動登録します。独自のトランスポートを追加するには、トランスポートインターフェースを実装して**インスタンスに**登録します。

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

`registerTransportServer` は、その名前があらかじめ登録されていない場合 `NotFound` をスローするため、これら 2 つの呼び出しは順序どおりに行う必要があります。

カスタムトランスポートを提供する各 Netron インスタンスに、それぞれ登録してください。トランスポートレジストリはインスタンスごとに所有されます。

## ランタイム別のトランスポート対応状況 {#cross-runtime-transport-availability}

| ランタイム | HTTP | WebSocket | TCP | Unix |
| ---------- | ---- | --------- | --- | ---- |
| Node       | ✓    | ✓         | ✓   | ✓    |
| Bun        | ✓    | ✓         | ✓   | ✓    |
| Deno       | ✓    | ✓         | ✓   | ✓    |
| ブラウザ   | ✓    | ✓         | —   | —    |

新規作成した `Netron` には、すでに `tcp`、`ws`/`websocket`、`unix` が登録されています。**HTTP が自動登録されることはありません**。HTTP サーバーを起動する前に、インスタンスへ登録してください。

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

ブラウザ向けには、[Netron ブラウザクライアント](../../frontend/netron/browser.md)を使用してください。

## HTTP の失敗とデッドライン {#http-failures-and-deadlines}

Titan およびブラウザクライアントは、同一の `netron-protocol` コントラクトを通じて HTTP エラーをデコードします。数値コード、10 進文字列コード、および共有シンボルコードは、ピア、直接接続、リクエストごとのヒントの各パスにおいてカテゴリを保持します。未知のアプリケーションシンボルは `details.errorCode` に残り、HTTP の失敗ステータスがカテゴリとして扱われます。リクエストヘッダー、相関ヘッダー、トレースヘッダーはデコード後も維持されます。401/403 による拒否は、内部エラーやリトライ可能な障害に変換されてはなりません。

リクエストのデッドラインは、レスポンスヘッダーとボディの消費の両方を対象とします。HTTP サーバー上での実効的な呼び出しデッドラインは、`requestTimeout` と呼び出し元の `hints.timeout` のうち短い方の正の値となります（上限は `2_147_483_647` ms です。`requestTimeout: 0` を指定するとサーバー側の上限は無効になりますが、呼び出し元から正のヒントが指定された場合は引き続き適用されます）。順次バッチの各項目はバッチ開始時点からデッドラインを計測し、先行項目がタイムアウトしてアンワインドしている間も順序を保持します。高速パス（fast-path）およびミドルウェア呼び出しの双方が、`getCurrentInvocationContext()` と `NetronMiddlewareContext` 上で `signal`（`AbortSignal`）と `deadline`（ローカルの `performance.now()` クロック）を公開し、ミドルウェア、ハンドラー、および非同期ジェネレーターの yield 処理の前後でキャンセルを確認します。中断されたハンドラーは `finishing` で引き続き追跡されるため、`HttpServer.drain()` はそれらの完了を待機します（ドレインタイムアウトまで）。Node の Netron HTTP クライアント（`HttpTransportClient`、`HttpConnection`、`HttpRemotePeer`）は、親呼び出しの `signal`/`deadline` を自動的に継承し、ワイヤ上では残りの相対的な `hints.timeout` のみを送信し、`/netron/invoke` への POST リクエストに対して `redirect: 'error'` を強制します。同時実行される各リクエストには固有のキャンセルコントローラーが割り当てられ、接続を閉じると保留中のすべてのリクエストがキャンセルされます。`connection.send()` を通じて送信された有効なリクエストは、トランスポートの失敗やリモートの拒否を呼び出し元へ伝播します。タイムアウトは確認を受信できなかったことを意味するものであり、リモートでの変更が取り消されたことを意味するものではありません。

## アンチパターン {#anti-patterns}

- **デフォルトで 4 つすべてのトランスポートをバインドする。** 開かれているトランスポートはそれぞれポートであり、攻撃対象領域となります。必要なものだけをバインドしてください。
- **サービス間のホットパスに HTTP を使用する。** 呼び出しごとのフレーミングコストが支配的になります。クラスター内では TCP または WS を使用してください。
- **短命なクライアントに WebSocket を使用する。** 接続して 1 回呼び出しを行い、すぐに切断するような短命なクライアントでは、毎回接続セットアップのコストを支払うことになります。HTTP の方がシンプルです。
- **パケット上限をデフォルトの 16 MiB のままにする。** `maxPacketSize`（および HTTP の `maxRequestSize`）は、コントラクトで実際に必要なサイズまで小さく設定してください。これにより、信頼できないピアを扱うトランスポートでの意図しないメモリ増幅を防ぐことができます。
