---
sidebar_position: 5
id: "vi/titan/netron/streaming"
slug: "/vi/docs/titan/netron/streaming"
title: "Luồng dữ liệu"
description: "Các phương thức AsyncIterable, đẩy dữ liệu từ máy chủ, áp lực ngược (backpressure)."
locale: "vi"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Luồng dữ liệu {#streaming}

Netron hỗ trợ các phương thức truyền luồng từ máy chủ (server-streaming). Ở phía máy chủ, bạn viết một generator `async *` (hoặc trả về trực tiếp một `NetronReadableStream`). Khi một phương thức trả về async generator và bên gọi ở từ xa, service stub sẽ bọc generator đó trong một `NetronWritableStream` và nối luồng qua nó (`stream.pipeFrom(generator)`), trả về một `StreamReference` qua đường truyền (nhánh `isAsyncGenerator` của `ServiceStub.call`). Peer nhận sẽ dựng lại nửa còn lại thành một `NetronReadableStream` (`TYPE_STREAM` trong `RemotePeer.handlePacket`).

Các thành phần nguyên thủy của luồng được xây dựng dựa trên **gói `readable-stream`** (bản triển khai Node.js streams ở tầng userland), không phải WHATWG Web Streams API và cũng không phải native async iterable: `NetronReadableStream extends Readable` và `NetronWritableStream extends Writable`, cả hai đều chạy ở chế độ `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` cũng export hàm kiểm tra kiểu `isNetronStream(value)`). Vì luồng nhận được là một `Readable`, bạn có thể đọc dữ liệu bằng sự kiện của luồng (`.on('data')` / `.on('end')`) hoặc bằng `for await` — một `Readable` có khả năng lặp bất đồng bộ (async-iterable). Các ví dụ dưới đây dùng `for await` cho ngắn gọn.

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

Việc truyền luồng yêu cầu transport là WebSocket, TCP hoặc Unix. Transport HTTP không mở kênh truyền luồng — thay vào đó, nó **gom các giá trị của generator `async *` vào một mảng** trước khi gửi phản hồi (`collectAsyncGeneratorValues` trong `netron/transport/http/server.ts`). Quá trình gom được giới hạn bởi `maxAsyncGeneratorItems` (một tùy chọn của máy chủ, mặc định là `10000`, hằng số `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Khi generator vượt quá giới hạn đó, máy chủ sẽ ném ra `TitanError` với mã `PAYLOAD_TOO_LARGE` (từ chính phương thức đó); các lỗi lặp khác (không phải `TitanError`) sẽ trả về kết quả từng phần đã gom được cho đến thời điểm đó thay vì làm thất bại toàn bộ yêu cầu. Do đó, qua HTTP bạn chỉ nhận được một lô dữ liệu có giới hạn chứ không phải luồng trực tiếp — hãy dùng WS/TCP/Unix để truyền luồng thực sự, hoặc phân trang.

## Định nghĩa phương thức truyền luồng {#defining-a-streaming-method}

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

Phương thức này là một async generator (`async *`). Mỗi lệnh `yield` trở thành một giá trị được gửi tới máy khách.

## Đọc dữ liệu từ luồng {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Vòng lặp `for await` tiếp tục chạy chừng nào máy chủ còn `yield` giá trị. Khi generator của máy chủ kết thúc (return), vòng lặp cũng kết thúc. Nếu máy chủ ném lỗi, vòng lặp sẽ ném lỗi tương ứng.

## Áp lực ngược (Backpressure) {#backpressure}

Cơ chế áp lực ngược (backpressure) là có thật. Bên tạo dữ liệu (producer) được bọc trong một `NetronWritableStream`, sử dụng vòng lặp chuẩn `write()` → `await once('drain')`; vì `sendPacket` cũng chờ callback gửi qua socket đối với các gói tin luồng (đã được sửa trong T#43), producer sẽ cảm nhận được tình trạng nghẽn socket thực sự và generator `async *` sẽ tạm dừng tại `yield`.

Tuy nhiên, *vẫn có* các bộ đệm giới hạn kích thước: phía đọc duy trì một bộ đệm sắp xếp lại thứ tự (`MAX_BUFFER_SIZE`, 10 000 chunk) và sẽ **hủy luồng** kèm lỗi backpressure nếu bị tràn, đồng thời có giới hạn số lượng luồng trên mỗi peer. Vì vậy, tràn bộ đệm là một kịch bản lỗi đã được xử lý, chứ không phải điều không thể xảy ra.

Điều này có nghĩa là một máy khách xử lý chậm có thể làm chậm một producer tốc độ cao. Nếu bạn cần xả bớt tải ở phía producer (ví dụ, producer là một hàng đợi có nguy cơ bị tràn), hãy tự triển khai logic loại bỏ dữ liệu hoặc ngắt kết nối một cách tường minh:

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

## Hủy luồng {#cancellation}

Việc hủy luồng trên đường truyền **chỉ đi theo một chiều**, và chiều này rất quan trọng.

Chiều **producer → consumer** được kết nối qua mạng. Khi `NetronWritableStream` ở phía máy chủ hoàn tất (`end()`), nó gửi một chunk kết thúc luồng (end-of-stream) cuối cùng; khi bị gọi `destroy()`, nó gửi một gói tin `TYPE_STREAM_CLOSE` tường minh (`NetronWritableStream.finalizing`), và luồng đọc của consumer sẽ phản ứng bằng cách cưỡng chế đóng (`TYPE_STREAM_CLOSE` trong `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Hai trường hợp này loại trừ lẫn nhau — kết thúc êm đẹp dùng chunk EOS, còn hủy dùng gói đóng luồng (biến bảo vệ `finalizing` trong `writable-stream.ts` ngăn không cho phát cả hai).

Chiều **consumer → producer** *không* được kết nối qua mạng. Luồng nhận được là một `NetronReadableStream`, và phương thức `destroy()` của nó (`NetronReadableStream.destroy`) chỉ dọn dẹp cục bộ — nó **không** gửi gói tin nào ngược về producer. Không có nhánh mã nào mà một luồng đọc bị hỏng hoặc bị hủy thông báo cho luồng ghi ở thượng nguồn. Do đó, việc máy khách thoát khỏi vòng lặp `for await` một cách bình thường bằng `break` **không** phát tín hiệu cho máy chủ: generator vẫn tiếp tục bị kéo giá trị cho đến khi lần ghi `sendStreamChunk` tiếp theo thất bại trên socket đã chết (hoặc kết nối bị ngắt), lúc đó `pipeFrom` bắt được lỗi và hủy luồng ghi. Đừng dựa vào việc máy khách `break` để kỳ vọng dọn dẹp tức thì ở phía máy chủ — hãy coi quá trình dọn dẹp là có độ trễ, được kích hoạt bởi thao tác ghi thất bại chứ không diễn ra ngay lập tức.

Vì generator *chắc chắn* sẽ giải phóng ngăn xếp (unwind) khi phía ghi thất bại (hoặc kết nối bị ngắt), hãy luôn giải phóng tài nguyên trong khối `finally`:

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

Để hủy luồng một cách tất định, hãy cung cấp cho máy khách một phương thức "unsubscribe"/"stop" tường minh trên service thay vì phụ thuộc vào việc dọn dẹp iterator.

## Kết nối lại {#reconnection}

WebSocket tự động kết nối lại (có thể cấu hình qua client). Khi kết nối lại, **các luồng không tự động tiếp tục** — máy khách phải đăng ký lại. Điều này là có chủ đích: máy chủ không thể biết máy khách đã bỏ lỡ dữ liệu nào.

Để luồng có thể tiếp tục từ điểm dừng, hợp đồng (contract) của bạn nên nhận vào một mốc kiểm tra (checkpoint):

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

Máy khách truyền ID cuối cùng đã thấy để tiếp tục nhận dữ liệu:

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

## Truyền luồng hai chiều {#bidirectional-streaming}

Không có cú pháp tiện ích *song công (duplex)* trong một phương thức duy nhất — một phương thức không trả về một kênh hai chiều đơn lẻ. Nhưng các thành phần nguyên thủy cho song công toàn phần đều có sẵn: một `NetronWritableStream` truyền luồng **máy khách→máy chủ**, và một luồng (đọc hoặc ghi) có thể được **truyền làm đối số của phương thức** — Netron tuần tự hóa nó thành một tham chiếu luồng và dựng lại một luồng đang hoạt động ở đầu bên kia.

Vì vậy, đối với các giao thức song công toàn phần (chỉnh sửa cộng tác, trò chơi nhiều người chơi), bạn kết hợp các luồng một chiều: trả về một luồng máy chủ→máy khách và/hoặc truyền một luồng máy khách→máy chủ làm đối số.

## Hiệu năng {#performance}

Mỗi luồng bao gồm:

- Một kết nối bền vững (WS / TCP / Unix).
- Một ID tương quan thông điệp riêng cho từng luồng.
- Một async iterator ở mỗi phía.

Chi phí cho mỗi lần `yield` tương đương với một lời gọi đơn (unary call) — mã hóa msgpack + ghi dữ liệu. Thông lượng bị giới hạn bởi lớp transport.

## Các mô hình cần tránh (Anti-patterns) {#anti-patterns}

- **Trả về một luồng gồm các giá trị vụn vặt.** Một luồng chuỗi ký tự, mỗi lần `yield` một chuỗi, là rất lãng phí — chi phí phụ trội cho mỗi thông điệp lớn hơn cả dữ liệu tải (payload). Hãy gom thành mảng bất cứ khi nào có thể.
- **Không dùng `finally` để giải phóng tài nguyên.** Mọi luồng phải dọn dẹp khi bị hủy. Quên làm điều này sẽ gây rò rỉ tài nguyên tích tụ dần qua các lần kết nối lại.
- **Bộ đệm không giới hạn.** Đừng đệm giá trị mà không có kiểm soát áp lực ngược. Hãy `yield` trực tiếp từ iterator nguồn và để lớp transport tự áp dụng backpressure.
- **Dùng luồng trong khi thăm dò định kỳ (polling) là đủ.** Một luồng cứ mỗi 30 giây mới `yield` một lần thực chất chỉ là polling nhưng tốn thêm trạng thái. Hãy dùng một phương thức đơn (unary) được gọi theo bộ định thời.
