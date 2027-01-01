---
sidebar_position: 5
id: "zh-tw/titan/netron/streaming"
slug: "/zh-tw/docs/titan/netron/streaming"
title: "串流"
description: "AsyncIterable 方法、伺服器推送與背壓。"
locale: "zh-tw"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# 串流 {#streaming}

Netron 支援伺服器串流方法。在伺服器端，您可以撰寫 `async *` 產生器（或直接回傳 `NetronReadableStream`）。當方法回傳非同步產生器且呼叫端位於遠端時，服務 stub 會將產生器包裝在 `NetronWritableStream` 中並導向串流（`stream.pipeFrom(generator)`），透過網路回傳 `StreamReference`（即 `ServiceStub.call` 的 `isAsyncGenerator` 分支）。接收端的對等節點會將另一半重建為 `NetronReadableStream`（即 `RemotePeer.handlePacket` 中的 `TYPE_STREAM`）。

串流基礎元件是建構在 **`readable-stream` 套件**（使用者空間的 Node.js 串流實作）之上，而非 WHATWG Web Streams API，也不是原生非同步可疊代物件：`NetronReadableStream extends Readable` 與 `NetronWritableStream extends Writable`，兩者皆處於 `objectMode`（`netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`；`@omnitron-dev/titan/netron` 亦匯出 `isNetronStream(value)` 型別守衛）。由於接收到的串流是一個 `Readable`，您可以透過串流事件（`.on('data')` / `.on('end')`）或使用 `for await` 來取用——`Readable` 本身就是非同步可疊代的。以下範例為求簡潔皆使用 `for await`。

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

串流需要 WebSocket、TCP 或 Unix 傳輸層。HTTP 傳輸層不會開啟串流通道——相反地，它會在傳送回應前**將 `async *` 產生器收集成陣列**（即 `netron/transport/http/server.ts` 中的 `collectAsyncGeneratorValues`）。收集數量受限於 `maxAsyncGeneratorItems`（伺服器選項，預設為 `10000`，常數為 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）。當產生器超出該上限時，伺服器會從同一方法擲出代碼為 `PAYLOAD_TOO_LARGE` 的 `TitanError`；其他（非 `TitanError`）疊代失敗則會回傳目前已收集的部分結果，而非讓整個請求失敗。因此透過 HTTP 取得的是有上限的批次資料，而非即時串流——若需真正的串流請使用 WS/TCP/Unix，或改採分頁機制。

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

該方法是一個非同步產生器（`async *`）。每次 `yield` 都會成為傳送給用戶端的值。

## 取用串流 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

只要伺服器持續 `yield`，`for await` 迴圈就會繼續執行。當伺服器的產生器回傳時，迴圈結束。如果伺服器擲出錯誤，迴圈也會擲出錯誤。

## 背壓 {#backpressure}

背壓是真實存在的。生產端會被包裝在 `NetronWritableStream` 中，使用標準的 `write()` → `await once('drain')` 迴圈；由於 `sendPacket` 針對串流封包也會等待 socket 傳送回呼（已於 T#43 修復），生產端會確實感受到 socket 壅塞，而 `async *` 產生器會在 `yield` 處實際暫停。

不過系統中確實*存在*有限緩衝區：可讀端的重排與已暫停讀取器佇列**同時**受到 `10,000` 個封包（`MAX_BUFFER_SIZE`）與 `16 MiB`（`DEFAULT_MAX_PACKET_SIZE`）的上限限制，若超出任一上限便會以背壓錯誤**銷毀串流**，並在讀取需求恢復時於 `_read()` 中恢復排空。重複或重傳的封包會被忽略且不會重設期限，而無效索引、非最終的 null 酬載或不一致的終止狀態都會被拒絕。即使對於 `isLive: true` 串流，`streamTimeout` 仍會針對遺失影格的間隙強制執行（連續的即時串流仍可無限期閒置，且後續封包無法延長較早遺失影格的期限）。如果仍有遺失或未送達的影格，`close()` 與 `forceClose()` 會以 `streamClosed` 錯誤銷毀串流；當資料區塊在 RPC 結果之前抵達時，`StreamReference.to` 會重複使用現有的積極接收器（eager receiver）。此外還有每個對等節點的串流數量上限，因此溢位是一種受控處理的失敗模式，而非不可能發生。

這代表慢速的用戶端可能會拖慢快速的生產端。若您需要在生產端進行排空處理（例如生產端是一個可能會溢位的佇列），請實作明確的捨棄或中斷連線邏輯：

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

## 取消機制 {#cancellation}

在網路傳輸上，取消是**單向的**，而且方向性十分重要。

**生產端 → 消費端**方向是有線路連接的。`NetronReadableStreamOptions` 與 `NetronWritableStreamOptions` 皆接受可選的 `signal?: AbortSignal`（若已中止則擲出錯誤）。當伺服器的 `NetronWritableStream` 完成（`end()`）時，會傳送串流結束（EOS）的最終資料區塊；當它被 `destroy()` 或中止時，會傳送明確的 `TYPE_STREAM_CLOSE` 封包（`NetronWritableStream.finalizing`），且 `pipeFrom` 會立即取消被阻塞的 `iterator.next()` 與 `'drain'` 等待——呼叫 `source.destroy()` 或 `iterator.return()` 而不會因卡住的來源而阻塞拆解——同時消費端的可讀串流會強制關閉（`RemotePeer.handlePacket` 中的 `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。兩者互斥——正常結束使用 EOS 資料區塊，銷毀則使用關閉封包（`writable-stream.ts` 中的 `finalizing` 防護機制可防止同時發出兩者）。

**消費端 → 生產端**方向則*沒有*線路連接。接收到的串流是 `NetronReadableStream`，其 `destroy()`（`NetronReadableStream.destroy`）只會在本機拆解——它**不會**傳送任何封包回生產端。沒有任何程式碼路徑能讓損壞或已銷毀的可讀串流通知上游的可寫串流。因此，用戶端乾淨地以 `break` 跳出 `for await` 迴圈並**不會**通知伺服器：產生器會持續被拉取，直到下一次 `sendStreamChunk` 對已斷開的 socket 寫入失敗（或連線中斷），此時 `pipeFrom` 會攔截錯誤並銷毀可寫串流。請勿依賴用戶端 `break` 來觸發即時的伺服器端拆解——應將拆解視為由寫入失敗驅動的最終結果，而非立即發生。

由於當寫入端失敗（或連線中斷）時產生器*確實*會結束展開，請務必在 `finally` 區塊中釋放資源：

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

若需要可預期的確定性取消，請在服務上為用戶端提供明確的「取消訂閱」或「停止」方法，而非依賴疊代器的拆解機制。

## 重新連線 {#reconnection}

WebSocket 會自動重新連線（可透過用戶端進行設定）。重新連線時，**串流不會自動恢復**——用戶端必須重新訂閱。這是刻意設計的行為：伺服器無法得知用戶端遺漏了哪些資料。

若要實作可恢復的串流，您的服務介面合約應該接受檢查點（checkpoint）：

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

用戶端傳入最後看到的 ID 即可恢復串流：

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

## 雙向串流 {#bidirectional-streaming}

Netron 沒有單一方法的*全雙工（duplex）*語法糖——單一方法不會直接回傳雙向通道。但實現全雙工的基礎元件是存在的：`NetronWritableStream` 可進行**用戶端→伺服器**的串流，且串流（可讀或可寫）可以**作為方法參數傳遞**——Netron 會將其序列化為串流參照，並在遠端重建為即時串流。

因此，針對全雙工協定（例如協作編輯、多人遊戲），您可以組合單向串流：回傳一個伺服器→用戶端串流，並/或將一個用戶端→伺服器串流作為參數傳入。

## 效能 {#performance}

每個串流皆具備：

- 持久連線（WS / TCP / Unix）。
- 每個串流專屬的訊息關聯 ID。
- 兩端各自的非同步疊代器。

每次 `yield` 的成本與單次呼叫相同——即 msgpack 編碼加上寫入。傳輸量則受限於底層傳輸協定。

## 反模式 {#anti-patterns}

- **回傳微不足道的零碎值串流。** 每次 `yield` 只傳送單一字串的串流非常浪費——每則訊息的額外開銷會超過實際酬載。應盡可能將資料批次打包成陣列。
- **未使用 `finally` 釋放資源。** 每個串流在取消時都必須清理資源。遺漏清理會導致記憶體洩漏，並在反覆重連後不斷累積。
- **無上限的緩衝區。** 切勿在沒有背壓控制的情況下緩衝資料值。請直接從來源疊代器 `yield`，讓傳輸層自行套用背壓。
- **在適合輪詢的情境硬要使用串流。** 每 30 秒才 `yield` 一次的串流本質上就是帶有更多狀態的輪詢。這種情況應改用定時呼叫的單次方法。
