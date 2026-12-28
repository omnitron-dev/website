---
sidebar_position: 2
id: "ja/titan/netron/transports"
slug: "/ja/docs/titan/netron/transports"
title: "トランスポート"
description: "HTTP、WebSocket、TCP、Unix — 選択方法と設定方法について解説します。"
locale: "ja"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# トランスポート {#transports}

トランスポートは、Netron が通信に使用するワイヤプロトコルです。4 種類のトランスポートが組み込まれており、いずれもオプトイン方式で有効化します。同じ `@Service` クラスに対して、バインドしたどのトランスポート経由でも同じ呼び出し規約とミドルウェアスタックでアクセスできます。

## 4 種類のトランスポート {#the-four-transports}

| トランスポート | 最適な用途 | レイテンシ | スループット | ストリーミング |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP | ブラウザ、REST 連携、リバースプロキシ環境 | 中 | 低〜中 | 非対応 |
| WebSocket | ブラウザでのサブスクリプション、永続クライアントセッション | 低 | 高 | 対応 |
| TCP | クラスター内のサービス間通信 | 最低 | 最高 | 対応 |
| Unix | サイドカー、CLI ↔ デーモン、低オーバーヘッドのローカル IPC | 最低 | 最高 | 対応 |

## トランスポートの設定 {#configuring-transports}

アプリケーションの `Netron` インスタンスへのトランスポート登録は、**起動前**に行います。`registerTransportServer` はサーバー設定を保存し、`app.start()` で登録されたリスナーを起動します。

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

`registerTransportServer(name, { name, options })` は、トランスポートキー、サーバーラベル、および `options` オブジェクト（`{ host?, port?, path?, … }`）を受け取ります。起動したトランスポートのみがバインドされます。制限のない公開済みサービスには、バインドされた各トランスポート経由でアクセスできます。リモート公開範囲を制限するには、サービスまたはメンバーの宣言で指定します。

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

実際に有効な公開範囲は、サービス側とメンバー側の制限の積集合（インターセクション）になります。`transports` を省略すると制限なしとなり、`[]` を指定するとすべてのリモートトランスポートが拒否されます。`ws` は `websocket` に正規化されます。カスタムトランスポートではリスナーラベルではなく実装の `name` が使用されます。無効な宣言は公開時に失敗します。なお、これらの制限によってリスナーが自動的に起動したり、認証や権限チェックが置き換わったりすることはありません。

インバウンドのトランスポートはサーバー側で決定されます。リクエストヘッダーや RPC 引数で別のトランスポート識別子を選択することはできません。HTTP 呼び出しとバッチ処理、永続的なメソッド呼び出し、プロパティ操作のすべてに同じ境界が適用されます。ディスカバリー、OpenAPI、および返されるネストされたサービスインターフェースには対応する公開範囲が反映され、既知のサービス名や定義 ID を指定して呼び出してもこの制限はバイパスできません。信頼されたインプロセス呼び出しはローカル操作のまま維持されます。

トランスポート制限によってインターフェースのディスカバリーが拒否された場合、クライアントには未知のサービスを指定したときと同じ「サービスが見つかりません」というレスポンスが返されます。サーバー側はリクエストされたサービス、ピア ID、実際のインバウンドトランスポートを含む警告ログを出力するため、呼び出し元に非公開サービスの存在を明かすことなく、拒否されたルートと未公開のサービスを運用者が区別できます。

フォワードされる定義には、オプションのトランスポート制限が含まれます。ゲートウェイがこの制限を緩和することはできません。これらのフィールドを持たない古いパブリッシャーからの定義は、トランスポートによる制限を受けません。リモートフォワーディングには明示的な[ゲートウェイ ACL](./authentication.md#forwarding-through-a-gateway)も必要です。

## トランスポートの選び方 {#when-to-choose-what}

### HTTP {#http}

次の場合は HTTP を選択してください。

- ブラウザから直接サービスを呼び出す場合（ストリーミングや長期的なセッションが必要な場合にのみ WebSocket を使用します）。
- クライアントとサーバーの間にリバースプロキシ（NGINX、Cloud Load Balancer、K8s Ingress）がある場合。HTTP/1.1 は特別な設定なしでこれらを通過できます。
- curl でデバッグ可能なエンドポイントが必要な場合。

コスト: 呼び出しごとの HTTP フレーミングオーバーヘッド（約 50〜200 µs）。ユーザー操作によるトラフィックでは無視できる程度ですが、サービス間のホットパスでは無視できない影響があります。

### WebSocket {#websocket}

次の場合は WebSocket を選択してください。

- サーバープッシュ（サブスクリプション、長期的なイベント配信）が必要な場合。
- 永続セッション（接続ごとに 1 回認証をセットアップし、多数の呼び出しで再利用）が必要な場合。
- ブラウザからの呼び出しごとのオーバーヘッドを抑えたい場合。

コスト: サーバー上の接続状態の維持。WebSocket はステートフルであるため、Pod あたりの接続数制限が適用されます。

### TCP {#tcp}

次の場合は TCP を選択してください。

- プライベートネットワーク内のクラスターでサーバー間通信を行う場合。
- 可能な限り低いレイテンシが必要な場合。
- リバースプロキシが不要な場合（TCP はほとんどの HTTP 専用プロキシを通過できません）。

コスト: ピアのペアごとに 1 本の永続 TCP 接続。RPC 呼び出しはその接続上で多重化されるため、追加のコネクションプールは不要です。

### Unix ソケット {#unix-sockets}

次の場合は Unix ソケットを選択してください。

- 同一ホスト上の 2 つのプロセス間で通信する必要がある場合（サイドカーパターン、CLI ↔ デーモン）。
- ファイルシステムのパーミッションによる OS レベルのアクセス制御を行いたい場合。
- TCP/TLS のオーバーヘッドをゼロにしたい場合。

制限事項: 同一ホスト内のみに限定されます。Omnitron CLI はローカルのスーパーバイザーとの通信に Unix ソケットを使用しています。

## トランスポートオプション — 共通 {#transport-options--common}

すべてのトランスポートは共通の `TransportOptions` ベース（`netron/transport/types.ts`）を継承しています。よく使用されるフィールドは次のとおりです。

| オプション | デフォルト | 効果 |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path` | — | リッスン先（サーバーの `options` で指定） |
| `host` | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP) | バインドするインターフェース |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | 受信パケットの上限サイズ（デコード前にチェック） |
| `connectTimeout` | `10_000` | クライアントおよびサーバーでのトランスポート確立とピアグリーティングのタイムアウト |
| `requestTimeout` | `5_000` | リクエストごとのタイムアウト |
| `streamTimeout` | `30_000` | アイドル状態のストリームのタイムアウト |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | キープアライブ設定オブジェクト |
| `compression` | `false` | メッセージ圧縮の有効化 |

これに加えて、トランスポート固有のオプションが用意されています。

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（Nagle アルゴリズムの無効化）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例: `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

共通の `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` というオプションは**存在しません**。これらの名前は存在しないため、上記の正しいオプション名を使用してください。

## HTTP と WebSocket 間でリクエストバジェットを共有する {#share-a-request-budget-across-http-and-websocket}

プロセスごとにリミッターを 1 つ作成し、同じクライアントを処理するリスナーへ同じオブジェクトを渡します。1 つのクライアントキーに対して、両方のトランスポートを横断した単一の固定ウィンドウが適用されます。また、リミッターには全クライアントを対象とした固定ウィンドウもあります。各ウィンドウは最初にリクエストが受け入れられた時点で開始し、`windowMs` 経過後にリセットされます。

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

HTTP ではボディを読み取る前に 1 ユニットを予約します。N 件の呼び出しを含むバッチでは、最初のハンドラーが実行される前にさらに N−1 ユニットが必要になります。バッチが残りの許容枠を超えている場合でも、インバウンドリクエスト自体はカウントされ、ハンドラーは一切実行されません。WebSocket の接続開始、および呼び出しやタスクの開始では、それぞれ 1 ユニットを消費します。ウィンドウが上限に達していても、すでに処理中のリクエストに対するレスポンスは完了できます。

デフォルトのキーはリモートソケットアドレスです。`trustProxy` は、通常のリクエストおよびアップグレード時にフォワーディングヘッダーを上書きする信頼済みプロキシ経由でのみ到達可能なリスナーに限定して有効にしてください。上限に達した HTTP リクエストまたはアップグレードは `429` と秒単位の `Retry-After` を受け取ります（`HttpClient` は 2 回目のディスパッチを行わずにこれを `retryAfterMs` へパースします）。クライアントごとのウィンドウとグローバルウィンドウの両方が同時に上限へ達した場合、リミッターはどちらのバジェットも消費せずに拒否を `clientRefusals` として 1 回カウントし、`limit: maxRequests` を報告したうえで `resetAt = Math.max(client.resetAt, global.resetAt)` を計算して、`retryAfter` が両方のウィンドウをカバーするようにします。

リアルタイムの受け入れ合計数を確認するには `requestLimiter.getStats()` を呼び出し、`totals` の `{ admitted, refunded, clientRefusals, globalRefusals }` を参照します（作成時または最後の `destroy()` 以降に受け入れ・返却されたコストユニット数と拒否回数がカウントされ、`destroy()` により 4 つのカウンターはすべて `0` にリセットされます）。確立済みの WebSocket 上では、呼び出し元は Netron のレート制限エラーを受け取ります。次のフレームを配信できないストリームや、拒否が保留中のまま送信を続けるピアは、WebSocket コード 1013 でクローズされます。このクローズは上限付きの再接続バックオフで処理してください。オプションの `whitelist` に含まれるキーは両方の上限をバイパスします。別のデーモンプロセスはそれぞれ独立したウィンドウを保持します。なお、トランスポートでの受け入れ後もメソッドの認可チェックは引き続き適用されます。

## 接続数制限とライフサイクル {#connection-limits-and-lifecycle}

`Netron` は、単一の接続マネージャーを通じて `maxTotalConnections`（デフォルト **100**）および `maxConnectionsPerPeer`（デフォルト **10**）を強制適用します。保留中の受信グリーティングも容量を消費します。アウトバウンド HTTP ピアハンドルもカウント対象になりますが、インバウンド HTTP リクエストにはトランスポートのミドルウェア制限が使用されます。これらの設定が警告の出力のみを行っていた古いビルドからアップグレードする前に、実測されたピーク時の同時接続数に基づいて制限値を設定してください。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` は、実際の接続数、ピアごとの接続数、およびトランスポートの総バイト数を報告します。スロットは切断時、ハンドシェイク拒否時、シャットダウン時に解放され、リッスンサーバーを一切起動しないクライアントの場合も同様です。

ピア ID はルーティング用の識別子であり、**認証ではありません**。受信グリーティングで、すでに接続済みの識別子を置き換えることはできません。同時に接続する認証済みプリンシパルごとに個別の `Netron` インスタンスを使用するか、同じサーバー上で識別子を再利用する前に古い接続を切断してください。ID は空白文字や制御文字を含まない最大 256 文字に制限されています。グリーティングは 4096 バイト以内に収まり、`connectTimeout` 以内に完了する必要があります。

Netron はピアハンドシェイクと合わせて再接続も管理します。自身が所有するソケットでは生のトランスポートレベルの再接続は無効化されており、リカバリーループの競合を防ぎます。Netron を停止すると保留中のハンドシェイクと再接続がキャンセルされ、遅延して完了した接続もクローズされます。

起動は、設定されたすべてのサーバートランスポートが利用可能で起動に成功した場合にのみ成功します。いずれかのリスナーが失敗した場合、Netron は他のファクトリの完了を待ってから、`stop()` と同じクリーンアップ経路を通じて作成済みのすべてのリスナーと接続をクローズします。遅れて完了したファクトリが、起動失敗後にソケットを残すことはありません。WebSocket の準備完了判定では、ホスト解決や外部 HTTP サーバーを含め、ネイティブリスナーの起動を待機します。バインドエラーが発生した場合は、準備完了のアダプターを返すのではなく起動を拒否します。オプションや `ws://host:0` アドレスでポート `0` を指定すると OS に空きポートの割り当てを要求し、プロトコルのデフォルトポートが選択されることはありません。同時に呼び出された `stop()` はそのライフサイクルに合流し、クリーンアップの実行中は新しい `start()` や `connect()` は拒否されます。設定はリトライのために保持されます。

クローズの失敗は正常停止として扱われず、エラーとして報告されます。その場合でも他のリソースは解放され、失敗したリスナーは `stop()` でリトライできるように登録されたまま残ります。不完全なクリーンアップによって残されたリスナー上で `start()` が準備完了とみなされることはありません。リトライする前に、元の起動エラーおよびクリーンアップエラーを確認してください。

永続 RPC 接続は切断されるまでリース状態が維持されます。プールサイズ、アイドルクリーンアップ、プールハートビートの各オプションは、`connectionManager` を通じて直接管理される未リースの予備接続に適用されます。これらによって追加の RPC ソケットが作成されたり、アイドル状態の永続ピアが退去させられたりすることはありません。生存監視はトランスポートのキープアライブが担います。

## TLS {#tls}

現在のところ、Netron トランスポートには組み込みの TLS/`tls` オプションはありません。プロセスの前段にあるロードバランサー、Ingress、またはリバースプロキシで TLS を終端してください。HTTP と WebSocket はこれらを問題なく通過します。ホスト間の TCP 通信には、プライベートネットワークまたはトンネル経由での運用を行ってください。

Unix ソケットはトランスポート暗号化を必要とせず、アクセス制御はファイルシステムのパーミッションによって行われます。

## 同一サービス、複数トランスポート — 何が変わるのか？ {#same-service-multiple-transports--what-changes}

サービスコードの変更は一切不要です。ディスパッチロジック、ミドルウェアスタック、エラーマッピングはすべて同じです。メソッド本体からはトランスポートの違いを意識する必要はありません。

クライアント側にはいくつか違いがあります。

- **ブラウザ**では HTTP と WebSocket のみ使用できます。
- **ストリーミングメソッド**（`AsyncIterable<T>` を返すメソッド）には WS、TCP、または Unix が必要です。HTTP ではストリーミングできません。
- **WS の接続状態**は呼び出しをまたいで維持されます。初期の認証情報は各呼び出しの前に再検証されるため、失効やロールの変更が接続時点のまま固定されることはありません。HTTP はリクエストごとに認証を行います。

## トランスポートレジストリ {#the-transport-registry}

トランスポートはプラガブルです。**すべての `Netron` インスタンスは独自のレジストリを所有しており**（コンストラクター内の `new TransportRegistry()`）、`tcp`、`ws`/`websocket`、および `unix` を自動的に登録します。独自のトランスポートを追加するには、トランスポートインターフェースを実装して**インスタンスに**登録します：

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

`registerTransportServer` は、名前が先に登録されていない限り `NotFound` をスローするため、2 つの呼び出しには順序があります。

カスタムトランスポートは、それらを提供する各 Netron インスタンスに登録してください。インスタンスが自身のトランスポートレジストリを所有します。

## ランタイム別のトランスポート利用可否 {#cross-runtime-transport-availability}

| ランタイム | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| ブラウザ | ✓    | ✓         | —   | —    |

新規の `Netron` インスタンスには、すでに `tcp`、`ws`/`websocket`、`unix` が登録されています。**HTTP は自動登録されません** — HTTP サーバーを起動する前にインスタンスへ登録してください：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

ブラウザ環境では、[Netron ブラウザクライアント](../../frontend/netron/browser.md)を使用してください。

## HTTP エラーとデッドライン {#http-failures-and-deadlines}

Titan およびブラウザクライアントは、同じ `netron-protocol` コントラクトを通じて HTTP エラーをデコードします。数値コード、10 進文字列コード、および共有シンボルコードは、ピア、直接接続、およびリクエスト単位のヒントの各パスにおいてそれぞれのカテゴリを保持します。未知のアプリケーションシンボルは `details.errorCode` に残り、HTTP エラーステータスがカテゴリとして使用されます。リクエストヘッダー、相関ヘッダー、およびトレースヘッダーはデコード後も保持されます。401/403 の拒否応答は、内部エラーやリトライ可能な障害に変換されてはなりません。

リクエストのデッドラインは、レスポンスヘッダーとボディの読み取りの両方を対象とします。並行実行される各リクエストは独自のキャンセルコントローラーを持ち、接続を閉じると保留中のすべてのリクエストがキャンセルされます。`connection.send()` を通じて送信された有効なリクエストは、トランスポートの障害およびリモートからの拒否を呼び出し元へ伝播します。タイムアウトは確認応答を受信できなかったことを意味するものであり、リモートの状態変更が取り消されたことを意味するものではありません。

## アンチパターン {#anti-patterns}

- **デフォルトで 4 つすべてのトランスポートをバインドすること。** 開いている各トランスポートは 1 つのポートであり、攻撃対象領域（アタックサーフェス）となります。必要なものだけをバインドしてください。
- **サービス間のホットパスに HTTP を使用すること。** 呼び出しごとのフレーミングコストが支配的になります。クラスター内では TCP または WS を使用してください。
- **短命なクライアントに WebSocket を使用すること。** 接続して 1 回呼び出しを行い、すぐに切断する短命なクライアントは、接続セットアップのコストを何度も支払うことになります。HTTP の方がシンプルです。
- **パケット上限をデフォルトの 16 MiB のままにしておくこと。** `maxPacketSize`（および HTTP の `maxRequestSize`）は、コントラクトで実際に必要なサイズまで小さく設定してください。これにより、信頼できないピアとのトランスポートにおける偶発的なメモリ増幅を防ぐことができます。
