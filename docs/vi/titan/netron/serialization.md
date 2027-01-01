---
sidebar_position: 7
id: "vi/titan/netron/serialization"
slug: "/vi/docs/titan/netron/serialization"
title: "Tuần tự hóa"
description: "msgpack làm định dạng truyền tải — các kiểu dữ liệu, codec tùy chỉnh và khi nào cần ghi đè."
locale: "vi"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4c0302eaa8e53169"
---

# Tuần tự hóa {#serialization}

Netron mã hóa các tham số, kết quả và lỗi RPC bằng `@omnitron-dev/msgpack`.
Các giá trị thuần sử dụng định dạng truyền tải MessagePack. Các kiểu JavaScript và tham chiếu service của Netron sử dụng mã mở rộng được thống nhất giữa hai đầu kết nối. Titan và Netron browser client cấu hình cùng các hợp đồng truyền tải cho những giá trị này.
[Tương thích MessagePack và định dạng truyền tải](../../utilities/msgpack.md#spec-compliance)

## Những kiểu serializer xử lý mặc định {#what-the-serializer-handles-natively}

| Kiểu            | Dạng truyền tải                         |
| --------------- | --------------------------------------- |
| `null`          | nil                                     |
| `undefined`     | extension 0, chứa một byte 0            |
| `boolean`       | true / false                            |
| `number`        | int (8/16/32/64) hoặc float (32/64)     |
| `string`        | utf-8 kèm tiền tố độ dài                |
| `Buffer`        | bin (byte thô)                          |
| Đối tượng thuần | map                                     |
| Mảng            | array                                   |

Mọi kiểu khác — `Date`, `BigInt`, `Map`, `Set`, các lớp tùy chỉnh —
được xử lý thông qua *các kiểu đã đăng ký* (bên dưới).

## Các kiểu đã đăng ký đi kèm Titan {#registered-types-titan-ships}

Một kiểu đã đăng ký ("extension") là một mã một byte ghép cặp với một
callback `encode`/`decode`. Các mã có kích thước một byte, `0..127`, và
bảng ánh xạ đăng ký (`registerCommonTypesFor` trong `packages/msgpack/src/index.ts`) phân chia
dải mã như sau:

- **`119..126`** — các kiểu thư viện chuẩn / runtime (các đăng ký
  kiểu phổ thông).
- **`110..118`** — dành riêng (`TitanError` được đăng ký tại đây, ở
  mã `110`, bởi tầng truyền tải của Titan).
- **`100..109`** — hệ thống kết nối proxy/stream nội bộ của Netron.
- **`1..99`** — trống để bạn dùng cho các kiểu tùy chỉnh của mình.

Các kiểu phổ thông được đăng ký bởi
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Kiểu     | Mã    | Dạng truyền tải                                                |
| -------- | ----- | -------------------------------------------------------------- |
| `Long`   | `119` | cờ không dấu + số nguyên 64-bit (gói `long`)                   |
| `BigInt` | `120` | mã hóa dưới dạng chuỗi thập phân                               |
| `RegExp` | `121` | `source` + `flags`                                             |
| `Set`    | `123` | tiền tố kích thước + từng giá trị                              |
| `Map`    | `124` | tiền tố kích thước + từng cặp `key`, `value`                   |
| `Date`   | `125` | epoch millis dưới dạng `UInt64` (không phải ISO)               |
| `Error`  | `126` | id lỗi chuẩn + `name` / `stack` / `message` + các trường riêng |

(`122` được dành riêng và chưa sử dụng.)

Tầng truyền tải của Titan
(`packages/titan/src/netron/packet/serializer.ts`) đăng ký phần còn lại:

| Kiểu              | Mã    | Ghi chú                                                     |
| ----------------- | ----- | ----------------------------------------------------------- |
| `TitanError`      | `110` | Lỗi có cấu trúc đầy đủ, bảo toàn class + code               |
| `Definition`      | `109` | Siêu dữ liệu định nghĩa service (nội bộ)                    |
| `Reference`       | `108` | Tham chiếu service (kết nối proxy nội bộ)                   |
| `StreamReference` | `107` | Handle của stream (nội bộ; xem [Streaming](./streaming.md)) |

`TitanError` (mã `110`) là thứ giúp các lỗi có kiểu được truyền nguyên vẹn qua
mạng. Nó được đăng ký **trước** các kiểu phổ thông
(`packages/titan/src/netron/packet/serializer.ts`) chính xác là để trình xử lý của nó được kiểm tra trước
trình xử lý `Error` chung (`126`) — `TitanError` kế thừa từ `Error`, vì vậy
codec cụ thể hơn phải được ưu tiên. Khi giải mã, nó tái tạo lại lỗi
tương ứng với `code`, `message`, các trường truy vết, chuỗi `cause` và
bất kỳ trường riêng nào của lớp con (`serviceId`, `requiredPermission`,
`retryAfter`, …). Stack trace **mặc định bị lược bỏ khi truyền qua mạng**
(`includeStackTraces` trong `packages/titan/src/netron/packet/serializer.ts`, chính sách bảo mật T#38) để tránh làm lộ
các đường dẫn nội bộ của server. Các hàm trợ giúp nội bộ `getSerializerErrorOptions()` và
`setSerializerErrorOptions({ includeStackTraces: true })` tồn tại trong
`netron/packet/serializer.ts` phục vụ chẩn đoán nội bộ, và không được re-export
từ `@omnitron-dev/titan/netron` ở phiên bản `v0.4.46`.

## Các kiểu tùy chỉnh {#custom-types}

Đối với các kiểu nghiệp vụ mà bạn muốn gửi giữ nguyên bản thể (bảo toàn danh tính lớp
ở bên nhận), hãy đăng ký một kiểu trên `serializer` dùng chung.
Chữ ký hàm sử dụng **tham số theo vị trí**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` phải nằm trong khoảng
`0..127`, nếu không `register` sẽ ném ra `RangeError`; hãy chọn một mã trong
dải **`1..99`** dành cho người dùng, vì `100..126` đã được dành riêng (xem các bảng
ở trên). Callback `encode` có dạng `(value, buf) => void` và callback
`decode` trả về giá trị đã được tái tạo. `buf` là
một `SmartBuffer`: ghi các trường bằng `serializer.encode(field, buf)` và
đọc lại chúng, theo **cùng thứ tự**, bằng `serializer.decode(buf)`
(hoặc sử dụng trực tiếp các hàm nguyên thủy có kiểu của buffer, giống như cách codec
`Date` tích hợp sẵn sử dụng `writeUInt64BE`/`readUInt64BE`).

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

Cả hai đầu kết nối phải thống nhất về mã mở rộng cũng như thứ tự và cách mã hóa
các trường của nó. Mỗi bên có thể gắn mã đó với constructor riêng của mình. Nếu chỉ một bên đăng ký,
hoặc mã không khớp, bên nhận sẽ không thể tái tạo lại giá trị.

## Khi nào KHÔNG nên dùng codec tùy chỉnh {#when-not-to-use-a-custom-codec}

- **Đối với dữ liệu dạng JSON.** Các đối tượng thuần và mảng được tuần tự hóa
  mặc định. Một codec tùy chỉnh cho `User` hoặc `Order` chỉ tăng thêm chi phí xử lý
  mà không làm thay đổi ngữ nghĩa.
- **Đối với các kiểu chỉ dùng một lần.** Codec tùy chỉnh thuộc về tầng hạ tầng. Nếu chỉ
  có một phương thức sử dụng kiểu đó, chỉ cần gửi một đối tượng thuần và tái tạo lại
  ở phía bên kia.
- **Khi các đầu kết nối cập nhật độc lập.** Bên nhận sẽ ném lỗi khi gặp một mã
  mở rộng không xác định. Hãy triển khai phía đọc trước khi gửi một mã mở rộng mới.

## Giới hạn payload {#payload-limits}

Mức trần mặc định của gói tin là **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` trong `netron/packet/index.ts`), có thể ghi đè theo từng
transport thông qua tùy chọn `maxPacketSize` (`maxPacketSize` trong `netron/transport/types.ts`). Giới hạn này
được kiểm tra bên trong `decodePacket` **trước khi** trình giải mã msgpack chạy
(`decodePacket` trong cùng tệp), nhờ đó một frame quá khổ không thể ép hệ thống
cấp phát vùng nhớ đệm tương ứng và gây tràn bộ nhớ (OOM) cho máy chủ. Nếu vượt quá giới hạn, quá trình giải mã sẽ ném ra
`TitanError` với mã `PAYLOAD_TOO_LARGE` (HTTP 413). Ngoài ra, TCP còn
từ chối dựa trên độ dài *được khai báo* trước khi đọc phần thân
(`TcpTransport`).

Mỗi transport cũng có giới hạn body/frame riêng xếp chồng lên trên:
transport HTTP giới hạn phần thân yêu cầu (mặc định **10 MB**; tùy chọn
công khai `maxRequestSize` chấp nhận số byte dạng `number` hoặc chuỗi dễ đọc như
`'10mb'` — `transport/types.ts`), còn WebSocket có tùy chọn số
`maxPayload` riêng (`websocket/types.ts`). Không có tùy chọn `maxPayloadBytes`.

Đối với các lượt truyền dữ liệu lớn hơn (tải tệp lên, dữ liệu hàng loạt), hãy sử dụng:

- **Phương thức streaming** — trả về từng phần (chunk) thay vì một mảng khổng lồ.
- **Truyền ngoài băng tần (out-of-band)** — truyền URL hoặc khóa lưu trữ qua Netron;
  tải xuống/tải lên dữ liệu byte thông qua một đường dẫn HTTP riêng biệt.

## Bảo toàn kiểu dữ liệu khứ hồi {#round-trip-type-fidelity}

Các codec phổ thông mã hóa `Date` thành số mili-giây epoch, `BigInt` thành các chữ số
thập phân và `Map` thành số lượng cặp theo sau bởi các khóa và giá trị đã mã hóa.
`undefined` có mã mở rộng riêng. Một trường được gán `undefined` vẫn tồn tại
sau khi giải mã và có thể phân biệt được với một trường bị thiếu hoặc `null`.

Hãy dùng các record thuần cho dữ liệu ứng dụng. Một lớp tùy chỉnh cần có codec
đã đăng ký để tạo lại thực thể. Các giá trị hàm và đồ thị tham chiếu vòng không thể được
truyền dưới dạng record thông thường.

## Hiệu năng {#performance}

Hãy đo lường chi phí mã hóa và giải mã trên các yêu cầu và phản hồi đại diện.
Nếu một phản hồi mang theo các trường không sử dụng, hãy lọc (project) kết quả trước khi mã hóa.
Đối với các tập dữ liệu vượt quá giới hạn gói tin của transport, hãy trả về một stream.
[Benchmark của gói](../../utilities/msgpack.md#performance)

## Các phản mẫu (Anti-pattern) {#anti-patterns}

- **Gửi toàn bộ dòng dữ liệu từ DB.** Truy vấn từ repository trả về một dòng chứa
  mọi cột, trong khi client chỉ cần ba cột trong số đó. Hãy lọc về một cấu trúc
  nhỏ gọn hơn ở phía server.
- **Dùng `BigInt` cho các ID dạng chuỗi.** Cách mã hóa `BigInt` của msgpack thực chất là
  chuyển đổi qua lại dưới dạng chuỗi. Nếu giá trị nằm vừa trong `Number`
  (trong phạm vi `Number.isSafeInteger`), hãy dùng `number`; nếu đó là ID DB 64-bit, hãy dùng `string`.
- **Mã hóa lỗi dưới dạng đối tượng thuần.** Việc này làm mất danh tính lớp. Hãy dùng
  các lớp con của `TitanError`; codec của framework sẽ bảo toàn chúng.
