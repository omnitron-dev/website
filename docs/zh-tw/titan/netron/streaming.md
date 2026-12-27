---
sidebar_position: 5
id: "zh-tw/titan/netron/streaming"
slug: "/zh-tw/docs/titan/netron/streaming"
title: "串流"
description: "AsyncIterable 方法、伺服器推送與背壓。"
locale: "zh-tw"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# 串流 {#streaming}

Netron 支援伺服器串流方法。在伺服器端，你可以撰寫 `async *` 產生器（或直接回傳 `NetronReadableStream`）。當方法回傳非同步產生器且呼叫端為遠端時，服務存根（service stub）會將產生器包裝在 `NetronWritableStream` 中並導向串流（`stream.pipeFrom(generator)`），透過網路傳回 `StreamReference`（位於 `ServiceStub.call` 的 `isAsyncGenerator` 分支）。接收端對等點則會將另一半重建為 `NetronReadableStream`（位於 `RemotePeer.handlePacket` 的 `TYPE_STREAM`）。

串流基本元素建構於 **`readable-stream` 套件**（使用者空間的 Node.js streams 實作），而非 WHATWG Web Streams API 或原生非同步可疊代物件（async iterables）：`NetronReadableStream
extends Readable` 與 `NetronWritableStream extends Writable` 兩者皆處於 `objectMode`（`netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`）。由於接收到的串流是 `Readable`，你可以使用串流事件（`.on('data')` / `.on('end')`）或 `for await` 來消耗它 —— `Readable` 本身即為非同步可疊代物件。以下範例為求簡潔皆使用 `for await`。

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

串流需要 WebSocket、TCP 或 Unix 傳輸層。HTTP 傳輸層不會開啟串流通道 —— 相反地，它會在傳送回應前**將 `async *` 產生器收集至陣列中**（位於 `netron/transport/http/server.ts` 的 `collectAsyncGeneratorValues`）。收集數量受 `maxAsyncGeneratorItems`（伺服器選項，預設為 `10000`，即常數 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）限制。當產生器超過該上限時，伺服器會擲出代碼為 `PAYLOAD_TOO_LARGE` 的 `TitanError`（來自同一方法）；其他（非 `TitanError`）疊代失敗則會回傳目前已收集的部分結果，而非讓整個請求失敗。因此透過 HTTP 你會取得有上限的批次資料，而非即時串流 —— 若需真正的串流，請使用 WS/TCP/Unix，或是改用分頁。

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

該方法是一個非同步產生器（`async *`）。每一次 `yield` 都會成為傳送給用戶端的值。

## 消耗串流 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

只要伺服器持續 `yield`，`for await` 迴圈就會持續執行。當伺服器的產生器回傳時，迴圈結束；若伺服器擲出錯誤，迴圈也會跟著擲出錯誤。

## 背壓 {#backpressure}

這裡的背壓（backpressure）是真實存在的。生產端被包裝在 `NetronWritableStream` 中，使用標準的 `write()` → `await once('drain')` 迴圈；由於 `sendPacket` 針對串流封包同樣會等待 socket 傳送回呼（已於 T#43 修正），生產端能真實感受到 socket 壅塞，而 `async *` 產生器也會有效地暫停在 `yield` 處。

不過，系統中*確實*存在有上限的緩衝區：可讀端會維護一個重排緩衝區（`MAX_BUFFER_SIZE`，10,000 個區塊），若發生溢位便會以背壓錯誤**銷毀串流**，且每個對等端（peer）都有串流數量上限。因此溢位是一個受控管處理的失敗模式，而非不可能發生的情況。

這意味著緩慢的用戶端可能會拖慢快速的生產端。若你需要生產端排空（draining）機制（例如生產端是一個可能會溢位的佇列），請實作明確的丟棄或斷線邏輯：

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

取消在網路傳輸上是**單向的**，而且方向至關重要。

**生產端 → 消耗端**方向是有訊號傳遞的。當伺服器的 `NetronWritableStream` 完成（`end()`）時，它會傳送串流結束（EOS）的最終區塊；當它被 `destroy()` 時，則會傳送明確的 `TYPE_STREAM_CLOSE` 封包（`NetronWritableStream.finalizing`），而消耗端的可讀串流會對此做出強制關閉的反應（`RemotePeer.handlePacket` 中的 `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。兩者互斥 —— 正常結束使用 EOS 區塊，銷毀則使用關閉封包（`writable-stream.ts` 中的 `finalizing` 守衛機制會防止同時發出兩者）。

**消耗端 → 生產端**方向則*沒有*訊號傳遞。接收到的串流是 `NetronReadableStream`，而它的 `destroy()`（`NetronReadableStream.destroy`）只會在本地端拆除 —— 它**不會**傳送任何封包回生產端。並沒有任何程式碼路徑能讓損壞或已銷毀的可讀端通知上游的可寫端。因此，用戶端乾淨地從 `for await` 迴圈中 `break` 跳出，**並不會**通知伺服器：產生器會持續被拉取，直到下一次 `sendStreamChunk` 寫入失效的 socket 而失敗（或連線中斷），此時 `pipeFrom` 才會捕捉到錯誤並銷毀可寫端。請勿依賴用戶端 `break` 來觸發即時的伺服器端資源釋放 —— 應將資源釋放視為最終會發生、由寫入失敗所驅動，而非立即執行。

由於在寫入端失敗（或連線中斷）時，產生器*確實*會展開退回（unwind），因此務必在 `finally` 中釋放資源：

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

若需要具確定性的取消機制，請在服務上為用戶端提供明確的「unsubscribe」/「stop」方法，而不是依賴疊代器的拆除機制。

## 重新連線 {#reconnection}

WebSocket 會自動重新連線（可透過用戶端設定）。重新連線時，**串流不會自動恢復** —— 用戶端必須重新訂閱。這是刻意為之的設計：伺服器無法得知用戶端錯過了什麼。

若需要可恢復的串流，你的介面契約（contract）應接受一個檢查點（checkpoint）：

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

用戶端傳入最後看到的 ID 以恢復串流：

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

系統沒有單一方法的*雙工*語法糖 —— 一個方法不會回傳單一的雙向通道。但全雙工所需的基礎元件皆已具備：`NetronWritableStream` 可將資料從**用戶端→伺服器**串流，且串流（可讀或可寫）可以**作為方法參數傳遞** —— Netron 會將其序列化為串流參照，並在另一端重建為即時串流。

因此對於全雙工協定（協作編輯、多人遊戲），你可以組合多個單向串流：回傳一個伺服器→用戶端串流，以及／或將用戶端→伺服器串流作為參數傳入。

## 效能 {#performance}

每個串流都包含：

- 一條持久連線（WS / TCP / Unix）。
- 一個各串流專屬的訊息關聯 ID（correlation ID）。
- 兩端各有一個非同步疊代器。

每次 `yield` 的成本與單次呼叫（unary call）相同 —— 即 msgpack 編碼加上寫入。吞吐量受限於所使用的傳輸層。

## 反模式 {#anti-patterns}

- **回傳極小值的串流。** 每次 `yield` 只傳送一個字串的串流非常浪費 —— 每則訊息的額外開銷會超過酬載本身。盡可能將資料批次打包成陣列。
- **未使用 `finally` 釋放資源。** 每個串流都必須在取消時清理資源。忘記清理會導致洩漏，且會在多次重新連線後不斷累積惡化。
- **無上限的緩衝區。** 不要在沒有背壓的情況下緩衝數值。請直接從來源疊代器 `yield`，並讓傳輸層自行套用背壓。
- **在適合輪詢的場景使用串流。** 每 30 秒才 `yield` 一次的串流就只是輪詢而已，還多帶了額外狀態。請改用計時器定時呼叫的單次方法（unary method）。
