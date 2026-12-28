---
sidebar_position: 2
id: "ja/titan/netron/transports"
slug: "/ja/docs/titan/netron/transports"
title: "トランスポート"
description: "HTTP、WebSocket、TCP、Unix — 選択基準と設定方法。"
locale: "ja"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# トランスポート {#transports}

トランスポートとは、Netron が通信に使用するワイヤープロトコルです。4 つのトランスポートが組み込まれており、それぞれオプトイン方式で利用します。バインドしたどのトランスポート経由でも、同じ呼び出し規約と同じミドルウェアスタックを使って同じ `@Service` クラスに到達できます。

## 4 つのトランスポート {#the-four-transports}

| トランスポート | 最適な用途 | レイテンシ | スループット | ストリーミング |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | ブラウザ、REST 連携、リバースプロキシ環境 | 中  | 低〜中    | 不可        |
| WebSocket  | ブラウザのサブスクリプション、永続的なクライアントセッション | 低     | 高       | 対応       |
| TCP        | クラスター内のサービス間通信 | 最低  | 最高    | 対応       |
| Unix       | サイドカー、CLI ↔ デーモン、低オーバーヘッドなローカル IPC | 最低  | 最高    | 対応       |

## トランスポートの設定 {#configuring-transports}

アプリケーションの `Netron` インスタンスに、**起動前**にトランスポートを登録します。`registerTransportServer` はサーバー設定を保存し、`app.start()` が登録されたリスナーを起動します：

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

`registerTransportServer(name, { name, options })` は、トランスポートキー、サーバーラベル、および `options` オブジェクト（`{ host?, port?, path?, … }`）を受け取ります。起動したトランスポートのみがバインドされます。制限のない公開サービスは、バインドされた各トランスポート経由で到達可能です。リモート公開範囲を制限するには、サービスまたはメンバーの宣言で指定します：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

有効な公開範囲は、サービスレベルの制限とメンバーレベルの制限の共通部分（積集合）になります。`transports` を省略した場合は制限が追加されず、`[]` を指定するとすべてのリモートトランスポートが拒否されます。`ws` は `websocket` に正規化されます。カスタムトランスポートでは、リスナーラベルではなく実装の `name` を使用します。無効な宣言は公開（publication）時に失敗します。これらの制限はリスナーを起動するものではなく、認証や権限の代替にもなりません。

受信トランスポートはサーバー側で決定されます。リクエストヘッダーや RPC 引数によって別のトランスポート識別子を選択することはできません。HTTP 呼び出しおよびバッチ、永続的なメソッド呼び出し、プロパティ操作はすべて同じ境界を強制します。ディスカバリー、OpenAPI、および返却されるネストされたサービスインターフェースには対応する公開範囲が表示され、既知のサービス名や定義 ID を呼び出しても制限をバイパスすることはできません。信頼されたインプロセス呼び出しは、引き続きローカル操作として扱われます。

トランスポート制限によってインターフェースディスカバリーが拒否された場合、クライアントは不明なサービスに対して返されるものと同じ「サービスが見つかりません」というレスポンスを受け取ります。サーバーは、リクエストされたサービス、ピア ID、および実際の受信トランスポートを含む警告ログを出力するため、運用者は呼び出し元にプライベートサービスの存在を明かすことなく、拒否されたルートと未公開のサービスを区別できます。

フォワードされた定義（Forwarded definitions）は、オプションでトランスポート制限を保持できます。ゲートウェイがそれらの制限を緩和することはできません。これらのフィールドを持たない古いパブリッシャーからの定義は、トランスポートによる制限を受けません。リモートフォワーディングには、明示的な [ゲートウェイ ACL](./authentication.md#forwarding-through-a-gateway) も必要です。

## 用途に応じた選択基準 {#when-to-choose-what}

### HTTP {#http}

次の場合に HTTP を選択します：

- ブラウザからサービスを直接呼び出す場合（ストリーミングや長時間接続のセッションが必要な場合のみ WebSocket を使用してください）。
- クライアントとサーバーの間にリバースプロキシ（NGINX、クラウドロードバランサー、K8s Ingress）がある場合。HTTP/1.1 は特別な設定なしでこれらを通過します。
- curl でデバッグ可能なエンドポイントが必要な場合。

コスト：呼び出しごとの HTTP フレーミングのオーバーヘッド（約 50〜200 µs）が発生します。人間が操作するトラフィックでは無視できますが、サービス間のホットパスでは大きな影響があります。

### WebSocket {#websocket}

次の場合に WebSocket を選択します：

- サーバープッシュ（サブスクリプション、長時間続くイベント）が必要な場合。
- 永続的なセッション（接続ごとに一度認証を設定し、多数の呼び出しで再利用）が必要な場合。
- ブラウザから呼び出しごとのオーバーヘッドを低く抑えたい場合。

コスト：サーバー側で接続状態を保持する必要があります。WebSocket はステートフルであり、Pod ごとの接続数制限が適用されます。

### TCP {#tcp}

次の場合に TCP を選択します：

- プライベートネットワーク背後にあるクラスター内のサーバー間通信の場合。
- 可能な限り低いレイテンシが必要な場合。
- リバースプロキシが不要な場合（TCP はほとんどの HTTP 専用プロキシを通過できません）。

コスト：ピアのペアごとに 1 本の永続的な TCP 接続が維持されます。RPC 呼び出しはその接続上で多重化されるため、追加のコネクションプールは不要です。

### Unix ソケット {#unix-sockets}

次の場合に Unix を選択します：

- 同一ホスト上の 2 つのプロセス間で通信する必要がある場合（サイドカーパターン、CLI ↔ デーモン）。
- ファイルシステムのパーミッションによる OS レベルのアクセス制御が必要な場合。
- TCP/TLS のオーバーヘッドをゼロにしたい場合。

制限事項：同一ホスト内でのみ利用可能です。Omnitron CLI は、ローカルのスーパーバイザーとの通信に Unix ソケットを使用しています。

## トランスポートオプション — 共通 {#transport-options--common}

すべてのトランスポートは共通の基底型 `TransportOptions`（`netron/transport/types.ts`）を拡張しています。よく使用されるフィールドは次のとおりです：

| オプション | デフォルト | 効果 |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | リッスン先（サーバーの `options` で設定します） |
| `host`              | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP) | バインドするインターフェース |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | 受信パケットの上限サイズ（デコード前にチェックされます） |
| `connectTimeout`    | `10_000`               | クライアントおよびサーバーにおけるトランスポート確立とピアグリーティングの期限 |
| `requestTimeout`    | `5_000`                | リクエストごとのタイムアウト |
| `streamTimeout`     | `30_000`               | アイドル状態のストリームのタイムアウト |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | キープアライブ設定オブジェクト |
| `compression`       | `false`                | メッセージ圧縮を有効にするかどうか |

これらに加えて、トランスポート固有のオプションが階層化されます：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（Nagle アルゴリズムの無効化）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例：`'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

統一された `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` というオプションは**存在しません**。これらの名前は存在しないため、上記の実際のオプション名を使用してください。

## HTTP と WebSocket 間でリクエストバジェットを共有する {#share-a-request-budget-across-http-and-websocket}

プロセスごとにリミッターを 1 つ作成し、同じクライアントを処理するリスナーに同じオブジェクトを渡します。1 つのクライアントキーは、両方のトランスポートをまたいで 1 つの固定ウィンドウを共有します。また、リミッターは全クライアント共通の固定ウィンドウも持ちます。各ウィンドウは最初に受け付けられたリクエストで開始され、`windowMs` 経過後にリセットされます。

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

HTTP はボディを読み取る前に 1 単位を予約します。N 個の呼び出しを含むバッチでは、最初のハンドラーが実行される前に追加で N−1 単位が必要になります。バッチが残りの許容枠を超える場合でも、受信リクエスト自体はカウントされ、ハンドラーは一切実行されません。WebSocket を開く操作と、呼び出しまたはタスクを開始する操作は、それぞれ 1 単位を消費します。すでに処理中のリクエストに対するレスポンスは、ウィンドウが満杯になった後でも完了できます。

デフォルトのキーはリモートソケットアドレスです。`trustProxy` は、通常のリクエストやアップグレード時に転送ヘッダーを確実に上書きする信頼済みプロキシ経由でのみ到達可能なリスナーに対してのみ有効にしてください。上限に達した HTTP リクエストまたはアップグレードは、`429` と秒単位の `Retry-After` を返します。確立済みの WebSocket 上では、呼び出し元は Netron のレート制限エラーを受け取ります。次のフレームを配信できないストリーム、または拒否応答が保留中にもかかわらず送信を続けるピアは、WebSocket コード 1013 で切断されます。この切断は、上限付きの再接続バックオフで処理してください。オプションの `whitelist` に含まれるキーは、両方の上限をバイパスします。別々のデーモンプロセスはそれぞれ独立したウィンドウを管理します。メソッドの認可は、トランスポートの受け入れ後に引き続き適用されます。

## 接続数制限とライフサイクル {#connection-limits-and-lifecycle}

`Netron` は、1 つの接続マネージャーを通じて `maxTotalConnections`（デフォルト **100**）および `maxConnectionsPerPeer`（デフォルト **10**）を強制します。保留中の受信グリーティングも容量を占有します。送信側 HTTP ピアハンドルもカウント対象となり、受信側 HTTP リクエストは各トランスポートのミドルウェア制限を使用します。これらの設定が警告を出力するだけだった古いビルドからアップグレードする前に、計測されたピーク時の同時接続数に基づいて制限を設定してください。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` は、実際の接続数、ピアごとの接続数、およびトランスポートの総バイト数を報告します。スロットは、切断、ハンドシェイクの拒否、およびシャットダウン時に解放されます（リッスン用サーバーを起動しないクライアントを含みます）。

ピア ID はルーティング用の識別子であり、**認証ではありません**。受信グリーティングによってすでに接続済みの識別子を置き換えることはできません。同時に認証されるプリンシパルごとには別々の `Netron` インスタンスを使用するか、同じサーバー上で識別子を再利用する前に古い接続を切断してください。ID は空白文字・制御文字を含まない最大 256 文字に制限されています。グリーティングは 4096 バイト以内に収まり、`connectTimeout` 以内に完了する必要があります。

Netron はピアハンドシェイクとともに再接続を所有・管理します。自身が所有するソケットに対しては生のトランスポート再接続が無効化され、競合するリカバリーループの発生を防ぎます。Netron を停止すると、保留中のハンドシェイクおよび再接続はキャンセルされ、遅延して到着した結果は閉じられます。

起動は、設定されたすべてのサーバートランスポートが利用可能になり、起動を完了した場合にのみ成功します。いずれかのリスナーが失敗した場合、Netron は他のファクトリの完了を待った後、`stop()` と同じクリーンアップパスを通じて作成されたすべてのリスナーと接続を閉じます。遅延したファクトリが、失敗した起動の後にソケットを残すことはありません。WebSocket の準備完了（readiness）は、ホスト解決や外部 HTTP サーバーを含め、ネイティブリスナーの完了を待ちます。バインドエラーが発生した場合は、準備完了のアダプターを返すのではなく起動を拒否します。オプションまたは `ws://host:0` アドレスでポート `0` を指定すると、OS に空きポートの割り当てを要求します。プロトコルのデフォルトポートが選択されることはありません。
同時実行された `stop()` はそのライフサイクルに合流し、クリーンアップの実行中は新しい `start()` または `connect()` は拒否されます。設定はリトライのために保持されます。

クローズの失敗は、正常な停止として扱われるのではなくエラーとして報告されます。他のリソースは引き続き解放され、失敗したリスナーは `stop()` をリトライできるように登録されたまま残ります。`start()` は、不完全なクリーンアップによって残されたリスナーに対して準備完了を主張することはできません。リトライする前に、元の起動エラーおよびクリーンアップエラーを確認してください。

永続的な RPC 接続は、切断されるまでリースされた状態を維持します。プールサイズ、アイドルクリーンアップ、およびプールハートビートの各オプションは、`connectionManager` を通じて直接管理される未リースの予備接続に適用されるものであり、追加の RPC ソケットを作成したり、アイドル状態であっても永続ピアを強制排除したりすることはありません。生存確認（liveness）はトランスポートのキープアライブが担います。

## TLS {#tls}

現在、Netron のトランスポートは組み込みの TLS/`tls` オプションを公開していません。TLS はプロセスの前段にあるロードバランサー、Ingress、またはリバースプロキシで終端してください。HTTP と WebSocket はこれらを問題なく通過します。ホスト間の TCP 通信では、プライベートネットワークまたはトンネル経由で実行してください。

Unix ソケットはトランスポート暗号化を必要としません。アクセス制御はファイルシステムのパーミッションで行われます。

## 同じサービス、複数のトランスポート — 何が変わるのか？ {#same-service-multiple-transports--what-changes}

サービスコード側は何も変わりません。ディスパッチロジック、ミドルウェアスタック、エラーマッピングのいずれも同じです。メソッド本体からはトランスポートの存在は意識されません。

クライアント側にはいくつか違いがあります：

- **ブラウザ** は HTTP と WebSocket のみ使用できます。
- **ストリーミングメソッド**（`AsyncIterable<T>` を返すもの）には WS、TCP、または Unix が必要です。HTTP ではストリーミングできません。
- **WS 接続状態** は呼び出しをまたいで永続します。初期の認証情報は各呼び出しの前に再検証されるため、失効やロールの変更は接続時点の状態に固定されません。HTTP はリクエストごとに認証を行います。

## トランスポートレジストリ {#the-transport-registry}

トランスポートはプラガブルです。**各 `Netron` インスタンスは独自のレジストリを所有しており**（コンストラクタ内の `new TransportRegistry()`）、`tcp`、`ws`/`websocket`、`unix` を自動登録します。独自のトランスポートを追加するには、トランスポートインターフェースを実装し、**インスタンス上**に登録します：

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

名前が先に登録されていない限り `registerTransportServer` は `NotFound` をスローするため、これら 2 つの呼び出しは順序どおりに行う必要があります。

カスタムトランスポートは、それを提供する各 Netron インスタンスに登録してください。トランスポートレジストリはそのインスタンスが所有します。

## ランタイム間のトランスポート対応状況 {#cross-runtime-transport-availability}

| ランタイム | HTTP | WebSocket | TCP | Unix |
| ---------- | ---- | --------- | --- | ---- |
| Node       | ✓    | ✓         | ✓   | ✓    |
| Bun        | ✓    | ✓         | ✓   | ✓    |
| Deno       | ✓    | ✓         | ✓   | ✓    |
| ブラウザ   | ✓    | ✓         | —   | —    |

新規作成した `Netron` インスタンスには、すでに `tcp`、`ws`/`websocket`、および `unix` が登録されています。
**HTTP は自動登録されません** — HTTP サーバーを起動する前に、インスタンスへ登録してください：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

ブラウザ環境では、[Netron ブラウザクライアント](../../frontend/netron/browser.md)を使用してください。

## HTTP エラーとデッドライン {#http-failures-and-deadlines}

Titan とブラウザクライアントは、同じ `netron-protocol` コントラクトを通じて HTTP エラーをデコードします。数値コード、10 進文字列コード、および共有シンボルコードは、ピア経由、直接接続、リクエストごとのヒント指定のいずれのパスでも、それぞれのカテゴリを保持します。未知のアプリケーションシンボルは `details.errorCode` にそのまま残り、HTTP 失敗ステータスがカテゴリとして使用されます。リクエストヘッダー、相関ヘッダー、およびトレースヘッダーはデコード後も保持されます。401/403 の拒否レスポンスが内部エラーやリトライ可能な障害に変換されてはなりません。

リクエストのデッドラインは、レスポンスヘッダーの受信とボディの読み取りの両方を対象とします。同時実行される各リクエストには独自のキャンセルコントローラーが割り当てられており、接続を閉じると保留中のすべてのリクエストがキャンセルされます。`connection.send()` を通じて送信された有効なリクエストは、トランスポート障害やリモート側からの拒否を呼び出し元へ伝播します。タイムアウトは確認応答を受信できなかったことを意味するものであり、リモート側で行われた変更が取り消されたことを意味するものではありません。

## アンチパターン {#anti-patterns}

- **デフォルトで 4 つすべてのトランスポートをバインドすること。** 開かれたトランスポートはそれぞれポートとなり、攻撃対象領域（アタックサーフェス）となります。必要なものだけをバインドしてください。
- **サービス間のホットパスに HTTP を使用すること。** 呼び出しごとのフレーミングコストが支配的になります。クラスター内では TCP または WS を使用してください。
- **短命なクライアントに WebSocket を使用すること。** 接続して 1 回呼び出しを行い、すぐに切断するような短命なクライアントでは、接続確立のコストを何度も支払うことになります。HTTP の方がシンプルです。
- **パケットサイズ上限をデフォルトの 16 MiB のままにしておくこと。** `maxPacketSize`（および HTTP の `maxRequestSize`）は、コントラクトで実際に必要なサイズまで引き下げてください — これにより、信頼できないピアを含むトランスポートでの意図しないメモリ増幅を防ぐことができます。
