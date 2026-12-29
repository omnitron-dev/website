---
sidebar_position: 5
id: "zh-tw/titan/netron/streaming"
slug: "/zh-tw/docs/titan/netron/streaming"
title: "串流"
description: "AsyncIterable 方法、伺服器推送與背壓機制。"
locale: "zh-tw"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# 串流 {#streaming}

Netron 支援伺服器端串流方法。在伺服器端，您可以撰寫 `async *` 產生器（或直接回傳 `NetronReadableStream`）。當方法回傳非同步產生器且呼叫端為遠端時，服務 stub 會將該產生器包裝在 `NetronWritableStream` 中並進行導管傳輸（`stream.pipeFrom(generator)`），透過網路線回傳一個 `StreamReference`（即 `ServiceStub.call` 的 `isAsyncGenerator` 分支）。接收端（peer）則會將另一半重建為 `NetronReadableStream`（位於 `RemotePeer.handlePacket` 中的 `TYPE_STREAM`）。

串流原語建構於 **`readable-stream` 套件**（使用者空間的 Node.js 串流實作）之上，而非 WHATWG Web Streams API 或原生的非同步可迭代物件：`NetronReadableStream extends Readable` 與 `NetronWritableStream extends Writable` 皆以 `objectMode` 運作（位於 `netron/streams/readable-stream.ts`、`netron/streams/writable-stream.ts`；`@omnitron-dev/titan/netron` 亦匯出了 `isNetronStream(value)` 型別守衛）。由於接收到的串流是一個 `Readable`，您可以使用串流事件（`.on('data')` / `.on('end')`）或 `for await` 來消費它——`Readable` 本身即為非同步可迭代物件。為求簡潔，以下範例皆使用 `for await`。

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

串流功能需要透過 WebSocket、TCP 或 Unix 傳輸層。HTTP 傳輸層不會開啟串流通道，而是會在發送回應前**將 `async *` 產生器的產出收集成一個陣列**（位於 `netron/transport/http/server.ts` 的 `collectAsyncGeneratorValues`）。收集數量受 `maxAsyncGeneratorItems`（伺服器選項，預設為 `10000`，即常數 `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`）限制。當產生器超出該上限時，伺服器會（從同一方法中）擲出錯誤碼為 `PAYLOAD_TOO_LARGE` 的 `TitanError`；其他（非 `TitanError`）的迭代失敗則會回傳目前已收集到的部分結果，而不會讓整個請求失敗。因此透過 HTTP 取得的是一個有上限的批次結果，而非即時串流——若需真正的串流請使用 WS、TCP 或 Unix，否則請改用分頁機制。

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

該方法是一個非同步產生器（`async *`）。每次 `yield` 都會成為一個發送給用戶端的值。

## 消費串流 {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

只要伺服器端持續產出（`yield`），`for await` 迴圈就會持續執行。當伺服器端的產生器結束回傳時，迴圈便會終止；若伺服器端擲出錯誤，迴圈也會跟著擲出該錯誤。

## 背壓 {#backpressure}

背壓（backpressure）是真實存在的。生產者會被包裝在 `NetronWritableStream` 中，使用標準的 `write()` → `await once('drain')` 迴圈；由於 `sendPacket` 也會為串流封包等待 socket 發送回呼（已於 T#43 修復），生產者能切實感受到 socket 壅塞，而 `async *` 產生器也會有效地暫停在 `yield` 處。

不過系統中*確實*存在有上限的緩衝區：可讀端維護了一個重新排序緩衝區（`MAX_BUFFER_SIZE`，10,000 個區塊），若發生溢位將會以背壓錯誤**銷毀該串流**，且每個連線端點（peer）皆有串流數量上限。因此溢位屬於受控處理的失敗模式，而非不可能發生。

這代表速度較慢的用戶端會拖慢速度較快的生產者。若您需要在生產者端進行排空處理（例如生產者是一個可能會溢位的佇列），請實作明確的捨棄或中斷連線邏輯：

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

取消動作**在網路傳輸層上是單向的**，而且方向性至關重要。

**生產者 → 消費者**方向的機制已經串接完成。當伺服器端的 `NetronWritableStream` 結束（`end()`）時，會發送串流結束（EOS）的最終區塊；當它被 `destroy()` 時，則會發送明確的 `TYPE_STREAM_CLOSE` 封包（`NetronWritableStream.finalizing`），而消費者的可讀端會作出反應並強制關閉（`RemotePeer.handlePacket` 中的 `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`）。兩者互斥——正常結束使用 EOS 區塊，銷毀則使用關閉封包（`writable-stream.ts` 中的 `finalizing` 守衛會防止同時送出兩者）。

**消費者 → 生產者**方向則*尚未*串接。接收到的串流是一個 `NetronReadableStream`，其 `destroy()`（`NetronReadableStream.destroy`）只會在本地端拆解資源——**不會**傳送任何封包回生產者端。目前沒有任何程式碼路徑能讓損毀或已銷毀的可讀端通知上游的可寫端。因此，用戶端單純以 `break` 跳出 `for await` 迴圈**不會**通知伺服器：產生器會持續被拉取資料，直到下一次 `sendStreamChunk` 寫入失效的 socket 而失敗（或連線中斷）時，`pipeFrom` 才會捕捉到錯誤並銷毀可寫端。請勿依賴用戶端的 `break` 來觸發即時的伺服器端資源清理——請將此清理視為由寫入失敗所驅動的最終（eventual）行為，而非立即執行。

由於當寫入端失敗（或連線中斷）時，產生器*確實*會執行展開清理（unwind），因此請務必在 `finally` 區塊中釋放資源：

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

若需要具確定性的取消行為，請在服務上提供明確的「取消訂閱（unsubscribe）」／「停止（stop）」方法給用戶端呼叫，而不要依賴迭代器的拆解機制。

## 重新連線 {#reconnection}

WebSocket 會自動重新連線（可透過用戶端進行設定）。重新連線時，**串流不會自動恢復**——用戶端必須重新訂閱。這是刻意如此設計的：伺服器端無法得知用戶端在斷線期間遺漏了哪些資料。

若需要可恢復的串流，您的服務合約應接受一個檢查點（checkpoint）參數：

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

用戶端傳入最後接收到的 ID 即可恢復串流：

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

系統沒有提供單一方法的*雙工（duplex）*語法糖——單一方法不會直接回傳雙向通道。不過全雙工所需的原語都已具備：`NetronWritableStream` 負責**用戶端 → 伺服器**的串流傳輸，且串流（可讀或可寫皆可）能夠**作為方法參數傳遞**——Netron 會將其序列化為串流參考，並在遠端重建為即時串流。

因此，對於全雙工協定（例如協作編輯、多人遊戲），您可以組合單向串流來實現：回傳一個伺服器 → 用戶端的串流，並／或傳入一個用戶端 → 伺服器的串流作為參數。

## 效能 {#performance}

每個串流皆具備：

- 一條持續連線（WS / TCP / Unix）。
- 每個串流專屬的訊息關聯 ID。
- 兩端各自的非同步迭代器。

每次 `yield` 的開銷與單次（unary）呼叫相同——即 msgpack 編碼加上寫入。整體吞吐量受限於所使用的傳輸層。

## 反模式 {#anti-patterns}

- **回傳極小數值的串流。** 每次 `yield` 只傳送單一字串相當浪費效能——每則訊息的協定開銷會大於實際承載資料。請盡可能將資料批次封裝成陣列。
- **未使用 `finally` 釋放資源。** 每個串流在取消時都必須清理資源。若遺漏此步驟，資源洩漏會在多次重新連線後不斷累積惡化。
- **使用無上限的緩衝區。** 切勿在沒有背壓機制的情況下緩衝資料。請直接從來源迭代器進行 `yield`，讓傳輸層自行施加背壓。
- **在輪詢（polling）即可勝任的場景使用串流。** 每 30 秒才 `yield` 一次的串流本質上只是多了狀態管理的輪詢。此時應改用定時呼叫的單次方法。
