---
sidebar_position: 7
id: "vi/titan/netron/serialization"
slug: "/vi/docs/titan/netron/serialization"
title: "Tuần tự hóa"
description: "msgpack làm định dạng truyền tải — các kiểu dữ liệu, codec tùy chỉnh, khi nào cần ghi đè."
locale: "vi"
canonicalId: "titan/netron/serialization"
canonicalSha256: "4f10decb33a7ba83"
---

# Tuần tự hóa {#serialization}

Netron mã hóa các tham số, kết quả và lỗi RPC bằng `@omnitron-dev/msgpack`.
Các giá trị thuần túy sử dụng định dạng truyền tải của MessagePack. Các kiểu dữ liệu JavaScript
và tham chiếu dịch vụ Netron sử dụng các mã mở rộng được cả hai bên thống nhất.
Titan và trình khách trình duyệt Netron cấu hình cùng một hợp đồng truyền tải cho những giá trị này.
[Tính tương thích MessagePack và truyền tải](../../utilities/msgpack.md#spec-compliance)

## Những gì bộ tuần tự hóa xử lý gốc {#what-the-serializer-handles-natively}

| Kiểu                | Dạng truyền tải                        |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | phần mở rộng 0, chứa một byte 0 |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) hoặc float (32/64)    |
| `string`            | utf-8 kèm tiền tố độ dài               |
| `Buffer` | bin (byte thô) |
| Đối tượng thuần túy | map                                    |
| Mảng                | array                                  |

Mọi thứ khác — `Date`, `BigInt`, `Map`, `Set`, các lớp tùy chỉnh —
được xử lý thông qua *các kiểu đã đăng ký* (bên dưới).

## Các kiểu đã đăng ký đi kèm Titan {#registered-types-titan-ships}

Một kiểu đã đăng ký ("phần mở rộng") là một mã một byte được ghép cặp với
một hàm gọi lại `encode`/`decode`. Mã có kích thước một byte, từ `0..127`, và
bản đồ đăng ký (`registerCommonTypesFor` trong `packages/msgpack/src/index.ts`) phân chia
dải mã như sau:

- **`119..126`** — các kiểu thư viện chuẩn / runtime (các đăng ký
  kiểu phổ thông).
- **`110..118`** — dành riêng (`TitanError` được đăng ký tại đây, ở mã
  `110`, bởi tầng truyền tải Titan).
- **`100..109`** — hệ thống kết nối proxy/stream riêng của Netron.
- **`1..99`** — dành tự do cho các kiểu tùy chỉnh của riêng bạn.

Các kiểu phổ thông được đăng ký bởi
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Kiểu    | Mã    | Dạng truyền tải                                                         |
| ------- | ----- | ----------------------------------------------------------------------- |
| `Long`  | `119` | cờ không dấu + số nguyên 64-bit (gói `long`)                            |
| `BigInt`| `120` | mã hóa dưới dạng chuỗi thập phân                                        |
| `RegExp`| `121` | `source` + `flags`                                                      |
| `Set`   | `123` | tiền tố kích thước + từng giá trị                                       |
| `Map`   | `124` | tiền tố kích thước + từng cặp `key`, `value`                            |
| `Date`  | `125` | mili-giây epoch dạng `UInt64` (không phải ISO)                          |
| `Error` | `126` | id lỗi chuẩn + `name` / `stack` / `message` + các trường tùy chỉnh riêng |

(`122` được dành riêng và không sử dụng.)

Tầng truyền tải Titan
(`packages/titan/src/netron/packet/serializer.ts`) đăng ký phần còn lại:

| Kiểu              | Mã    | Ghi chú                                            |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError`      | `110` | `TitanError` có cấu trúc, bảo toàn `name`, `code`, `details` và các trường riêng (prototype `TitanError` cơ sở khi giải mã) |
| `Definition`      | `109` | Siêu dữ liệu định nghĩa dịch vụ (nội bộ)           |
| `Reference`       | `108` | Tham chiếu dịch vụ (kết nối proxy nội bộ)          |
| `StreamReference` | `107` | Handle luồng (nội bộ; xem [Truyền phát luồng](./streaming.md)) |

`TitanError` (mã `110`) là thành phần giúp các lỗi có định kiểu đi qua
mạng một cách nguyên vẹn. Nó được đăng ký **trước** các kiểu phổ thông
(`packages/titan/src/netron/packet/serializer.ts`) chính xác là để trình xử lý của nó được kiểm tra trước
trình xử lý `Error` chung (`126`) — `TitanError` kế thừa từ `Error`, vì vậy
codec cụ thể hơn phải được ưu tiên. Khi giải mã, nó tái tạo một `TitanError` cơ sở
mang theo `name`, `code`, `message` gốc, các trường truy vết, chuỗi `cause`,
và các trường liệt kê được riêng của lớp con (`serviceId`, `requiredPermission`,
`retryAfter`, …) — prototype `instanceof` của lớp con không được khôi phục qua
đường truyền, nên bên nhận cần rẽ nhánh dựa trên `e.code` (hoặc `e.name`). Dấu vết ngăn xếp **mặc định bị lược bỏ khi truyền qua mạng**
(`includeStackTraces` trong `packages/titan/src/netron/packet/serializer.ts`, chính sách bảo mật T#38) để tránh làm rò rỉ
đường dẫn nội bộ của máy chủ. Các hàm trợ giúp nội bộ `getSerializerErrorOptions()` và
`setSerializerErrorOptions({ includeStackTraces: true })` tồn tại trong
`netron/packet/serializer.ts` cho mục đích chẩn đoán nội bộ, và không được xuất lại
từ `@omnitron-dev/titan/netron` trong `v0.4.49`.

## Các kiểu tùy chỉnh {#custom-types}

Đối với các kiểu miền nghiệp vụ mà bạn muốn gửi nguyên bản (bảo toàn danh tính
lớp ở phía nhận), hãy đăng ký một kiểu trên `serializer` dùng chung.
Chữ ký hàm là **theo vị trí**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` phải nằm trong
`0..127`, nếu không `register` sẽ ném ra `RangeError`; hãy chọn một mã trong
dải **`1..99`** dành cho người dùng, vì `100..126` đã được dành riêng (xem các bảng
ở trên). Hàm gọi lại `encode` có dạng `(value, buf) => void` và hàm gọi lại
`decode` trả về giá trị đã được tái tạo. `buf` là
một `SmartBuffer`: ghi các trường bằng `serializer.encode(field, buf)` và
đọc lại chúng, theo **cùng thứ tự**, bằng `serializer.decode(buf)`
(hoặc sử dụng trực tiếp các hàm nguyên thủy có định kiểu của buffer, như cách
codec `Date` tích hợp sử dụng `writeUInt64BE`/`readUInt64BE`).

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

Cả hai bên phải thống nhất về mã phần mở rộng cũng như thứ tự và cách mã hóa
các trường của nó. Mỗi bên có thể gắn mã đó với hàm tạo riêng của mình. Nếu chỉ một bên đăng ký nó,
hoặc các mã khác nhau, bên nhận sẽ không thể tái tạo lại giá trị.

## Khi nào KHÔNG nên dùng codec tùy chỉnh {#when-not-to-use-a-custom-codec}

- **Đối với dữ liệu dạng JSON.** Các đối tượng thuần túy và mảng được tuần tự hóa
  gốc. Một codec tùy chỉnh cho `User` hay `Order` làm tăng chi phí xử lý
  mà không thay đổi ngữ nghĩa.
- **Đối với các kiểu dùng một lần.** Codec tùy chỉnh là thành phần hạ tầng. Nếu chỉ
  một phương thức sử dụng một kiểu nào đó, chỉ cần gửi một đối tượng thuần túy và tái tạo lại
  ở phía bên kia.
- **Khi các bên cập nhật độc lập.** Bên nhận sẽ ném lỗi khi gặp một mã
  phần mở rộng không xác định. Hãy triển khai phía đọc trước khi gửi một phần mở rộng mới.

## Giới hạn tải trọng {#payload-limits}

Mức trần gói tin mặc định là **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` trong `netron/packet/index.ts`), có thể ghi đè cho từng
phương thức vận chuyển qua tùy chọn `maxPacketSize` (`maxPacketSize` trong `netron/transport/types.ts`). Giới hạn này
được kiểm tra bên trong `decodePacket` **trước khi** bộ giải mã msgpack chạy
(`decodePacket` trong cùng tệp), nhờ đó một khung dữ liệu quá cỡ không thể ép hệ thống
cấp phát bộ nhớ đệm tương ứng và gây tràn bộ nhớ (OOM) cho máy chủ. Khi vượt quá giới hạn, quá trình giải mã ném ra một
`TitanError` với mã `PAYLOAD_TOO_LARGE` (HTTP 413). Ngoài ra, TCP còn
từ chối dựa trên độ dài *được khai báo* trước khi đọc phần thân
(`TcpTransport`).

Mỗi phương thức vận chuyển cũng có giới hạn phần thân/khung dữ liệu riêng xếp chồng lên trên:
phương thức vận chuyển HTTP giới hạn phần thân yêu cầu (mặc định **10 MB**; `TransportOptions.maxRequestSize`
được định kiểu là một `string` kích thước dễ đọc với con người như `'10mb'`, `'512kb'`, hoặc
`'1024b'` trong `transport/types.ts`, mặc dù `server.ts` cũng phân tích giá trị byte dạng số
khi chạy), và WebSocket có thuộc tính số
`maxPayload` riêng (`websocket/types.ts`). Không có tùy chọn `maxPayloadBytes`.

Đối với các lần truyền tải lớn hơn (tải tệp lên, dữ liệu khối lượng lớn), hãy sử dụng:

- **Phương thức truyền phát luồng** — trả về từng phần thay vì một mảng lớn duy nhất.
- **Truyền tải ngoài băng tần** — truyền một URL hoặc khóa lưu trữ qua Netron;
  tải xuống/tải lên byte qua một đường dẫn HTTP riêng biệt.

## Độ trung thực kiểu dữ liệu qua vòng truyền {#round-trip-type-fidelity}

Các codec phổ thông mã hóa `Date` dưới dạng mili-giây epoch, `BigInt` dưới dạng các chữ số
thập phân và `Map` dưới dạng số lượng cặp theo sau là các khóa và giá trị đã mã hóa.
`undefined` có phần mở rộng riêng. Một trường được gán `undefined` vẫn tồn tại
sau khi giải mã và có thể phân biệt được với một trường bị thiếu hoặc `null`.

Hãy sử dụng các bản ghi thuần túy cho dữ liệu ứng dụng. Một lớp tùy chỉnh cần có
codec đã đăng ký để tái tạo thực thể. Giá trị hàm và đồ thị có chu trình không thể được
truyền tải như các bản ghi thông thường.

## Hiệu năng {#performance}

Hãy đo lường chi phí mã hóa và giải mã trên các yêu cầu và phản hồi mang tính đại diện.
Nếu một phản hồi mang theo các trường không sử dụng, hãy trích chiếu kết quả trước khi mã hóa nó.
Đối với các tập hợp vượt quá giới hạn gói tin của phương thức vận chuyển, hãy trả về một luồng.
[Đánh giá hiệu năng gói](../../utilities/msgpack.md#performance)

## Các phản mẫu {#anti-patterns}

- **Gửi toàn bộ hàng cơ sở dữ liệu.** Truy vấn từ repository trả về một hàng với
  đầy đủ các cột; phía khách chỉ cần ba cột trong số đó. Hãy trích chiếu sang một cấu trúc
  nhỏ gọn hơn ở phía máy chủ.
- **Dùng `BigInt` cho các ID dạng chuỗi.** Mã hóa `BigInt` của msgpack là một
  phép chuyển đổi chuỗi theo cả hai chiều. Nếu giá trị vừa với kiểu `Number`
  (trong phạm vi `Number.isSafeInteger`), hãy dùng `number`; nếu đó là ID cơ sở dữ liệu 64-bit, hãy dùng `string`.
- **Mã hóa lỗi dưới dạng đối tượng thuần túy.** Làm mất cấu trúc `TitanError`, `code`,
  và `name`. Hãy ném `TitanError` (hoặc các lớp con của nó) để codec bảo toàn
  `name`, `code`, `details`, và các trường liệt kê được riêng (phân biệt bằng `e.code`
  hoặc `e.name` ở phía nhận).
