---
sidebar_position: 2
id: "ja/titan/netron/transports"
slug: "/ja/docs/titan/netron/transports"
title: "トランスポート"
description: "HTTP、WebSocket、TCP、Unix — 選択基準と設定方法。"
locale: "ja"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# トランスポート {#transports}

トランスポートとは、Netron が使用する通信プロトコル（ワイヤープロトコル）のことです。4 種類のトランスポートが組み込まれており、それぞれオプトインで有効化します。同じ `@Service` クラスは、バインドしたどのトランスポートからでも、同じ呼び出し規約と同じミドルウェアスタックで到達できます。

## 4 つのトランスポート {#the-four-transports}

| トランスポート | 最適な用途                                            | レイテンシ | スループット | ストリーミング |
| -------------- | ----------------------------------------------------- | ---------- | ------------ | -------------- |
| HTTP           | ブラウザー、REST 連携、リバースプロキシ環境           | 中         | 低〜中       | 非対応         |
| WebSocket      | ブラウザーのサブスクリプション、永続クライアントセッション | 低         | 高           | 対応           |
| TCP            | クラスター内のサービス間通信                          | 最低       | 最高         | 対応           |
| Unix           | サイドカー、CLI ↔ デーモン、低オーバーヘッドのローカル IPC | 最低       | 最高         | 対応           |

## トランスポートの設定 {#configuring-transports}

トランスポートは、アプリケーションの `Netron` インスタンスに**起動前**に登録します。`registerTransportServer` はサーバー設定を保存し、`app.start()` が登録されたリスナーを起動します。

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` は、トランスポートキー、サーバーラベル、および `options` オブジェクト（`{ host?, port?, path?, … }`）を受け取ります。起動したトランスポートのみがバインドされます。制限のない公開サービスは、バインドされた各トランスポートから到達可能です。リモートの公開範囲を制限するには、サービスまたはメンバーの宣言で指定します。

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

実際に有効となる公開範囲は、サービス単位の制限とメンバー単位の制限の共通部分（積集合）です。`transports` を省略した場合は制限が追加されず、`[]` を指定するとすべてのリモートトランスポートが拒否されます。`ws` は `websocket` に正規化されます。カスタムトランスポートでは、リスナーラベルではなくその実装の `name` が使用されます。無効な宣言は公開時に失敗します。なお、この制限によってリスナーが起動されることはなく、認証や権限設定の代替にもなりません。

受信トランスポートの判定はサーバー側で行われます。リクエストヘッダーや RPC 引数で別のトランスポート識別子を選択することはできません。HTTP 呼び出しとバッチ処理、永続的なメソッド呼び出し、およびプロパティ操作は、すべて同じ境界を強制します。ディスカバリー、OpenAPI、および返されるネストされたサービスインターフェースには対応する公開範囲が表示され、既知のサービス名や定義 ID を呼び出しても制限をバイパスすることはできません。信頼されたインプロセス呼び出しは引き続きローカル操作として扱われます。

トランスポート制限によってインターフェースディスカバリーが拒否された場合、クライアントには未知のサービスを指定した場合と同じ「サービスが見つからない」応答が返されます。サーバーは、リクエストされたサービス、ピア ID、および実際の受信トランスポートを含む警告をログに記録するため、運用担当者は呼び出し元にプライベートサービスの存在を漏らすことなく、拒否されたルートと未公開のサービスを区別できます。

転送された定義には、オプションのトランスポート制限が含まれます。ゲートウェイがこの制限を緩和することはできません。これらのフィールドを持たない古いパブリッシャーからの定義は、トランスポートによる制限を受けません。リモート転送には、明示的な[ゲートウェイ ACL](./authentication.md#forwarding-through-a-gateway)も必要です。

## 使い分けの基準 {#when-to-choose-what}

### HTTP {#http}

HTTP を選択すべきケース:

- ブラウザーからサービスを直接呼び出す場合（ストリーミングや長時間のセッションが必要な場合のみ WebSocket を使用します）。
- クライアントとサーバーの間にリバースプロキシ（NGINX、Cloud Load Balancer、K8s Ingress など）が存在する場合。HTTP/1.1 は特別な設定なしでこれらを通過できます。
- curl でデバッグ可能なエンドポイントが必要な場合。

コスト: 呼び出しごとの HTTP フレーミングオーバーヘッド（約 50〜200 µs）。人間の操作を起点とするトラフィックでは無視できる程度ですが、サービス間のホットパスでは大きな影響があります。

### WebSocket {#websocket}

WebSocket を選択すべきケース:

- サーバープッシュ（サブスクリプション、長寿命のイベント）が必要な場合。
- 永続セッション（接続ごとに 1 回認証を設定し、多数の呼び出しで再利用する構成）が必要な場合。
- ブラウザーからの呼び出しあたりのオーバーヘッドを抑えたい場合。

コスト: サーバー上の接続状態。WebSocket はステートフルであるため、Pod ごとの接続数上限が適用されます。

### TCP {#tcp}

TCP を選択すべきケース:

- プライベートネットワーク配下のクラスター内でのサーバー間通信を行う場合。
- 可能な限り低いレイテンシが必要な場合。
- リバースプロキシが不要な場合（TCP はほとんどの HTTP 専用プロキシを通過できません）。

コスト: ピアのペアごとに 1 本の永続 TCP 接続。RPC 呼び出しはその接続上で多重化されるため、追加のコネクションプールは不要です。

### Unix ソケット {#unix-sockets}

Unix ソケットを選択すべきケース:

- 同一ホスト上の 2 つのプロセス間で通信する必要がある場合（サイドカーパターン、CLI ↔ デーモン）。
- ファイルシステムのパーミッションによる OS レベルのアクセス制御を行いたい場合。
- TCP/TLS のオーバーヘッドをゼロにしたい場合。

制限事項: 同一ホスト内のみに限定されます。Omnitron CLI はローカルのスーパーバイザーとの通信に Unix ソケットを使用しています。

## トランスポートオプション — 共通設定 {#transport-options--common}

すべてのトランスポートは共通の `TransportOptions` ベース（`netron/transport/types.ts`）を拡張しています。主なフィールドは以下のとおりです。

| オプション        | デフォルト                                      | 効果                                                                     |
| ----------------- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| `port` / `path`   | —                                               | リッスン先（サーバーの `options` で設定）                                |
| `host`            | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP)      | バインドするインターフェース                                             |
| `maxPacketSize`   | `16 * 1024 * 1024` (16 MiB)                     | 受信パケットの上限サイズ（デコード前にチェック）                         |
| `connectTimeout`  | `10_000`                                        | トランスポート確立およびピア挨拶（greeting）の期限（クライアントとサーバーの双方） |
| `requestTimeout`  | `5_000`                                         | リクエストごとのタイムアウト                                             |
| `streamTimeout`   | `30_000`                                        | アイドル状態のストリームのタイムアウト                                   |
| `keepAlive`       | `{ enabled?, interval?, timeout? }`             | キープアライブ設定オブジェクト                                           |
| `compression`     | `false`                                         | メッセージ圧縮の有効化                                                   |

これらに加えて、トランスポート固有のオプションが重なります。

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（Nagle アルゴリズムの無効化）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例: `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

共通の `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` といったオプションは**存在しません**。これらの名前は使用できないため、上記の実際のオプション名を使用してください。

## HTTP と WebSocket 間でリクエスト予算を共有する {#share-a-request-budget-across-http-and-websocket}

プロセスごとにリミッターを 1 つ作成し、同じクライアントを処理するリスナーに同じオブジェクトを渡します。1 つのクライアントキーは、両方のトランスポートにわたって 1 つの固定ウィンドウを共有します。また、リミッターはすべてのクライアントを対象とした固定ウィンドウも持ちます。各ウィンドウは最初に受理されたリクエストで開始され、`windowMs` 経過後にリセットされます。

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

HTTP はボディを読み取る前に 1 ユニットを予約します。N 個の呼び出しを含むバッチでは、最初のハンドラーが実行される前にさらに N−1 ユニットが必要になります。バッチが残りの許容枠を超えた場合でも受信リクエスト自体はカウントされ、ハンドラーは実行されません。WebSocket を開く操作と、呼び出しまたはタスクを開始する操作は、それぞれ 1 ユニットを消費します。すでに処理中のリクエストに対するレスポンスは、ウィンドウが満杯になった後でも完了できます。

デフォルトのキーはリモートソケットアドレスです。`trustProxy` は、通常のリクエストおよびアップグレード時に転送ヘッダーを確実に上書きする信頼済みプロキシ経由でのみ到達可能なリスナーに限定して有効にしてください。枠を使い切った HTTP リクエストまたはアップグレードは、`429` と秒単位の `Retry-After` を受け取ります。確立済みの WebSocket 上では、呼び出し元は Netron のレート制限エラーを受け取ります。次のフレームを配信できないストリームや、拒否応答が保留中のまま送信を続けるピアは、WebSocket コード 1013 で閉じられます。このクローズは上限付きの再接続バックオフで処理してください。オプションの `whitelist` に含まれるキーは、両方の上限をバイパスします。別のデーモンプロセスはそれぞれ独立したウィンドウを保持します。トランスポートの許可後にもメソッド認可は引き続き適用されます。

## 接続上限とライフサイクル {#connection-limits-and-lifecycle}

`Netron` は単一の接続マネージャーを通じて `maxTotalConnections`（デフォルト **100**）および `maxConnectionsPerPeer`（デフォルト **10**）を強制します。処理待ちの受信挨拶（greeting）も容量を消費します。送信 HTTP ピアハンドルもカウント対象になりますが、受信 HTTP リクエストは各トランスポートミドルウェアの上限を使用します。これらの設定が警告を出力するだけだった古いビルドからアップグレードする前に、実測されたピーク同時接続数に基づいて上限を設定してください。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` は、実際の接続数、ピアごとの接続数、およびトランスポートの総バイト数を報告します。スロットは切断時、ハンドシェイク拒否時、およびシャットダウン時に解放されます（リッスンサーバーを一切起動しないクライアントも含みます）。

ピア ID はルーティング用の識別子であり、**認証ではありません**。受信した挨拶によって、すでに接続済みの識別子を置き換えることはできません。同時に認証されるプリンシパルごとに個別の `Netron` インスタンスを使用するか、同じサーバー上で識別子を再利用する前に古い接続を切断してください。ID は空白文字や制御文字を含まない 256 文字以内に制限されています。挨拶は 4096 バイト以内に収まり、`connectTimeout` 以内に完了する必要があります。

Netron はピアハンドシェイクと合わせて再接続を管理します。Netron が所有するソケットでは、競合するリカバリループを防ぐため、生のトランスポートの再接続は無効化されています。Netron を停止すると、保留中のハンドシェイクと再接続はキャンセルされ、遅延して完了した結果は閉じられます。

起動は、設定されたすべてのサーバートランスポートが利用可能になり、起動を完了した場合にのみ成功します。いずれかのリスナーが失敗した場合、Netron は他のファクトリが確定するのを待ってから、`stop()` と同じクリーンアップパスを通じて作成されたすべてのリスナーと接続を閉じます。遅延したファクトリが起動失敗後にソケットを残すことはありません。WebSocket の準備完了判定では、ホスト解決や外部 HTTP サーバーを含めてネイティブリスナーの完了を待ちます。バインドエラーが発生した場合、準備完了のアダプターを返すのではなく起動を拒否します。オプションまたは `ws://host:0` アドレスでポート `0` を指定すると、OS に空きポートの割り当てを要求します（プロトコルのデフォルトポートが選択されることはありません）。同時に呼び出された `stop()` はそのライフサイクルに合流し、クリーンアップ実行中は新しい `start()` や `connect()` は拒否されます。設定はリトライのために保持されます。

クローズの失敗は正常な停止として扱われず、エラーとして報告されます。その場合でも他のリソースは解放され、失敗したリスナーは `stop()` でリトライできるよう登録されたままになります。不完全なクリーンアップによって残されたリスナーの上で `start()` が準備完了とみなすことはできません。リトライする前に、元の起動エラーとクリーンアップエラーをすべて確認してください。

永続的な RPC 接続は、切断されるまでリースされた状態を維持します。プールサイズ、アイドルクリーンアップ、およびプールハートビートの各オプションは、`connectionManager` を通じて直接管理される未リースの予備接続に適用されるものであり、追加の RPC ソケットを作成したり、アイドル状態の永続ピアを強制退去させたりすることはありません。生存確認はトランスポートのキープアライブが担います。

## TLS {#tls}

Netron のトランスポートには、現在組み込みの TLS/`tls` オプションはありません。TLS の終端は、プロセスの前段にあるロードバランサー、Ingress、またはリバースプロキシで行ってください（HTTP と WebSocket はこれらを問題なく通過します）。ホスト間で TCP を使用する場合は、プライベートネットワークまたはトンネル上で実行してください。

Unix ソケットではトランスポート暗号化は不要です。アクセス制御はファイルシステムのパーミッションで行います。

## 同じサービス、複数のトランスポート — 何が変わるのか？ {#same-service-multiple-transports--what-changes}

サービスコード自体は一切変わりません。ディスパッチロジック、ミドルウェアスタック、エラーマッピングはすべて同じです。メソッド本体からはトランスポートの違いは意識されません。

クライアント側にはいくつかの違いがあります。

- **ブラウザー**は HTTP と WebSocket のみを使用できます。
- **ストリーミングメソッド**（`AsyncIterable<T>` を返すもの）には WS、TCP、または Unix が必要です。HTTP はストリーミングに対応していません。
- **WS の接続状態**は呼び出しをまたいで維持されます。初期の認証情報は各呼び出しの前に再検証されるため、失効やロールの変更は接続時の状態に固定されません。HTTP はリクエストごとに認証を行います。

## トランスポートレジストリ {#the-transport-registry}

トランスポートはプラガブル（差し替え可能）です。**すべての `Netron` インスタンスは独自のレジストリを所有しており**（コンストラクター内の `new TransportRegistry()`）、`tcp`、`ws`/`websocket`、および `unix` が自動的に登録されます。独自のトランスポートを追加するには、トランスポートインターフェースを実装し、**そのインスタンスに**登録します。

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

名前が先に登録されていないと `registerTransportServer` は `NotFound` をスローするため、これら 2 つの呼び出しは順序どおりに行う必要があります。

カスタムトランスポートは、それを提供する各 Netron インスタンスに登録してください。トランスポートレジストリはインスタンスが所有します。

## ランタイム別のトランスポート利用可否 {#cross-runtime-transport-availability}

| ランタイム | HTTP | WebSocket | TCP | Unix |
| ---------- | ---- | --------- | --- | ---- |
| Node       | ✓    | ✓         | ✓   | ✓    |
| Bun        | ✓    | ✓         | ✓   | ✓    |
| Deno       | ✓    | ✓         | ✓   | ✓    |
| ブラウザ   | ✓    | ✓         | —   | —    |

新規の `Netron` インスタンスには、すでに `tcp`、`ws`/`websocket`、および `unix` が組み込まれています。
**HTTP は自動登録されません** — HTTP サーバーを起動する前にインスタンスへ登録してください:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

ブラウザ環境では、[Netron ブラウザクライアント](../../frontend/netron/browser.md)を使用してください。

## HTTP の失敗とデッドライン {#http-failures-and-deadlines}

Titan とブラウザクライアントは、同じ `netron-protocol` コントラクトを通じて HTTP エラーをデコードします。数値コード、10 進文字列コード、および共有シンボルコードは、ピア、直接接続、リクエストごとのヒントの各パスにおいてカテゴリを保持します。未知のアプリケーションシンボルは `details.errorCode` に残り、HTTP の失敗ステータスがカテゴリとなります。リクエストヘッダー、相関ヘッダー、トレースヘッダーはデコード後も保持されます。401/403 による拒否が内部エラーやリトライ可能な障害に変換されてはなりません。

リクエストのデッドラインは、レスポンスヘッダーとボディの消費の両方を対象とします。並行する各リクエストは独自のキャンセルコントローラーを持ち、接続を閉じると保留中のすべてのリクエストがキャンセルされます。`connection.send()` 経由で送信された有効なリクエストは、トランスポートの失敗やリモートの拒否を呼び出し元へ伝播します。タイムアウトは確認を受信できなかったことを意味するのであり、リモートでの変更が取り消されたことを意味するわけではありません。

## アンチパターン {#anti-patterns}

- **デフォルトで 4 つのトランスポートすべてをバインドすること。** 開かれた各トランスポートはそれぞれポートであり、攻撃対象領域（アタックサーフェス）となります。必要なものだけをバインドしてください。
- **サービス間のホットパスに HTTP を使用すること。** 呼び出しごとのフレーミングコストが支配的になります。クラスター内では TCP または WS を使用してください。
- **短命なクライアントに WebSocket を使用すること。** 接続して 1 回呼び出しを行い切断するような短命なクライアントでは、接続セットアップのコストを何度も支払うことになります。HTTP の方がシンプルです。
- **パケット上限をデフォルトの 16 MiB のままにしておくこと。** `maxPacketSize`（および HTTP の `maxRequestSize`）は、コントラクトで実際に必要なサイズまで引き下げてください。これにより、信頼できないピアとのトランスポートにおける意図しないメモリ増幅を防ぐことができます。
