---
sidebar_position: 5
id: "ja/titan/netron/streaming"
slug: "/ja/docs/titan/netron/streaming"
title: "ストリーミング"
description: "AsyncIterable メソッド、サーバープッシュ、バックプレッシャー。"
locale: "ja"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# ストリーミング {#streaming}

Netron はサーバーストリーミングメソッドをサポートしています。サーバー側では `async *` ジェネレーターを記述します（または `NetronReadableStream` を直接返します）。メソッドが非同期ジェネレーターを返し、呼び出し元がリモートである場合、サービススタブはジェネレーターを `NetronWritableStream` でラップしてパイプし（`stream.pipeFrom(generator)`）、ワイヤ越しに `StreamReference` を返します（`ServiceStub.call` の `isAsyncGenerator` 分岐）。受信側のピアは、もう一方の半分を `NetronReadableStream` として再構築します（`RemotePeer.handlePacket` の `TYPE_STREAM`）。

ストリームプリミティブは、WHATWG Web Streams API やネイティブの async iterable ではなく、**`readable-stream` パッケージ**（ユーザーランドの Node.js streams 実装）上に構築されています。すなわち `NetronReadableStream extends Readable` と `NetronWritableStream extends Writable` であり、どちらも `objectMode` で動作します（`netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`。また、`@omnitron-dev/titan/netron` は `isNetronStream(value)` ガードもエクスポートしています）。受信したストリームは `Readable` であるため、ストリームイベント（`.on('data')` / `.on('end')`）または `for await` のいずれでも消費できます（`Readable` は async-iterable です）。以下の例では簡潔さのために `for await` を使用しています。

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

ストリーミングには WebSocket、TCP、または Unix トランスポートが必要です。HTTP トランスポートはストリーミングチャネルを開かず、代わりにレスポンスを送信する前に **`async *` ジェネレーターを配列に収集** します（`netron/transport/http/server.ts` の `collectAsyncGeneratorValues`）。収集件数は `maxAsyncGeneratorItems`（サーバーオプション、デフォルト `10000`、定数 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）によって上限が定められています。ジェネレーターがその上限を超えると、サーバーは（同じメソッドから）コード `PAYLOAD_TOO_LARGE` の `TitanError` をスローします。その他の（`TitanError` 以外の）イテレーション失敗では、リクエスト全体を失敗させるのではなく、それまでに収集された部分的な結果を返します。したがって HTTP 経由ではライブストリームではなく上限付きのバッチを受け取ることになります。真のストリーミングには WS/TCP/Unix を使用するか、ページネーションを行ってください。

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

メソッドは非同期ジェネレーター（`async *`）です。各 `yield` がクライアントに送信される 1 つの値になります。

## ストリームの消費 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

`for await` ループは、サーバーが `yield` し続ける限り実行されます。サーバーのジェネレーターが `return` するとループは終了し、サーバーが例外をスローするとループも例外をスローします。

## バックプレッシャー {#backpressure}

バックプレッシャーは実際に機能します。プロデューサーは `NetronWritableStream` でラップされており、標準の `write()` → `await once('drain')` ループを使用します。`sendPacket` はストリームパケットに対してもソケット送信コールバックを待機するため（T#43 で修正済み）、プロデューサーは実際のソケット輻輳を感知し、`async *` ジェネレーターは実質的に `yield` で一時停止します。

ただし、上限付きのバッファーも *存在します*。読み取り側の並べ替えキューおよび一時停止中リーダーキューは、`10,000` パケット（`MAX_BUFFER_SIZE`）と `16 MiB`（`DEFAULT_MAX_PACKET_SIZE`）の **両方** によって上限が設けられており、どちらかの制限を超えるとバックプレッシャーエラーで **ストリームを破棄** し、リーダー側の需要が戻ったときに `_read()` でドレインを再開します。重複パケットや再送パケットは期限をリセットせずに無視され、不正なインデックス、最終チャンク以外での null ペイロード、および不整合な終了は拒否されます。`isLive: true` のストリームであっても欠損フレームのギャップに対して `streamTimeout` が適用されます（連続したライブストリームは無期限にアイドル状態に留まることができますが、後続のパケットで先行する欠損フレームの期限を延長することはできません）。まだ欠損または未配信のフレームがある状態で `close()` や `forceClose()` を呼び出すと、ストリームは `streamClosed` エラーで破棄されます。また、RPC の結果より先にチャンクが到着した場合、`StreamReference.to` は既存の先行受信レシーバーを再利用します。さらにピアごとのストリーム数上限もあるため、オーバーフローは起こり得ないものではなく、適切に処理されるべき障害モードです。

つまり、遅いクライアントが速いプロデューサーの速度を低下させる可能性があります。プロデューサー側でのドレイン処理が必要な場合（たとえば、プロデューサーがあふれる恐れのあるキューである場合）は、明示的なドロップまたは切断ロジックを実装してください。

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

キャンセルは **ワイヤ上で単方向** であり、その向きが重要になります。

**プロデューサー → コンシューマー** 方向はワイヤ上で接続されています。`NetronReadableStreamOptions` と `NetronWritableStreamOptions` はどちらもオプションの `signal?: AbortSignal` を受け付けます（すでにアボートされている場合はスローします）。サーバーの `NetronWritableStream` が正常終了（`end()`）すると、ストリーム終端（EOS）の最終チャンクを送信します。`destroy()` されたりアボートされたりすると、明示的な `TYPE_STREAM_CLOSE` パケットを送信し（`NetronWritableStream.finalizing`）、`pipeFrom` はブロック中の `iterator.next()` および `'drain'` 待機を即座にキャンセルして、停止したソースでティアダウンをブロックすることなく `source.destroy()` または `iterator.return()` を呼び出します。同時に、コンシューマー側の readable は強制クローズされます（`RemotePeer.handlePacket` の `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。この 2 つは相互排他的であり、正常終了には EOS チャンクを、破棄にはクローズパケットを使用します（`writable-stream.ts` の `finalizing` ガードにより両方の送出を防いでいます）。

**コンシューマー → プロデューサー** 方向は接続されて *いません*。受信したストリームは `NetronReadableStream` であり、その `destroy()`（`NetronReadableStream.destroy`）はローカル側のみをティアダウンし、プロデューサー側へはパケットを **一切送信しません**。破損または破棄された readable が上流の writable に通知するコードパスは存在しないため、クライアントが `for await` ループを `break` でクリーンに抜けてもサーバーには通知され **ません**。ジェネレーターは、次の `sendStreamChunk` 書き込みが切断されたソケットに対して失敗するまで（または接続が切れるまで）引き出され続け、その時点で `pipeFrom` がエラーを捕捉して writable を破棄します。クライアントの `break` によるサーバー側の即座のティアダウンには依存せず、即時ではなく書き込み失敗を契機として最終的に行われるものとして扱ってください。

書き込み側が失敗したとき（または接続が切れたとき）にジェネレーターは *確実に* アンワインドされるため、リソースの解放は必ず `finally` 内で行ってください。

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

確定的なキャンセルを行うには、イテレーターのティアダウンに頼るのではなく、サービス上に明示的な「unsubscribe」/「stop」メソッドをクライアント向けに用意してください。

## 再接続 {#reconnection}

WebSocket は自動的に再接続します（クライアントから設定可能です）。再接続時、**ストリームは再開されません**。クライアント側で再購読する必要があります。これは意図的な設計です。サーバー側はクライアントが何を取りこぼしたかを把握できないためです。

再開可能なストリームを実現するには、コントラクト側でチェックポイントを受け取るようにしてください。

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

単一メソッドによる *全二重（duplex）* 用の糖衣構文はありません。つまり、1 つのメソッドが 1 本の双方向チャネルを返すことはありません。しかし全二重通信のためのプリミティブは揃っています。`NetronWritableStream` は **クライアント→サーバー** 方向にストリーミングでき、ストリーム（readable または writable）は **メソッド引数として渡す** ことができます。Netron はそれをストリーム参照としてシリアライズし、相手側でライブストリームを再構築します。

したがって、全二重プロトコル（共同編集、マルチプレイヤーゲームなど）では、単方向ストリームを組み合わせます。サーバー→クライアントのストリームを返したり、クライアント→サーバーのストリームを引数として渡したりします。

## パフォーマンス {#performance}

各ストリームには以下が含まれます。

- 永続的な接続（WS / TCP / Unix）。
- ストリームごとのメッセージ相関 ID。
- 双方に配置された非同期イテレーター。

1 回の `yield` あたりのコストは unary 呼び出しと同じ（msgpack エンコード + 書き込み）です。スループットはトランスポートによって制限されます。

## アンチパターン {#anti-patterns}

- **細粒度の値のみのストリームを返すこと。** 1 回の `yield` で文字列を 1 つずつ流すストリームは非効率です。メッセージごとのオーバーヘッドがペイロードを上回ってしまうため、可能な限り配列にバッチ化してください。
- **リソース解放のための `finally` を書かないこと。** すべてのストリームはキャンセル時にクリーンアップを行う必要があります。これを忘れると、再接続のたびに蓄積するリークの原因となります。
- **上限のないバッファー。** バックプレッシャーなしで値をバッファリングしないでください。ソースイテレーターから直接 `yield` し、トランスポートにバックプレッシャーを適用させてください。
- **ポーリングで十分な場面でのストリーミング。** 30 秒ごとにしか `yield` しないストリームは、余分な状態を抱えただけのポーリングに過ぎません。タイマーで unary メソッドを呼び出す方法を使ってください。
