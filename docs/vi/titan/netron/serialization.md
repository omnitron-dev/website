---
sidebar_position: 7
id: "vi/titan/netron/serialization"
slug: "/vi/docs/titan/netron/serialization"
title: "Tuần tự hóa"
description: "msgpack làm định dạng truyền tải — các kiểu dữ liệu, codec tùy chỉnh, và khi nào cần ghi đè."
locale: "vi"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# Tuần tự hóa {#serialization}

Netron mã hóa các đối số, kết quả và lỗi RPC bằng `@omnitron-dev/msgpack`.
Các giá trị thuần túy sử dụng định dạng truyền tải MessagePack. Các kiểu JavaScript và tham chiếu dịch vụ
Netron sử dụng mã mở rộng được cả hai phía thống nhất. Titan và client Netron trên trình duyệt
cấu hình cùng một hợp đồng truyền tải cho các giá trị này.
[MessagePack và khả năng tương thích truyền tải](../../utilities/msgpack.md#spec-compliance)

## Những kiểu bộ tuần tự hóa xử lý nguyên bản {#what-the-serializer-handles-natively}

| Kiểu                | Định dạng truyền tải                   |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | mã mở rộng 0, chứa một byte 0 |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) hoặc float (32/64)    |
| `string`            | utf-8 kèm tiền tố độ dài               |
| `Buffer` | bin (các byte thô) |
| Đối tượng thuần     | map                                    |
| Mảng                | array                                  |

Mọi kiểu khác — `Date`, `BigInt`, `Map`, `Set`, các lớp tùy chỉnh —
được xử lý thông qua *các kiểu đã đăng ký* (bên dưới).

## Các kiểu đã đăng ký đi kèm trong Titan {#registered-types-titan-ships}

Một kiểu đã đăng ký ("extension") là một mã một byte ghép cặp với callback
`encode`/`decode`. Mã có kích thước một byte, `0..127`, và bảng ánh xạ
đăng ký (`registerCommonTypesFor` trong `packages/msgpack/src/index.ts`) phân chia
dải giá trị như sau:

- **`119..126`** — các kiểu thư viện chuẩn / runtime (các đăng ký
  kiểu phổ thông).
- **`110..118`** — dành riêng (`TitanError` được đăng ký tại đây, ở mã
  `110`, bởi lớp truyền tải Titan).
- **`100..109`** — hệ thống kết nối proxy/stream riêng của Netron.
- **`1..99`** — trống để bạn sử dụng cho các kiểu tùy chỉnh của riêng mình.

Các kiểu phổ thông được đăng ký bởi
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Kiểu    | Mã    | Định dạng truyền tải                                                   |
| ------- | ----- | ---------------------------------------------------------------------- |
| `Long`  | `119` | cờ unsigned + số nguyên 64-bit (gói `long`)                            |
| `BigInt`| `120` | được mã hóa dưới dạng chuỗi thập phân                                  |
| `RegExp`| `121` | `source` + `flags`                                                     |
| `Set`   | `123` | tiền tố kích thước + từng giá trị                                      |
| `Map`   | `124` | tiền tố kích thước + từng cặp `key`, `value`                           |
| `Date`  | `125` | epoch millis dưới dạng `UInt64` (không phải ISO)                       |
| `Error` | `126` | id lỗi chuẩn + `name` / `stack` / `message` + các trường tùy chỉnh riêng |

(`122` được dành riêng và không sử dụng.)

Lớp truyền tải Titan
(`packages/titan/src/netron/packet/serializer.ts`) đăng ký phần còn lại:

| Kiểu              | Mã    | Ghi chú                                              |
| ----------------- | ----- | ---------------------------------------------------- |
| `TitanError`      | `110` | Lỗi có cấu trúc đầy đủ, bảo toàn lớp + mã lỗi        |
| `Definition`      | `109` | Siêu dữ liệu định nghĩa dịch vụ (nội bộ)             |
| `Reference`       | `108` | Tham chiếu dịch vụ (kết nối proxy nội bộ)            |
| `StreamReference` | `107` | Handle luồng (nội bộ; xem [Truyền phát](./streaming.md)) |

`TitanError` (mã `110`) là cơ chế giúp các lỗi định kiểu truyền qua
mạng nguyên vẹn. Nó được đăng ký **trước** các kiểu phổ thông
(`packages/titan/src/netron/packet/serializer.ts`) nhằm đảm bảo trình xử lý của nó được kiểm tra trước
trình xử lý `Error` chung (`126`) — `TitanError` kế thừa từ `Error`, nên
codec cụ thể hơn phải được ưu tiên. Khi giải mã, nó tái tạo lại
lỗi tương ứng cùng với `code`, `message`, các trường truy vết, chuỗi `cause`, và
mọi trường đặc thù của lớp con (`serviceId`, `requiredPermission`,
`retryAfter`, …). Stack trace được **lược bỏ mặc định khi truyền tải**
(`includeStackTraces` trong `packages/titan/src/netron/packet/serializer.ts`, chính sách bảo mật T#38) để tránh rò rỉ
đường dẫn nội bộ của máy chủ; công cụ phát triển có thể bật lại thông qua
`setSerializerErrorOptions({ includeStackTraces: true })`.

## Kiểu tùy chỉnh {#custom-types}

Đối với các kiểu miền nghiệp vụ mà bạn muốn gửi nguyên bản chính chúng (bảo toàn danh tính
lớp ở phía nhận), hãy đăng ký một kiểu trên `serializer` dùng chung.
Chữ ký hàm là **theo vị trí (positional)**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` phải nằm trong
khoảng `0..127`, nếu không `register` sẽ ném ra `RangeError`; hãy chọn một mã trong
dải người dùng **`1..99`**, vì `100..126` đã được dành riêng (xem các bảng
ở trên). Callback `encode` có dạng `(value, buf) => void` và callback
`decode` trả về giá trị đã được tái tạo. `buf` là
một `SmartBuffer`: ghi các trường bằng `serializer.encode(field, buf)` và
đọc lại chúng, theo **cùng thứ tự**, bằng `serializer.decode(buf)`
(hoặc sử dụng trực tiếp các hàm nguyên thủy có kiểu của bộ đệm, giống như codec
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

Cả hai phía phải thống nhất về mã mở rộng cũng như thứ tự và cách mã hóa các trường
của nó. Mỗi phía có thể gắn mã đó với hàm tạo (constructor) riêng của mình. Nếu chỉ một bên đăng ký,
hoặc các mã khác nhau, bên nhận không thể tái tạo giá trị.

## Khi KHÔNG nên dùng codec tùy chỉnh {#when-not-to-use-a-custom-codec}

- **Đối với dữ liệu dạng JSON.** Các đối tượng thuần và mảng được tuần tự hóa
  nguyên bản. Một codec tùy chỉnh cho `User` hoặc `Order` chỉ thêm chi phí xử lý
  mà không làm thay đổi ngữ nghĩa.
- **Đối với các kiểu dùng một lần.** Codec tùy chỉnh là hạ tầng dùng chung. Nếu chỉ
  một phương thức sử dụng một kiểu dữ liệu, chỉ cần gửi một đối tượng thuần và tái tạo lại
  ở phía bên kia.
- **Khi các phía cập nhật độc lập.** Bên nhận sẽ ném lỗi khi gặp một mã
  mở rộng không xác định. Hãy triển khai phía đọc trước khi gửi một mã mở rộng mới.

## Giới hạn payload {#payload-limits}

Ngưỡng gói tin mặc định là **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` trong `netron/packet/index.ts`), có thể ghi đè theo từng
transport thông qua tùy chọn `maxPacketSize` (`maxPacketSize` trong `netron/transport/types.ts`). Giới hạn này
được kiểm tra bên trong `decodePacket` **trước khi** bộ giải mã msgpack chạy
(`decodePacket` trong cùng tệp), nên một frame quá khổ không thể ép hệ thống cấp phát bộ nhớ tạm tương ứng
và gây lỗi hết bộ nhớ (OOM) cho máy chủ. Nếu vượt quá giới hạn, quá trình giải mã sẽ ném ra
`TitanError` với mã `PAYLOAD_TOO_LARGE` (HTTP 413). Ngoài ra, TCP còn
từ chối ngay dựa trên độ dài *được khai báo* trước khi đọc phần thân
(`TcpTransport`).

Mỗi transport cũng có giới hạn body/frame riêng xếp chồng lên trên:
transport HTTP giới hạn phần thân yêu cầu (mặc định **10 MB**; tùy chọn
công khai là `maxRequestSize` dưới dạng chuỗi dễ đọc như `'10mb'` —
`transport/types.ts`), và WebSocket có
`maxPayload` dạng số riêng (`websocket/types.ts`). Không có tùy chọn `maxPayloadBytes`.

Đối với các lượt truyền tải lớn hơn (tải tệp lên, dữ liệu hàng loạt), hãy sử dụng:

- **Các phương thức truyền phát (streaming)** — trả về từng phần (chunk) thay vì một mảng lớn duy nhất.
- **Truyền tải ngoài băng tần (out-of-band)** — truyền một URL hoặc khóa lưu trữ qua Netron;
  tải xuống/tải lên byte qua một đường dẫn HTTP riêng biệt.

## Độ toàn vẹn kiểu dữ liệu qua hai chiều {#round-trip-type-fidelity}

Các codec phổ thông mã hóa `Date` dưới dạng số mili-giây kể từ epoch, `BigInt` dưới dạng các chữ số
thập phân và `Map` dưới dạng số lượng cặp theo sau bởi các khóa và giá trị đã được mã hóa.
`undefined` có mã mở rộng riêng. Một trường được gán `undefined` vẫn còn tồn tại
sau khi giải mã và có thể phân biệt được với một trường bị thiếu hoặc `null`.

Hãy dùng các bản ghi thuần (plain record) cho dữ liệu ứng dụng. Một lớp tùy chỉnh cần có codec
đã đăng ký để tái tạo một thực thể (instance). Giá trị hàm và đồ thị có chu trình không thể
truyền dưới dạng bản ghi thông thường.

## Hiệu năng {#performance}

Hãy đo lường chi phí mã hóa và giải mã trên các yêu cầu và phản hồi đại diện.
Nếu một phản hồi chứa các trường không sử dụng, hãy trích chiếu (project) kết quả trước khi mã hóa.
Đối với các tập hợp vượt quá giới hạn gói tin của transport, hãy trả về một luồng (stream).
[Benchmark của gói](../../utilities/msgpack.md#performance)

## Các mẫu phản thiết kế (anti-patterns) {#anti-patterns}

- **Gửi toàn bộ hàng cơ sở dữ liệu.** Truy vấn từ repository trả về một hàng với
  đầy đủ các cột; client chỉ cần ba cột trong số đó. Hãy trích chiếu sang một cấu trúc
  nhỏ hơn trên máy chủ.
- **ID dạng chuỗi dưới dạng `BigInt`.** Việc mã hóa `BigInt` của msgpack là
  chuyển đổi sang chuỗi ở cả hai chiều. Nếu giá trị nằm vừa trong một `Number`
  (trong phạm vi `Number.isSafeInteger`), hãy dùng `number`; nếu đó là ID cơ sở dữ liệu 64-bit, hãy dùng `string`.
- **Mã hóa lỗi dưới dạng đối tượng thuần.** Làm mất danh tính lớp. Hãy dùng
  các lớp con của `TitanError`; codec của framework sẽ bảo toàn chúng.
