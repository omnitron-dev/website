---
sidebar_position: 5
id: "vi/titan/netron/streaming"
slug: "/vi/docs/titan/netron/streaming"
title: "Truyền phát dữ liệu"
description: "Các phương thức AsyncIterable, cơ chế đẩy dữ liệu từ máy chủ (server-push) và điều tiết áp lực ngược (backpressure)."
locale: "vi"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Truyền phát dữ liệu {#streaming}

Netron hỗ trợ các phương thức truyền phát dữ liệu từ máy chủ (server-streaming). Ở phía máy chủ, bạn viết một hàm generator `async *` (hoặc trả về trực tiếp một `NetronReadableStream`). Khi một phương thức trả về async generator và bên gọi ở từ xa, service stub sẽ bọc generator đó trong một `NetronWritableStream` và nối luồng cho nó (`stream.pipeFrom(generator)`), trả về một `StreamReference` qua đường truyền mạng (nhánh `isAsyncGenerator` của `ServiceStub.call`). Peer nhận sẽ dựng lại nửa còn lại dưới dạng `NetronReadableStream` (`TYPE_STREAM` trong `RemotePeer.handlePacket`).

Các thành phần cơ sở của stream được xây dựng trên **gói `readable-stream`** (bản triển khai Node.js streams ở tầng người dùng), không phải WHATWG Web Streams API và cũng không phải native async iterable: `NetronReadableStream extends Readable` và `NetronWritableStream extends Writable`, cả hai đều chạy ở chế độ `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`). Vì stream nhận được là một `Readable`, bạn có thể tiêu thụ nó bằng các sự kiện của stream (`.on('data')` / `.on('end')`) hoặc bằng `for await` — một `Readable` có hỗ trợ lặp bất đồng bộ (async-iterable). Các ví dụ bên dưới sử dụng `for await` để ngắn gọn.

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

Việc truyền phát yêu cầu transport WebSocket, TCP hoặc Unix. Transport HTTP không mở kênh truyền phát — thay vào đó, nó **gom toàn bộ một generator `async *` vào một mảng** trước khi gửi phản hồi (`collectAsyncGeneratorValues` trong `netron/transport/http/server.ts`). Việc thu thập này bị giới hạn bởi `maxAsyncGeneratorItems` (một tùy chọn máy chủ, mặc định là `10000`, hằng số `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Khi generator vượt quá giới hạn đó, máy chủ sẽ ném ra một `TitanError` với mã `PAYLOAD_TOO_LARGE` (từ chính phương thức đó); các lỗi lặp khác (không phải `TitanError`) sẽ trả về các kết quả một phần đã thu thập được tính đến thời điểm đó thay vì làm thất bại toàn bộ yêu cầu. Do đó, qua HTTP bạn chỉ nhận được một lô dữ liệu có giới hạn chứ không phải một luồng trực tiếp (live stream) — hãy dùng WS/TCP/Unix để truyền phát thực sự, hoặc phân trang.

## Định nghĩa một phương thức truyền phát {#defining-a-streaming-method}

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

Phương thức này là một async generator (`async *`). Mỗi lệnh `yield` sẽ trở thành một giá trị được gửi tới client.

## Tiêu thụ một stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Vòng lặp `for await` chạy chừng nào máy chủ còn `yield` giá trị. Khi generator của máy chủ kết thúc (`return`), vòng lặp cũng kết thúc. Nếu máy chủ ném lỗi, vòng lặp cũng ném lỗi tương ứng.

## Áp lực ngược (Backpressure) {#backpressure}

Cơ chế áp lực ngược (backpressure) hoạt động thực sự. Bên phát (producer) được bọc trong một `NetronWritableStream`, sử dụng vòng lặp tiêu chuẩn `write()` → `await once('drain')`; vì `sendPacket` cũng chờ callback gửi socket đối với các gói tin stream (đã được sửa trong T#43), bên phát cảm nhận được tình trạng nghẽn socket thực tế và generator `async *` sẽ tạm dừng một cách hiệu quả ngay tại điểm `yield`.

Tuy nhiên, vẫn *có* các bộ đệm giới hạn kích thước: phía đọc giữ một bộ đệm sắp xếp lại thứ tự (`MAX_BUFFER_SIZE`, 10.000 chunk) và sẽ **hủy stream** kèm lỗi backpressure nếu bộ đệm bị tràn, đồng thời có giới hạn số lượng stream trên mỗi peer. Vì vậy, tràn bộ đệm là một trạng thái lỗi đã được xử lý sẵn chứ không phải tình huống bất khả thi.

Điều này có nghĩa là một client chậm có thể làm chậm một bên phát nhanh. Nếu bạn cần cơ chế xả (drain) ở phía phát (ví dụ: bên phát là một hàng đợi có nguy cơ bị tràn), hãy triển khai tường minh logic loại bỏ dữ liệu (drop) hoặc ngắt kết nối (disconnect):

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

## Hủy stream {#cancellation}

Việc hủy stream trên đường truyền là **một chiều**, và hướng hủy rất quan trọng.

Hướng **bên phát → bên tiêu thụ** đã được kết nối trên đường truyền. Khi `NetronWritableStream` của máy chủ kết thúc (`end()`), nó gửi một chunk kết thúc stream (EOS); khi nó bị `destroy()`, nó gửi một gói tin `TYPE_STREAM_CLOSE` tường minh (`NetronWritableStream.finalizing`), và phía đọc của bên tiêu thụ sẽ phản ứng bằng cách cưỡng chế đóng (`TYPE_STREAM_CLOSE` trong `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Hai cơ chế này loại trừ lẫn nhau — kết thúc êm đẹp dùng chunk EOS, còn hủy cưỡng bức dùng gói đóng (cờ bảo vệ `finalizing` trong `writable-stream.ts` ngăn không cho phát cả hai).

Hướng **bên tiêu thụ → bên phát** thì *không* được kết nối trên đường truyền. Stream nhận được là một `NetronReadableStream`, và phương thức `destroy()` của nó (`NetronReadableStream.destroy`) chỉ dọn dẹp cục bộ — nó **không** gửi bất kỳ gói tin nào ngược về bên phát. Không có nhánh mã nào để một readable bị hỏng/hủy thông báo cho writable ở phía thượng nguồn. Vì vậy, việc client thoát gọn bằng `break` khỏi vòng lặp `for await` sẽ **không** báo hiệu cho máy chủ: generator vẫn tiếp tục được kéo dữ liệu cho đến khi lệnh ghi `sendStreamChunk` tiếp theo thất bại trên socket đã chết (hoặc kết nối bị ngắt), lúc đó `pipeFrom` mới bắt được lỗi và hủy writable. Đừng trông cậy vào việc giải phóng tài nguyên tức thì ở phía máy chủ khi client gọi `break` — hãy coi việc dọn dẹp này là xảy ra sau (eventual), được kích hoạt bởi thao tác ghi thất bại, chứ không phải ngay lập tức.

Vì generator *sẽ* được giải phóng (unwind) khi phía ghi gặp lỗi (hoặc khi kết nối bị ngắt), hãy luôn giải phóng tài nguyên trong khối `finally`:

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

Để hủy một cách tất định (deterministic), hãy cung cấp cho client một phương thức "unsubscribe" hoặc "stop" tường minh trên service thay vì phụ thuộc vào việc hủy iterator.

## Kết nối lại {#reconnection}

WebSocket tự động kết nối lại (có thể cấu hình qua client). Khi kết nối lại, **các stream không tự tiếp tục** — client phải đăng ký lại (re-subscribe). Đây là thiết kế có chủ đích: máy chủ không thể biết client đã bỏ lỡ những gì.

Để hỗ trợ stream có thể tiếp tục lại (resumable), contract của bạn nên nhận vào một điểm đánh dấu (checkpoint):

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

Client truyền ID cuối cùng đã nhận để tiếp tục:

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

## Truyền phát hai chiều {#bidirectional-streaming}

Không có cú pháp rút gọn dạng *duplex* trong một phương thức đơn lẻ — một phương thức không trả về một kênh hai chiều duy nhất. Tuy nhiên, các thành phần cơ sở cho giao tiếp song công toàn phần (full duplex) vẫn có sẵn: một `NetronWritableStream` truyền dữ liệu theo chiều **client→server**, và một stream (readable hoặc writable) có thể được **truyền làm tham số của phương thức** — Netron tuần tự hóa (serialize) nó thành một tham chiếu stream và dựng lại thành một stream hoạt động trực tiếp ở đầu bên kia.

Do đó, với các giao thức song công toàn phần (chỉnh sửa cộng tác, trò chơi nhiều người chơi), bạn kết hợp các stream một chiều lại với nhau: trả về một stream server→client và/hoặc truyền một stream client→server làm tham số.

## Hiệu năng {#performance}

Mỗi stream bao gồm:

- Một kết nối bền vững (WS / TCP / Unix).
- Một ID tương quan thông điệp (correlation ID) riêng cho từng stream.
- Một async iterator ở mỗi phía.

Chi phí cho mỗi lần `yield` tương đương với một lời gọi đơn (unary call) — mã hóa msgpack + ghi dữ liệu. Thông lượng (throughput) bị giới hạn bởi lớp transport.

## Các mẫu thiết kế cần tránh (Anti-patterns) {#anti-patterns}

- **Trả về stream chứa các giá trị quá nhỏ lẻ.** Một stream gồm các chuỗi ký tự với mỗi lần `yield` một giá trị sẽ rất lãng phí — chi phí phụ trội (overhead) trên mỗi thông điệp lớn hơn cả phần dữ liệu tải (payload). Hãy gom theo lô thành mảng bất cứ khi nào có thể.
- **Không dùng `finally` để giải phóng tài nguyên.** Mọi stream đều phải dọn dẹp khi bị hủy. Nếu quên sẽ gây rò rỉ tài nguyên và tích tụ dần qua các lần kết nối lại.
- **Bộ đệm không giới hạn.** Đừng đưa giá trị vào bộ đệm mà không có backpressure. Hãy `yield` trực tiếp từ iterator nguồn và để lớp transport tự áp dụng cơ chế backpressure.
- **Dùng streaming khi chỉ cần polling.** Một stream chỉ `yield` mỗi 30 giây thực chất chỉ là polling nhưng phải giữ thêm trạng thái. Hãy dùng một phương thức unary được gọi theo bộ đếm thời gian (timer).
