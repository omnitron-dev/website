---
sidebar_position: 5
id: "ja/titan/netron/streaming"
slug: "/ja/docs/titan/netron/streaming"
title: "ストリーミング"
description: "AsyncIterable メソッド、サーバープッシュ、バックプレッシャー。"
locale: "ja"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# ストリーミング {#streaming}

Netron はサーバーストリーミングメソッドをサポートしています。サーバー側では `async *` ジェネレーターを記述します（または `NetronReadableStream` を直接返します）。メソッドが非同期ジェネレーターを返し、呼び出し元がリモートである場合、サービススタブはそのジェネレーターを `NetronWritableStream` でラップしてパイプし（`stream.pipeFrom(generator)`）、ワイヤ越しに `StreamReference` を返します（`ServiceStub.call` の `isAsyncGenerator` 分岐）。受信側のピアは、もう一方の片割れを `NetronReadableStream` として再構築します（`RemotePeer.handlePacket` 内の `TYPE_STREAM`）。

ストリームプリミティブは WHATWG Web Streams API やネイティブの非同期イテラブルではなく、**`readable-stream` パッケージ**（ユーザーランドの Node.js ストリーム実装）上に構築されています。`NetronReadableStream extends Readable` および `NetronWritableStream extends Writable` はいずれも `objectMode` で動作します（`netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`。また、`@omnitron-dev/titan/netron` は `isNetronStream(value)` ガードもエクスポートしています）。受信したストリームは `Readable` であるため、ストリームイベント（`.on('data')` / `.on('end')`）または `for await` のどちらでも消費できます（`Readable` は非同期イテラブルです）。以下の例では簡潔さのために `for await` を使用しています。

```mermaid
sequenceDiagram
  participant C as Client
  participant T as Transport (WS/TCP/Unix)
  participant S as Server (async generator)

  C->>T: queryInterface + call watchAll()
  T->>S: open stream
  loop while server yields
    S-->>T: yield event
    T-->>C: chunk
    C->>C: process
  end
  alt client stops reading
    C->>C: destroy received stream (no upstream signal)
    Note over S: server unwinds only when its<br/>next write to the socket fails
    S->>S: finally { release resources }
  else server done
    S-->>T: close
    T-->>C: end of stream
  end
```

ストリーミングには WebSocket、TCP、または Unix トランスポートが必要です。HTTP トランスポートはストリーミングチャネルを開かず、代わりにレスポンスを送信する前に **`async *` ジェネレーターを配列に収集**します（`netron/transport/http/server.ts` の `collectAsyncGeneratorValues`）。収集数は `maxAsyncGeneratorItems`（サーバーオプション、デフォルト `10000`、定数 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）によって上限が設定されています。ジェネレーターがこの上限を超えると、サーバーは（同じメソッドから）コード `PAYLOAD_TOO_LARGE` の `TitanError` をスローします。それ以外の（`TitanError` ではない）反復処理の失敗時は、リクエスト全体を失敗させるのではなく、それまでに収集された部分的な結果を返します。そのため、HTTP 経由ではライブストリームではなく上限付きのバッチとして取得されます。真のストリーミングを行う場合は WS / TCP / Unix を使用するか、ページネーションを行ってください。

## ストリーミングメソッドの定義 {#defining-a-streaming-method}

```typescript
@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async *watchAll(): AsyncIterable<Order> {
    for await (const event of this.queue.subscribe('orders.*')) {
      yield event.order;
    }
  }
}
```

メソッドは非同期ジェネレーター（`async *`）です。各 `yield` がクライアントへ送信される値になります。

## ストリームの消費 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

`for await` ループは、サーバーが値を生成し続ける限り実行されます。サーバーのジェネレーターが終了（return）するとループは終了し、サーバーが例外をスローするとループも例外をスローします。

## バックプレッシャー {#backpressure}

バックプレッシャーは実際に機能します。プロデューサーは `NetronWritableStream` でラップされており、標準的な `write()` → `await once('drain')` ループを使用します。`sendPacket` がストリームパケットについてもソケット送信コールバックを待機するため（T#43 で修正）、プロデューサーは実際のソケットの輻輳を検知し、`async *` ジェネレーターは `yield` の位置で実質的に一時停止します。

ただし、上限付きバッファーも存在します。Readable 側はリオーダーバッファー（`MAX_BUFFER_SIZE`、10,000 チャンク）を保持しており、オーバーフローするとバックプレッシャーエラーで**ストリームを破棄（destroy）**します。また、ピアごとのストリーム数上限もあります。したがって、オーバーフローは発生し得ないものではなく、適切に処理される障害モードの 1 つです。

つまり、処理の遅いクライアントは高速なプロデューサーを減速させる可能性があります。プロデューサー側でのドレイン処理が必要な場合（たとえば、プロデューサーがオーバーフローするおそれのあるキューである場合）は、明示的なドロップまたは切断ロジックを実装してください。

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  for await (const event of this.queue.subscribe('orders.*')) {
    if (this.queue.depth() > 10_000) {
      // Disconnect slow client; let them reconnect with a checkpoint.
      throw Errors.unavailable('client too slow; reconnect with cursor');
    }
    yield event.order;
  }
}
```

## キャンセル {#cancellation}

キャンセルは**ワイヤ上で一方向**であり、その向きが重要です。

**プロデューサー → コンシューマー**の方向は接続されています。サーバーの `NetronWritableStream` が終了（`end()`）するとストリーム終端（EOS）の最終チャンクが送信され、`destroy()` されると明示的な `TYPE_STREAM_CLOSE` パケット（`NetronWritableStream.finalizing`）が送信されます。コンシューマー側の Readable はこれを受けて強制クローズを行います（`RemotePeer.handlePacket` 内の `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。この 2 つは相互排他的であり、正常終了には EOS チャンクが、破棄にはクローズパケットが使用されます（`writable-stream.ts` の `finalizing` ガードにより両方が送出されるのを防いでいます）。

**コンシューマー → プロデューサー**の方向は接続されて*いません*。受信したストリームは `NetronReadableStream` であり、その `destroy()`（`NetronReadableStream.destroy`）はローカル側でのティアダウンのみを行い、プロデューサー側へパケットを**一切**送り返しません。破損または破棄された Readable が上流の Writable に通知するコードパスは存在しません。そのため、クライアント側で `for await` ループから正常に `break` してもサーバーには通知され**ません**。次の `sendStreamChunk` 書き込みが無効なソケットに対して失敗する（または接続が切断される）までジェネレーターは引き続きプルされ、失敗した時点で `pipeFrom` がエラーを捕捉して Writable を破棄します。クライアント側の `break` によってサーバー側が即座にティアダウンされることを前提とせず、書き込み失敗を契機として最終的に行われる処理として扱ってください。

書き込み側が失敗した（または接続が切れた）際にはジェネレーターが実際にアンワインドされるため、リソースの解放は必ず `finally` ブロック内で行ってください。

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  const sub = this.queue.subscribe('orders.*');
  try {
    for await (const event of sub) {
      yield event.order;
    }
  } finally {
    await sub.unsubscribe();          // runs when the generator unwinds
  }
}
```

確定的なキャンセルが必要な場合は、イテレーターのティアダウンに頼るのではなく、サービス上に明示的な「unsubscribe」/「stop」メソッドをクライアント向けに用意してください。

## 再接続 {#reconnection}

WebSocket は自動的に再接続します（クライアントで設定可能です）。再接続時、**ストリームは再開されません**。クライアントは再度サブスクライブする必要があります。これは意図的な設計であり、サーバーはクライアントが取りこぼした内容を把握できないためです。

再開可能なストリームを実装する場合は、コントラクトでチェックポイントを受け取るようにしてください。

```typescript
@Public()
async *watchAll(since?: string): AsyncIterable<Order> {
  // Replay from `since`, then live-tail.
  if (since) {
    for await (const o of this.repo.findAfter(since)) yield o;
  }
  for await (const event of this.queue.subscribe('orders.*')) {
    yield event.order;
  }
}
```

クライアントは最後に受信した ID を渡して再開します。

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    for await (const order of orders.watchAll(lastSeen)) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## 双方向ストリーミング {#bidirectional-streaming}

単一メソッドによる*デュプレックス*用の糖衣構文はありません。つまり、1 つのメソッドが双方向チャネルを 1 つ返すわけではありません。しかし、全二重通信のためのプリミティブは備わっています。`NetronWritableStream` は**クライアント→サーバー**方向にストリーム送信を行い、ストリーム（Readable または Writable）は**メソッド引数として渡す**ことができます。Netron はそれをストリーム参照としてシリアライズし、相手側でライブストリームとして再構築します。

したがって、全二重プロトコル（共同編集、マルチプレイヤーゲームなど）では、一方向ストリームを組み合わせて構成します。サーバー→クライアントのストリームを返すか、クライアント→サーバーのストリームを引数として渡す（あるいはその両方を行う）ことで実現します。

## パフォーマンス {#performance}

各ストリームは次の要素で構成されます。

- 永続的な接続（WS / TCP / Unix）。
- ストリームごとのメッセージ相関 ID。
- 双方の非同期イテレーター。

1 回の yield あたりのコストは単項呼び出しと同じで、msgpack エンコードと書き込みのみです。スループットはトランスポートによって決まります。

## アンチパターン {#anti-patterns}

- **些細な値のストリームを返すこと。** 1 回の yield ごとに文字列を 1 つずつ流すようなストリームは非効率です。メッセージあたりのオーバーヘッドがペイロードを上回ってしまいます。可能な限り配列にバッチ化してください。
- **リソース解放のための `finally` を書かないこと。** すべてのストリームはキャンセル時にクリーンアップを行う必要があります。これを忘れるとリークが発生し、再接続を繰り返すうちに蓄積してしまいます。
- **無制限のバッファー。** バックプレッシャーなしで値をバッファリングしないでください。ソースイテレーターから直接 yield し、トランスポートにバックプレッシャーを適用させてください。
- **ポーリングで十分な場面でストリーミングを使うこと。** 30 秒ごとに yield するようなストリームは、状態管理が増えただけのポーリングにすぎません。タイマーで単項メソッドを呼び出す方式を使用してください。
