---
sidebar_position: 5
id: "ja/titan/netron/streaming"
slug: "/ja/docs/titan/netron/streaming"
title: "ストリーミング"
description: "AsyncIterable メソッド、サーバープッシュ、バックプレッシャー。"
locale: "ja"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# ストリーミング {#streaming}

Netron はサーバーストリーミングメソッドをサポートしています。サーバー側では `async *` ジェネレーターを記述します（または `NetronReadableStream` を直接返します）。メソッドが非同期ジェネレーターを返し、呼び出し元がリモートである場合、サービススタブはそのジェネレーターを `NetronWritableStream` でラップしてパイプ接続し（`stream.pipeFrom(generator)`）、ワイヤー上で `StreamReference` を返します（`ServiceStub.call` の `isAsyncGenerator` 分岐）。受信側のピアは、反対側を `NetronReadableStream` として再構築します（`RemotePeer.handlePacket` の `TYPE_STREAM`）。

ストリームプリミティブは WHATWG Web Streams API やネイティブの非同期イテラブルではなく、**`readable-stream` パッケージ**（ユーザーランドの Node.js ストリーム実装）上に構築されています。`NetronReadableStream extends Readable` および `NetronWritableStream extends Writable` は、どちらも `objectMode` で動作します（`netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`）。受信されるストリームは `Readable` であるため、ストリームイベント（`.on('data')` / `.on('end')`）または `for await` のいずれでも消費できます（`Readable` は非同期イテラブルです）。以下の例では、簡潔にするために `for await` を使用しています。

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

ストリーミングには WebSocket、TCP、または Unix トランスポートが必要です。HTTP トランスポートはストリーミングチャネルを開きません。代わりに、レスポンスを送信する前に **`async *` ジェネレーターを配列に収集**します（`netron/transport/http/server.ts` の `collectAsyncGeneratorValues`）。収集数は `maxAsyncGeneratorItems`（サーバーオプション、デフォルトは `10000`、定数 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）によって制限されます。ジェネレーターがこの上限を超えると、サーバーはコード `PAYLOAD_TOO_LARGE` の `TitanError` をスローします（同じメソッドから送出されます）。その他の（`TitanError` 以外の）イテレーションエラーが発生した場合は、リクエスト全体を失敗させるのではなく、それまでに収集された部分的な結果を返します。そのため、HTTP 経由ではライブストリームではなく上限付きのバッチを受け取ることになります。真のストリーミングを行う場合は WS/TCP/Unix を使用するか、ページネーションを行ってください。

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

サーバーが値を `yield` し続ける限り、`for await` ループが実行されます。サーバーのジェネレーターがリターンすると、ループは終了します。サーバーが例外をスローすると、ループも例外をスローします。

## バックプレッシャー {#backpressure}

バックプレッシャーは実際に機能します。プロデューサーは `NetronWritableStream` でラップされており、標準的な `write()` → `await once('drain')` ループを使用します。`sendPacket` はストリームパケットに対してもソケット送信コールバックを待機するため（T#43 で修正済み）、プロデューサーは実際のソケットの輻輳を検知し、`async *` ジェネレーターは事実上 `yield` の箇所で一時停止します。

ただし、*上限付きのバッファー*は存在します。読み取り側はリオーダーバッファー（`MAX_BUFFER_SIZE`、10,000 チャンク）を保持しており、オーバーフローするとバックプレッシャーエラーで**ストリームを破棄（destroy）**します。また、ピアごとのストリーム数上限もあります。したがって、オーバーフローは起こり得ないものではなく、処理される障害モードの 1 つです。

これは、処理の遅いクライアントによって高速なプロデューサーが減速する可能性があることを意味します。プロデューサー側でのドレイン処理が必要な場合（たとえば、プロデューサーがオーバーフローする可能性のあるキューである場合）は、明示的なドロップまたは切断ロジックを実装してください。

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

キャンセルは**ワイヤー上で単方向**であり、その方向が重要です。

**プロデューサー → コンシューマー**方向は配線されています。サーバーの `NetronWritableStream` が終了する（`end()`）とストリーム終端（EOS）の最終チャンクを送信し、`destroy()` されると明示的な `TYPE_STREAM_CLOSE` パケットを送信します（`NetronWritableStream.finalizing`）。コンシューマー側の readable は強制クローズすることでこれに応答します（`RemotePeer.handlePacket` 内の `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。この 2 つは排他的であり、正常終了では EOS チャンクが使用され、破棄ではクローズパケットが使用されます（`writable-stream.ts` の `finalizing` ガードにより両方の送出が防止されます）。

**コンシューマー → プロデューサー**方向は配線されて*いません*。受信されたストリームは `NetronReadableStream` であり、その `destroy()`（`NetronReadableStream.destroy`）はローカルでのみティアダウンを行います。プロデューサーへパケットを送信し返すことは**ありません**。破損または破棄された readable が上流の writable に通知するコードパスは存在しません。そのため、クライアント側で `for await` ループからきれいに `break` してもサーバーには通知され**ません**。ジェネレーターは、次の `sendStreamChunk` 書き込みが切断されたソケットに対して失敗する（または接続が切れる）までプルされ続け、その時点で `pipeFrom` がエラーを捕捉して writable を破棄します。クライアントの `break` によってサーバー側が即座にティアダウンされることは期待しないでください。ティアダウンは即座ではなく、書き込み失敗を契機として最終的に行われるものとして扱ってください。

書き込み側の失敗（または接続断）が発生するとジェネレーターは*確実に*巻き戻されるため、リソースは必ず `finally` 内で解放してください。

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

WebSocket は自動的に再接続します（クライアント経由で設定可能です）。再接続時、**ストリームは再開されません**。クライアントは再サブスクライブする必要があります。これは意図された仕様です。サーバーはクライアントが取りこぼした内容を把握できないためです。

再開可能なストリームを実現するには、コントラクトでチェックポイントを受け取るようにします。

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

単一メソッドによる*デュプレックス*用の糖衣構文はありません。つまり、1 つのメソッドが双方向チャネルを返すことはありません。しかし、全二重通信のためのプリミティブは存在します。`NetronWritableStream` は**クライアント → サーバー**へストリーミングし、ストリーム（readable または writable）は**メソッド引数として渡す**ことができます。Netron はそれをストリーム参照としてシリアライズし、対向側でライブストリームを再構築します。

したがって、全二重プロトコル（共同編集、マルチプレイヤーゲームなど）では、単方向ストリームを組み合わせます。つまり、サーバー → クライアントのストリームを返すか、クライアント → サーバーのストリームを引数として渡す（あるいはその両方を行う）形になります。

## パフォーマンス {#performance}

各ストリームは次のリソースを使用します。

- 永続的な接続（WS / TCP / Unix）。
- ストリームごとのメッセージ相関 ID。
- 両側の非同期イテレーター。

1 回の yield あたりのコストは単項（unary）呼び出しと同じく、msgpack エンコード + 書き込みです。スループットはトランスポートによって制限されます。

## アンチパターン {#anti-patterns}

- **些細な値のストリームを返すこと。** 1 回の yield ごとに文字列を返すようなストリームは非効率です。メッセージあたりのオーバーヘッドがペイロードを上回ります。可能な場合は配列にバッチ化してください。
- **リソース解放のための `finally` がないこと。** すべてのストリームはキャンセル時にクリーンアップを行う必要があります。これを忘れると、再接続のたびにリークが蓄積します。
- **上限のないバッファー。** バックプレッシャーなしで値をバッファリングしないでください。ソースイテレーターから直接 `yield` し、トランスポートにバックプレッシャーを適用させてください。
- **ポーリングで十分な場面でストリーミングを使うこと。** 30 秒ごとに `yield` するようなストリームは、余分な状態を持つだけのポーリングに過ぎません。タイマーで単項メソッドを呼び出してください。
