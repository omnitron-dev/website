---
sidebar_position: 2
id: "ja/titan/netron/transports"
slug: "/ja/docs/titan/netron/transports"
title: "トランスポート"
description: "HTTP、WebSocket、TCP、Unix — 選び方と設定方法。"
locale: "ja"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# トランスポート {#transports}

トランスポートは Netron が使用するワイヤプロトコルです。4 種類が組み込まれており、いずれもオプトインで利用できます。同じ `@Service` クラスに対して、バインドしたどのトランスポートからでも同じ呼び出し規約および同じミドルウェアスタックでアクセスできます。

## 4 つのトランスポート {#the-four-transports}

| トランスポート | 最適な用途                                                     | レイテンシ | スループット | ストリーミング |
| -------------- | -------------------------------------------------------------- | ---------- | ------------ | -------------- |
| HTTP           | ブラウザー、REST 連携、リバースプロキシ環境                    | 中         | 低〜中       | なし           |
| WebSocket      | ブラウザーでのサブスクリプション、永続的なクライアントセッション | 低         | 高           | あり           |
| TCP            | クラスター内のサービス間通信                                   | 最低       | 最高         | あり           |
| Unix           | サイドカー、CLI ↔ デーモン、低オーバーヘッドのローカル IPC      | 最低       | 最高         | あり           |

## トランスポートの設定 {#configuring-transports}

アプリケーションの `Netron` インスタンスに**起動前**にトランスポートを登録します。`registerTransportServer` はサーバー設定を保存し、`app.start()` が登録されたリスナーを起動します。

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

`registerTransportServer(name, { name, options })` は、トランスポートキー、サーバーラベル、および `options` オブジェクト（`{ host?, port?, path?, … }`）を受け取ります。起動したトランスポートのみがバインドされます。制限のない公開サービスは、バインドされた各トランスポートから到達可能です。サービスまたはメンバーの宣言で、そのリモート公開面を制限できます。

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

有効な公開面は、サービス側の制限とメンバー側の制限の積集合になります。`transports` を省略すると制限は追加されず、`[]` を指定するとすべてのリモートトランスポートが拒否されます。`ws` は `websocket` に正規化されます。カスタムトランスポートでは、リスナーラベルではなく実装の `name` が使用されます。無効な宣言は公開時に失敗します。なお、この制限によってリスナーが起動されたり、認証や権限チェックが置き換えられたりすることはありません。

イングレストラフィックのトランスポートはサーバー側で決定されます。リクエストヘッダーや RPC 引数から別のトランスポート識別子を選択することはできません。HTTP 呼び出しやバッチ処理、永続接続でのメソッド呼び出しやプロパティ操作はすべて同じ境界を強制します。ディスカバリー、OpenAPI、および返されるネストされたサービスインターフェースには対応する公開面が表示され、既知のサービス名や定義 ID を呼び出してもこの制限をバイパスすることはできません。信頼された同一プロセス内の呼び出しは、引き続きローカル操作のままとなります。

トランスポート制限によってインターフェースディスカバリーが拒否された場合、クライアントには未知のサービスに対するのと同じ「サービスが見つからない」というレスポンスが返されます。サーバーは、リクエストされたサービス、ピア ID、および実際のイングレストランスポートを含む警告ログを記録するため、運用者は呼び出し元にプライベートサービスの存在を明かすことなく、拒否されたルートと未公開のサービスを区別できます。

転送された定義には、オプションのトランスポート制限が付与されます。ゲートウェイがこれらの制限を緩和することはできません。これらのフィールドを持たない古いパブリッシャーからの定義は、トランスポートによる制限を受けません。また、リモート転送には明示的な[ゲートウェイ ACL](./authentication.md#forwarding-through-a-gateway) も必要です。

## 用途別の選び方 {#when-to-choose-what}

### HTTP {#http}

次のような場合に HTTP を選択します。

- ブラウザーから直接サービスを呼び出す場合（ストリーミングや長期セッションが必要な場合にのみ WebSocket を使用してください）。
- クライアントとサーバーの間にリバースプロキシ（NGINX、Cloud Load Balancer、K8s Ingress など）がある場合。HTTP/1.1 は特別な設定なしでこれらを通過できます。
- curl でデバッグ可能なエンドポイントが必要な場合。

コスト: 呼び出しごとの HTTP フレーミングのオーバーヘッド（約 50〜200 µs）。ユーザー操作主体のトラフィックでは無視できる程度ですが、サービス間のホットパスでは無視できない影響があります。Node.js 上では、`HttpNativeServer` は小さな HTTP `200` `application/json` の `/netron/invoke` レスポンス（`content-encoding` なしで `<= 4096` 文字）を Web の `ReadableStream` でラップせず、バックプレッシャーのドレイン処理付きで `ServerResponse` に直接書き込みます。

### WebSocket {#websocket}

次のような場合に WebSocket を選択します。

- サーバープッシュ（サブスクリプション、長期的なイベント通知）が必要な場合。
- 永続的なセッション（接続ごとに 1 回だけ認証を設定し、多数の呼び出しで再利用する形態）が必要な場合。
- ブラウザーからの呼び出しあたりのオーバーヘッドを抑えたい場合。

コスト: サーバー上の接続状態の維持。WebSocket はステートフルであるため、Pod ごとの接続数上限が適用されます。

### TCP {#tcp}

次のような場合に TCP を選択します。

- プライベートネットワーク配下のクラスター内でサーバー間通信を行う場合。
- 可能な限り低いレイテンシが必要な場合。
- リバースプロキシが不要な場合（TCP はほとんどの HTTP 専用プロキシを通過できません）。

コスト: ピアのペアごとに 1 本の永続的な TCP 接続。RPC 呼び出しはその接続上で多重化されるため、追加のコネクションプールは不要です。

### Unix ソケット {#unix-sockets}

次のような場合に Unix ソケットを選択します。

- 同一ホスト上の 2 つのプロセス間で通信する必要がある場合（サイドカーパターン、CLI ↔ デーモンなど）。
- ファイルシステムのパーミッションによる OS レベルのアクセス制御を行いたい場合。
- TCP/TLS のオーバーヘッドをゼロにしたい場合。

制限事項: 同一ホスト内のみに限定されます。Omnitron CLI はローカルのスーパーバイザーとの通信に Unix ソケットを使用しています。

## 共通トランスポートオプション {#transport-options--common}

すべてのトランスポートは共通の `TransportOptions` ベース（`netron/transport/types.ts`）を拡張しています。主なフィールドは次のとおりです。

| オプション        | デフォルト                                  | 効果                                                                                 |
| ----------------- | ------------------------------------------- | ------------------------------------------------------------------------------------ |
| `port` / `path`   | —                                           | リッスン先（サーバーの `options` で指定）                                            |
| `host`            | `'0.0.0.0'`（TCP/WS）、`'localhost'`（HTTP） | バインドするインターフェース                                                         |
| `maxPacketSize`   | `16 * 1024 * 1024`（16 MiB）                | 受信パケットの上限サイズ（デコード前にチェック）                                     |
| `connectTimeout`  | `10_000`                                    | クライアントおよびサーバーにおけるトランスポート確立とピアグリーティングのタイムアウト |
| `requestTimeout`  | `5_000`                                     | リクエストごとのタイムアウト                                                         |
| `streamTimeout`   | `30_000`                                    | アイドル状態のストリームのタイムアウト                                               |
| `keepAlive`       | `{ enabled?, interval?, timeout? }`         | キープアライブ設定オブジェクト                                                       |
| `compression`     | `false`                                     | メッセージ圧縮を有効化                                                               |

その上に各トランスポート固有のオプションが重ねられます。

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（Nagle アルゴリズムを無効化）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例: `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

統一された `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` のようなオプションは**存在しません**。上記の実際のオプション名を使用してください。

## HTTP と WebSocket 間でリクエストバジェットを共有する {#share-a-request-budget-across-http-and-websocket}

プロセスごとにリミッターを 1 つ作成し、同じクライアントを処理するリスナーにその同一オブジェクトを渡します。1 つのクライアントキーは両方のトランスポートをまたいで 1 つの固定ウィンドウを共有します。また、リミッターにはすべてのクライアントを対象とした固定ウィンドウもあります。各ウィンドウは最初に受け付けられたリクエストで開始し、`windowMs` 経過後にリセットされます。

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

HTTP では、ボディを読み取る前に 1 単位が予約されます。N 個の呼び出しを含むバッチでは、最初のハンドラーが実行される前にさらに N−1 単位が必要になります。バッチが残りの許容枠を超える場合でも、受信リクエスト自体はカウントされ、ハンドラーは一切実行されません。WebSocket の開始と、呼び出しまたはタスクの開始はそれぞれ 1 単位を消費します。すでに処理中のリクエストに対するレスポンスは、ウィンドウが上限に達していても完了できます。

デフォルトのキーはリモートソケットアドレスです。`trustProxy` は、通常のリクエストおよびアップグレード時に転送ヘッダーを上書きする信頼済みプロキシ経由でのみ到達可能なリスナーに限定して有効にしてください。上限に達した HTTP リクエストまたはアップグレードには、`429` と秒単位の `Retry-After` が返されます（`HttpClient` はこれを `retryAfterMs` として解析し、2 回目の送信は行いません。共有の `RetryManager` のデフォルトポリシーでは、ハンドラーが書き込みをコミットした後に `429` を返す可能性があるため、HTTP `429` を自動リトライする前に `idempotent: true` を要求します）。クライアント単位のウィンドウとグローバルウィンドウの両方が同時に上限に達した場合、リミッターはどちらのバジェットも消費せずに `clientRefusals` として拒否を 1 回だけカウントし、`limit: maxRequests` を報告したうえで、`retryAfter` が両方のウィンドウをカバーするよう `resetAt = Math.max(client.resetAt, global.resetAt)` を計算します。

ライブの受付合計数を確認するには、`requestLimiter.getStats()` を呼び出して `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` を参照します（作成時または 4 つのカウンターすべてを `0` にリセットする最後の `destroy()` 以降に受け付け/返却されたコスト単位と拒否数をカウントします）。確立済みの WebSocket 上では、呼び出し元は Netron のレート制限エラーを受信します。次のフレームを配信できないストリームや、拒否が保留中のまま送信を続けるピアは、WebSocket コード 1013 で切断されます。この切断は、上限付きの再接続バックオフで処理してください。オプションの `whitelist` に含まれるキーは、両方の上限をバイパスします。別々のデーモンプロセスはそれぞれ独立したウィンドウを保持します。メソッドの認可チェックは、トランスポートの受付後にも引き続き適用されます。

## 接続数制限とライフサイクル {#connection-limits-and-lifecycle}

`Netron` は 1 つの接続マネージャーを通じて `maxTotalConnections`（デフォルト **100**）および `maxConnectionsPerPeer`（デフォルト **10**）を強制します。保留中の着信グリーティングも接続枠を占有します。送信側 HTTP ピアハンドルもカウント対象になりますが、着信 HTTP リクエストにはトランスポートのミドルウェア制限が適用されます。これらの設定が警告を出力するだけだった古いビルドからアップグレードする前に、実測されたピーク時の同時接続数に基づいて上限値を設定してください。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` は、実際の接続数、ピアごとの接続数、およびトランスポートの合計バイト数を報告します。スロットは、切断時、ハンドシェイク拒否時、およびシャットダウン時に解放され、リッスンサーバーを一切起動しないクライアントも同様です。

ピア ID はルーティング用の識別子であり、**認証ではありません**。着信グリーティングによってすでに接続済みの識別子を置き換えることはできません。同時に認証されるプリンシパルごとに個別の `Netron` インスタンスを使用し、同じサーバー上でその識別子を再利用する前には古い接続を切断してください。ID は空白文字や制御文字を含まない 256 文字以内に制限されています。グリーティングは 4096 バイト以内に収まり、`connectTimeout` 以内に完了する必要があります。

Netron はピアハンドシェイクとあわせて再接続も管理します。Netron が所有するソケットでは、生トランスポート側の再接続が無効化されており、リカバリーループの競合を防いでいます。Netron を停止すると、保留中のハンドシェイクおよび再接続がキャンセルされ、遅延して完了した結果はクローズされます。

起動は、設定されたすべてのサーバートランスポートが利用可能で、起動に成功した場合にのみ成功とみなされます。いずれかのリスナーが失敗した場合、Netron は他のファクトリーが確定するまで待機したあと、`stop()` と同じクリーンアップ経路を通じて作成済みのすべてのリスナーと接続をクローズします。遅れて完了したファクトリーが起動失敗の背後にソケットを残すことはありません。WebSocket の準備完了判定は、ホスト解決や外部 HTTP サーバーを含むネイティブリスナーの完了を待機します。バインドエラーが発生した場合、準備完了のアダプターを返すのではなく起動を拒否します。オプションや `ws://host:0` アドレスでポート `0` を指定すると、OS に空きポートの割り当てを要求します（プロトコルのデフォルトポートが選択されることはありません）。並行して呼び出された `stop()` はそのライフサイクルに合流し、クリーンアップの実行中は新しい `start()` や `connect()` は拒否されます。設定はリトライのためにそのまま保持されます。

クローズの失敗は正常な停止として扱われず、エラーとして報告されます。他のリソースは引き続き解放されますが、失敗したリスナーは `stop()` でリトライできるよう登録されたまま残ります。不完全なクリーンアップによって残されたリスナーの上から `start()` が準備完了を宣言することはできません。リトライする前に、元の起動エラーおよびクリーンアップエラーを確認してください。

永続的な RPC 接続は、切断されるまでリースされた状態を維持します。プールサイズ、アイドルクリーンアップ、およびプールハートビートの各オプションは、`connectionManager` を通じて直接管理される未リースの予備接続に適用されるものであり、追加の RPC ソケットを作成したり、他の点ではアイドル状態にある永続ピアを退避させたりすることはありません。死活監視はトランスポートのキープアライブが担います。

## TLS {#tls}

Netron のトランスポートには、現在組み込みの TLS / `tls` オプションは用意されていません。TLS はプロセスの前段にあるロードバランサー、Ingress、またはリバースプロキシで終端してください。HTTP と WebSocket はこれらを問題なく通過できます。ホスト間の TCP 通信については、プライベートネットワークまたはトンネル経由で実行してください。

Unix ソケットはトランスポートの暗号化を必要とせず、アクセス制御はファイルシステムのパーミッションで行われます。

## 同じサービス、複数のトランスポート — 何が変わるのか {#same-service-multiple-transports--what-changes}

サービスコードは何も変わりません。ディスパッチロジックも、ミドルウェアスタックも、エラーマッピングも同じです。メソッド本体からはトランスポートは見えません。

クライアント側にはいくつか違いがあります：

- **ブラウザ**では HTTP と WebSocket のみを使用できます。
- **ストリーミングメソッド**（`AsyncIterable<T>` を返すもの）には WS、TCP、または Unix が必要です。HTTP ではストリーミングできません。
- **WS 接続状態**は呼び出しをまたいで保持されます。最初の認証情報は各呼び出しの前に再検証されるため、失効やロールの変更は接続時点では固定されません。HTTP はリクエストごとに認証を行います。

## トランスポートレジストリ {#the-transport-registry}

トランスポートはプラガブルです。**すべての `Netron` インスタンスは独自のレジストリ**（コンストラクタ内の `new TransportRegistry()`）を所有しており、`tcp`、`ws`/`websocket`、`unix` を自動登録します。独自のトランスポートを追加するには、トランスポートインターフェースを実装して**インスタンス上に**登録します：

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

`registerTransportServer` は、その名前が先に登録されていない限り `NotFound` をスローするため、これら 2 つの呼び出しには順序があります。

カスタムトランスポートは、それを提供する各 Netron インスタンスごとに登録してください。トランスポートレジストリはインスタンスが所有しています。

## ランタイム別のトランスポート対応状況 {#cross-runtime-transport-availability}

| ランタイム | HTTP | WebSocket | TCP | Unix |
| ---------- | ---- | --------- | --- | ---- |
| Node       | ✓    | ✓         | ✓   | ✓    |
| Bun        | ✓    | ✓         | ✓   | ✓    |
| Deno       | ✓    | ✓         | ✓   | ✓    |
| ブラウザ   | ✓    | ✓         | —   | —    |

新規作成した `Netron` には、すでに `tcp`、`ws`/`websocket`、`unix` が含まれています。**HTTP は自動登録されません** — HTTP サーバーを起動する前に、インスタンスへ登録してください：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

ブラウザ環境では、[Netron ブラウザクライアント](../../frontend/netron/browser.md)を使用してください。

## HTTP の失敗とデッドライン {#http-failures-and-deadlines}

Titan とブラウザクライアントは、同じ `netron-protocol` コントラクトを通じて HTTP エラーをデコードします。数値コード、10 進文字列コード、および共有シンボルコードは、ピア、直接接続、リクエストごとのヒントの各パスにおいてカテゴリを保持します。未知のアプリケーションシンボルは `details.errorCode` に残り、HTTP の失敗ステータスがカテゴリになります。リクエストヘッダー、相関ヘッダー、トレースヘッダーはデコード後も保持されます。401/403 の拒否応答は、内部エラーやリトライ可能な障害として扱われてはなりません。

リクエストのデッドラインは、レスポンスヘッダーの受信とボディの読み取りの両方をカバーします。並行して実行される各リクエストはそれぞれ独自のキャンセルコントローラを持っており、接続を閉じると保留中のすべてのリクエストがキャンセルされます。`connection.send()` を通じて送信された有効なリクエストでは、トランスポートの障害やリモート側での拒否が呼び出し元に伝播されます。タイムアウトは確認応答を受信できなかったことを意味するものであり、リモート側の変更が取り消されたことを意味するものではありません。

## アンチパターン {#anti-patterns}

- **デフォルトで 4 つすべてのトランスポートをバインドすること。** 開かれた各トランスポートはポートであり、攻撃対象領域になります。必要なものだけをバインドしてください。
- **サービス間のホットパスに HTTP を使用すること。** 呼び出しごとのフレーミングコストが支配的になります。クラスター内では TCP または WS を使用してください。
- **短命なクライアントに WebSocket を使用すること。** 接続して 1 回だけ呼び出しを行い、すぐに切断する短命なクライアントは、接続セットアップのコストを毎回支払うことになります。その場合は HTTP の方がシンプルです。
- **パケット上限をデフォルトの 16 MiB のままにしておくこと。** `maxPacketSize`（および HTTP の `maxRequestSize`）は、コントラクトで実際に必要なサイズまで小さく設定してください。これにより、信頼できないピアを含むトランスポートでの意図しないメモリ増幅を防ぐことができます。
