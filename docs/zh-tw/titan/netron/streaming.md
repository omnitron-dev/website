---
sidebar_position: 5
id: "zh-tw/titan/netron/streaming"
slug: "/zh-tw/docs/titan/netron/streaming"
title: "串流"
description: "AsyncIterable 方法、伺服器推送與背壓。"
locale: "zh-tw"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# 串流 {#streaming}

Netron 支援伺服器串流方法。在伺服器端，你可以撰寫一個 `async *` 產生器（或直接回傳一個 `NetronReadableStream`）。當方法回傳非同步產生器且呼叫端位於遠端時，服務 stub 會將該產生器包裝在 `NetronWritableStream` 中並進行導流（`stream.pipeFrom(generator)`），透過網路傳回一個 `StreamReference`（`ServiceStub.call` 的 `isAsyncGenerator` 分支）。接收端對等節點則會將另一半重建為 `NetronReadableStream`（`RemotePeer.handlePacket` 中的 `TYPE_STREAM`）。

串流基礎元件建置於 **`readable-stream` 套件**（使用者空間的 Node.js streams 實作）之上，而非 WHATWG Web Streams API，也不是原生的非同步可疊代物件（async iterables）：`NetronReadableStream extends Readable` 與 `NetronWritableStream extends Writable`，兩者皆處於 `objectMode`（`netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`；`@omnitron-dev/titan/netron` 亦匯出了 `isNetronStream(value)` 類型守衛）。由於接收到的串流是一個 `Readable`，你可以透過串流事件（`.on('data')` / `.on('end')`）或使用 `for await` 來消費它 —— `Readable` 本身即為非同步可疊代物件。以下範例為了簡潔皆採用 `for await`。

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

串流功能需要使用 WebSocket、TCP 或 Unix 傳輸層。HTTP 傳輸層不會開啟串流通道 —— 取而代之的是，它會在傳送回應前**將 `async *` 產生器收集成一個陣列**（`netron/transport/http/server.ts` 中的 `collectAsyncGeneratorValues`）。收集數量受到 `maxAsyncGeneratorItems`（伺服器選項，預設為 `10000`，即常數 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）的限制。當產生器超過該上限時，伺服器會擲出帶有 `PAYLOAD_TOO_LARGE` 錯誤碼的 `TitanError`（來自同一個方法）；其他（非 `TitanError`）疊代失敗則會回傳目前為止已收集到的部分結果，而非讓整個請求失敗。因此透過 HTTP 你會取得一個有上限的批次結果，而非即時串流 —— 若需要真正的串流請使用 WS/TCP/Unix，或改用分頁。

## 定義串流方法 {#defining-a-streaming-method}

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

此方法是一個非同步產生器（`async *`）。每次 `yield` 都會成為傳送給用戶端的值。

## 消費串流 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

只要伺服器持續 yield，`for await` 迴圈就會繼續執行。當伺服器的產生器回傳（結束）時，迴圈隨之結束。如果伺服器擲出錯誤，迴圈也會擲出錯誤。

## 背壓 {#backpressure}

背壓是真實存在的。生產者被包裝在 `NetronWritableStream` 中，使用標準的 `write()` → `await once('drain')` 迴圈；因為 `sendPacket` 也會等待串流封包的 socket 傳送回呼（已在 T#43 中修正），生產者能感受到真正的 socket 壅塞，而 `async *` 產生器實際上會在 `yield` 處暫停。

不過系統中*確實*存在有上限的緩衝區：可讀端的重排序與已暫停讀取器佇列同時受到 `10,000` 個封包（`MAX_BUFFER_SIZE`）與 `16 MiB`（`DEFAULT_MAX_PACKET_SIZE`）的限制，若超過任一上限就會以背壓錯誤**銷毀串流**，並在讀取器需求恢復時於 `_read()` 中繼續排空（draining）。重複或重傳的封包會被忽略且不會重設期限，而無效的索引、非最終的 null 酬載或不一致的終止狀態都會被拒絕。即使對於 `isLive: true` 的串流，遺漏影格間隙（missing-frame gaps）仍會強制執行 `streamTimeout`（連續的即時串流仍可無限期閒置，但後續封包無法延長較早之遺漏影格的期限）。`closeStream()` 會排空連續的已緩衝封包，若間隙中遺漏影格則以 `streamClosed` 銷毀串流；而 `forceClose()` 則會在仍有任何未傳遞的緩衝影格時以 `streamClosed` 銷毀串流；此外，當區塊在 RPC 結果之前抵達時，`StreamReference.to` 會重複使用既有的積極接收器（eager receiver）。每個對等節點也設有串流數量上限，因此溢位是受控的失敗模式，而非不可能發生。

這意味著緩慢的用戶端會拖慢快速的生產者。如果你需要生產者端的排空機制（例如生產者是一個會溢位的佇列），請實作明確的丟棄或斷線邏輯：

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

## 取消 {#cancellation}

取消操作**在網路傳輸上是單向的**，而且方向性相當重要。

**生產者 → 用戶端（consumer）**方向是有線連接的。`NetronReadableStreamOptions` 與 `NetronWritableStreamOptions` 皆接受可選的 `signal?: AbortSignal`（若已中止則會直接擲出錯誤）。當伺服器的 `NetronWritableStream` 完成（`end()`）時，會傳送一個串流結束（end-of-stream）最終區塊；當它被 `destroy()` 或中止時，則會傳送明確的 `TYPE_STREAM_CLOSE` 封包（`NetronWritableStream.finalizing`），且 `pipeFrom` 會立即取消阻塞中的 `iterator.next()` 與 `'drain'` 等待 —— 呼叫 `source.destroy()` 或 `iterator.return()` 而不會在卡住的來源上阻塞清理（teardown）—— 同時用戶端的可讀串流會強制關閉（`RemotePeer.handlePacket` 中的 `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。這兩者是互斥的 —— 正常結束使用 EOS 區塊，銷毀則使用關閉封包（`writable-stream.ts` 中的 `finalizing` 守衛會防止同時發出兩者）。

**用戶端（consumer） → 生產者**方向則*沒有*透過網路連接。接收到的串流是一個 `NetronReadableStream`，而其 `destroy()`（`NetronReadableStream.destroy`）只會在本地進行清理 —— 它**不會**傳送任何封包回生產者。沒有任何程式碼路徑會讓已中斷或已銷毀的可讀串流通知上游的可寫串流。因此，用戶端乾淨地從 `for await` 迴圈中 `break` 跳出並**不會**通知伺服器：產生器會持續被拉取，直到下一次 `sendStreamChunk` 對已失效的 socket 寫入失敗（或連線中斷）為止，此時 `pipeFrom` 才會攔截錯誤並銷毀可寫串流。請勿依賴用戶端 `break` 來達成即時的伺服器端清理 —— 請將清理視為由寫入失敗驅動的最終結果，而非立即發生。

由於當寫入端失敗（或連線中斷）時，產生器*確實*會進行展開清理（unwind），請務必在 `finally` 中釋放資源：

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

若需要可預期的確定性取消，請在服務上為用戶端提供明確的「取消訂閱（unsubscribe）」或「停止（stop）」方法，而非依賴疊代器的清理機制。

## 重新連線 {#reconnection}

WebSocket 會自動重新連線（可透過用戶端進行設定）。在重新連線時，**串流不會自動恢復** —— 用戶端必須重新訂閱。這是刻意設計的行為：伺服器無法得知用戶端錯過了什麼內容。

若要支援可恢復的串流，你的合約（contract）應該接受一個檢查點（checkpoint）：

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

用戶端傳入最後一次看到的 ID 以恢復串流：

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

## 雙向串流 {#bidirectional-streaming}

系統沒有單一方法的 *duplex* 語法糖 —— 單一方法不會回傳一個雙向通道。但全雙工所需的基礎元件皆已具備：`NetronWritableStream` 可將資料從**用戶端→伺服器**串流傳輸，而且串流（可讀或可寫）可以**作為方法參數傳遞** —— Netron 會將其序列化為串流參照（stream reference），並在遠端重建為即時串流。

因此對於全雙工協定（協作編輯、多人遊戲），你可以組合多個單向串流：回傳一個伺服器→用戶端的串流，並（或）將一個用戶端→伺服器的串流作為參數傳入。

## 效能 {#performance}

每個串流都包含：

- 一條持續性連線（WS / TCP / Unix）。
- 一個每串流專屬的訊息關聯 ID（correlation ID）。
- 兩端各有一個非同步疊代器。

每次 yield 的成本與單元呼叫（unary call）相同 —— 即 msgpack 編碼加上寫入操作。吞吐量受限於所使用的傳輸層。

## 反模式 {#anti-patterns}

- **回傳瑣碎值的串流。** 每次只 yield 一個字串的串流非常浪費資源 —— 每則訊息的額外負荷會超過酬載本身。請盡可能批次打包成陣列。
- **未使用 `finally` 釋放資源。** 每個串流都必須在取消時進行清理。遺漏清理會導致資源洩漏，並在反覆重新連線後不斷累積。
- **無上限的緩衝區。** 請勿在沒有背壓的情況下緩衝資料值。應直接從來源疊代器進行 yield，並讓傳輸層施加背壓。
- **在輪詢即可勝任的情境使用串流。** 每 30 秒才 yield 一次的串流本質上只是帶有更多狀態的輪詢。請改用定時器呼叫單元方法（unary method）。
