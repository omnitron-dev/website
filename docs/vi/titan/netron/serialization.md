---
sidebar_position: 7
id: "vi/titan/netron/serialization"
slug: "/vi/docs/titan/netron/serialization"
title: "Tuần tự hóa"
description: "msgpack làm định dạng truyền tải — các kiểu dữ liệu, codec tùy chỉnh và khi nào cần ghi đè."
locale: "vi"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# Tuần tự hóa {#serialization}

Netron mã hóa các tham số, kết quả và lỗi RPC bằng `@omnitron-dev/msgpack`.
Các giá trị thuần sử dụng định dạng truyền tải MessagePack. Các kiểu dữ liệu JavaScript và tham chiếu dịch vụ Netron sử dụng các mã mở rộng được cả hai đầu thống nhất. Titan và Netron browser client cấu hình cùng các hợp đồng truyền tải cho những giá trị này.
[MessagePack và khả năng tương thích truyền tải](../../utilities/msgpack.md#spec-compliance)

## Những gì bộ tuần tự hóa xử lý sẵn {#what-the-serializer-handles-natively}

| Kiểu dữ liệu        | Dạng truyền tải                        |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | phần mở rộng 0, chứa một byte 0 |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) hoặc float (32/64)    |
| `string`            | utf-8 có tiền tố độ dài                |
| `Buffer` | bin (byte thô) |
| Đối tượng thuần     | map                                    |
| Mảng                | array                                  |

Mọi thứ khác — `Date`, `BigInt`, `Map`, `Set`, các lớp tùy chỉnh —
được xử lý thông qua *các kiểu đã đăng ký* (bên dưới).

## Các kiểu đã đăng ký đi kèm trong Titan {#registered-types-titan-ships}

Một kiểu đã đăng ký ("extension") là một mã một byte được ghép cặp với hàm
callback `encode`/`decode`. Các mã có độ dài một byte, `0..127`, và
bản đồ đăng ký (`registerCommonTypesFor` trong `packages/msgpack/src/index.ts`) phân chia
dải mã như sau:

- **`119..126`** — các kiểu thư viện chuẩn / runtime (các đăng ký
  kiểu phổ biến).
- **`110..118`** — dành riêng (`TitanError` được đăng ký tại đây, ở mã
  `110`, bởi tầng truyền tải Titan).
- **`100..109`** — hệ thống kết nối proxy/stream nội bộ của Netron.
- **`1..99`** — tự do sử dụng cho các kiểu tùy chỉnh của riêng bạn.

Các kiểu phổ biến được đăng ký bởi
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Kiểu dữ liệu | Mã    | Dạng truyền tải                                                           |
| ------------ | ----- | ------------------------------------------------------------------------- |
| `Long`       | `119` | cờ không dấu + số nguyên 64-bit (gói `long`)                              |
| `BigInt`     | `120` | được mã hóa dưới dạng chuỗi thập phân                                     |
| `RegExp`     | `121` | `source` + `flags`                                                        |
| `Set`        | `123` | tiền tố kích thước + từng giá trị                                         |
| `Map`        | `124` | tiền tố kích thước + từng cặp `key`, `value`                              |
| `Date`       | `125` | epoch mili-giây dạng `UInt64` (không phải ISO)                            |
| `Error`      | `126` | id std-error + `name` / `stack` / `message` + các trường tùy chỉnh riêng  |

(`122` được dành riêng và không sử dụng.)

Tầng truyền tải Titan
(`packages/titan/src/netron/packet/serializer.ts`) đăng ký phần còn lại:

| Kiểu dữ liệu      | Mã    | Ghi chú                                                                 |
| ----------------- | ----- | ----------------------------------------------------------------------- |
| `TitanError`      | `110` | Lỗi có cấu trúc đầy đủ, bảo toàn lớp + mã lỗi                           |
| `Definition`      | `109` | Siêu dữ liệu định nghĩa dịch vụ (nội bộ)                                |
| `Reference`       | `108` | Tham chiếu dịch vụ (kết nối proxy nội bộ)                               |
| `StreamReference` | `107` | Handle của stream (nội bộ; xem [Truyền phát dữ liệu](./streaming.md))    |

`TitanError` (mã `110`) là thứ giúp các lỗi có kiểu được truyền nguyên vẹn qua
đường mạng. Nó được đăng ký **trước** các kiểu phổ biến
(`packages/titan/src/netron/packet/serializer.ts`) chính xác là để trình xử lý của nó được kiểm tra trước
trình xử lý `Error` chung (`126`) — vì `TitanError` kế thừa từ `Error`, nên
codec cụ thể hơn phải được ưu tiên. Khi giải mã, nó tái tạo lại lỗi
tương ứng cùng với `code`, `message`, các trường truy vết, chuỗi `cause`, và
mọi trường đặc thù của lớp con (`serviceId`, `requiredPermission`,
`retryAfter`, …). Stack trace **bị lược bỏ trên đường truyền theo mặc định**
(`includeStackTraces` trong `packages/titan/src/netron/packet/serializer.ts`, chính sách bảo mật T#38) để tránh làm lộ
các đường dẫn nội bộ của máy chủ; công cụ phát triển có thể kiểm tra hoặc chủ động bật thông qua
`getSerializerErrorOptions()` và
`setSerializerErrorOptions({ includeStackTraces: true })`.

## Các kiểu tùy chỉnh {#custom-types}

Đối với các kiểu miền nghiệp vụ mà bạn muốn truyền đi nguyên bản (bảo toàn
danh tính lớp ở phía nhận), hãy đăng ký một kiểu trên `serializer` dùng chung.
Chữ ký hàm sử dụng **tham số theo vị trí**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` phải nằm trong
`0..127`, nếu không `register` sẽ ném ra `RangeError`; hãy chọn một mã trong
dải người dùng **`1..99`**, vì `100..126` đã được dành riêng (xem các bảng
trên). Hàm callback `encode` là `(value, buf) => void` và hàm callback
`decode` trả về giá trị đã được tái tạo. `buf` là
một `SmartBuffer`: ghi các trường bằng `serializer.encode(field, buf)` và
đọc lại chúng, theo **cùng thứ tự**, bằng `serializer.decode(buf)`
(hoặc sử dụng trực tiếp các phương thức nguyên thủy có kiểu của buffer, giống như codec
`Date` tích hợp sẵn làm với `writeUInt64BE`/`readUInt64BE`).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

Cả hai đầu giao tiếp phải thống nhất về mã mở rộng cũng như thứ tự và cách mã hóa
các trường của nó. Mỗi bên có thể gắn mã đó với hàm tạo (constructor) riêng của mình. Nếu chỉ một bên đăng ký,
hoặc các mã khác nhau, bên nhận không thể tái tạo giá trị.

## Khi nào KHÔNG nên dùng codec tùy chỉnh {#when-not-to-use-a-custom-codec}

- **Đối với dữ liệu dạng JSON.** Các đối tượng thuần và mảng được tuần tự hóa
  nguyên bản. Một codec tùy chỉnh cho `User` hoặc `Order` làm tăng chi phí xử lý
  mà không thay đổi ngữ nghĩa.
- **Đối với các kiểu dùng một lần.** Codec tùy chỉnh thuộc về hạ tầng. Nếu chỉ
  một phương thức sử dụng một kiểu dữ liệu, chỉ cần gửi một đối tượng thuần và tái tạo lại
  ở phía bên kia.
- **Khi các đầu giao tiếp cập nhật độc lập.** Bên nhận sẽ ném lỗi khi gặp một mã
  mở rộng không xác định. Hãy triển khai phía đọc trước khi gửi một phần mở rộng mới.

## Giới hạn tải trọng {#payload-limits}

Ngưỡng gói tin mặc định là **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` trong `netron/packet/index.ts`), có thể ghi đè theo từng
transport thông qua tùy chọn `maxPacketSize` (`maxPacketSize` trong `netron/transport/types.ts`). Nó
được kiểm tra bên trong `decodePacket` **trước** khi bộ giải mã msgpack chạy
(`decodePacket` trong cùng tệp), nhờ đó một khung dữ liệu quá cỡ không thể buộc máy chủ cấp phát
bộ nhớ đệm tương ứng và gây lỗi hết bộ nhớ (OOM). Nếu vượt quá giới hạn, quá trình giải mã sẽ ném ra một
`TitanError` với mã `PAYLOAD_TOO_LARGE` (HTTP 413). Ngoài ra, TCP còn
từ chối dựa trên độ dài *được khai báo* trước khi đọc phần thân
(`TcpTransport`).

Mỗi transport cũng có giới hạn phần thân/khung dữ liệu riêng xếp chồng lên trên:
transport HTTP giới hạn phần thân yêu cầu (mặc định **10 MB**; tùy chọn công khai
`maxRequestSize` chấp nhận một số byte kiểu `number` hoặc một chuỗi dễ đọc như
`'10mb'` — `transport/types.ts`), và WebSocket có tùy chọn số
`maxPayload` riêng (`websocket/types.ts`). Không có tùy chọn `maxPayloadBytes`.

Đối với các lượt truyền dữ liệu lớn hơn (tải tệp lên, dữ liệu khối lượng lớn), hãy sử dụng:

- **Các phương thức truyền phát (streaming)** — trả về từng phần (chunk) thay vì một mảng lớn.
- **Truyền tải ngoài băng thông (out-of-band)** — truyền một URL hoặc khóa lưu trữ qua Netron;
  tải xuống/tải lên dữ liệu byte qua một đường dẫn HTTP riêng biệt.

## Độ trung thực kiểu dữ liệu qua vòng khứ hồi {#round-trip-type-fidelity}

Các codec phổ biến mã hóa `Date` dưới dạng epoch mili-giây, `BigInt` dưới dạng các chữ số
thập phân và `Map` dưới dạng số lượng cặp theo sau bởi các khóa và giá trị đã mã hóa.
`undefined` có phần mở rộng riêng. Một trường được gán `undefined` vẫn giữ nguyên sự hiện diện
sau khi giải mã và có thể phân biệt được với một trường bị thiếu hoặc `null`.

Hãy sử dụng các bản ghi thuần (plain record) cho dữ liệu ứng dụng. Một lớp tùy chỉnh cần một codec
đã đăng ký để tái tạo thực thể. Giá trị hàm và đồ thị vòng (cyclic graph) không thể
được truyền dưới dạng các bản ghi thông thường.

## Hiệu năng {#performance}

Hãy đo lường chi phí mã hóa và giải mã trên các yêu cầu và phản hồi đại diện.
Nếu một phản hồi mang theo các trường không được sử dụng, hãy lọc chiếu kết quả trước khi mã hóa nó.
Đối với các tập hợp vượt quá giới hạn gói tin của transport, hãy trả về một stream.
[Benchmark của gói](../../utilities/msgpack.md#performance)

## Các mẫu cần tránh {#anti-patterns}

- **Gửi toàn bộ hàng cơ sở dữ liệu.** Truy vấn repository trả về một hàng với
  mọi cột; client chỉ cần ba cột trong số đó. Hãy lọc chiếu thành một cấu trúc nhỏ gọn hơn
  ở phía máy chủ.
- **Dùng `BigInt` cho các ID dạng chuỗi.** Việc mã hóa `BigInt` trong msgpack là một
  phép chuyển đổi chuỗi ở cả hai chiều. Nếu giá trị nằm vừa trong một `Number`
  (trong phạm vi `Number.isSafeInteger`), hãy dùng `number`; nếu đó là một ID cơ sở dữ liệu 64-bit, hãy dùng `string`.
- **Mã hóa lỗi dưới dạng đối tượng thuần.** Cách này làm mất danh tính lớp. Hãy sử dụng
  các lớp con của `TitanError`; codec của framework sẽ bảo toàn chúng.
