---
sidebar_position: 5
id: "vi/titan/netron/streaming"
slug: "/vi/docs/titan/netron/streaming"
title: "Truyền luồng"
description: "Các phương thức AsyncIterable, đẩy dữ liệu từ máy chủ và kiểm soát áp lực ngược (backpressure)."
locale: "vi"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Truyền luồng {#streaming}

Netron hỗ trợ các phương thức truyền luồng từ phía máy chủ (server-streaming). Ở phía máy chủ, bạn viết một generator `async *` (hoặc trả về trực tiếp một `NetronReadableStream`). Khi một phương thức trả về một async generator và bên gọi ở từ xa (remote), service stub sẽ bọc generator đó trong một `NetronWritableStream` và dẫn luồng nó (`stream.pipeFrom(generator)`), trả về một `StreamReference` qua đường truyền mạng (nhánh `isAsyncGenerator` của `ServiceStub.call`). Peer nhận sẽ dựng lại nửa còn lại dưới dạng một `NetronReadableStream` (`TYPE_STREAM` trong `RemotePeer.handlePacket`).

Các thành phần nguyên thủy của stream được xây dựng trên **gói `readable-stream`** (bản triển khai stream Node.js ở userland), không phải WHATWG Web Streams API và cũng không phải các async iterable nguyên bản: `NetronReadableStream extends Readable` và `NetronWritableStream extends Writable`, cả hai đều ở chế độ `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` cũng export hàm kiểm tra kiểu `isNetronStream(value)`). Vì luồng nhận được là một `Readable`, bạn có thể tiêu thụ nó bằng các sự kiện của stream (`.on('data')` / `.on('end')`) hoặc bằng `for await` — bản thân một `Readable` đã là async-iterable. Các ví dụ dưới đây dùng `for await` cho ngắn gọn.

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

Truyền luồng yêu cầu transport WebSocket, TCP hoặc Unix. Transport HTTP không mở một kênh truyền luồng — thay vào đó, nó **gom các giá trị của một generator `async *` vào một mảng** trước khi gửi phản hồi (`collectAsyncGeneratorValues` trong `netron/transport/http/server.ts`). Việc thu thập này được giới hạn bởi `maxAsyncGeneratorItems` (một tùy chọn của máy chủ, mặc định là `10000`, hằng số `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Khi generator vượt quá giới hạn đó, máy chủ sẽ ném ra một `TitanError` với mã `PAYLOAD_TOO_LARGE` (từ chính phương thức đó); các lỗi lặp khác (không phải `TitanError`) sẽ trả về kết quả từng phần đã thu thập được cho đến thời điểm đó thay vì làm thất bại toàn bộ yêu cầu. Vì vậy, qua HTTP bạn chỉ nhận được một lô dữ liệu có giới hạn chứ không phải một luồng trực tiếp — hãy dùng WS/TCP/Unix để truyền luồng thực sự, hoặc sử dụng phân trang.

## Định nghĩa một phương thức truyền luồng {#defining-a-streaming-method}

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

Phương thức là một async generator (`async *`). Mỗi lệnh `yield` trở thành một giá trị được gửi tới client.

## Tiêu thụ một luồng {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

Vòng lặp `for await` tiếp tục chạy chừng nào máy chủ còn yield giá trị. Khi generator của máy chủ return, vòng lặp kết thúc. Nếu máy chủ ném lỗi, vòng lặp cũng ném lỗi.

## Áp lực ngược (Backpressure) {#backpressure}

Cơ chế áp lực ngược (backpressure) là có thật. Bên sản xuất (producer) được bọc trong một `NetronWritableStream`, sử dụng vòng lặp `write()` → `await once('drain')` tiêu chuẩn; vì `sendPacket` cũng chờ callback gửi qua socket đối với các gói tin của stream (đã được sửa trong T#43), bên sản xuất sẽ cảm nhận trực tiếp tình trạng nghẽn socket và generator `async *` thực sự tạm dừng ngay tại `yield`.

Tuy nhiên, vẫn *có* các bộ đệm giới hạn: hàng đợi sắp xếp lại thứ tự và hàng đợi khi bên đọc tạm dừng ở phía readable bị giới hạn bởi **cả hai** ngưỡng `10,000` gói tin (`MAX_BUFFER_SIZE`) và `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), **hủy luồng** với một lỗi backpressure nếu vượt quá một trong hai giới hạn, và tiếp tục rút dữ liệu trong `_read()` khi bên đọc có nhu cầu trở lại. Các gói tin trùng lặp hoặc được truyền lại bị bỏ qua mà không đặt lại hạn chót (deadline), đồng thời các chỉ số không hợp lệ, payload `null` không phải phần tử cuối hoặc kết thúc không nhất quán đều bị từ chối. `streamTimeout` được thực thi trên các khoảng trống thiếu frame ngay cả với các luồng `isLive: true` (các luồng live liên tục vẫn có thể nhàn rỗi vô thời hạn, và các gói tin đến sau không thể gia hạn deadline của một frame bị thiếu trước đó). `closeStream()` rút hết các gói tin liên tiếp đang nằm trong bộ đệm và hủy luồng với `streamClosed` nếu có frame bị thiếu trong khoảng trống, trong khi `forceClose()` hủy với `streamClosed` nếu còn bất kỳ frame đệm nào chưa được giao; và `StreamReference.to` tái sử dụng bên nhận được tạo sẵn (eager receiver) khi các chunk đến trước kết quả RPC. Ngoài ra còn có giới hạn số lượng luồng trên mỗi peer, vì vậy tình trạng tràn bộ đệm là một kịch bản lỗi được xử lý rõ ràng chứ không phải điều bất khả thi.

Điều này có nghĩa là một client chậm có thể làm chậm một producer nhanh. Nếu bạn cần rút dữ liệu ở phía producer (ví dụ: producer là một hàng đợi có nguy cơ bị tràn), hãy triển khai tường minh logic loại bỏ dữ liệu hoặc ngắt kết nối:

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

Việc hủy luồng trên đường truyền mạng chỉ diễn ra **theo một chiều**, và chiều này rất quan trọng.

Chiều **producer → consumer** được nối qua mạng. Cả `NetronReadableStreamOptions` và `NetronWritableStreamOptions` đều nhận tham số tùy chọn `signal?: AbortSignal` (ném lỗi ngay nếu đã bị abort). Khi `NetronWritableStream` của máy chủ kết thúc (`end()`), nó gửi một chunk cuối đánh dấu kết thúc luồng (end-of-stream); khi nó bị `destroy()` hoặc bị abort, nó gửi một gói tin `TYPE_STREAM_CLOSE` tường minh (`NetronWritableStream.finalizing`), và `pipeFrom` hủy ngay lập tức các lời gọi `iterator.next()` và thao tác chờ `'drain'` đang bị chặn — gọi `source.destroy()` hoặc `iterator.return()` mà không làm nghẽn quá trình dọn dẹp trên một nguồn bị kẹt — trong khi readable ở phía consumer bị cưỡng chế đóng (`TYPE_STREAM_CLOSE` trong `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Hai cơ chế này loại trừ lẫn nhau — kết thúc êm đẹp dùng chunk EOS, còn hủy luồng dùng gói tin close (biến bảo vệ `finalizing` trong `writable-stream.ts` ngăn việc phát ra cả hai).

Chiều **consumer → producer** thì *không* được nối qua mạng. Luồng nhận được là một `NetronReadableStream`, và phương thức `destroy()` của nó (`NetronReadableStream.destroy`) chỉ dọn dẹp cục bộ — nó **không** gửi gói tin nào ngược lại cho producer. Không có luồng xử lý nào cho phép một readable bị ngắt hoặc bị hủy thông báo cho writable ở phía đầu nguồn. Do đó, việc client thoát khỏi vòng lặp `for await` bằng `break` một cách bình thường **không** báo hiệu cho máy chủ: generator vẫn tiếp tục bị kéo giá trị cho đến khi lần ghi `sendStreamChunk` tiếp theo thất bại trên socket đã chết (hoặc kết nối bị ngắt), lúc đó `pipeFrom` mới bắt lỗi và hủy writable. Đừng trông cậy vào việc dọn dẹp tức thì ở phía máy chủ khi client gọi `break` — hãy xem việc dọn dẹp này là có độ trễ, được kích hoạt bởi thao tác ghi thất bại chứ không diễn ra ngay lập tức.

Vì generator *sẽ* thoát ra khi phía ghi thất bại (hoặc kết nối bị ngắt), hãy luôn giải phóng tài nguyên trong khối `finally`:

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

Để hủy luồng một cách tất định, hãy cung cấp cho client một phương thức "unsubscribe"/"stop" tường minh trên service thay vì phụ thuộc vào việc hủy iterator.

## Kết nối lại {#reconnection}

WebSocket tự động kết nối lại (có thể cấu hình thông qua client). Khi kết nối lại, **các luồng không tự động tiếp tục** — client phải đăng ký lại (re-subscribe). Đây là thiết kế có chủ đích: máy chủ không thể biết client đã bỏ lỡ những gì.

Đối với các luồng có thể tiếp tục lại (resumable), contract của bạn nên nhận một điểm đánh dấu (checkpoint):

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

Client truyền vào ID cuối cùng đã thấy để tiếp tục:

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

## Truyền luồng hai chiều {#bidirectional-streaming}

Không có cú pháp *duplex* gộp trong một phương thức duy nhất — một phương thức không trả về một kênh hai chiều đơn lẻ. Tuy nhiên, các thành phần nguyên thủy cho giao tiếp song công toàn phần (full duplex) đều đã có sẵn: một `NetronWritableStream` truyền luồng theo chiều **client→server**, và một luồng (readable hoặc writable) có thể được **truyền vào như một tham số của phương thức** — Netron tuần tự hóa (serialise) nó thành một tham chiếu luồng và dựng lại một luồng sống ở phía bên kia.

Vì vậy, đối với các giao thức song công toàn phần (như chỉnh sửa cộng tác, trò chơi nhiều người chơi), bạn kết hợp các luồng một chiều: trả về một luồng server→client và/hoặc truyền một luồng client→server làm tham số.

## Hiệu năng {#performance}

Mỗi luồng có:

- Một kết nối bền vững (WS / TCP / Unix).
- Một ID tương quan thông điệp (correlation ID) riêng cho từng luồng.
- Một async iterator ở mỗi phía.

Chi phí cho mỗi lần yield tương đương với một lời gọi đơn (unary call) — mã hóa msgpack + ghi dữ liệu. Thông lượng bị giới hạn bởi lớp transport.

## Các mẫu nên tránh (Anti-patterns) {#anti-patterns}

- **Trả về luồng các giá trị quá nhỏ lẻ.** Một luồng gồm các chuỗi, mỗi lần yield một chuỗi, là rất lãng phí — chi phí phụ trợ cho mỗi thông điệp còn lớn hơn cả payload. Hãy gom thành mảng bất cứ khi nào có thể.
- **Không có `finally` để giải phóng tài nguyên.** Mọi luồng đều phải dọn dẹp khi bị hủy. Quên bước này sẽ gây rò rỉ tài nguyên và tích tụ qua nhiều lần kết nối lại.
- **Bộ đệm không giới hạn.** Đừng đệm các giá trị mà không có backpressure. Hãy yield trực tiếp từ iterator nguồn và để lớp transport áp dụng backpressure.
- **Dùng truyền luồng trong khi polling là đủ.** Một luồng chỉ yield mỗi 30 giây thực chất chỉ là polling nhưng giữ nhiều trạng thái hơn. Hãy dùng một phương thức đơn (unary) được gọi theo bộ đếm thời gian (timer).
