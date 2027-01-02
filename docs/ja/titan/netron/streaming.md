---
sidebar_position: 5
id: "ja/titan/netron/streaming"
slug: "/ja/docs/titan/netron/streaming"
title: "ストリーミング"
description: "AsyncIterable メソッド、サーバープッシュ、バックプレッシャー。"
locale: "ja"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# ストリーミング {#streaming}

Netron はサーバーストリーミングメソッドをサポートしています。サーバー側では `async *` ジェネレーターを記述します（または `NetronReadableStream` を直接返します）。メソッドが非同期ジェネレーターを返し、呼び出し元がリモートである場合、サービススタブはそのジェネレーターを `NetronWritableStream` でラップしてパイプ処理（`stream.pipeFrom(generator)`）を行い、ネットワーク経由で `StreamReference` を返します（`ServiceStub.call` の `isAsyncGenerator` 分岐）。受信側のピアはもう一方の側を `NetronReadableStream` として再構築します（`RemotePeer.handlePacket` の `TYPE_STREAM`）。

ストリームプリミティブは、WHATWG Web Streams API やネイティブの async iterable ではなく、**`readable-stream` パッケージ**（ユーザーランドの Node.js ストリーム実装）の上に構築されています。`NetronReadableStream extends Readable` と `NetronWritableStream extends Writable` はいずれも `objectMode` で動作します（`netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`、`@omnitron-dev/titan/netron` は `isNetronStream(value)` ガードもエクスポートしています）。受信したストリームは `Readable` であるため、ストリームイベント（`.on('data')` / `.on('end')`）または `for await` のいずれでも消費できます（`Readable` は async-iterable です）。以下の例では簡潔にするため `for await` を使用しています。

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

ストリーミングには WebSocket、TCP、または Unix トランスポートが必要です。HTTP トランスポートはストリーミングチャネルを開きません。代わりに、レスポンスを送信する前に **`async *` ジェネレーターを配列に収集**します（`netron/transport/http/server.ts` の `collectAsyncGeneratorValues`）。収集数は `maxAsyncGeneratorItems`（サーバーオプション、デフォルトは `10000`、定数 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）によって制限されます。ジェネレーターがこの上限を超えると、サーバーは同じメソッドからコード `PAYLOAD_TOO_LARGE` を持つ `TitanError` をスローします。その他の（`TitanError` 以外の）反復エラーが発生した場合は、リクエスト全体を失敗させるのではなく、それまでに収集された部分的な結果を返します。そのため、HTTP 経由ではライブストリームではなく上限付きのバッチを受け取ることになります。真のストリーミングを行う場合は WS/TCP/Unix を使用するか、ページネーションを行ってください。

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

このメソッドは非同期ジェネレーター（`async *`）です。各 `yield` がクライアントに送信される値になります。

## ストリームの消費 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

`for await` ループは、サーバーが `yield` を続ける限り実行されます。サーバーのジェネレーターが終了（return）すると、ループも終了します。サーバーが例外をスローすると、ループも例外をスローします。

## バックプレッシャー {#backpressure}

バックプレッシャーは実際に機能します。プロデューサーは `NetronWritableStream` でラップされており、標準的な `write()` → `await once('drain')` ループを使用します。`sendPacket` はストリームパケットに対してもソケット送信コールバックを待機するため（T#43 で修正）、プロデューサーは実際のソケット輻輳を検知し、`async *` ジェネレーターは実質的に `yield` で一時停止します。

ただし、上限付きのバッファーは*存在します*。読み取り側のリオーダーおよび一時停止中リーダー用キューは、`10,000` パケット（`MAX_BUFFER_SIZE`）と `16 MiB`（`DEFAULT_MAX_PACKET_SIZE`）の**両方**によって制限されており、いずれかの上限を超えるとバックプレッシャーエラーで**ストリームを破棄（destroy）**し、リーダーの需要が戻ったときに `_read()` でドレインを再開します。重複または再送されたパケットは期限をリセットせずに無視され、無効なインデックス、最終チャンク以外の null ペイロード、または不整合な終了は拒否されます。`streamTimeout` は `isLive: true` のストリームであっても欠落フレームのギャップに対して適用されます（連続したライブストリームは引き続き無期限にアイドル状態になることができ、後続のパケットが先行する欠落フレームの期限を延長することはできません）。`closeStream()` は連続してバッファリングされたパケットをドレインし、ギャップ内に欠落フレームがある場合は `streamClosed` でストリームを破棄します。一方、`forceClose()` は未配信のバッファリング済みフレームが残っている場合に `streamClosed` で破棄します。また、`StreamReference.to` は RPC 結果より先にチャンクが到着した場合に既存の先行受信側（eager receiver）を再利用します。さらにピアごとのストリーム数上限も設けられているため、オーバーフローは発生し得ないものではなく、適切に処理される障害モードとなっています。

これは、低速なクライアントによって高速なプロデューサーの処理速度が低下する可能性があることを意味します。プロデューサー側でのドレインが必要な場合（たとえば、プロデューサーがオーバーフローする可能性のあるキューである場合）は、明示的なドロップまたは切断ロジックを実装してください。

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

キャンセルは**ネットワーク上で一方向**であり、その向きが重要になります。

**プロデューサー → コンシューマー**方向はワイヤリングされています。`NetronReadableStreamOptions` と `NetronWritableStreamOptions` はどちらもオプションの `signal?: AbortSignal` を受け付けます（すでにアボートされている場合は例外をスローします）。サーバーの `NetronWritableStream` が終了（`end()`）すると、ストリーム終端の最終チャンクを送信します。`destroy()` されるかアボートされた場合は、明示的な `TYPE_STREAM_CLOSE` パケット（`NetronWritableStream.finalizing`）を送信し、`pipeFrom` はブロックされている `iterator.next()` および `'drain'` の待機を即座にキャンセルして（停滞したソースでティアダウンをブロックすることなく `source.destroy()` または `iterator.return()` を呼び出す）、同時にコンシューマー側の readable を強制クローズします（`RemotePeer.handlePacket` の `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。これら 2 つは排他的であり、正常終了には EOS チャンクが使用され、破棄にはクローズパケットが使用されます（`writable-stream.ts` の `finalizing` ガードにより、両方が送信されるのを防ぎます）。

**コンシューマー → プロデューサー**方向はワイヤリング*されていません*。受信したストリームは `NetronReadableStream` であり、その `destroy()`（`NetronReadableStream.destroy`）はローカルでのみティアダウンを行います。プロデューサー側へパケットを送り返すことは**ありません**。破損または破棄された readable が上流の writable に通知するコードパスは存在しません。したがって、クライアントが `for await` ループから `break` で抜けてもサーバーには通知され**ません**。ジェネレーターは、次の `sendStreamChunk` 書き込みが無効になったソケットに対して失敗する（または接続が切断される）まで引き続きプルされ、その時点で `pipeFrom` がエラーを捕捉して writable を破棄します。クライアントの `break` による即時のサーバー側ティアダウンには依存しないでください。ティアダウンは即時ではなく、書き込み失敗によって引き起こされる結果的なものとして扱ってください。

書き込み側が失敗したとき（または接続が切断されたとき）にはジェネレーターが*実際に*アンワインドされるため、リソースは必ず `finally` で解放してください。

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

確定的なキャンセルを実現するには、イテレーターのティアダウンに頼るのではなく、サービス上に明示的な「unsubscribe」/「stop」メソッドをクライアント向けに用意してください。

## 再接続 {#reconnection}

WebSocket は自動的に再接続します（クライアント経由で設定可能です）。再接続時、**ストリームは再開されません**。クライアントは再購読する必要があります。これは意図的な仕様であり、サーバー側ではクライアントが取り逃がしたデータを把握できないためです。

再開可能なストリームにするには、コントラクトでチェックポイントを受け取るように設計してください。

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

クライアントは再開時に最後に受信した ID を渡します。

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    const stream = await orders.watchAll(lastSeen);
    for await (const order of stream) {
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

単一メソッドによる*デュプレックス（双方向）*の糖衣構文はありません。つまり、1 つのメソッドが 1 つの双方向チャネルを返すわけではありません。しかし、全二重（フルデュプレックス）のためのプリミティブは揃っています。`NetronWritableStream` は**クライアント→サーバー**のストリーミングを行い、ストリーム（readable または writable）は**メソッド引数として渡す**ことができます。Netron はそれをストリーム参照としてシリアライズし、相手側でライブストリームを再構築します。

したがって、全二重プロトコル（共同編集、マルチプレイヤーゲームなど）では、単方向ストリームを組み合わせます。サーバー→クライアントのストリームを返すか、クライアント→サーバーのストリームを引数として渡す（あるいはその両方を行う）ことで実現します。

## パフォーマンス {#performance}

各ストリームには以下が含まれます。

- 永続的な接続（WS / TCP / Unix）。
- ストリームごとのメッセージ相関 ID。
- 両側の非同期イテレーター。

yield あたりのコストは単項（unary）呼び出しと同じで、msgpack エンコード + 書き込みです。スループットはトランスポートによって制限されます。

## アンチパターン {#anti-patterns}

- **些細な値のストリームを返すこと。** 1 回の yield ごとに文字列を 1 つずつ流すストリームは非効率です。メッセージごとのオーバーヘッドがペイロードを上回ってしまいます。可能な限り配列にバッチ化してください。
- **リソース解放のための `finally` がないこと。** すべてのストリームはキャンセル時にクリーンアップを行う必要があります。これを忘れると、再接続を繰り返すたびにリークが蓄積します。
- **無制限のバッファー。** バックプレッシャーなしで値をバッファリングしないでください。ソースイテレーターから直接 yield し、トランスポートにバックプレッシャーを適用させてください。
- **ポーリングで十分な場面でストリーミングを使うこと。** 30 秒ごとに yield するストリームは、より多くの状態を持つだけのポーリングにすぎません。タイマーで単項メソッドを呼び出す方式を使用してください。
