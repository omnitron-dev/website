---
sidebar_position: 2
id: "ja/titan/netron/transports"
slug: "/ja/docs/titan/netron/transports"
title: "トランスポート"
description: "HTTP、WebSocket、TCP、Unix — 選択方法と設定方法。"
locale: "ja"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# トランスポート {#transports}

トランスポートとは、Netron が通信に使用するワイヤープロトコルです。4 つのトランスポートが組み込まれており、いずれもオプトインで有効化します。バインドしたどのトランスポート経由でも、同じ `@Service` クラスに同じ呼び出し規約および同じミドルウェアスタックでアクセスできます。

## 4 つのトランスポート {#the-four-transports}

| トランスポート | 最適な用途 | レイテンシ | スループット | ストリーミング |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP | ブラウザー、REST 連携、リバースプロキシ環境 | 中 | 低〜中 | 不可 |
| WebSocket | ブラウザーのサブスクリプション、永続的なクライアントセッション | 低 | 高 | 可 |
| TCP | クラスター内のサービス間通信 | 最低 | 最高 | 可 |
| Unix | サイドカー、CLI ↔ デーモン、低オーバーヘッドなローカル IPC | 最低 | 最高 | 可 |

## トランスポートの設定 {#configuring-transports}

トランスポートは、アプリケーションの `Netron` インスタンスに**起動前**に登録します。`registerTransportServer` はサーバー設定を保存し、`app.start()` は登録されたリスナーを起動します。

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

`registerTransportServer(name, { name, options })` は、トランスポートキー、サーバーラベル、および `options` オブジェクト（`{ host?, port?, path?, … }`）を受け取ります。起動したトランスポートのみがバインドされます。制限のない公開サービスには、バインドされた各トランスポート経由でアクセスできます。リモートからアクセス可能な範囲を制限するには、サービスまたはメンバーの宣言で指定します。

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

有効な公開範囲は、サービス単位の制限とメンバー単位の制限の積集合（共通部分）になります。`transports` を省略すると制限は追加されず、`[]` を指定するとすべてのリモートトランスポートを拒否します。`ws` は `websocket` に正規化されます。カスタムトランスポートでは、リスナーラベルではなく実装の `name` を使用します。無効な宣言は公開時に失敗します。なお、これらの制限はリスナーを起動するものではなく、認証や権限の代替にもなりません。

入力トランスポートの判定はサーバーが行います。リクエストヘッダーや RPC 引数で別のトランスポート ID を選択することはできません。HTTP 呼び出しとバッチ、永続接続でのメソッド呼び出し、およびプロパティ操作のすべてで同じ境界が適用されます。ディスカバリ、OpenAPI、および返されるネストされたサービスインターフェースには対応する公開範囲が表示され、既知のサービス名や定義 ID を呼び出しても制限をバイパスすることはできません。信頼されたインプロセス呼び出しは引き続きローカル操作として扱われます。

トランスポート制限によってインターフェースディスカバリが拒否された場合、クライアントには未知のサービスに対して返されるのと同じ「サービスが見つかりません」というレスポンスが返されます。サーバーは、リクエストされたサービス、ピア ID、および実際の入力トランスポートを含む警告ログを記録するため、運用担当者は呼び出し元に非公開サービスの存在を明かすことなく、拒否されたルートと未公開のサービスを区別できます。

転送される定義には、オプションのトランスポート制限が含まれます。ゲートウェイがこれらの制限を緩めることはできません。これらのフィールドを持たない古いパブリッシャーからの定義は、引き続きトランスポートによる制限を受けません。また、リモート転送には明示的な[ゲートウェイ ACL](./authentication.md#forwarding-through-a-gateway)も必要です。

## 使い分けの基準 {#when-to-choose-what}

### HTTP {#http}

次のような場合に HTTP を選択します。

- ブラウザーからサービスを直接呼び出す場合（ストリーミングや長寿命のセッションが必要な場合のみ WebSocket を使用します）。
- クライアントとサーバーの間にリバースプロキシ（NGINX、Cloud Load Balancer、K8s Ingress）がある場合。HTTP/1.1 は特別な設定なしでこれらを通過できます。
- curl でデバッグ可能なエンドポイントが必要な場合。

コスト: 呼び出しごとの HTTP フレーミングオーバーヘッド（約 50〜200 µs）。人間による操作主体のトラフィックでは無視できますが、サービス間通信のホットパスでは顕著になります。Node.js では、`HttpNativeServer` は小さな HTTP `200` `application/json` `/netron/invoke` レスポンス（`<= 4096` 文字かつ `content-encoding` なし）を Web `ReadableStream` でラップする代わりに、バックプレッシャーのドレイン処理付きで `ServerResponse` に直接書き込みます。

### WebSocket {#websocket}

次のような場合に WebSocket を選択します。

- サーバープッシュ（サブスクリプション、長寿命のイベント）が必要な場合。
- 永続的なセッション（接続ごとに 1 回認証をセットアップし、多数の呼び出しで再利用する）が必要な場合。
- ブラウザーからの呼び出しごとのオーバーヘッドを抑えたい場合。

コスト: サーバー上の接続状態。WebSocket はステートフルであるため、Pod あたりの接続数制限が適用されます。

### TCP {#tcp}

次のような場合に TCP を選択します。

- プライベートネットワーク内のクラスターにおけるサーバー間通信の場合。
- 可能な限り低いレイテンシが必要な場合。
- リバースプロキシが不要な場合（TCP はほとんどの HTTP 専用プロキシを通過できません）。

コスト: ピアのペアごとに 1 本の永続的な TCP 接続。RPC 呼び出しはその接続上で多重化されるため、追加の接続プールは不要です。

### Unix ソケット {#unix-sockets}

次のような場合に Unix ソケットを選択します。

- 同じホスト上の 2 つのプロセスが通信する必要がある場合（サイドカーパターン、CLI ↔ デーモン）。
- ファイルシステムのパーミッションによる OS レベルのアクセス制御を行いたい場合。
- TCP/TLS のオーバーヘッドをゼロにしたい場合。

制限事項: 同一ホスト内に限られます。Omnitron CLI は、ローカルのスーパーバイザーとの通信に Unix ソケットを使用します。

## トランスポートオプション — 共通 {#transport-options--common}

すべてのトランスポートは共通の `TransportOptions` ベース（`netron/transport/types.ts`）を継承しています。よく使用されるフィールドは次のとおりです。

| オプション | デフォルト | 効果 |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path` | — | リッスン先（サーバーの `options` で設定） |
| `host` | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP) | バインドするインターフェース |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | デコード前にチェックされる受信パケットの絶対上限 |
| `connectTimeout` | `10_000` | クライアントおよびサーバーにおけるトランスポート確立とピアグリーティングの期限 |
| `requestTimeout` | `5_000` (ベース)、`HttpNativeServer` では `30_000` (`0` で無効化) | リクエストごとのタイムアウト |
| `streamTimeout` | `30_000` | アイドル状態のストリームのタイムアウト |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | キープアライブ設定オブジェクト |
| `compression` | `false` | メッセージ圧縮を有効化 |

その上にトランスポート固有のオプションが重なります。

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（Nagle アルゴリズムを無効化）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例: `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

統合された `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` オプションは**存在しません**。これらの名前は存在しないため、上記の実際のオプション名を使用してください。

## HTTP と WebSocket 間でリクエストバジェットを共有する {#share-a-request-budget-across-http-and-websocket}

プロセスごとにリミッターを 1 つ作成し、同じクライアントにサービスを提供するリスナーに同じオブジェクトを渡します。1 つのクライアントキーは、両方のトランスポートにわたって 1 つの固定ウィンドウを持ちます。リミッターには、すべてのクライアントを対象とする固定ウィンドウもあります。各ウィンドウは最初に受け入れられたリクエストで開始され、`windowMs` 後にリセットされます。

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

HTTP はボディを読み取る前に 1 ユニットを予約します。N 回の呼び出しを含むバッチでは、最初のハンドラーが実行される前にさらに N−1 ユニットが必要になります。バッチが残りの許容量を超える場合でも、受信リクエスト自体はカウントされ、ハンドラーは一切実行されません。WebSocket を開く操作と、呼び出しまたはタスクを開始する操作は、それぞれ 1 ユニットを消費します。ウィンドウが満杯になった場合でも、すでに処理中のリクエストに対するレスポンスは完了できます。

デフォルトのキーはリモートソケットアドレスです。`trustProxy` は、通常のリクエストおよびアップグレード時に転送ヘッダーを上書きする信頼済みプロキシ経由でのみ到達可能なリスナーでのみ有効にしてください。バジェットを使い果たした HTTP リクエストまたはアップグレードは、`429` と秒単位の `Retry-After` を受け取ります（`HttpClient` は再送信を行わずにこれを `retryAfterMs` にパースします。共有 `RetryManager` のデフォルトポリシーでは、ハンドラーが書き込みをコミットした後に `429` を返す可能性があるため、HTTP `429` を自動リトライする前に `idempotent: true` が必要になります）。クライアントごとのウィンドウとグローバルウィンドウの両方が同時に枯渇した場合、リミッターはどちらのバジェットも消費せずに拒否を `clientRefusals` に 1 回カウントし、`limit: maxRequests` を報告して、`retryAfter` が両方のウィンドウをカバーするように `resetAt = Math.max(client.resetAt, global.resetAt)` を計算します。

`requestLimiter.getStats()` を呼び出すと、 `totals` 配下のリアルタイムの受け入れ合計数 `{ admitted, refunded, clientRefusals, globalRefusals }`（作成時または 4 つのカウンターすべてを `0` にリセットする最後の `destroy()` 以降に受け入れ／返金されたコストユニット数および拒否回数）を確認できます。確立済みの WebSocket 上では、呼び出し元は Netron のレート制限エラーを受け取ります。次のフレームを配信できないストリームや、拒否がまだ保留中であるにもかかわらず送信を続けるピアは、WebSocket コード 1013 で閉じられます。このクローズは、上限付きの再接続バックオフで処理してください。オプションの `whitelist` に含まれるキーは、両方の上限をバイパスします。別々のデーモンプロセスはそれぞれ独立したウィンドウを保持します。トランスポートの受け入れ後にも、メソッドの認可は引き続き適用されます。

## 接続数制限とライフサイクル {#connection-limits-and-lifecycle}

`Netron` は、1 つのコネクションマネージャーを通じて `maxTotalConnections`（デフォルト **100**）および `maxConnectionsPerPeer`（デフォルト **10**）を強制します。保留中の着信グリーティングも容量を占有します。送信側 HTTP ピアハンドルもカウント対象になりますが、受信側 HTTP リクエストにはそれぞれのトランスポートミドルウェアの制限が使用されます。これらの設定が警告のみを出力していた古いビルドからアップグレードする前に、実測されたピーク同時接続数に基づいて制限値を設定してください。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` は、実際の接続数、ピアごとのカウント、およびトランスポートのバイト合計数を報告します。スロットは、切断時、ハンドシェイク拒否時、およびシャットダウン時（リッスンサーバーを一切起動しないクライアントを含む）に解放されます。

ピア ID はルーティング用の識別子であり、**認証ではありません**。着信グリーティングによって、すでに接続済みの識別子を置き換えることはできません。同時に接続する認証済みプリンシパルごとに個別の `Netron` インスタンスを使用してください。同じサーバー上で同じ識別子を再利用する場合は、先に古い接続を切断してください。ID は空白文字や制御文字を含まない 256 文字以内に制限されています。グリーティングは 4096 バイト以内に収まり、`connectTimeout` 以内に完了する必要があります。

Netron はピアハンドシェイクと合わせて再接続を管理します。Netron が所有するソケットでは生のトランスポートの再接続が無効化されており、リカバリーループの競合を防ぎます。Netron を停止すると、保留中のハンドシェイクと再接続はキャンセルされ、遅延して届いた結果はクローズされます。

設定されたすべてのサーバートランスポートが利用可能になり起動した場合にのみ、起動は成功します。いずれかのリスナーが失敗すると、Netron は他のファクトリの完了を待ってから、`stop()` と同じクリーンアップ経路ですべての作成済みリスナーと接続を閉じます。遅延したファクトリによって失敗した起動の後にソケットが取り残されることはありません。WebSocket の準備完了判定は、ホスト解決や外部 HTTP サーバーを含め、ネイティブリスナーの完了を待機します。バインドエラーが発生した場合、準備完了のアダプターを返すのではなく起動を拒否します。オプションや `ws://host:0` アドレスでポート `0` を指定すると OS に空きポートを要求しますが、プロトコルのデフォルトポートが選択されることはありません。同時に実行された `stop()` はそのライフサイクルに合流します。クリーンアップの実行中は新しい `start()` や `connect()` は拒否されます。再試行のために設定は保持されます。

クローズの失敗は正常な停止として扱われず、エラーとして報告されます。他のリソースは引き続き解放され、失敗したリスナーは `stop()` で再試行できるように登録されたまま残ります。不完全なクリーンアップによって残されたリスナーに対して `start()` が準備完了を宣言することはできません。再試行する前に、元の起動エラーおよびクリーンアップエラーを確認してください。

永続的な RPC 接続は、切断されるまでリース状態のまま維持されます。プールサイズ、アイドルクリーンアップ、およびプールハートビートの各オプションは、`connectionManager` を通じて直接管理される未リースの予備接続に適用されます。これらによって追加の RPC ソケットが作成されたり、他の面ではアイドル状態の永続ピアが退避されたりすることはありません。死活監視はトランスポートのキープアライブが担います。

## TLS {#tls}

現在、Netron トランスポートは組み込みの TLS／`tls` オプションを公開していません。TLS はプロセスの前段にあるロードバランサー、Ingress、またはリバースプロキシで終端してください（HTTP と WebSocket はこれらを問題なく通過します）。ホスト間の TCP 通信については、プライベートネットワークまたはトンネル上で実行してください。

Unix ソケットにはトランスポート暗号化は不要であり、アクセス制御はファイルシステムのパーミッションによって行われます。

## 同じサービス、複数のトランスポート — 何が変わるのか {#same-service-multiple-transports--what-changes}

サービスコード側では何も変わりません。ディスパッチロジックも、ミドルウェアスタックも、エラーマッピングも同じです。メソッド本体からはトランスポートの存在を意識する必要はありません。

クライアント側にはいくつかの違いがあります。

- **ブラウザー**は HTTP と WebSocket のみを使用できます。
- **ストリーミングメソッド**（`AsyncIterable<T>` を返すメソッド）には WS、TCP、または Unix が必要です。HTTP ではストリーミングできません。
- **WS の接続状態**は呼び出しをまたいで維持されます。初期の認証情報は各呼び出しの前に再検証されるため、失効やロールの変更は接続時点のまま固定されません。HTTP はリクエストごとに認証を行います。

## トランスポートレジストリ {#the-transport-registry}

トランスポートはプラガブルです。**すべての `Netron` インスタンスは独自のレジストリを所有しており**（コンストラクター内の `new TransportRegistry()`）、そこには `tcp`、`ws`/`websocket`、`unix` が自動登録されます。独自のトランスポートを追加するには、トランスポートインターフェースを実装して**インスタンスに**登録します。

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

`registerTransportServer` は名前が先に登録されていないと `NotFound` をスローするため、2 つの呼び出しには順序があります。

カスタムトランスポートは、それを提供する各 Netron インスタンスに登録してください。トランスポートレジストリはインスタンスが所有しています。

## ランタイム別のトランスポート対応状況 {#cross-runtime-transport-availability}

| ランタイム | HTTP | WebSocket | TCP | Unix |
| ---------- | ---- | --------- | --- | ---- |
| Node       | ✓    | ✓         | ✓   | ✓    |
| Bun        | ✓    | ✓         | ✓   | ✓    |
| Deno       | ✓    | ✓         | ✓   | ✓    |
| ブラウザー | ✓    | ✓         | —   | —    |

新規作成した `Netron` には、すでに `tcp`、`ws`/`websocket`、`unix` が登録されています。**HTTP は自動登録されない**ため、HTTP サーバーを起動する前にインスタンスへ登録してください。

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

ブラウザー向けには、[Netron ブラウザー用クライアント](../../frontend/netron/browser.md)を使用してください。

## HTTP の失敗とデッドライン {#http-failures-and-deadlines}

Titan とブラウザー用クライアントは、どちらも同じ `netron-protocol` コントラクトを通じて HTTP エラーをデコードします。数値コード、10 進数文字列コード、および共有シンボルコードは、ピア、直接接続、リクエストごとのヒントの各経路でもカテゴリーが保持されます。未知のアプリケーションシンボルは `details.errorCode` に残り、HTTP の失敗ステータスがカテゴリーとして扱われます。リクエストヘッダー、相関ヘッダー、トレースヘッダーもデコード後に保持されます。401/403 による拒否は、内部エラーやリトライ可能な障害に変換してはなりません。

リクエストのデッドラインは、レスポンスヘッダーとボディの読み取りの両方を対象とします。並行する各リクエストは独自のキャンセルコントローラーを持っており、接続を閉じると保留中のすべてのリクエストがキャンセルされます。`connection.send()` を通じて送信された有効なリクエストは、トランスポート障害やリモートからの拒否を呼び出し元へ伝播します。タイムアウトは確認応答を受信できなかったことを意味するものであり、リモート側の変更が取り消されたことを意味するものではありません。

## アンチパターン {#anti-patterns}

- **デフォルトで 4 つすべてのトランスポートをバインドすること。** 開いたトランスポートはそれぞれがポートであり、攻撃対象領域になります。必要なものだけをバインドしてください。
- **サービス間のホットパスに HTTP を使用すること。** 呼び出しごとのフレーミングコストが支配的になります。クラスター内では TCP または WS を使用してください。
- **短命なクライアントに WebSocket を使用すること。** 接続して 1 回だけ呼び出しを行い、すぐ切断するような短命なクライアントでは、接続確立のコストを何度も支払うことになります。HTTP のほうがシンプルです。
- **パケット上限をデフォルトの 16 MiB のままにしておくこと。** `maxPacketSize`（および HTTP の `maxRequestSize`）は、コントラクトが実際に必要とするサイズまで小さく設定してください。信頼できないピアを扱うトランスポートにおいて、意図しないメモリ増幅を防ぐ防御策になります。
