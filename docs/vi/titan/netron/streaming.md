---
sidebar_position: 5
id: "vi/titan/netron/streaming"
slug: "/vi/docs/titan/netron/streaming"
title: "Truyền phát"
description: "Phương thức AsyncIterable, server-push và cơ chế backpressure."
locale: "vi"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Truyền phát {#streaming}

Netron hỗ trợ các phương thức server-streaming. Ở phía server, bạn viết một generator `async *` (hoặc trả về trực tiếp một `NetronReadableStream`). Khi một phương thức trả về async generator và bên gọi là remote, service stub sẽ bọc generator đó vào một `NetronWritableStream` và pipe nó (`stream.pipeFrom(generator)`), trả về một `StreamReference` qua mạng (nhánh `isAsyncGenerator` của `ServiceStub.call`). Peer nhận sẽ dựng lại nửa còn lại dưới dạng một `NetronReadableStream` (`TYPE_STREAM` trong `RemotePeer.handlePacket`).

Các primitive của stream được xây dựng trên **gói `readable-stream`** (bản triển khai stream Node.js ở userland), không phải WHATWG Web Streams API và cũng không phải native async iterable: `NetronReadableStream extends Readable` và `NetronWritableStream extends Writable`, cả hai đều chạy ở `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` cũng export hàm kiểm tra `isNetronStream(value)`). Vì stream nhận được là một `Readable`, bạn có thể tiêu thụ nó bằng các sự kiện của stream (`.on('data')` / `.on('end')`) hoặc bằng `for await` — một `Readable` vốn là async-iterable. Các ví dụ bên dưới sử dụng `for await` cho ngắn gọn.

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

Việc streaming yêu cầu transport WebSocket, TCP hoặc Unix. Transport HTTP không mở kênh streaming — thay vào đó nó **thu thập toàn bộ generator `async *` vào một mảng** trước khi gửi phản hồi (`collectAsyncGeneratorValues` trong `netron/transport/http/server.ts`). Quá trình thu thập bị giới hạn bởi `maxAsyncGeneratorItems` (một tùy chọn của server, mặc định là `10000`, hằng số `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Khi generator vượt quá giới hạn đó, server ném ra một `TitanError` với mã `PAYLOAD_TOO_LARGE` (từ chính phương thức đó); các lỗi lặp khác (không phải `TitanError`) sẽ trả về các kết quả từng phần đã thu thập được tính đến thời điểm đó thay vì làm hỏng toàn bộ request. Vì vậy qua HTTP bạn chỉ nhận được một batch có giới hạn chứ không phải live stream — hãy dùng WS/TCP/Unix cho streaming thực sự, hoặc phân trang.

## Định nghĩa một phương thức streaming {#defining-a-streaming-method}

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

Phương thức này là một async generator (`async *`). Mỗi lệnh `yield` trở thành một giá trị được gửi tới client.

## Tiêu thụ một stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Vòng lặp `for await` chạy chừng nào server còn yield. Khi generator của server return, vòng lặp kết thúc. Nếu server ném lỗi, vòng lặp cũng ném lỗi.

## Điều tiết lưu lượng (Backpressure) {#backpressure}

Backpressure là cơ chế thực sự. Producer được bọc trong một `NetronWritableStream`, sử dụng vòng lặp chuẩn `write()` → `await once('drain')`; vì `sendPacket` cũng await callback gửi qua socket đối với các gói tin stream (đã sửa trong T#43), producer cảm nhận được tình trạng tắc nghẽn socket thực tế và generator `async *` thực sự tạm dừng tại `yield`.

Tuy nhiên, vẫn *có* các bộ đệm giới hạn: hàng đợi sắp xếp lại (reorder) và lưu tạm khi reader bị tạm dừng ở phía readable bị giới hạn bởi **cả hai** ngưỡng `10,000` gói tin (`MAX_BUFFER_SIZE`) và `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), **hủy stream** với một lỗi backpressure nếu vượt quá một trong hai giới hạn, và tiếp tục xả dữ liệu trong `_read()` khi nhu cầu đọc của reader quay trở lại. Các gói tin trùng lặp hoặc truyền lại bị bỏ qua mà không đặt lại deadline, còn các index không hợp lệ, payload null không phải gói cuối hoặc kết thúc không nhất quán đều bị từ chối. `streamTimeout` được thực thi trên các khoảng trống frame bị thiếu ngay cả với các stream `isLive: true` (các live stream liên tục vẫn có thể ở trạng thái nhàn rỗi vô thời hạn, và các gói tin đến sau không thể gia hạn deadline của frame bị thiếu trước đó). `close()` và `forceClose()` hủy stream với lỗi `streamClosed` nếu vẫn còn frame bị thiếu hoặc chưa được giao, và `StreamReference.to` tái sử dụng một receiver đã khởi tạo sớm khi các chunk đến trước kết quả RPC. Ngoài ra còn có giới hạn số lượng stream trên mỗi peer, nên tràn bộ đệm là một chế độ lỗi được xử lý có kiểm soát chứ không phải điều bất khả thi.

Điều này có nghĩa là một client chậm có thể làm chậm một producer nhanh. Nếu bạn cần xả dữ liệu ở phía producer (ví dụ: producer là một hàng đợi sẽ bị tràn), hãy triển khai logic loại bỏ (drop) hoặc ngắt kết nối tường minh:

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

## Hủy bỏ (Cancellation) {#cancellation}

Việc hủy bỏ chỉ hoạt động **một chiều trên đường truyền**, và chiều hướng đó rất quan trọng.

Chiều **producer → consumer** đã được nối thông. Cả `NetronReadableStreamOptions` và `NetronWritableStreamOptions` đều chấp nhận tùy chọn `signal?: AbortSignal` (ném lỗi nếu đã bị abort trước đó). Khi `NetronWritableStream` của server kết thúc (`end()`), nó gửi một chunk cuối đánh dấu kết thúc stream; khi nó bị `destroy()` hoặc abort, nó gửi một gói tin `TYPE_STREAM_CLOSE` tường minh (`NetronWritableStream.finalizing`), và `pipeFrom` hủy ngay lập tức các lệnh `iterator.next()` và chờ `'drain'` đang bị chặn — gọi `source.destroy()` hoặc `iterator.return()` mà không làm tắc quá trình dọn dẹp trên một source bị kẹt — trong khi readable của consumer buộc phải đóng lại (`TYPE_STREAM_CLOSE` trong `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Hai cơ chế này loại trừ lẫn nhau — kết thúc bình thường dùng chunk EOS, còn destroy dùng gói tin close (biến bảo vệ `finalizing` trong `writable-stream.ts` ngăn không cho phát ra cả hai).

Chiều **consumer → producer** *không* được nối thông. Stream nhận được là một `NetronReadableStream`, và phương thức `destroy()` của nó (`NetronReadableStream.destroy`) chỉ dọn dẹp cục bộ — nó **không** gửi bất kỳ gói tin nào ngược về producer. Không có đường dẫn code nào mà một readable bị hỏng/bị destroy thông báo ngược lên writable ở đầu nguồn. Vì vậy, việc client `break` sạch sẽ khỏi vòng lặp `for await` **không** báo hiệu cho server: generator tiếp tục được kéo cho đến khi lần ghi `sendStreamChunk` tiếp theo thất bại trên socket đã chết (hoặc kết nối bị ngắt), tại thời điểm đó `pipeFrom` bắt được lỗi và destroy writable. Đừng kỳ vọng server dọn dẹp tức thì khi client `break` — hãy coi quá trình dọn dẹp diễn ra sau đó, được kích hoạt bởi lệnh ghi thất bại chứ không phải ngay lập tức.

Vì generator *có* thực sự thoát ra khi phía ghi thất bại (hoặc kết nối bị ngắt), hãy luôn giải phóng tài nguyên trong khối `finally`:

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

Để hủy bỏ một cách xác định, hãy cung cấp cho client một phương thức "unsubscribe"/"stop" tường minh trên service thay vì dựa vào việc dọn dẹp iterator.

## Kết nối lại (Reconnection) {#reconnection}

WebSocket tự động kết nối lại (có thể cấu hình qua client). Khi kết nối lại, **các stream không tự động tiếp tục** — client phải đăng ký lại (re-subscribe). Điều này là có chủ đích: server không thể biết client đã bỏ lỡ những gì.

Đối với các stream có thể tiếp tục lại (resumable), contract của bạn nên nhận vào một checkpoint:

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

Client truyền ID đã thấy gần nhất để tiếp tục:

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

Không có cú pháp *duplex* trên một phương thức duy nhất — một phương thức không trả về một kênh hai chiều. Nhưng các primitive cho full duplex đều có sẵn: một `NetronWritableStream` truyền phát **client→server**, và một stream (readable hoặc writable) có thể được **truyền làm tham số của phương thức** — Netron tuần tự hóa (serialize) nó thành một stream reference và dựng lại một live stream ở đầu bên kia.

Vì vậy, đối với các giao thức full-duplex (chỉnh sửa cộng tác, trò chơi nhiều người chơi), bạn kết hợp các stream một chiều lại với nhau: trả về một stream server→client và/hoặc truyền một stream client→server làm tham số.

## Hiệu năng {#performance}

Mỗi stream có:

- Một kết nối bền vững (WS / TCP / Unix).
- Một ID tương quan thông điệp (correlation ID) cho từng stream.
- Một async iterator ở mỗi phía.

Chi phí cho mỗi lần yield tương đương với một lời gọi unary — mã hóa msgpack + ghi dữ liệu. Thông lượng bị giới hạn bởi lớp transport.

## Các anti-pattern {#anti-patterns}

- **Trả về stream gồm các giá trị tầm thường.** Một stream các chuỗi, mỗi chuỗi một lần yield, rất lãng phí — chi phí phụ trội trên mỗi thông điệp vượt quá kích thước payload. Hãy gom nhóm thành các mảng bất cứ khi nào có thể.
- **Không có `finally` để giải phóng tài nguyên.** Mọi stream đều phải dọn dẹp khi bị hủy. Quên làm điều này sẽ gây rò rỉ tài nguyên và tích tụ qua các lần kết nối lại.
- **Bộ đệm không giới hạn.** Đừng đệm các giá trị mà không có backpressure. Hãy yield trực tiếp từ iterator nguồn và để lớp transport tự áp dụng backpressure.
- **Dùng streaming ở nơi polling là đủ.** Một stream cứ mỗi 30 giây mới yield một lần thực chất chỉ là polling nhưng lại tốn thêm trạng thái. Hãy dùng một phương thức unary được gọi theo bộ đếm thời gian (timer).
